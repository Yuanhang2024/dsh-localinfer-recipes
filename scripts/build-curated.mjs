import { lstatSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkCuratedUpdates, parseCurated } from '../lib/curated-schema.js'
import { buildCurated, readCuratedText, renderCurated } from '../lib/curated-directory.js'

const args = process.argv.slice(2)
const check = args.length === 1 && args[0] === '--check'
const base = args.length === 2 && args[0] === '--base'
if (args.length && !check && !base) throw new Error('Usage: node scripts/build-curated.mjs [--check | --base previous-index-v3.json]')

const output = fileURLToPath(new URL('../index-v3.json', import.meta.url))
const catalog = buildCurated(fileURLToPath(new URL('../curated/', import.meta.url)))
const text = renderCurated(catalog)
const current = lstatSync(output, { throwIfNoEntry: false }) ? readCuratedText(output) : null
const previous = base ? readCuratedText(args[1]) : current
if (previous !== null) checkCuratedUpdates(parseCurated(previous), catalog)
if (base && current !== previous && current !== text) throw new Error('Do not edit index-v3.json by hand')
if (current !== text) {
  if (check) throw new Error('Stale or missing index-v3.json; run node scripts/build-curated.mjs')
  // Never truncate the published index or write through a pre-existing link.
  const temporary = `${output}.${process.pid}.tmp`
  writeFileSync(temporary, text, { flag: 'wx', flush: true })
  renameSync(temporary, output)
}
console.log(`index-v3.json: ${catalog.entries.length} entries, ${Buffer.byteLength(text)} bytes`)
