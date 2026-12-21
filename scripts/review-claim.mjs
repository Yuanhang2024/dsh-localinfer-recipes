import { fileURLToPath } from 'node:url'
import { readText } from '../lib/directory.js'
import { parseCurated } from '../lib/curated-schema.js'
import { ClaimReviewError, MAX_REVIEW_BYTES, reviewClaim } from '../lib/claim-review.js'

const phase = process.argv[2]
if (process.argv.length !== 3 || !['prepare', 'check'].includes(phase) || process.stdin.isTTY) {
  console.error('Usage: node scripts/review-claim.mjs <prepare|check> < facts.json (see CLAIMS.md)')
  process.exitCode = 1
} else {
  try {
    const catalog = parseCurated(readText(fileURLToPath(new URL('../index-v3.json', import.meta.url))))
    const chunks = []
    let bytes = 0
    for await (const chunk of process.stdin) {
      bytes += chunk.length
      if (bytes > MAX_REVIEW_BYTES) throw new ClaimReviewError('输入过大 / Expected ≤ 8 KiB')
      chunks.push(chunk)
    }
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks))
    console.log(JSON.stringify(reviewClaim(catalog, phase, text), null, 2))
  } catch (error) {
    console.error(error instanceof ClaimReviewError ? error.message : '请核对目录或输入 / Check catalog or input')
    process.exitCode = 1
  }
}
