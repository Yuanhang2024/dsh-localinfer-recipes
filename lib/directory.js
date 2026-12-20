import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  MAX_CATALOG_BYTES, MAX_CATALOG_RECIPES, compareRecipeVersions, validateCatalog, validateRecipe,
} from './recipe-schema.js'

function check(ok, message) {
  if (!ok) throw new Error(message)
}

export function readText(file, maxBytes = MAX_CATALOG_BYTES) {
  const stat = lstatSync(file)
  check(stat.isFile() && stat.nlink === 1 && stat.size > 0 && stat.size <= maxBytes,
    `Expected a regular, non-linked file of 1–${maxBytes} bytes`)
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(file))
}

// JSON.parse keeps only the last value for a repeated member. Each surviving
// field in the closed v2 schema maps to one colon outside a JSON string.
function members(text) {
  let quoted = false, count = 0
  for (let i = 0; i < text.length; i++) {
    if (quoted && text[i] === '\\') i++
    else if (text[i] === '"') quoted = !quoted
    else if (!quoted && text[i] === ':') count++
  }
  return count
}

function parse(text, validate) {
  let input
  try { input = JSON.parse(text) } catch { throw new Error('Invalid JSON') }
  const data = validate(input)
  check(members(text) === members(JSON.stringify(data)), 'Duplicate JSON field')
  return data
}

export function parseIndex(text) {
  return parse(text, validateCatalog)
}

function entries(directory) {
  // A trailing separator would cause POSIX lstat to follow a directory symlink.
  directory = resolve(directory)
  check(lstatSync(directory).isDirectory(), 'Expected a directory, not a link or file')
  const names = readdirSync(directory)
  check(names.length > 0 && names.length <= MAX_CATALOG_RECIPES, 'Invalid directory size')
  return names.sort()
}

export function buildCatalog(directory) {
  const recipes = []
  for (const owner of entries(directory)) {
    check(/^[a-z0-9-]{1,64}$/.test(owner), 'Expected recipes/<owner>/<slug>.json')
    const folder = join(directory, owner)
    for (const name of entries(folder)) {
      check(/^[a-z0-9-]{1,64}\.json$/.test(name), 'Expected recipes/<owner>/<slug>.json')
      check(recipes.length < MAX_CATALOG_RECIPES, 'Too many recipes')
      const id = `${owner}/${name.slice(0, -5)}`
      try {
        const recipe = parse(readText(join(folder, name), 16 * 1024), validateRecipe)
        check(recipe.id === id, 'ID must match the directory and filename')
        recipes.push(recipe)
      } catch (error) {
        throw new Error(`recipes/${id}.json: ${error.message}`)
      }
    }
  }
  return validateCatalog({ formatVersion: 2, recipes })
}

export function renderIndex(catalog) {
  const text = JSON.stringify(catalog, null, 2) + '\n'
  check(Buffer.byteLength(text) <= MAX_CATALOG_BYTES, 'Generated index exceeds the LocalInfer byte limit')
  return text
}

// Compare validated values, not whitespace, key order or the order of files on disk.
export function checkUpdates(previous, next) {
  const current = new Map(next.recipes.map(recipe => [recipe.id, recipe]))
  for (const old of previous.recipes) {
    const recipe = current.get(old.id)
    check(recipe, `${old.id}: do not remove or rename a published ID`)
    check(compareRecipeVersions(recipe.version, old.version) > 0 || JSON.stringify(recipe) === JSON.stringify(old),
      `${old.id}: bump the version above ${old.version} for any change`)
  }
}
