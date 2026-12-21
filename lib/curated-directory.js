import { closeSync, constants, fstatSync, lstatSync, opendirSync, openSync, readSync } from 'node:fs'
import { dirname, join, parse, resolve, sep } from 'node:path'
import {
  MAX_CURATED_BYTES, MAX_CURATED_ENTRIES, MAX_CURATED_ENTRY_BYTES, parseCuratedEntry, validateCurated,
} from './curated-schema.js'

function check(ok, message) {
  if (!ok) throw new Error(message)
}

// Check every component, including the catalog root without trailing separators.
function directory(path) {
  const absolute = resolve(path)
  let current = parse(absolute).root
  for (const part of absolute.slice(current.length).split(sep)) {
    current = join(current, part)
    check(lstatSync(current).isDirectory(), 'Expected a directory, not a link or file')
  }
  return absolute
}

export function readCuratedText(path, limit = MAX_CURATED_BYTES) {
  check(Number.isSafeInteger(limit) && limit > 0 && limit <= MAX_CURATED_BYTES, 'Invalid byte limit')
  const file = resolve(path)
  directory(dirname(file))
  const before = lstatSync(file)
  check(before.isFile() && before.nlink === 1 && before.size > 0 && before.size <= limit,
    `Expected a regular, non-linked file of 1–${limit} bytes`)
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const stat = fstatSync(fd)
    check(stat.isFile() && stat.nlink === 1 && stat.ino === before.ino && stat.dev === before.dev &&
      stat.size === before.size, 'File changed during validation')
    // Do not read unbounded data even if the file grows after the size check.
    const bytes = Buffer.alloc(stat.size + 1)
    let total = 0
    while (total < bytes.length) {
      const count = readSync(fd, bytes, total, bytes.length - total)
      if (!count) break
      total += count
    }
    check(total === stat.size, 'File changed during validation')
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes.subarray(0, total))
  } finally { closeSync(fd) }
}

function names(path) {
  const dir = opendirSync(directory(path)), result = []
  try {
    for (let entry; (entry = dir.readSync());) {
      check(result.length < MAX_CURATED_ENTRIES, 'Too many directory entries')
      result.push(entry.name)
    }
  } finally { dir.closeSync() }
  check(result.length, 'Empty curated directory')
  return result.sort()
}

export function buildCurated(path) {
  const root = resolve(path), entries = []
  for (const owner of names(root)) {
    check(/^[a-z0-9-]{1,64}$/.test(owner), 'Expected curated/<owner>/<slug>.json')
    const folder = join(root, owner)
    for (const name of names(folder)) {
      check(/^[a-z0-9-]{1,64}\.json$/.test(name), 'Expected curated/<owner>/<slug>.json')
      check(entries.length < MAX_CURATED_ENTRIES, 'Too many curated entries')
      const id = `${owner}/${name.slice(0, -5)}`
      try {
        const row = parseCuratedEntry(readCuratedText(join(folder, name), MAX_CURATED_ENTRY_BYTES))
        check(row.id === id, 'ID must match directory and filename')
        entries.push(row)
      } catch (error) {
        throw new Error(`curated/${id}.json: ${error.message}`)
      }
    }
  }
  return validateCurated({ formatVersion: 3, entries })
}

export function renderCurated(catalog) {
  const text = JSON.stringify(validateCurated(catalog), null, 2) + '\n'
  check(Buffer.byteLength(text) <= MAX_CURATED_BYTES, 'Generated index exceeds the curated byte limit')
  return text
}
