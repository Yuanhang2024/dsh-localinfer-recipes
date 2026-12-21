import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { openDraft, reviewSummary, validateObservation, watchUpstream } from '../lib/upstream-watch.js'

const sha = digit => digit.repeat(40)
const from = sha('1'), to = sha('2'), repo = 'Example/Project', id = 'examples/demo'
const entry = {
  id, version: '1.0.0', title: 'Sample', source: 'indexed', maintainer: 'Reviewer', level: 3,
  checkedAt: '2026-01-01', runtime: { engine: 'other' }, weights: [], hardware: { platform: 'cpu', nodes: 1 },
  adapter: 'none', evidence: 'metadata', upstream: { author: 'Example', repo, commit: from, license: 'MIT', licenseFile: 'LICENSE' },
}
const observation = { formatVersion: 1, id, version: '1.0.0', repo, from, to, license: 'MIT',
  changes: { license: 0, execution: 0, other: 0, docs: 1 }, risk: 'docs' }
const json = (body, status = 200) => new Response(JSON.stringify(body), { status })
const blob = (path, mode = '100644', digit = '8') => ({ path, mode, type: 'blob', sha: sha(digit) })
const license = blob('LICENSE')

function upstream({ project, head = to, before = [], after = [blob('README.md')], truncated = false } = {}) {
  const replies = new Map([
    ['', { full_name: repo, private: false, archived: false, disabled: false, license: { spdx_id: 'MIT' }, ...project }],
    ['/commits?per_page=1', [{ sha: head, commit: { tree: { sha: sha('4') }, message: 'ignored ::error::' } }]],
    [`/git/commits/${from}`, { sha: from, tree: { sha: sha('3') } }],
    [`/git/trees/${sha('3')}?recursive=1`, { sha: sha('3'), truncated: false, tree: [license, ...before] }],
    [`/git/trees/${sha('4')}?recursive=1`, { sha: sha('4'), truncated, tree: [license, ...after] }],
  ])
  const calls = []
  const fetcher = async (url, options) => {
    const path = url.slice(`https://api.github.com/repos/${repo}`.length)
    calls.push(path)
    assert.equal(url, `https://api.github.com/repos/${repo}${path}`)
    assert.equal(options.method, 'GET')
    assert.equal(options.headers.authorization, undefined)
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal instanceof AbortSignal)
    assert.ok(replies.has(path))
    return json(replies.get(path))
  }
  return { calls, fetcher }
}
const inspect = options => watchUpstream(entry, upstream(options).fetcher)

test('checks anonymous default-branch metadata only; no tree request or draft when pinned', async () => {
  const { calls, fetcher } = upstream({ head: from })
  const result = await watchUpstream(entry, fetcher)
  assert.equal(result.risk, 'current')
  assert.deepEqual(calls, ['', '/commits?per_page=1'])
  assert.throws(() => validateObservation(result, entry))
  assert.equal((await inspect({ head: from, project: { license: null } })).risk, 'license')
  assert.deepEqual(await inspect(), observation)
})

test('compares adds, deletes, mode changes and nested metadata without copying untrusted strings', async () => {
  const out = await inspect({ before: [blob('README.md'), blob('gone.dat')], after: [blob('README.md', '100755'),
    blob('docs/guide.md'), blob('::warning::hello.md'), blob('config.yaml'), blob('ref', '120000'),
    { path: 'vendor', mode: '160000', type: 'commit', sha: sha('7') },
    { path: 'docs', mode: '040000', type: 'tree', sha: sha('5') }] })
  assert.deepEqual(out.changes, { license: 0, execution: 4, other: 2, docs: 1 })
  assert.equal(out.risk, 'execution')
  assert.doesNotMatch(JSON.stringify(out) + reviewSummary(out), /warning|hello|error|config|vendor/)
  assert.equal((await inspect({ after: [blob('unknown')] })).risk, 'review')
  assert.equal((await inspect({ after: [] })).risk, 'review')
})

test('non-executable patch, native build and kernel changes still flag an execution review', async () => {
  for (const name of ['patches/tensorfold.patch', 'patches/series', 'fix.diff', 'fix.patch', 'build.zig', 'kernel.cuh', 'src/main.cc', 'src/lib.hpp']) {
    const result = await inspect({ after: [blob(name)] })
    assert.equal(result.risk, 'execution', name)
    assert.equal(result.changes.execution, 1)
  }
})

