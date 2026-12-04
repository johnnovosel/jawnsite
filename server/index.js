import { createHash, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { columns, migrate, pool } from './db.js'

const PASSCODE = process.env.BOOKS_PASSCODE
if (!PASSCODE) throw new Error('BOOKS_PASSCODE is not set')

const MAX_BODY = 500_000
const MAX_FAILURES = 20
const WINDOW_MS = 15 * 60 * 1000
const failures = new Map()

const select = `SELECT id, ${Object.entries(columns)
  .map(([field, column]) => `${column} AS "${field}"`)
  .join(', ')} FROM books`

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const digest = (s) => createHash('sha256').update(s).digest()

function authorize(req) {
  // Caddy sets X-Forwarded-For to the address that connected to it.
  const ip = req.headers['x-forwarded-for'] ?? req.socket.remoteAddress
  const now = Date.now()
  let entry = failures.get(ip)
  if (!entry || now > entry.until) entry = { count: 0, until: now + WINDOW_MS }
  if (entry.count >= MAX_FAILURES) throw new HttpError(429, 'Too many attempts')
  if (!timingSafeEqual(digest(req.headers['x-passcode'] ?? ''), digest(PASSCODE))) {
    entry.count += 1
    failures.set(ip, entry)
    throw new HttpError(401, 'Unauthorized')
  }
}

async function readJson(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) throw new HttpError(413, 'Too large')
    chunks.push(chunk)
  }
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'Bad JSON')
  }
  if (typeof body !== 'object' || !body || Array.isArray(body)) throw new HttpError(400, 'Bad JSON')
  return body
}

// Keep only known fields with the right types. null clears an optional field.
function clean(body) {
  const out = {}
  for (const field of Object.keys(columns)) {
    if (!(field in body)) continue
    const value = body[field]
    let ok
    if (field === 'title' || field === 'author') ok = typeof value === 'string' && value.trim() !== ''
    else if (field === 'isLoaned' || field === 'isRead') ok = typeof value === 'boolean'
    else if (field === 'rating') ok = value === null || (Number.isInteger(value) && value >= 1 && value <= 5)
    else ok = value === null || typeof value === 'string'
    if (!ok) throw new HttpError(400, `Invalid ${field}`)
    out[field] = value
  }
  return out
}

async function route(req) {
  const match = /^\/api\/books(?:\/(\d{1,9}))?$/.exec(req.url.split('?')[0])
  if (!match) throw new HttpError(404, 'Not found')
  const id = match[1] && Number(match[1])

  if (req.method === 'GET' && !id) {
    return [200, (await pool.query(`${select} ORDER BY id`)).rows]
  }

  authorize(req)

  if (req.method === 'POST' && !id) {
    const fields = clean(await readJson(req))
    if (!fields.title || !fields.author) throw new HttpError(400, 'Title and author are required')
    const keys = Object.keys(fields)
    const { rows } = await pool.query(
      `INSERT INTO books (${keys.map((k) => columns[k])}) VALUES (${keys.map((_, i) => `$${i + 1}`)}) RETURNING id`,
      keys.map((k) => fields[k]),
    )
    return [201, rows[0]]
  }

  if (req.method === 'PATCH' && id) {
    const fields = clean(await readJson(req))
    const keys = Object.keys(fields)
    if (!keys.length) throw new HttpError(400, 'Nothing to change')
    const { rowCount } = await pool.query(
      `UPDATE books SET ${keys.map((k, i) => `${columns[k]} = $${i + 2}`)}, updated_at = now() WHERE id = $1`,
      [id, ...keys.map((k) => fields[k])],
    )
    if (!rowCount) throw new HttpError(404, 'Not found')
    return [204]
  }

  if (req.method === 'DELETE' && id) {
    await pool.query('DELETE FROM books WHERE id = $1', [id])
    return [204]
  }

  throw new HttpError(405, 'Method not allowed')
}

await migrate()

createServer(async (req, res) => {
  let status, body
  try {
    ;[status, body] = await route(req)
  } catch (err) {
    status = err instanceof HttpError ? err.status : 500
    if (status === 500) console.error(err)
    body = { error: status === 500 ? 'Server error' : err.message }
  }
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(body === undefined ? undefined : JSON.stringify(body))
}).listen(3000)
