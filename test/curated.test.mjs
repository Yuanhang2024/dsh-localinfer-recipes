import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync, linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { buildCurated, readCuratedText, renderCurated } from '../lib/curated-directory.js'
import {
  MAX_CURATED_BYTES, MAX_CURATED_ENTRIES, MAX_CURATED_ENTRY_BYTES, checkCuratedUpdates,
  compareCuratedVersions, parseCurated, parseCuratedEntry, validateCurated, validateEntry,
} from '../lib/curated-schema.js'

// Independent of published rows, network access, plugins and user configuration.
const sample = {
  id: 'demo/chat', version: '1.9.0', title: 'Example 1.2 (Chat)', source: 'curated',
  maintainer: 'Publisher', level: 4, checkedAt: '2024-02-29',
  upstream: { repo: 'Team/Project', author: 'Team', commit: 'a'.repeat(40), tag: 'v1.2.3',
    license: 'Apache-2.0', licenseFile: 'LICENSE', noticeFile: 'NOTICE' },
  runtime: { engine: 'tensorfold', commit: 'b'.repeat(40) },
  weights: [{ repo: 'Example/Chat-2.9bpw', revision: 'c'.repeat(40), format: 'EXL3' }],
  hardware: { platform: 'dgx-spark', nodes: 2, tp: 2 }, adapter: 'mia-tensorfold-tp2', evidence: 'metadata',
}
const minimal = {
  ...sample, id: 'demo-other/base', source: 'indexed', level: 3, adapter: 'none',
  upstream: { repo: 'Other/Model', author: 'other', commit: 'd'.repeat(40), license: 'NOASSERTION' },
  runtime: { engine: 'other' }, hardware: { platform: 'cpu', nodes: 1 }, weights: [],
}
const catalog = (...entries) => ({ formatVersion: 3, entries })
const json = JSON.stringify
const reverse = obj => Object.fromEntries(Object.entries(obj).reverse())

test('normalize and deep-copy JSON in schema order; sort by full ID, not locale or traversal order', () => {
  const raw = catalog(reverse(sample), minimal)
  const result = validateCurated(raw)
  assert.deepEqual(result, catalog(minimal, sample))
  assert.equal(json(result), json(catalog(minimal, sample)))
  assert.equal(raw.entries[0].id, sample.id)
  result.entries[1].weights[0].format = 'other'
  result.entries[1].runtime.engine = 'other'
  result.entries[1].upstream.tag = 'v2.0.0'
  result.entries[1].hardware.tp = 1
  assert.deepEqual(validateCurated(raw), catalog(minimal, sample))
  const canonical = renderCurated(raw)
  assert.equal(canonical, json(catalog(minimal, sample), null, 2) + '\n')
  assert.equal(renderCurated(parseCurated(canonical)), canonical)
})

test('closed data-only schema: no code, extensions, coercion, sparse arrays, hidden fields or getters', () => {
  let invoked = false
  const get = () => { invoked = true; return sample.title }
  const getter = Object.defineProperty({ ...sample }, 'title', { get })
  const hidden = Object.defineProperty({ ...sample }, 'secret', { value: 'x' })
  const indexed = Object.defineProperty([], 0, { get, enumerable: true })
  for (const value of [null, Object.create(sample), getter, hidden, { ...sample, [Symbol()]: 1 }]) {
    assert.throws(() => validateEntry(value), { code: 'INVALID_CURATED' })
  }
  for (const patch of [{ command: 'run' }, { env: {} }, { arguments: [] }, { endpoint: 'example' },
    { toJSON: get }, { claim: undefined }, { hardware: { ...sample.hardware, devices: [] } },
    { runtime: { ...sample.runtime, path: '/runtime' } }, { upstream: { ...sample.upstream, url: 'example' } },
    { weights: [{ ...sample.weights[0], filename: 'data' }] }, { weights: indexed }, { weights: new Array(2) },
    { weights: Object.assign([], { extra: 1 }) }, { title: { toString: get } }]) {
    assert.throws(() => validateEntry({ ...sample, ...patch }), { code: 'INVALID_CURATED' })
  }
  assert.equal(invoked, false)
  assert.throws(() => parseCuratedEntry(json(sample).replace('{', '{"__proto__":{},')), /entry/)
  assert.throws(() => validateCurated({ ...catalog(sample), options: {} }), /catalog/)
})

