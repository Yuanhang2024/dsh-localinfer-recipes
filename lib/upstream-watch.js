import { createHash } from 'node:crypto'
import { validateEntry } from './curated-schema.js'

const directory = 'Yuanhang2024/dsh-localinfer-recipes'
const licenses = ['Apache-2.0', 'MIT', 'AGPL-3.0', 'AGPL-3.0-only', 'AGPL-3.0-or-later', 'NOASSERTION', 'OTHER']
const maxBytes = 2 * 1024 * 1024, maxTree = 10000
const categories = ['license', 'execution', 'other', 'docs']

// Only local, fixed messages can appear in the Actions summary.
export class WatchError extends Error {}

function check(ok, reason) {
  if (!ok) throw new WatchError(reason)
}

function sha(value) {
  check(typeof value === 'string' && /^[a-f0-9]{40}$/.test(value) && !/^0+$/.test(value), 'Invalid Git object id')
  return value
}

function active(entry) {
  const row = validateEntry(entry)
  check(!row.retired, 'Retired entry')
  return row
}

function riskFor(upstream, license, changes) {
  if (license !== upstream.license || !['MIT', 'Apache-2.0'].includes(license) || changes.license) return 'license'
  if (changes.execution) return 'execution'
  return changes.other || !changes.docs ? 'review' : 'docs'
}

function fields(value, keys) {
  check(value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
    Reflect.ownKeys(value).length === keys.length && keys.every(key => {
      const data = Object.getOwnPropertyDescriptor(value, key)
      return data?.enumerable && Object.hasOwn(data, 'value')
    }), 'Invalid observation fields')
}

// Validate against a row from the trusted base, never an entry in the PR. This
// verifies shape and consistency, not that the proposed counts are truthful.
export function validateObservation(value, entry) {
  const { id, version, upstream } = active(entry)
  fields(value, ['formatVersion', 'id', 'version', 'repo', 'from', 'to', 'license', 'changes', 'risk'])
  check(value.formatVersion === 1 && value.id === id && value.version === version && value.repo === upstream.repo &&
    value.from === upstream.commit && sha(value.to) !== value.from && licenses.includes(value.license), 'Invalid observation baseline or target')
  fields(value.changes, categories)
  const changes = {}
  for (const key of categories) {
    const count = value.changes[key]
    check(Number.isSafeInteger(count) && count >= 0 && !Object.is(count, -0) && count <= 2 * maxTree, 'Invalid change count')
    changes[key] = count
  }
  check(Object.values(changes).reduce((sum, count) => sum + count) <= 2 * maxTree, 'Too many changes')
  const risk = riskFor(upstream, value.license, changes)
  check(value.risk === risk, 'Invalid risk classification')
  return { formatVersion: 1, id, version, repo: upstream.repo, from: upstream.commit, to: value.to, license: value.license, changes, risk }
}

// Only literal API endpoints built below. Never follow redirects, pagination
// links, download URLs or error text. No credential is used to query upstream.
function api(fetcher, repo, token) {
  check(!token || repo === directory, 'Invalid write destination')
  return async (path, body, allowMissing = false) => {
    const headers = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' }
    if (token) headers.authorization = `Bearer ${token}`
    if (body) headers['content-type'] = 'application/json'
    const response = await fetcher(`https://api.github.com/repos/${repo}${path ? '/' + path : ''}`, {
      headers, redirect: 'error', signal: AbortSignal.timeout(10000),
      method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined,
    })
    if (allowMissing && response.status === 404) {
      await response.body?.cancel()
      return null
    }
    if (response.status !== (body ? 201 : 200)) {
      await response.body?.cancel()
      if ([403, 429].includes(response.status)) throw new WatchError('GitHub access or rate limit')
      throw new WatchError('GitHub request failed')
    }
    const chunks = []
    let size = 0
    for await (const chunk of response.body) {
      size += chunk.byteLength
      check(size <= maxBytes, 'GitHub response too large')
      chunks.push(chunk)
    }
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
    check(data && typeof data === 'object', 'Invalid GitHub response')
    return data
  }
}

