import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync, linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { buildCatalog, checkUpdates, parseIndex, readText, renderIndex } from '../lib/directory.js'
import { validateCatalog, validateRecipe } from '../lib/recipe-schema.js'

const demo = {
  id: 'demo/chat', version: '1.9.0', title: '问答 · Chat', backendId: 'llamacpp', format: 'gguf',
  presets: [{ id: 'small', title: 'Small', options: { parallel: 1, 'ctx-size': 4096 } }],
}
const encode = row => JSON.stringify(row)
const catalog = (...recipes) => validateCatalog({ formatVersion: 2, recipes })

function fixture(t) {
  const base = realpathSync(tmpdir())
  const root = mkdtempSync(join(base, 'localinfer-recipes-'))
  t.after(() => {
    assert.equal(realpathSync(root), root)
    assert.equal(dirname(root), base)
    assert.match(basename(root), /^localinfer-recipes-[a-zA-Z0-9]{6}$/)
    rmSync(root, { recursive: true })
  })
  const recipes = join(root, 'recipes')
  const file = join(recipes, 'demo/chat.json')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, encode(demo))
  return { root, recipes, file }
}

test('deterministic static output from one JSON per recipe across publishers', t => {
  const { recipes } = fixture(t)
  mkdirSync(join(recipes, 'alice'))
  const extra = { ...demo, id: 'alice/short', match: { architecture: 'qwen2' } }
  writeFileSync(join(recipes, 'alice/short.json'), encode(extra))
  const text = renderIndex(buildCatalog(recipes))
  assert.deepEqual(parseIndex(text), catalog(extra, demo))
  assert.equal(renderIndex(parseIndex(text)), text)
  assert.equal(text.endsWith('\n'), true)
})

test('reject catalog envelopes, non-matching IDs, duplicate fields, oversize input and invalid UTF-8', t => {
  const { recipes, file } = fixture(t)
  for (const value of [encode(catalog(demo)), encode({ ...demo, id: 'elsewhere/chat' }),
    encode(demo).replace('"title"', '"t\\u0069tle":"hidden","title"'),
    encode(demo) + ' '.repeat(16384), '{', Buffer.from([0xff, 0xfe, 0x7d]), '\ufeff' + encode(demo)]) {
    writeFileSync(file, value)
    assert.throws(() => buildCatalog(recipes), /recipes\/demo\/chat.json/)
  }
  writeFileSync(file, encode(demo))
  writeFileSync(join(recipes, 'demo/README.md'), 'not a recipe')
  assert.throws(() => buildCatalog(recipes), /slug/)
})

test('do not follow linked files or directories', t => {
  const { root, recipes, file } = fixture(t)
  linkSync(file, join(root, 'linked.json'))
  assert.throws(() => buildCatalog(recipes), /non-linked/)
  if (process.platform !== 'win32') {
    symlinkSync(recipes, join(root, 'redirect'))
    assert.throws(() => buildCatalog(join(root, 'redirect')), /directory/)
    assert.throws(() => buildCatalog(join(root, 'redirect/')), /directory/)
    symlinkSync(file, join(root, 'file.json'))
    assert.throws(() => readText(join(root, 'file.json')), /non-linked/)
  }
})

test('v2 data cannot supply runtime arguments, endpoints, credentials or mixed backends', () => {
  for (const patch of [{ sourceId: 'builtin' }, { command: 'anything' }, { env: {} }, { title: 'sk-private' },
    { backendId: 'basalt' }, { match: { revision: 'a'.repeat(40) } }, { match: { filename: '../x.gguf' } },
    { match: { url: 'https://example.invalid' } }, { version: 'v1.2.3' }, { presets: [] },
    ...[{ threads: 0 }, { parallel: 1.5 }, { 'ctx-size': '4096' }, { host: 1 }, { rpc: true }, { 'api-key': 'x' }]
      .map(options => ({ presets: [{ ...demo.presets[0], options }] }))]) {
    assert.throws(() => validateRecipe({ ...demo, ...patch }), { code: 'INVALID_RECIPE' })
  }
  assert.throws(() => catalog(demo, demo), { code: 'INVALID_RECIPE' })
  assert.throws(() => renderIndex({ text: '字'.repeat(180000) }), /byte limit/)
})

test('published IDs cannot disappear, downgrade or change without a numeric version bump', () => {
  const old = catalog(demo)
  checkUpdates(old, catalog({ ...demo, title: 'New', version: '1.10.0' }))
  checkUpdates(old, catalog({ ...demo, presets: [{ ...demo.presets[0], options: { 'ctx-size': 4096, parallel: 1 } }] }))
  for (const patch of [{ id: 'demo/new' }, { title: 'Changed' }, { version: '1.8.99' }]) {
    assert.throws(() => checkUpdates(old, catalog({ ...demo, ...patch })), /demo\/chat/)
  }
})

test('CLI detects stale output, builds from a PR baseline and refuses unrelated index edits', t => {
  const { root, file } = fixture(t)
  for (const path of ['package.json', 'lib/directory.js', 'lib/recipe-schema.js', 'scripts/build.mjs']) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    copyFileSync(new URL(`../${path}`, import.meta.url), join(root, path))
  }
  const run = (...args) => {
    const result = spawnSync(process.execPath, ['scripts/build.mjs', ...args], {
      cwd: root, timeout: 3000, encoding: 'utf8', env: { HOME: root, TMPDIR: root },
    })
    assert.ifError(result.error)
    return result
  }
  const index = join(root, 'index.json'), baseline = join(root, 'base.json')
  assert.match(run('--check').stderr, /Stale or missing/)
  assert.equal(run().status, 0)
  copyFileSync(index, baseline)
  writeFileSync(file, encode({ ...demo, version: '1.10.0' }))
  assert.match(run('--check').stderr, /Stale or missing/)
  assert.equal(run('--base', baseline).status, 0)
  assert.equal(run('--check').status, 0)
  assert.equal(parseIndex(readText(index)).recipes[0].version, '1.10.0')
  writeFileSync(index, encode(catalog({ ...demo, title: 'Unexpected' })))
  assert.match(run('--base', baseline).stderr, /Do not edit/)
})
