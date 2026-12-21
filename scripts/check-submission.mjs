import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildCatalog, checkUpdates, parseIndex, readText, renderIndex } from '../lib/directory.js'
import { parseCurated } from '../lib/curated-schema.js'
import { buildCurated } from '../lib/curated-directory.js'
import { validateObservation } from '../lib/upstream-watch.js'

if (process.argv.length !== 3) throw new Error('Usage: node scripts/check-submission.mjs <PR merge checkout>')
const base = fileURLToPath(new URL('../', import.meta.url))
const proposed = resolve(process.argv[2])
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', timeout: 10_000 })
const sha = git(base, 'rev-parse', 'HEAD').trim()
if (git(proposed, 'rev-parse', 'HEAD^1').trim() !== sha) throw new Error('PR base changed; refresh the merge and retry')

// NUL framing preserves unusual filenames. Check the entire tree (no path filter)
// and the Git mode: neither an executable nor a symlink is a recipe submission.
const changes = git(proposed, 'diff-tree', '--no-commit-id', '--no-renames', '--ignore-submodules=none',
  '--raw', '-r', '-z', sha, 'HEAD', '--').split('\0')
const [record, path] = changes
const match = /^(recipes|observations)\/([a-z0-9-]{1,64}\/[a-z0-9-]{1,64})\.json$/.exec(path)
if (changes.length !== 3 || !/^:(?:000000|100644) 100644 [0-9a-f]+ [0-9a-f]+ [AM]$/.test(record) || !match) {
  throw new Error('Add or update one regular recipes/<owner>/<slug>.json or observations/<owner>/<slug>.json only; do not commit indexes or other files')
}

// Observations are never imported into a catalog. A contributor cannot
// change a badge, pin, adapter or claim even by submitting a valid report.
function observation(id) {
  const entry = parseCurated(readText(join(base, 'index-v3.json'))).entries.find(row => row.id === id)
  const current = buildCurated(join(base, 'curated')).entries.find(row => row.id === id)
  if (!entry || entry.retired || JSON.stringify(entry) !== JSON.stringify(current)) throw new Error('Unknown or outdated observation target')
  const ref = `HEAD:${path}`
  const size = Number(git(proposed, 'cat-file', '-s', ref))
  if (!Number.isInteger(size) || size < 1 || size > 4096) throw new Error('Observation must be at most 4 KiB')
  const text = git(proposed, 'cat-file', 'blob', ref)
  const normalized = validateObservation(JSON.parse(text), entry)
  if (text !== JSON.stringify(normalized, null, 2) + '\n') throw new Error('Expected canonical observation JSON')
  console.log(`${path}: ${normalized.risk} risk; unverified metadata only, no approval or publication`)
}

if (match[1] === 'observations') observation(match[2])
else recipe()

// A merged recipe can be newer than the published index. Protect both baselines.
function recipe() {
  const current = buildCatalog(join(base, 'recipes'))
  const candidate = buildCatalog(join(proposed, 'recipes'))
  checkUpdates(parseIndex(readText(join(base, 'index.json'))), candidate)
  checkUpdates(current, candidate)
  const output = renderIndex(candidate)
  if (output === renderIndex(current)) throw new Error('No recipe change; submit a new recipe or increase its version')
  if (renderIndex(parseIndex(output)) !== output) throw new Error('Candidate index failed round-trip validation')
  console.log(`${path}: verified ${candidate.recipes.length} recipes, ${Buffer.byteLength(output)} bytes; no publication`)
}
