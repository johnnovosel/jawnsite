import { useCallback, useEffect, useRef, useState } from 'react'
import type { PasscodeRequest } from '../components/PasscodeDialog'
import type { Book } from '../types/book'

const CACHE_KEY = 'jawnsite:books'
const PASS_KEY = 'jawnsite:passcode'
const API = '/api/books'

export type SyncStatus = 'loading' | 'synced' | 'saving' | 'offline' | 'error'

type BookPatch = Partial<Omit<Book, 'id'>>

function loadCached(): Book[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]')
    return Array.isArray(parsed) ? (parsed as Book[]) : []
  } catch {
    return []
  }
}

// The database returns null for empty fields; the app uses undefined.
const fromApi = (row: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null)) as unknown as Book

// JSON drops undefined, so send null to clear a field.
const toApi = (fields: BookPatch) => JSON.stringify(fields, (_, v) => (v === undefined ? null : v))

// Send a change, asking for the passcode if this device doesn't have a working one.
async function send(
  askPasscode: (error: string) => Promise<string | null>,
  method: string,
  path: string,
  body?: string,
): Promise<Response> {
  const attempt = (pass: string) =>
    fetch(API + path, {
      method,
      headers: { 'content-type': 'application/json', 'x-passcode': pass },
      body,
    })
  const saved = localStorage.getItem(PASS_KEY)
  let res = saved ? await attempt(saved) : null
  let error = ''
  while (!res || res.status === 401) {
    localStorage.removeItem(PASS_KEY)
    const pass = await askPasscode(error)
    if (!pass) throw new Error('No passcode entered.')
    res = await attempt(pass)
    if (res.ok) localStorage.setItem(PASS_KEY, pass)
    error = 'Wrong passcode, try again.'
  }
  if (!res.ok) throw new Error(`The server returned an error (${res.status}).`)
  return res
}

const normalize = (s: string) => s.trim().toLowerCase()

export interface Notice {
  text: string
  error?: boolean
  bookId?: number
}

export function useBooks() {
  const [books, setBooks] = useState<Book[]>(loadCached)
  const [status, setStatus] = useState<SyncStatus>('loading')
  const queue = useRef(Promise.resolve())
  const pending = useRef(0)
  const changes = useRef(0)
  // Books whose background save failed; retrying would loop with the reload after each save.
  const backgroundFailed = useRef(new Set<number>())
  const [passcodeRequest, setPasscodeRequest] = useState<PasscodeRequest | null>(null)

  const [notice, setNotice] = useState<Notice | null>(null)
  const clearNotice = useCallback(() => setNotice(null), [])
  // A later success must not hide a failure nobody has dismissed yet.
  const announce = useCallback(
    (next: Notice) => setNotice((prev) => (prev?.error ? prev : next)),
    [],
  )

  const askPasscode = useCallback(
    (error: string) =>
      new Promise<string | null>((resolve) => {
        setPasscodeRequest({
          error,
          resolve: (passcode) => {
            setPasscodeRequest(null)
            resolve(passcode)
          },
        })
      }),
    [],
  )

  useEffect(() => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(books))
    } catch {
      // Storage unavailable or full — the database is still the source of truth.
    }
  }, [books])

  const load = useCallback(async () => {
    const startedAt = changes.current
    try {
      const res = await fetch(API, { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      const rows = (await res.json()) as Record<string, unknown>[]
      // Don't overwrite a change made while this request was in flight.
      if (pending.current || changes.current !== startedAt) return
      setBooks(rows.map(fromApi))
      setStatus('synced')
    } catch {
      setStatus('offline')
    }
  }, [])

  useEffect(() => {
    void load()
    const onFocus = () => void load()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [load])

  const reload = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  // Run writes one at a time. On failure, tell the user and reload what was really saved.
  const save = useCallback(
    (write: () => Promise<void>) => {
      pending.current += 1
      changes.current += 1
      setStatus('saving')
      queue.current = queue.current.then(async () => {
        try {
          await write()
          pending.current -= 1
          // Reload even on success: an earlier change in the queue may have failed.
          if (!pending.current) await load()
        } catch (err) {
          pending.current -= 1
          setNotice({
            text: `Your change was not saved. ${err instanceof Error ? err.message : ''}`,
            error: true,
          })
          await load()
          setStatus('error')
        }
      })
    },
    [load],
  )

  const isDuplicate = useCallback(
    (title: string, author: string, ignoreId?: number) =>
      books.some(
        (b) =>
          b.id !== ignoreId &&
          normalize(b.title) === normalize(title) &&
          normalize(b.author) === normalize(author),
      ),
    [books],
  )

  const addBook = useCallback(
    (fields: Omit<Book, 'id'>) => {
      save(async () => {
        const res = await send(askPasscode, 'POST', '', toApi(fields))
        const { id } = (await res.json()) as { id: number }
        setBooks((prev) => [...prev, { ...fields, id }])
        announce({ text: `Added “${fields.title}”`, bookId: id })
      })
    },
    [save, askPasscode, announce],
  )

  // `background` changes (automatic cover lookups) never prompt or show an error.
  const updateBook = useCallback(
    (id: number, patch: BookPatch, background = false) => {
      setBooks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)))
      if (background && (!localStorage.getItem(PASS_KEY) || backgroundFailed.current.has(id))) return
      save(async () => {
        try {
          await send(background ? async () => null : askPasscode, 'PATCH', `/${id}`, toApi(patch))
        } catch (err) {
          if (!background) throw err
          backgroundFailed.current.add(id)
        }
      })
    },
    [save, askPasscode],
  )

  const removeBook = useCallback(
    ({ id, title }: Book) => {
      setBooks((prev) => prev.filter((b) => b.id !== id))
      save(async () => {
        await send(askPasscode, 'DELETE', `/${id}`)
        announce({ text: `Removed “${title}”` })
      })
    },
    [save, askPasscode, announce],
  )

  return {
    books,
    addBook,
    updateBook,
    removeBook,
    isDuplicate,
    status,
    reload,
    notice,
    clearNotice,
    passcodeRequest,
  }
}
