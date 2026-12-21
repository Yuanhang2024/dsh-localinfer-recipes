import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseIndex, readText } from '../lib/directory.js'
import { parseCurated } from '../lib/curated-schema.js'

// Explicit opt-in for joint releases; the directory has no runtime dependency on the plugin.
const root = process.argv[2]
if (!root) throw new Error('Usage: node scripts/check-plugin.mjs <plugin-directory>')
const schema = readFileSync(new URL('../lib/recipe-schema.js', import.meta.url))
assert.ok(schema.equals(readFileSync(join(root, 'lib/recipe-schema.js'))), 'Validator copies differ')
const directory = parseIndex(readText(new URL('../index.json', import.meta.url)))
const builtins = parseIndex(readText(join(root, 'lib/builtin-recipes.json')))
for (const seed of builtins.recipes) {
  assert.deepEqual(directory.recipes.find(recipe => recipe.id === seed.id), seed, `Recipe mismatch: ${seed.id}`)
}
console.log(`Identical validator and ${builtins.recipes.length} matching bundled recipes`)
const validator = readFileSync(new URL('../lib/curated-schema.js', import.meta.url))
assert.ok(validator.equals(readFileSync(join(root, 'lib/curated-schema.js'))), 'Curated validators differ')
const curated = readText(new URL('../index-v3.json', import.meta.url))
const index = parseCurated(curated)
assert.equal(curated, readText(join(root, 'lib/curated-builtin.json')), 'Bundled upstream snapshot differs')
console.log(`Identical v3 validator and ${index.entries.length} matching upstream records`)
