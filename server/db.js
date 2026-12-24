import { readFile } from 'node:fs/promises'
import pg from 'pg'

// Connection settings come from the standard PG* environment variables.
export const pool = new pg.Pool()
// Without a listener, a dropped idle connection crashes the process.
pool.on('error', console.error)

// API field name -> column name.
export const columns = {
  title: 'title',
  author: 'author',
  isLoaned: 'is_loaned',
  isRead: 'is_read',
  rating: 'rating',
  description: 'description',
  coverUrl: 'cover_url',
}

export async function migrate() {
  await pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'))
}
