// Only consistency checks on a maintainer's transcription. A file cannot prove
// where its fields came from; even a perfect match NEVER grants authority.
const MARKET = 'https://github.com/Yuanhang2024/dsh-localinfer-recipes/issues/'
export const MAX_REVIEW_BYTES = 8192

export class ClaimReviewError extends Error {}

function requireField(ok, field) {
  if (!ok) throw new ClaimReviewError(`请核对 / Check: ${field}`)
}

function fields(value, keys, name) {
  requireField(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)), name)
}

function parse(text) {
  requireField(typeof text === 'string' && Buffer.byteLength(text) <= MAX_REVIEW_BYTES, 'JSON (≤ 8 KiB)')
  let value
  try { value = JSON.parse(text) } catch { throw new ClaimReviewError('无效 JSON / Invalid JSON') }
  // The only non-string leaves are positive integers. Don't let JSON.parse
  // silently round an ID or keep the last of two conflicting fields.
  const structure = json => json.replace(/"(?:[^"\\]|\\.)*"|\s/g, '')
  const raw = structure(text)
  requireField(/^[{}:,0-9]+$/.test(raw), 'integer IDs')
  requireField(raw === structure(JSON.stringify(value)), 'duplicate fields or imprecise numbers')
  return value
}

const positive = n => Number.isSafeInteger(n) && n > 0
const lower = value => value.toLowerCase()

function account(value, name) {
  fields(value, ['login', 'type', 'id'], name)
  requireField(typeof value.login === 'string' && value.login.length <= 39 && !/^sk-/i.test(value.login) &&
    /^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/.test(value.login) && positive(value.id), name)
}

// catalog must be the trusted, parseCurated-validated release, never PR data.
export function reviewClaim(catalog, phase, text) {
  requireField(phase === 'prepare' || phase === 'check', 'prepare | check')
  const facts = parse(text)
  const keys = ['action', 'id', 'version', 'issue', 'repository']
  if (phase === 'check') keys.push('proof')
  fields(facts, keys, 'review fields')
  const { action, id, version, issue, repository, proof } = facts
  requireField(['claim', 'correct', 'withdraw'].includes(action), 'action')
  const entry = catalog.entries.find(row => row.id === id)
  requireField(entry && !entry.retired && entry.version === version, 'active listing ID and current version')
  requireField(action !== 'claim' || entry.source !== 'author', 'already claimed')

  fields(issue, ['number', 'state', 'html_url', 'user'], 'issue')
  requireField(positive(issue.number) && issue.html_url === MARKET + issue.number && issue.state === 'open',
    'open market issue (not a pull request)')
  requireField(!catalog.entries.some(row => row.claim === issue.number), 'issue already used')
  const actor = issue.user
  account(actor, 'issue.user')
  requireField(actor.type === 'User', 'personal GitHub account')

  fields(repository, ['full_name', 'id', 'owner'], 'repository')
  const { repo, author, commit } = entry.upstream
  const owner = repository.owner
  account(owner, 'repository.owner')
  requireField(positive(repository.id) && repository.full_name === repo &&
    lower(owner.login) === lower(repo.split('/')[0]) && lower(owner.login) === lower(author), 'upstream identity')
  if (owner.type === 'User') {
    requireField(actor.id === owner.id && lower(actor.login) === lower(owner.login), 'personal owner login and ID')
  } else {
    requireField(owner.type === 'Organization' && actor.id !== owner.id && lower(actor.login) !== lower(owner.login),
      'organization and distinct human representative')
  }

  const statement = ['LocalInfer Market v3', action, `${id}@${version}`, `${repo}#${repository.id}@${commit}`,
    `${owner.type} ${owner.login}#${owner.id}`, `User ${actor.login}#${actor.id}`, issue.html_url].join(' | ')
  if (phase === 'prepare') return { status: 'PROOF_NEEDED', authorized: false, statement }

  fields(proof, ['head', 'url', 'statement'], 'proof')
  requireField(typeof proof.head === 'string' && /^[0-9a-f]{40}$/.test(proof.head) &&
    !/^0+$/.test(proof.head) && proof.head !== commit &&
    ['README.md', '.github/localinfer-market.txt'].some(path =>
      proof.url === `https://github.com/${repo}/blob/${proof.head}/${path}`), 'default-branch permalink')
  requireField(proof.statement === statement, 'upstream statement')
  return {
    status: 'MANUAL_REVIEW_REQUIRED', authorized: false, action, id, version, issue: issue.number,
    next: owner.type === 'Organization' ? '核实组织授权 / Verify organization delegation (CLAIMS.md)'
      : '核实个人所有权 / Verify personal ownership (CLAIMS.md)',
  }
}
