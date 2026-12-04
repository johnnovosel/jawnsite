// One-time load of the book list, plus the edits saved by the old Netlify sync.
// Usage: node import.js [backup.json]
import { readFile } from 'node:fs/promises'
import { columns, migrate, pool } from './db.js'

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'))

const base = await readJson(new URL('./seed/all-books.json', import.meta.url))
const backup = process.argv[2] ? await readJson(process.argv[2]) : null
const deleted = new Set(backup?.deleted ?? [])

const books = base
  .filter((b) => !deleted.has(b.id))
  .map((b) => ({ ...b, ...backup?.overrides?.[b.id] }))

// App-added books keep their id unless the seed already uses it.
const used = new Set(base.map((b) => b.id))
let nextId = Math.max(...used, ...(backup?.added ?? []).map((b) => b.id))
for (const book of backup?.added ?? []) {
  const id = used.has(book.id) ? ++nextId : book.id
  used.add(id)
  books.push({ ...book, id })
}

await migrate()
const client = await pool.connect()
try {
  await client.query('BEGIN')
  const { rows } = await client.query('SELECT count(*)::int AS n FROM books')
  if (rows[0].n) throw new Error('The books table is not empty; nothing imported.')
  const fields = Object.keys(columns)
  for (const book of books) {
    await client.query(
      `INSERT INTO books (id, ${Object.values(columns)}) VALUES ($1, ${fields.map((_, i) => `$${i + 2}`)})`,
      [
        book.id,
        ...fields.map((f) => (f === 'isLoaned' || f === 'isRead' ? !!book[f] : book[f] || null)),
      ],
    )
  }
  await client.query("SELECT setval(pg_get_serial_sequence('books', 'id'), (SELECT max(id) FROM books))")
  await client.query('COMMIT')
  console.log(`Imported ${books.length} books.`)
} catch (err) {
  await client.query('ROLLBACK')
  console.error(err.message)
  process.exitCode = 1
} finally {
  client.release()
  await pool.end()
}
