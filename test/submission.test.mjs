import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { renderIndex } from '../lib/directory.js'

const demo = { id: 'demo/chat', version: '1.0.0', title: 'Chat', backendId: 'llamacpp', format: 'gguf',
  presets: [{ id: 'single', title: 'Chat', options: { parallel: 1 } }] }
const pending = { ...demo, version: '1.2.0' }
const file = 'recipes/demo/chat.json'

// Exercise the same two-checkout command used on PRs, without a remote repository.
function submission(t, changes, { executable = false, newerIndex = false } = {}) {
  const parent = realpathSync(tmpdir()), root = mkdtempSync(join(parent, 'localinfer-pr-'))
  t.after(() => {
    assert.equal(realpathSync(root), root)
    assert.equal(dirname(root), parent)
    assert.match(basename(root), /^localinfer-pr-[a-zA-Z0-9]{6}$/)
    rmSync(root, { recursive: true })
  })
  const base = join(root, 'base'), proposed = join(root, 'proposed')
  const env = { PATH: process.env.PATH, HOME: root, TMPDIR: root, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' }
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    ...args], { cwd, env, timeout: 5000, encoding: 'utf8' })
  for (const path of ['package.json', 'lib/directory.js', 'lib/recipe-schema.js', 'scripts/check-submission.mjs']) {
    mkdirSync(dirname(join(base, path)), { recursive: true })
    copyFileSync(new URL(`../${path}`, import.meta.url), join(base, path))
  }
  mkdirSync(dirname(join(base, file)), { recursive: true })
  writeFileSync(join(base, file), JSON.stringify(pending))
  writeFileSync(join(base, 'index.json'), renderIndex({ formatVersion: 2, recipes: [newerIndex ? { ...demo, version: '1.4.0' } : demo] }))
  git(base, 'init', '-q', '-b', 'main')
  git(base, 'add', '.')
  git(base, 'commit', '-qm', 'Base')
  git(root, 'clone', '-q', '--no-local', base, proposed)
  for (const [path, value] of Object.entries(changes)) {
    mkdirSync(dirname(join(proposed, path)), { recursive: true })
    writeFileSync(join(proposed, path), typeof value === 'string' ? value : JSON.stringify(value))
  }
  git(proposed, 'add', '.')
  if (executable) git(proposed, 'update-index', '--chmod=+x', file)
  git(proposed, 'commit', '-qm', 'Proposed change')
  const before = git(proposed, 'status', '--porcelain')
  const result = spawnSync(process.execPath, ['scripts/check-submission.mjs', '../proposed'], {
    cwd: base, env, encoding: 'utf8', timeout: 5000,
  })
  assert.ifError(result.error)
  assert.equal(git(base, 'status', '--porcelain'), '')
  assert.equal(git(proposed, 'status', '--porcelain'), before)
  return result
}

test('accept a new recipe or a numeric upgrade without publishing', t => {
  for (const changes of [{ 'recipes/river/new.json': { ...demo, id: 'river/new' } },
    { [file]: { ...demo, version: '1.10.0' } }]) {
    const result = submission(t, changes)
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /no publication/)
  }
})

test('reject extra files, index changes, executable data and invalid parameters', t => {
  const update = { ...demo, version: '1.3.0' }
  for (const changes of [{ [file]: update, 'scripts/extra.mjs': '// unrelated' },
    { 'index.json': {} }, { [file]: update, 'recipes/river/new.json': { ...demo, id: 'river/new' } }]) {
    assert.match(submission(t, changes).stderr, /one regular/)
  }
  assert.match(submission(t, { [file]: update }, { executable: true }).stderr, /one regular/)
  const invalid = { ...update, presets: [{ ...demo.presets[0], options: { parallel: 9 } }] }
  assert.match(submission(t, { [file]: invalid }).stderr, /options.parallel/)
})

test('protect published and merged-but-not-yet-published versions independently', t => {
  for (const version of ['1.1.0', '1.2.0']) {
    assert.match(submission(t, { [file]: { ...demo, version, title: 'Changed' } }).stderr, /bump the version above 1.2.0/)
  }
  assert.match(submission(t, { [file]: { ...demo, version: '1.3.0' } }, { newerIndex: true }).stderr, /above 1.4.0/)
  assert.match(submission(t, { [file]: JSON.stringify(pending, null, 2) }).stderr, /No recipe change/)
})
