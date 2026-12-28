import shipped from './covers.json'
import type { Book } from '../types/book'

const COVERS_KEY = 'jawnsite:covers'
// A cover on Open Library that is really a picture of the words "no image available".
const NO_IMAGE = 12318165

interface Hit {
  key?: string
  cover_i?: number
}

function loadCovers(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(COVERS_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {}
  } catch {
    return {}
  }
}

// Cover id per "title|author", 0 when Open Library has none.
const covers = loadCovers()
const searches = new Map<string, Promise<Hit>>()
// Searches waiting for a slot; the last entry runs first, so what's on screen now loads first.
const waiting = new Map<string, () => void>()
let active = 0

function next() {
  while (active < 2 && waiting.size) {
    const [key, run] = [...waiting].pop()!
    waiting.delete(key)
    active += 1
    run()
  }
}

async function fetchHit(title: string, author: string, key: string): Promise<Hit> {
  const q = new URLSearchParams({ title, author, limit: '1', fields: 'key,cover_i' })
  const res = await fetch(`https://openlibrary.org/search.json?${q}`)
  if (!res.ok) throw new Error(String(res.status))
  const hit = ((await res.json()).docs?.[0] ?? {}) as Hit
  if (hit.cover_i === NO_IMAGE) delete hit.cover_i
  covers[key] = hit.cover_i ?? 0
  try {
    localStorage.setItem(COVERS_KEY, JSON.stringify(covers))
  } catch {
    // Storage unavailable or full — we just search again next visit.
  }
  return hit
}

function search(title: string, author: string): Promise<Hit> {
  const key = `${title}|${author}`
  const known = searches.get(key)
  if (known) {
    // Asked for again, so move it to the front of the line.
    const run = waiting.get(key)
    if (run) {
      waiting.delete(key)
      waiting.set(key, run)
    }
    return known
  }
  const result = new Promise<Hit>((resolve, reject) => {
    waiting.set(key, () => {
      fetchHit(title, author, key)
        .then(resolve, (err) => {
          searches.delete(key)
          reject(err)
        })
        .finally(() => {
          active -= 1
          next()
        })
    })
  })
  searches.set(key, result)
  next()
  return result
}

// Cover id if it is already known: 0 when there is none, undefined when nobody has looked yet.
export function knownCover(title: string, author: string): number | undefined {
  const key = `${title}|${author}`
  return covers[key] ?? (shipped as Record<string, number>)[key]
}

// Display-only: never written to the database.
export async function findCover(title: string, author: string): Promise<number | undefined> {
  return (await search(title, author)).cover_i
}

export async function lookupOpenLibrary(
  book: Pick<Book, 'title' | 'author'>,
): Promise<Partial<Book>> {
  const hit = await search(book.title, book.author)
  const found: Partial<Book> = {}
  if (hit.cover_i) found.coverUrl = `https://covers.openlibrary.org/b/id/${hit.cover_i}-L.jpg`
  if (hit.key) {
    const work = await fetch(`https://openlibrary.org${hit.key}.json`)
    if (work.ok) {
      const d = (await work.json()).description as string | { value?: string } | undefined
      const text = typeof d === 'string' ? d : d?.value
      // Open Library descriptions often trail off into "----- Contains ..." notes.
      if (text) found.description = text.split(/\r?\n-{3,}/)[0].trim()
    }
  }
  return found
}
