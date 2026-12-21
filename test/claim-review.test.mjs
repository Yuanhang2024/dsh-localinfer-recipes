import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { ClaimReviewError, reviewClaim } from '../lib/claim-review.js'
import { validateCurated } from '../lib/curated-schema.js'

// Synthetic observations only. Even consistent forged observations never grant authority.
const row = {
  id: 'example/engine', version: '1.0.0', title: 'Example', source: 'indexed', maintainer: 'Directory',
  level: 3, checkedAt: '2026-12-01', upstream: {
    repo: 'ExampleOrg/Engine', author: 'ExampleOrg', commit: 'a'.repeat(40), license: 'NOASSERTION',
  },
  runtime: { engine: 'other' }, weights: [], hardware: { platform: 'cpu', nodes: 1 }, adapter: 'none', evidence: 'metadata',
}
const catalog = validateCurated({ formatVersion: 3, entries: [row] })
const facts = {
  action: 'claim', id: row.id, version: row.version,
  issue: { number: 123, state: 'open', html_url: 'https://github.com/Yuanhang2024/dsh-localinfer-recipes/issues/123',
    user: { type: 'User', login: 'ExampleDelegate', id: 1001 } },
  repository: { id: 2001, full_name: row.upstream.repo, owner: { type: 'Organization', login: 'ExampleOrg', id: 1002 } },
}
const personal = { ...facts,
  issue: { ...facts.issue, user: { type: 'User', login: 'exampleorg', id: 1002 } },
  repository: { ...facts.repository, owner: { ...facts.repository.owner, type: 'User' } },
}
const head = 'b'.repeat(40)
const proof = {
  head, url: `https://github.com/ExampleOrg/Engine/blob/${head}/.github/localinfer-market.txt`,
  statement: `LocalInfer Market v3 | claim | example/engine@1.0.0 | ExampleOrg/Engine#2001@${row.upstream.commit} | ` +
    `Organization ExampleOrg#1002 | User ExampleDelegate#1001 | ${facts.issue.html_url}`,
}
const prepare = (input, base = catalog) => reviewClaim(base, 'prepare', JSON.stringify(input))
const check = input => reviewClaim(catalog, 'check', JSON.stringify(input))

test('even matching organization proof only requests manual review; the directory is untouched', () => {
  const before = structuredClone(catalog)
  assert.deepEqual(prepare(facts), { status: 'PROOF_NEEDED', authorized: false, statement: proof.statement })
  const result = check({ ...facts, proof })
  assert.equal(result.status, 'MANUAL_REVIEW_REQUIRED')
  assert.equal(result.authorized, false)
  assert.match(result.next, /organization delegation/)
  assert.deepEqual(catalog, before)
})

test('personal owner must match by both login and numeric ID, for every action', () => {
  for (const action of ['claim', 'correct', 'withdraw']) {
    const request = { ...personal, action }
    const { statement } = prepare(request)
    const result = check({ ...request, proof: { head, url: `https://github.com/ExampleOrg/Engine/blob/${head}/README.md`, statement } })
    assert.equal(result.authorized, false)
    assert.equal(result.action, action)
    assert.match(result.next, /personal ownership/)
    for (const override of [{ id: 888 }, { login: 'Impostor' }, { type: 'Bot' }]) {
      const issue = { ...personal.issue, user: { ...personal.issue.user, ...override } }
      assert.throws(() => prepare({ ...request, issue }), ClaimReviewError)
    }
  }
})

test('reject self-attested identity, organization impersonation, foreign issues and stale listings', () => {
  const { issue, repository } = facts
  for (const override of [
    { body: proof.statement }, { user: repository.owner }, { user: { ...issue.user, type: 'Bot' } },
    { user: { ...issue.user, login: 'exampleorg' } }, { user: { ...issue.user, id: repository.owner.id } },
    { user: { ...issue.user, login: 'Ex\u0430mple' } }, { user: { ...issue.user, id: '1001' } },
    { state: 'closed' }, { html_url: issue.html_url.replace('/issues/', '/pull/') },
    { html_url: issue.html_url.replace('github.com', 'github.com.invalid') }, { number: 124 },
    { number: 0 }, { number: Number.MAX_SAFE_INTEGER + 1 }, { pull_request: {} },
  ]) assert.throws(() => prepare({ ...facts, issue: { ...issue, ...override } }), ClaimReviewError)
  for (const override of [
    { id: 'another/id' }, { version: '1.0.1' }, { action: 'publish' }, { verified: 'yes' },
    { repository: { ...repository, full_name: 'Fork/Engine' } },
    { repository: { ...repository, owner: { ...repository.owner, login: 'Another' } } },
  ]) assert.throws(() => prepare({ ...facts, ...override }), ClaimReviewError)
  const claimed = { ...row, source: 'author', maintainer: row.upstream.author, claim: 123 }
  for (const input of [claimed, { ...row, retired: true }]) {
    const base = validateCurated({ formatVersion: 3, entries: [input] })
    assert.throws(() => prepare(facts, base), ClaimReviewError)
    assert.throws(() => prepare({ ...facts, action: 'withdraw' }, base), ClaimReviewError)
  }
  const newIssue = { ...issue, number: 124, html_url: issue.html_url.replace('123', '124') }
  const base = validateCurated({ formatVersion: 3, entries: [claimed] })
  assert.equal(prepare({ ...facts, action: 'withdraw', issue: newIssue }, base).status, 'PROOF_NEEDED')
})