test('legal files or missing, restricted, changed or unsupported license override all other classifications', async () => {
  for (const spdx_id of ['AGPL-3.0', 'Apache-2.0', 'NOASSERTION', 'weird\n::error::', undefined]) {
    const result = await inspect({ project: { license: { spdx_id } } })
    assert.equal(result.risk, 'license')
    assert.doesNotMatch(reviewSummary(result, entry), /weird|error/)
    assert.match(reviewSummary(result, entry), /MIT →/)
  }
  const out = await inspect({ before: [blob('third-party/NOTICE.txt')], after: [blob('launch.sh')] })
  assert.equal(out.risk, 'license')
  assert.equal(out.changes.license, 1)
  assert.match(reviewSummary(out), /🔴 License/)
  const noNotice = { ...entry, upstream: { ...entry.upstream, noticeFile: 'NOTICE' } }
  assert.equal((await watchUpstream(noNotice, upstream().fetcher)).license, 'NOASSERTION')
})

test('an unchanged regular NOTICE with the executable bit is present; changed or linked notices still escalate', async () => {
  const pinned = { ...entry, upstream: { ...entry.upstream, noticeFile: 'NOTICE' } }
  const original = blob('NOTICE', '100755')
  const check = notice => watchUpstream(pinned, upstream({ before: [original], after: [notice, blob('change.patch')] }).fetcher)
  const same = await check(original)
  assert.equal(same.license, 'MIT')
  assert.equal(same.risk, 'execution')
  assert.deepEqual(same.changes, { license: 0, execution: 1, other: 0, docs: 0 })
  for (const changed of [blob('NOTICE'), blob('NOTICE', '100755', '7'), blob('NOTICE', '120000')]) {
    const result = await check(changed)
    assert.equal(result.risk, 'license')
    assert.equal(result.changes.license, 1)
    assert.equal(result.license, changed.mode === '120000' ? 'NOASSERTION' : 'MIT')
  }
})

test('rejects untrusted destinations before any request and refuses partial, invalid or oversized responses', async () => {
  const source = upstream()
  for (const row of [{ ...entry, retired: true }, { ...entry, upstream: { ...entry.upstream, repo: 'Example/../other' } }]) {
    await assert.rejects(watchUpstream(row, source.fetcher))
  }
  assert.equal(source.calls.length, 0)
  for (const options of [{ project: { full_name: 'Another/Project' } }, { project: { archived: true } }, { head: '../x' },
    { truncated: true }, { after: [blob('a'), blob('a')] }, { after: [blob('../x')] }, { after: [blob('a', 'bad')] }]) {
    await assert.rejects(inspect(options))
  }
  await assert.rejects(watchUpstream(entry, async () => json({}, 302)), /request failed/)
  await assert.rejects(watchUpstream(entry, async () => json({}, 429)), /rate limit/)
  await assert.rejects(watchUpstream(entry, async () => json('x'.repeat(2 * 1024 * 1024))), /too large/)
})

test('CI returns an independent closed record bound to the active base and recomputes its risk', () => {
  const clean = validateObservation(observation, entry)
  assert.deepEqual(clean, observation)
  assert.notEqual(clean.changes, observation.changes)
  for (const patch of [{ id: 'other/demo' }, { version: '2.0.0' }, { from: to }, { to: from }, { repo: 'Other/Fork' },
    { script: 'no' }, { license: 'NOASSERTION' }, { risk: 'safe' }, { license: 'MIT\n' },
    ...[{ other: 1 }, { docs: -1 }, { docs: 1.5 }, { extra: 0 }, { docs: 20001 }].map(fields => ({ changes: { ...observation.changes, ...fields } }))]) {
    assert.throws(() => validateObservation({ ...observation, ...patch }, entry))
  }
  assert.throws(() => validateObservation(observation, { ...entry, retired: true }))
})

const env = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REPOSITORY: 'Yuanhang2024/dsh-localinfer-recipes',
  GITHUB_REF: 'refs/heads/main', DEFAULT_BRANCH: 'main', GITHUB_SHA: sha('a'), WATCH_TOKEN: 'fixture', DRAFT_REQUESTED: 'true', WATCH_ID: id }