test('reject out-of-range labels, invalid identities, credentials, routes, paths, licenses and non-pins', () => {
  const invalid = {
    id: ['demo', '/slug', 'demo/../x', 'demo/chat/json', 'UPPER/chat', 'a--b/c', 'con/chat', 'a/prototype',
      'a/-x', `a/${'b'.repeat(65)}`],
    title: ['', ' Leading', 'Trailing ', 'a'.repeat(101), 'x --port', 'one\ntwo', 'sk-private', 'x\u202e', 'https://example.invalid'],
    version: ['1.0', 'v1.0.0', '01.0.0', '1.0.0-rc', '1000000.1.0', 1],
    checkedAt: ['2023-02-29', '2024-00-01', '2025-01-32', '2026-1-1', '2025-02-01T00:00:00Z'],
    maintainer: ['-owner', 'ab--cd', 'user/name', 'a'.repeat(40)], source: ['verified'], evidence: ['tested'],
    level: [0, 3, 5, '4', 3.5], retired: [true, false, 1], adapter: ['plugin', 'run.js'],
  }
  for (const [key, values] of Object.entries(invalid)) for (const value of values) {
    assert.throws(() => validateEntry({ ...sample, [key]: value }), { code: 'INVALID_CURATED' })
  }
  for (const patch of [{ repo: 'Team/a.git' }, { repo: 'Team/../a' }, { repo: 'Team/%2F' }, { repo: 'Team/a?b' },
    { repo: `Team/${'x'.repeat(101)}` }, { author: 'Other' }, { author: 'orgs', repo: 'orgs/Owner' },
    { commit: 'HEAD' }, { commit: '0'.repeat(40) }, { commit: 'A'.repeat(40) }, { tag: 'v1.2.3/../../' }, { license: 'Unknown' },
    { licenseFile: '../LICENSE' }, { noticeFile: 'NOTICE.html' }]) {
    assert.throws(() => validateEntry({ ...sample, upstream: { ...sample.upstream, ...patch } }))
  }
  for (const patch of [{ repo: 'datasets/Model' }, { repo: 'Owner/Model/tree/main' }, { repo: 'x/y.git' },
    { repo: `a/${'b'.repeat(97)}` }, { revision: 'main' }, { format: 'zip' }]) {
    assert.throws(() => validateEntry({ ...minimal, weights: [{ ...sample.weights[0], ...patch }] }))
  }
  assert.throws(() => validateEntry({ ...minimal, upstream: { ...minimal.upstream, license: 'MIT' } }), /licenseFile/)
})

test('author attestations require an issue and matching owner; native aliases require full pins and topology', () => {
  const claimed = { ...sample, source: 'author', maintainer: 'team', claim: 42 }
  assert.deepEqual(validateEntry(claimed), claimed)
  assert.throws(() => validateEntry({ ...claimed, retired: true, adapter: 'none' }), /retired/)
  for (const patch of [{ source: 'author' }, { claim: 1 }, { ...claimed, maintainer: 'outsider' },
    ...[0, -1, '42', 1.5, Number.MAX_SAFE_INTEGER + 1].map(claim => ({ ...claimed, claim })),
    { source: 'community' }, { source: 'indexed' }, { upstream: minimal.upstream }, { runtime: { engine: 'tensorfold' } },
    { runtime: { ...sample.runtime, engine: 'other' } }, { hardware: { ...sample.hardware, tp: 1 } },
    { hardware: { ...sample.hardware, nodes: 3 } }, { weights: [] }, { weights: [{ repo: 'Team/X', format: 'EXL3' }] },
    { weights: [{ ...sample.weights[0], format: 'GGUF' }] }]) {
    assert.throws(() => validateEntry({ ...sample, ...patch }))
  }
  for (const nodes of [0, 1, 2.5, 17, '2']) {
    assert.throws(() => validateEntry({ ...sample, adapter: 'none', hardware: { ...sample.hardware, nodes } }))
  }
  const max = { ...minimal, level: 4, hardware: { platform: 'cuda', nodes: 16, tp: 64 },
    weights: ['a', 'b', 'c', 'd'].map(repo => ({ repo: `Models/${repo}`, format: 'other' })) }
  assert.deepEqual(validateEntry(max), max)
  assert.throws(() => validateEntry({ ...max, hardware: { ...max.hardware, tp: 65 } }))
  assert.throws(() => validateEntry({ ...max, weights: [...max.weights, sample.weights[0]] }))
  assert.throws(() => validateEntry({ ...minimal, weights: [sample.weights[0], sample.weights[0]] }))
})

