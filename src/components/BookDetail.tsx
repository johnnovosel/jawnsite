import { useEffect, useMemo, useRef, useState } from 'react'
import Cover from './Cover'
import Rating from './Rating'
import { lookupOpenLibrary } from '../lib/openLibrary'
import shared from './book.module.css'
import styles from './bookDetail.module.css'
import type { Book } from '../types/book'

interface BookDetailProps {
  book: Book
  books: Book[]
  onClose: () => void
  onSelect: (id: number) => void
  onEdit: () => void
  onDelete: () => void
  onUpdate: (id: number, patch: Partial<Omit<Book, 'id'>>, background?: boolean) => void
}

// Lookup results for this session (found or not), so we only ask once per book.
const lookups = new Map<number, Promise<Partial<Book>>>()

export default function BookDetail({
  book,
  books,
  onClose,
  onSelect,
  onEdit,
  onDelete,
  onUpdate,
}: BookDetailProps) {
  const [loading, setLoading] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const confirmRef = useRef<HTMLDialogElement>(null)
  // shortcut: read on render, so a resize only applies on the next render; subscribe if that matters.
  const isSheet = window.matchMedia('(max-width: 1100px)').matches

  // Keyboard users would otherwise have to tab through every card to get here.
  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true })
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [book.id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Fill in a missing cover/description from Open Library.
  // An empty-string cover means the user removed it, so leave that alone.
  const { id, title, author, coverUrl, description } = book
  useEffect(() => {
    if (coverUrl !== undefined && description) return
    let lookup = lookups.get(id)
    if (!lookup) {
      lookup = lookupOpenLibrary({ title, author }).catch(() => {
        lookups.delete(id) // A failed request can be retried.
        return {}
      })
      lookups.set(id, lookup)
    }
    let stale = false
    setLoading(true)
    void lookup.then((found) => {
      if (stale) return
      setLoading(false)
      const patch: Partial<Book> = {}
      if (coverUrl === undefined && found.coverUrl) patch.coverUrl = found.coverUrl
      if (!description && found.description) patch.description = found.description
      if (Object.keys(patch).length) onUpdate(id, patch, true)
    })
    return () => {
      stale = true
    }
  }, [id, title, author, coverUrl, description, onUpdate])

  const sameAuthor = useMemo(
    () =>
      books
        .filter((b) => b.id !== book.id && b.author.trim().toLowerCase() === book.author.trim().toLowerCase())
        .sort((a, b) => a.title.localeCompare(b.title)),
    [books, book.id, book.author],
  )

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <aside
        ref={panelRef}
        className={styles.panel}
        aria-label={`Details for ${book.title}`}
        role={isSheet ? 'dialog' : undefined}
        aria-modal={isSheet || undefined}
        tabIndex={-1}
      >
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close details">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>

        <div ref={scrollRef} className={styles.scroll}>
          <div className={styles.hero}>
            <div className={styles.cover}>
              <Cover book={book} />
            </div>

            <div className={styles.heading}>
              <h2 className={styles.title}>{book.title}</h2>
              <p className={styles.author}>by {book.author}</p>
              <Rating
                value={book.rating}
                size="lg"
                onChange={(n) => onUpdate(book.id, { rating: n || undefined })}
              />
              <p className={styles.ratingText}>{book.rating ? `${book.rating} / 5` : 'Not rated'}</p>
            </div>
          </div>

          <div className={styles.toggles}>
            <label>
              <input
                type="checkbox"
                checked={!!book.isRead}
                onChange={(e) => onUpdate(book.id, { isRead: e.target.checked })}
              />
              I’ve read this
            </label>
            <label>
              <input
                type="checkbox"
                checked={book.isLoaned}
                onChange={(e) => onUpdate(book.id, { isLoaned: e.target.checked })}
              />
              On loan
            </label>
          </div>

          <section className={styles.section}>
            <h3>About this book</h3>
            {book.description ? (
              <p className={styles.description}>{book.description}</p>
            ) : (
              <p className={styles.muted}>
                {loading ? 'Looking for a description…' : 'No description yet. Use Edit to write one.'}
              </p>
            )}
          </section>

          {sameAuthor.length > 0 && (
            <section className={styles.section}>
              <h3>
                More by {book.author} ({sameAuthor.length})
              </h3>
              <ul className={styles.more}>
                {sameAuthor.map((b) => (
                  <li key={b.id}>
                    <button type="button" onClick={() => onSelect(b.id)}>
                      <span>{b.title}</span>
                      {b.rating ? <Rating value={b.rating} /> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className={styles.actions}>
          <button type="button" className={shared.primaryButton} onClick={onEdit}>
            Edit
          </button>
          <button
            type="button"
            className={styles.delete}
            onClick={() => confirmRef.current?.showModal()}
          >
            Delete
          </button>
        </div>

        <dialog ref={confirmRef} className={shared.dialog} aria-labelledby="delete-title">
          <div className={shared.formContainer}>
            <h2 id="delete-title" className={shared.formTitle}>
              Delete this book?
            </h2>
            <p>
              “{book.title}” will be removed from your catalogue on all devices. This can’t be
              undone.
            </p>
            {/* Cancel comes first, so showModal() focuses it. */}
            <div className={shared.buttonGroup}>
              <button
                type="button"
                className={shared.secondaryButton}
                onClick={() => confirmRef.current?.close()}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`${shared.primaryButton} ${styles.confirmDelete}`}
                onClick={() => {
                  confirmRef.current?.close()
                  onDelete()
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </dialog>
      </aside>
    </>
  )
}
