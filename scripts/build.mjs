import { existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildCatalog, checkUpdates, parseIndex, readText, renderIndex } from '../lib/directory.js'

const args = process.argv.slice(2)
const checking = args.length === 1 && args[0] === '--check'
const baseline = args.length === 2 && args[0] === '--base'
if (args.length && !checking && !baseline) throw new Error('Usage: node scripts/build.mjs [--check | --base previous-index.json]')

const output = fileURLToPath(new URL('../index.json', import.meta.url))
const catalog = buildCatalog(fileURLToPath(new URL('../recipes/', import.meta.url)))
const text = renderIndex(catalog)
const current = existsSync(output) ? readText(output) : null
const previous = baseline ? readText(args[1]) : current
if (previous !== null) checkUpdates(parseIndex(previous), catalog)
if (baseline && current !== previous && current !== text) throw new Error('Do not edit index.json by hand')
if (current !== text) {
  if (checking) throw new Error('Stale or missing index.json; run node scripts/build.mjs')
  writeFileSync(output, text, { flag: current === null ? 'wx' : 'w' })
}
console.log(`index.json: ${catalog.recipes.length} recipes, ${Buffer.byteLength(text)} bytes`)