// Git tree metadata only: no blob, patch, upstream script or license text.
async function tree(get, id) {
  const result = await get(`git/trees/${sha(id)}?recursive=1`)
  check(result.sha === id && result.truncated === false && Array.isArray(result.tree) && result.tree.length <= maxTree,
    'Incomplete or oversized tree')
  const files = new Map()
  for (const { path, mode, type, sha: object } of result.tree) {
    check(typeof path === 'string' && path.length <= 1024 && !/[\x00-\x1f\x7f\\]/.test(path) &&
      !path.split('/').some(part => !part || part === '.' || part === '..') && !files.has(path) &&
      typeof mode === 'string' && typeof type === 'string' &&
      ['040000:tree', '100644:blob', '100755:blob', '120000:blob', '160000:commit'].includes(`${mode}:${type}`), 'Invalid tree entry')
    files.set(path, { mode, sha: sha(object) })
  }
  return files
}

function category(path, before, after) {
  if (/(^|[\/._-])(licen[sc]es?|copying|copyright|notice|patents?|authors|credits|terms)([\/._-]|$)/i.test(path)) return 'license'
  const operational = /(^|\/)(\.github|\.env|scripts?|patch(?:es)?|dockerfile|makefile|cmakelists|requirements|setup|deploy|launch|config)([\/._-]|$)/i
  const executable = /\.(sh|bash|py|[cm]?[jt]sx?|ps1|bat|cmd|cu|cuh|c|cc|cpp|cxx|h|hpp|hxx|zig|zon|rs|go|so|dll|exe|toml|ya?ml|json|ini|lock|patch|diff|cmake)$/i
  if ([before, after].some(item => item && item.mode !== '100644') || operational.test(path) || executable.test(path)) return 'execution'
  return /^(readme|changelog|contributing|docs\/.+)\.(md|txt|rst)$/i.test(path) ? 'docs' : 'other'
}

export async function watchUpstream(entry, fetcher = fetch) {
  const { id, version, upstream } = active(entry)
  const { repo, commit: from } = upstream
  const get = api(fetcher, repo)
  const project = await get('')
  check(project.full_name?.toLowerCase() === repo.toLowerCase() && project.private === false &&
    project.archived === false && project.disabled === false, 'Upstream unavailable or moved')
  const spdx = project.license?.spdx_id
  let license = !spdx ? 'NOASSERTION' : licenses.includes(spdx) ? spdx : 'OTHER'
  const latest = await get('commits?per_page=1') // default branch, not a caller-supplied ref
  check(Array.isArray(latest) && latest.length === 1, 'Missing upstream HEAD')
  const to = sha(latest[0].sha)
  const changes = { license: 0, execution: 0, other: 0, docs: 0 }
  if (from === to) return { id, from, to, license, risk: riskFor(upstream, license, changes) === 'license' ? 'license' : 'current' }
  const pinned = await get(`git/commits/${sha(from)}`)
  check(pinned.sha === from, 'Unknown pinned revision')
  const before = await tree(get, pinned.tree.sha)
  const after = await tree(get, latest[0].commit.tree.sha)
  for (const path of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(path), next = after.get(path)
    if ((old?.mode === '040000' || !old) && (next?.mode === '040000' || !next)) continue
    if (old?.mode === next?.mode && old?.sha === next?.sha) continue
    changes[category(path, old, next)]++
  }
  // An existing executable bit on a regular Git blob does not mean NOTICE
  // disappeared. Changes to its contents or mode still count as legal changes.
  const regular = path => ['100644', '100755'].includes(after.get(path)?.mode)
  if ([upstream.licenseFile, upstream.noticeFile].some(path => path && !regular(path))) license = 'NOASSERTION'
  return validateObservation({ formatVersion: 1, id, version, repo, from, to, license, changes,
    risk: riskFor(upstream, license, changes) }, entry)
}