const branch = `upstream/${id}`, file = `observations/${id}.json`
const content = JSON.stringify(observation, null, 2) + '\n'
function directory({ pulls = [], tree = [], ref = false, base = env.GITHUB_SHA, moved = false } = {}) {
  const replies = new Map([
    [`pulls?state=open&head=${encodeURIComponent(`Yuanhang2024:${branch}`)}&per_page=1`, pulls],
    [`git/commits/${env.GITHUB_SHA}`, { sha: env.GITHUB_SHA, tree: { sha: sha('b') } }],
    [`git/trees/${sha('b')}?recursive=1`, { sha: sha('b'), truncated: false, tree }],
    ['git/ref/heads/main', { object: { sha: base } }], [`git/ref/heads/${branch}`, ref],
    ['git/trees', { sha: sha('c') }], ['git/commits', { sha: sha('d') }], ['git/refs', { object: { sha: sha('d') } }],
    ['pulls', { draft: true, head: { sha: sha('d') }, number: 3 }],
  ])
  const writes = []
  const run = () => openDraft(observation, entry, env, async (url, options) => {
    const prefix = `https://api.github.com/repos/${env.GITHUB_REPOSITORY}/`
    assert.ok(url.startsWith(prefix))
    assert.equal(options.headers.authorization, 'Bearer fixture')
    assert.equal(options.redirect, 'error')
    const path = url.slice(prefix.length)
    assert.ok(replies.has(path))
    if (options.method === 'POST') {
      writes.push([path, JSON.parse(options.body)])
      if (path === 'git/refs') {
        replies.set(`git/ref/heads/${branch}`, replies.get(path))
        if (moved) replies.set('git/ref/heads/main', { object: { sha: sha('f') } })
      }
    } else assert.equal(options.method, 'GET')
    return json(replies.get(path), !replies.get(path) ? 404 : options.method === 'POST' ? 201 : 200)
  })
  return { writes, run }
}

test('explicit trusted dispatch creates one observation on a new ref and only a draft', async () => {
  const { run, writes } = directory()
  assert.equal(await run(), 'Draft PR #3')
  assert.deepEqual(writes.map(([path]) => path), ['git/trees', 'git/commits', 'git/refs', 'pulls'])
  assert.deepEqual(writes[0][1], { base_tree: sha('b'), tree: [{ path: file, mode: '100644', type: 'blob', content }] })
  assert.deepEqual(writes[1][1].parents, [env.GITHUB_SHA])
  assert.deepEqual(writes[2][1], { ref: `refs/heads/${branch}`, sha: sha('d') })
  const pr = writes[3][1]
  assert.equal(pr.draft, true)
  assert.equal(pr.base, 'main')
  assert.equal(pr.head, branch)
  assert.match(pr.body, /Discussion only/)
  assert.doesNotMatch(JSON.stringify(writes), /fixture/)
})

test('fork, wrong branch, wrong id, missing approval/token or forged result never reach the API', async () => {
  let calls = 0
  const fetcher = async () => { calls++ }
  for (const patch of [{ GITHUB_REPOSITORY: 'Other/Fork' }, { GITHUB_EVENT_NAME: 'pull_request' }, { GITHUB_REF: 'refs/heads/test' },
    { DEFAULT_BRANCH: 'old' }, { WATCH_ID: '' }, { WATCH_TOKEN: '' }, { DRAFT_REQUESTED: 'false' }, { GITHUB_SHA: '../main' }]) {
    await assert.rejects(openDraft(observation, entry, { ...env, ...patch }, fetcher))
  }
  await assert.rejects(openDraft({ ...observation, commands: [] }, entry, env, fetcher))
  assert.equal(calls, 0)
})

test('no write for open PR, committed observation, occupied branch, stale base or link', async () => {
  const recorded = { ...blob(file), sha: createHash('sha1').update(`blob ${Buffer.byteLength(content)}\0${content}`).digest('hex') }
  for (const options of [{ pulls: [{ number: 4 }] }, { tree: [recorded] }]) {
    const { run, writes } = directory(options)
    assert.match(await run(), /skipped/)
    assert.deepEqual(writes, [])
  }
  for (const options of [{ ref: true }, { base: sha('e') }, { tree: [blob('observations', '120000')] }, { tree: [blob(file, '120000')] }]) {
    const { run, writes } = directory(options)
    await assert.rejects(run())
    assert.deepEqual(writes, [])
  }
})

test('a concurrent default-branch move stops before opening a stale draft; no force push or cleanup of unknown refs', async () => {
  const { run, writes } = directory({ moved: true })
  await assert.rejects(run(), /Base changed/)
  assert.deepEqual(writes.map(([path]) => path), ['git/trees', 'git/commits', 'git/refs'])
})