test('a claim issue cannot serve two records or transfer to a different project in an update', () => {
  const first = { ...sample, maintainer: 'Team', source: 'author', claim: 42 }
  const other = { ...minimal, maintainer: 'Other', source: 'author', claim: 42 }
  const withdrawn = { ...sample, version: '1.10.0', retired: true, adapter: 'none' }
  assert.throws(() => parseCurated(json(catalog(first, other))), /duplicate claim/)
  assert.throws(() => checkCuratedUpdates(catalog(first), catalog(withdrawn, other)), /transferred claim/)
  checkCuratedUpdates(catalog(first), catalog(first, { ...other, claim: 43 }))
  checkCuratedUpdates(catalog(first), catalog(withdrawn, { ...other, claim: 43 }))
})

test('wire limits apply before normalization; reject duplicate keys even through escapes and nested objects', () => {
  const text = json(catalog(sample))
  for (const input of [text.replace('{', '{"formatVersion":3,'), text.replace('"id":', '"\\u0069d":"x:y","id":'),
    text.replace('"commit":', '"commit":"a\\\":b","commit":'), text.replace('"repo":', '"repo":{},"repo":')]) {
    assert.throws(() => parseCurated(input), /duplicate JSON field/)
  }
  assert.throws(() => parseCurated(text.replace('"nodes":2', '"nodes":2.0000000000000001')), /integer/)
  assert.throws(() => parseCurated(text.replace('"level":4', '"level":4e0')), /integer/)
  assert.throws(() => parseCurated('\ufeff' + text))
  assert.throws(() => parseCurated(Buffer.from(text)))
  assert.throws(() => parseCurated(text.padEnd(MAX_CURATED_BYTES + 1)), /bytes/)
  assert.throws(() => parseCuratedEntry(json(sample).padEnd(MAX_CURATED_ENTRY_BYTES + 1)), /bytes/)
  assert.deepEqual(parseCurated(text.padEnd(MAX_CURATED_BYTES)), catalog(sample))
  const entries = Array.from({ length: MAX_CURATED_ENTRIES }, (_, i) => ({ ...minimal, id: `owner/item-${i}`,
    upstream: { ...minimal.upstream, repo: `Other/Model-${i}` } }))
  assert.equal(validateCurated(catalog(...entries)).entries.length, 128)
  assert.throws(() => validateCurated(catalog(...entries, sample)))
  assert.throws(() => validateCurated(catalog()))
  assert.throws(() => validateCurated({ formatVersion: 2, entries: [sample] }))
})

test('one project per ID forever: reject swaps, deletions, rewrites, rollbacks and resurrection after withdrawal', () => {
  const old = catalog(sample, minimal)
  const newer = { ...sample, version: '1.10.0', title: 'Updated' }
  assert.equal(compareCuratedVersions('1.10.0', '1.9.99'), 1)
  assert.equal(compareCuratedVersions('2.0.1', '2.0.1'), 0)
  assert.equal(compareCuratedVersions('1.8.0', '1.10.0'), -1)
  checkCuratedUpdates(old, catalog(minimal, reverse({ ...sample, upstream: reverse(sample.upstream) })))
  checkCuratedUpdates(old, catalog(newer, minimal))
  for (const next of [catalog(sample), catalog(minimal, { ...newer, id: 'demo/renamed' }),
    catalog(minimal, { ...sample, title: 'Rewrite' }), catalog(minimal, { ...newer, version: '1.8.99' }),
    catalog({ ...minimal, version: '2.0.0', id: sample.id }, { ...newer, id: minimal.id })]) {
    assert.throws(() => checkCuratedUpdates(old, next))
  }
  assert.throws(() => validateCurated(catalog(sample, { ...minimal, id: sample.id })), /duplicate id/)
  const retired = { ...newer, retired: true, adapter: 'none' }
  const claimed = { ...sample, source: 'author', claim: 42, maintainer: 'Team' }
  checkCuratedUpdates(catalog(claimed), catalog(retired))
  assert.throws(() => checkCuratedUpdates(catalog(retired), catalog({ ...newer, version: '2.0.0' })), /retired/)
  assert.throws(() => validateCurated(catalog(retired, { ...sample, id: 'other/new',
    upstream: { ...sample.upstream, repo: 'team/PROJECT' } })), /duplicate upstream.repo/)
})

function fixture(t) {
  const base = realpathSync(tmpdir())
  const root = mkdtempSync(join(base, 'localinfer-curated-'))
  t.after(() => {
    assert.equal(realpathSync(root), root)
    assert.equal(dirname(root), base)
    assert.match(basename(root), /^localinfer-curated-[a-zA-Z0-9]{6}$/)
    rmSync(root, { recursive: true })
  })
  const directory = join(root, 'curated'), file = join(directory, `${sample.id}.json`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, json(sample))
  return { root, directory, file }
}

