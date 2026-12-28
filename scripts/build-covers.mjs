// Looks up the Open Library cover id of every book once, so browsers don't have to search for them.
// Run after adding many books: node scripts/build-covers.mjs   (only looks up books not in the file yet)
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const file = new URL('../src/lib/covers.json', import.meta.url)
const NO_IMAGE = 12318165 // Same placeholder as in src/lib/openLibrary.ts.
const known = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}

const res = await fetch('https://johndnovosel.com/api/books')
if (!res.ok) throw new Error(`Could not load the books (${res.status})`)
const books = await res.json()
const covers = {}
const queue = []
for (const { title, author } of books) {
  const key = `${title}|${author}`
  if (key in known) covers[key] = known[key]
  else queue.push({ key, title, author })
}

let failed = 0
async function worker() {
  for (let job; (job = queue.shift()); ) {
    const q = new URLSearchParams({ title: job.title, author: job.author, limit: '1', fields: 'cover_i' })
    try {
      const r = await fetch(`https://openlibrary.org/search.json?${q}`, { signal: AbortSignal.timeout(15000) })
      if (!r.ok) throw new Error(String(r.status))
      const id = (await r.json()).docs?.[0]?.cover_i
      covers[job.key] = id && id !== NO_IMAGE ? id : 0
    } catch {
      failed += 1 // Left out of the file, so the app still searches for it and the next run retries.
    }
  }
}
await Promise.all([worker(), worker(), worker()])

const sorted = Object.fromEntries(Object.entries(covers).sort(([a], [b]) => (a < b ? -1 : 1)))
writeFileSync(file, JSON.stringify(sorted, null, 1) + '\n')
const found = Object.values(sorted).filter(Boolean).length
console.log(`${found} covers, ${Object.keys(sorted).length - found} without one, ${failed} failed`)