export function reviewSummary(row, entry) {
  const declared = entry?.upstream.license ?? row.license
  const license = declared === row.license ? row.license : `${declared} → ${row.license}`
  if (row.from === row.to) return `${row.risk === 'license' ? '🔴 Check license · ' : ''}${row.id}: unchanged (${license})`
  const warning = { license: '🔴 License', execution: '🔴 Execution', review: '🟠 Review', docs: '📄 Docs' }[row.risk]
  const counts = categories.map(key => `${key}: ${row.changes[key]}`).join(', ')
  return `${warning} · [${row.id}](https://github.com/${row.repo}/compare/${row.from}..${row.to}) · ` +
    `${row.from.slice(0, 12)} → ${row.to.slice(0, 12)} · ${license} · ${counts}`
}

// The privileged job revalidates one short record. Only the directory's own
// Git API is used here; upstream URLs are never requested with this token.
export async function openDraft(value, entry, env, fetcher = fetch) {
  const row = validateObservation(value, entry)
  check(env.GITHUB_ACTIONS === 'true' && env.GITHUB_EVENT_NAME === 'workflow_dispatch' && env.GITHUB_REPOSITORY === directory &&
    env.GITHUB_REF === 'refs/heads/main' && env.DEFAULT_BRANCH === 'main' && env.DRAFT_REQUESTED === 'true' &&
    env.WATCH_ID === row.id && env.WATCH_TOKEN, 'Draft not authorized')
  const base = sha(env.GITHUB_SHA), branch = `upstream/${row.id}`, path = `observations/${row.id}.json`
  const content = JSON.stringify(row, null, 2) + '\n'
  const request = api(fetcher, directory, env.WATCH_TOKEN)
  const pulls = await request(`pulls?state=open&head=${encodeURIComponent(`Yuanhang2024:${branch}`)}&per_page=1`)
  check(Array.isArray(pulls), 'Invalid PR response')
  if (pulls.length) return 'Existing draft or PR; skipped'
  const parent = await request(`git/commits/${base}`)
  check(parent.sha === base, 'Base commit mismatch')
  const files = await tree(request, parent.tree.sha)
  for (const dir of ['observations', path.slice(0, path.lastIndexOf('/'))]) {
    check(!files.has(dir) || files.get(dir).mode === '040000', 'Unsafe observation directory')
  }
  check(!files.has(path) || files.get(path).mode === '100644', 'Unsafe observation file')
  const blob = createHash('sha1').update(`blob ${Buffer.byteLength(content)}\0${content}`).digest('hex')
  if (files.get(path)?.sha === blob) return 'Observation already recorded; skipped'
  check(await request(`git/ref/heads/${branch}`, null, true) === null, 'Existing branch; review manually')
  check((await request('git/ref/heads/main')).object.sha === base, 'Base moved; rerun')
  // Create a single file on a fresh ref. Never force-push, update or delete an existing ref.
  const title = `Review ${row.id} at ${row.to.slice(0, 12)} (${row.risk})`
  const next = await request('git/trees', { base_tree: parent.tree.sha, tree: [{ path, mode: '100644', type: 'blob', content }] })
  const commit = await request('git/commits', { message: title, tree: sha(next.sha), parents: [base] })
  const ref = await request('git/refs', { ref: `refs/heads/${branch}`, sha: sha(commit.sha) })
  check(ref.object.sha === commit.sha && (await request(`git/ref/heads/${branch}`)).object.sha === commit.sha,
    'Branch changed; check manually')
  check((await request('git/ref/heads/main')).object.sha === base, 'Base changed; check branch manually')
  const pr = await request('pulls', { base: 'main', head: branch, title, draft: true,
    body: `${reviewSummary(row, entry)}\n\nDiscussion only. Not approved, tested or deployable. Verify history, license, NOTICE, runtime and weight pins independently. See UPDATES.md.` })
  check(pr.draft === true && pr.head.sha === commit.sha && Number.isSafeInteger(pr.number), 'Check the resulting PR manually')
  return `Draft PR #${pr.number}`
}
