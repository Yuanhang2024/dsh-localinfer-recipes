import { appendFileSync } from 'node:fs'
import { MAX_CURATED_BYTES, parseCurated } from '../lib/curated-schema.js'
import { readText } from '../lib/directory.js'
import { openDraft, reviewSummary, WatchError, watchUpstream } from '../lib/upstream-watch.js'

async function main(args, env) {
  const dispatch = env.GITHUB_ACTIONS === 'true' && env.GITHUB_EVENT_NAME === 'workflow_dispatch'
  const writing = args.length === 1 && args[0] === '--open-draft'
  if (args.length && !writing && !(args.length === 2 && args[0] === '--id' && args[1])) {
    throw new Error('Invalid arguments')
  }
  const id = args[1] ?? (dispatch ? env.WATCH_ID : '')
  const draft = dispatch && env.DRAFT_REQUESTED === 'true'
  const index = parseCurated(readText(new URL('../index-v3.json', import.meta.url), MAX_CURATED_BYTES))
  const rows = index.entries.filter(entry => !entry.retired && (!id || id === entry.id))
  if (!rows.length || ((draft || writing) && !id)) throw new Error('Expected an active catalog id')

  if (writing) {
    if (!draft || !(env.OBSERVATION?.length <= 4096)) throw new Error('Missing workflow approval or observation')
    const value = JSON.parse(env.OBSERVATION)
    if (JSON.stringify(value) !== env.OBSERVATION) throw new Error('Invalid workflow output')
    console.log(await openDraft(value, rows[0], env))
    return
  }

  const lines = ['### Upstream snapshots · metadata only, not approval']
  for (const entry of rows) {
    let result
    try {
      result = await watchUpstream(entry)
    } catch (error) {
      const reason = error instanceof WatchError ? error.message : 'metadata unavailable or invalid'
      lines.push(`- 🔴 ${entry.id}: ${reason}; check manually`)
      process.exitCode = 1
      if (reason === 'GitHub access or rate limit') {
        lines.push('- Remaining checks stopped; retry later with a single ID.')
        break
      }
      continue
    }
    lines.push(`- ${reviewSummary(result, entry)}`)
    if (draft && result.from !== result.to) {
      // A single line of allowlisted values; no strings from upstream descriptions or filenames.
      appendFileSync(env.GITHUB_OUTPUT, `observation=${JSON.stringify(result)}\n`)
    }
  }
  const summary = lines.join('\n') + '\n'
  console.log(summary)
  if (dispatch) appendFileSync(env.GITHUB_STEP_SUMMARY, summary)
}

await main(process.argv.slice(2), process.env).catch(error => {
  // Never echo remote response bodies, Actions inputs or credentials.
  if (error instanceof WatchError) console.error(error.message)
  console.error('Upstream check failed. Verify the trusted index, active --id, draft permissions, base and existing branch (UPDATES.md).')
  process.exitCode = 1
})