test('only one valid UTF-8 entry matching each owner/slug path, sorted reproducibly', t => {
  const { directory, file } = fixture(t)
  mkdirSync(join(directory, 'demo-other'))
  writeFileSync(join(directory, `${minimal.id}.json`), json(reverse(minimal)))
  assert.equal(renderCurated(buildCurated(directory)), renderCurated(catalog(sample, minimal)))
  for (const invalid of [json(catalog(sample)), json(minimal), '{', '\ufeff' + json(sample), Buffer.from([0xff]),
    json(sample).replace('{', '{"title":"Other",'), json(sample).padEnd(MAX_CURATED_ENTRY_BYTES + 1)]) {
    writeFileSync(file, invalid)
    assert.throws(() => buildCurated(directory), /curated\/demo\/chat\.json/)
  }
  writeFileSync(file, json(sample))
  writeFileSync(join(directory, 'demo/README.md'), 'not data')
  assert.throws(() => buildCurated(directory), /slug/)
})

test('reject hard links, directory redirects (including ancestors), and linked entries', t => {
  const { root, directory, file } = fixture(t)
  linkSync(file, join(root, 'duplicate'))
  assert.throws(() => buildCurated(directory), /non-linked/)
  if (process.platform === 'win32') return
  symlinkSync(directory, join(root, 'redirect'))
  assert.throws(() => buildCurated(join(root, 'redirect/')), /directory/)
  assert.throws(() => readCuratedText(join(root, 'redirect/demo/chat.json')), /directory/)
  const other = fixture(t)
  symlinkSync(other.file, join(other.directory, 'demo/second.json'))
  assert.throws(() => buildCurated(other.directory), /non-linked/)
  symlinkSync(dirname(other.file), join(other.directory, 'alias'))
  assert.throws(() => buildCurated(other.directory), /directory/)
})

function cli(t) {
  const { root, file } = fixture(t)
  writeFileSync(join(root, 'package.json'), '{"type":"module"}')
  for (const name of ['lib/curated-directory.js', 'lib/curated-schema.js', 'scripts/build-curated.mjs']) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    copyFileSync(new URL(`../${name}`, import.meta.url), join(root, name))
  }
  const run = (...args) => {
    const result = spawnSync(process.execPath, ['scripts/build-curated.mjs', ...args], {
      cwd: root, timeout: 5000, encoding: 'utf8', env: { HOME: root, TMPDIR: root },
    })
    assert.ifError(result.error)
    return result
  }
  return { run, root, file, index: join(root, 'index-v3.json') }
}

test('offline CLI: stale check, deterministic rebuild, trusted base and no v2 writes', t => {
  const { run, root, file, index } = cli(t)
  const base = join(root, 'base.json'), v2 = join(root, 'index.json')
  writeFileSync(v2, 'untouched')
  assert.match(run('--other').stderr, /Usage/)
  assert.match(run('--check').stderr, /Stale or missing/)
  assert.equal(run().status, 0)
  copyFileSync(index, base)
  writeFileSync(file, json({ ...sample, version: '1.10.0' }))
  assert.match(run('--check').stderr, /Stale or missing/)
  assert.equal(readCuratedText(index), readCuratedText(base))
  assert.equal(run('--base', base).status, 0)
  assert.equal(run('--check').status, 0)
  assert.equal(parseCurated(readCuratedText(index)).entries[0].version, '1.10.0')
  writeFileSync(file, json({ ...sample, version: '1.8.0' }))
  assert.match(run('--base', base).stderr, /bump version/)
  writeFileSync(file, json({ ...sample, version: '1.10.0' }))
  writeFileSync(index, json(catalog({ ...sample, title: 'Unexpected' })))
  assert.match(run('--base', base).stderr, /Do not edit/)
  assert.equal(readCuratedText(v2), 'untouched')
})

test('CLI does not write through hard-linked or dangling index paths', t => {
  const { run, root, index } = cli(t)
  const target = join(root, 'target')
  writeFileSync(target, json(catalog(sample)))
  linkSync(target, index)
  assert.match(run().stderr, /non-linked/)
  if (process.platform === 'win32') return
  const other = cli(t)
  symlinkSync(join(other.root, 'unused'), other.index)
  assert.match(other.run().stderr, /non-linked/)
})