test('do not accept form text, foreign branches or replay across actions and repository IDs', () => {
  for (const input of [facts, { ...facts, proof: proof.statement }, { ...facts, action: 'withdraw', proof },
    { ...facts, repository: { ...facts.repository, id: 2002 }, proof },
    { ...facts, proof: { ...proof, statement: `${proof.statement} (approved)` } },
    { ...facts, proof: { ...proof, head: 'main' } }, { ...facts, proof: { ...proof, head: 'c'.repeat(40) } },
    { ...facts, proof: { ...proof, head: row.upstream.commit, url: proof.url.replace(head, row.upstream.commit) } },
    ...[facts.issue.html_url, `${proof.url}?raw=true`, proof.url.replace('ExampleOrg/', 'Fork/'),
      proof.url.replace(head, 'main')].map(url => ({ ...facts, proof: { ...proof, url } })),
  ]) assert.throws(() => check(input), ClaimReviewError)
})

test('reject ambiguous JSON without echoing the submitted text', () => {
  const text = JSON.stringify(facts)
  for (const input of ['untrusted-canary', ' '.repeat(8193), `\ufeff${text}`,
    text.replace('"action":', '"acti\\u006fn":"withdraw","action":'),
    text.replace('1001', '1001.00000000000001'), text.replace('1001', '1001e0'),
    text.replace('"claim"', '"untrusted-canary"'), text.replace('"claim"', '"claim","__proto__":{}'),
  ]) assert.throws(() => reviewClaim(catalog, 'prepare', input), error =>
    error instanceof ClaimReviewError && !/untrusted-canary/.test(error.message))
})

test('CLI checks a local release with no filesystem write permission or repository credentials', t => {
  const parent = realpathSync(tmpdir()), root = mkdtempSync(join(parent, 'localinfer-claim-'))
  t.after(() => {
    assert.equal(realpathSync(root), root)
    assert.equal(dirname(root), parent)
    assert.match(basename(root), /^localinfer-claim-[a-zA-Z0-9]{6}$/)
    rmSync(root, { recursive: true })
  })
  for (const path of ['package.json', 'lib/recipe-schema.js', 'lib/directory.js', 'lib/curated-schema.js',
    'lib/claim-review.js', 'scripts/review-claim.mjs']) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    copyFileSync(new URL(`../${path}`, import.meta.url), join(root, path))
  }
  writeFileSync(join(root, 'index-v3.json'), JSON.stringify(catalog))
  const permission = process.allowedNodeEnvironmentFlags.has('--permission') ? '--permission' : '--experimental-permission'
  function run(phase, input) {
    const result = spawnSync(process.execPath, [permission, `--allow-fs-read=${root}`, 'scripts/review-claim.mjs', phase], {
      cwd: root, input, timeout: 5000, encoding: 'utf8', env: { HOME: root, TMPDIR: root, PATH: process.env.PATH },
    })
    assert.ifError(result.error)
    return result
  }
  const docs = readFileSync(new URL('../CLAIMS.md', import.meta.url), 'utf8')
  const example = docs.match(/```json\s+([\s\S]*?)```/)[1]
  const first = run('prepare', example)
  assert.equal(first.status, 0, first.stderr)
  assert.deepEqual(JSON.parse(first.stdout), prepare(facts))
  const result = run('check', JSON.stringify({ ...facts, proof }))
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout), check({ ...facts, proof }))
  for (const input of [JSON.stringify(facts), Buffer.from([0xff]), 'untrusted-canary'.repeat(600)]) {
    const rejected = run('check', input)
    assert.equal(rejected.status, 1)
    assert.equal(rejected.stdout, '')
    assert.doesNotMatch(rejected.stderr, /untrusted-canary/)
  }
})
