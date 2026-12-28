import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import BookCard from '../components/BookCard'
import card from '../components/bookCard.module.css'
import BookTable from '../components/BookTable'
import BookDetail from '../components/BookDetail'
import SearchBar from '../components/SearchBar'
import BookForm, { type BookFields } from '../components/AddBookForm'
import PasscodeDialog from '../components/PasscodeDialog'
import Toast from '../components/Toast'
import { useBooks, type SyncStatus } from '../hooks/useBooks'
import styles from '../components/book.module.css'
import { matches } from '../lib/search'
import type { Book, ReadFilter, SortField, SortOrder, StatusFilter } from '../types/book'

const columns: { label: string; accessor: SortField }[] = [
  { label: 'Title', accessor: 'title' },
  { label: 'Author', accessor: 'author' },
]

const filters: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'owned', label: 'On shelf' },
  { value: 'loaned', label: 'On loan' },
]

const readFilters: { value: ReadFilter; label: string }[] = [
  { value: 'any', label: 'Read & unread' },
  { value: 'read', label: 'Read' },
  { value: 'unread', label: 'Unread' },
]

const syncLabels: Record<SyncStatus, string> = {
  loading: 'Syncing…',
  saving: 'Saving…',
  synced: '',
  offline: 'Can’t reach the server',
  error: 'Last change not saved',
}

const sorts = [
  { value: 'author-asc', label: 'Author A–Z' },
  { value: 'author-desc', label: 'Author Z–A' },
  { value: 'title-asc', label: 'Title A–Z' },
  { value: 'title-desc', label: 'Title Z–A' },
]

const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#']

// Returns `value` if it is one of the options, so bad URL params fall back to the default.
function pick<T extends string>(options: { value: string }[], value: string | null, fallback: T): T {
  return options.some((o) => o.value === value) ? (value as T) : fallback
}

function bookParam(params: URLSearchParams): number | undefined {
  const id = Number(params.get('book'))
  return Number.isInteger(id) && id > 0 ? id : undefined
}

type View = 'grid' | 'list'
const VIEW_KEY = 'jawnsite:view'

const views: { value: View; label: string; icon: string }[] = [
  { value: 'grid', label: 'Grid view', icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' },
  { value: 'list', label: 'List view', icon: 'M4 6h16M4 12h16M4 18h16' },
]

function loadView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}

// Sort by author surname (last whitespace-separated token) when sorting by
// author, otherwise by the raw field value.
function sortKey(book: Book, field: SortField): string {
  const value = book[field]
  return field === 'author' ? value.split(' ').pop() ?? value : value
}

function letterOf(key: string): string {
  const first = key.normalize('NFD').charAt(0).toUpperCase()
  return /[A-Z]/.test(first) ? first : '#'
}

export default function BooksPage() {
  const {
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
  } = useBooks()
  // Read once: React Router updates the URL in a transition, which breaks typing.
  const [params] = useSearchParams()
  const [searchTerm, setSearchTerm] = useState(() => params.get('q') ?? '')
  const [view, setView] = useState(loadView)
  const [initialSort] = useState(() => pick(sorts, params.get('sort'), 'author-asc').split('-'))
  const [sortField, setSortField] = useState(initialSort[0] as SortField)
  const [sortOrder, setSortOrder] = useState(initialSort[1] as SortOrder)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() =>
    pick(filters, params.get('status'), 'all'),
  )
  const [readFilter, setReadFilter] = useState<ReadFilter>(() =>
    pick(readFilters, params.get('read'), 'any'),
  )
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [selectedId, setSelectedId] = useState(() => bookParam(params))
  const resultsRef = useRef<HTMLDivElement>(null)
  // True while the open detail sheet has its own history entry, so Back closes it.
  const pushedEntry = useRef(false)

  // history.state is kept as is: a new location.key would remount the page.
  useEffect(() => {
    const next = new URLSearchParams()
    if (searchTerm) next.set('q', searchTerm)
    if (statusFilter !== 'all') next.set('status', statusFilter)
    if (readFilter !== 'any') next.set('read', readFilter)
    const sort = `${sortField}-${sortOrder}`
    if (sort !== 'author-asc') next.set('sort', sort)
    if (selectedId) next.set('book', String(selectedId))
    const query = next.toString()
    const url = window.location.pathname + (query ? `?${query}` : '')
    window.history.replaceState(window.history.state, '', url)
  }, [searchTerm, statusFilter, readFilter, sortField, sortOrder, selectedId])

  const focusOpenBook = useCallback(() => {
    resultsRef.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname !== '/books') return
      pushedEntry.current = false
      const id = bookParam(new URLSearchParams(window.location.search))
      if (!id) {
        focusOpenBook()
        setFormOpen(false)
      }
      setSelectedId(id)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [focusOpenBook])

  const selected = books.find((b) => b.id === selectedId)
  const closeDetail = useCallback(() => {
    if (pushedEntry.current) {
      pushedEntry.current = false
      window.history.back() // The popstate listener clears the selection.
    } else {
      focusOpenBook()
      setSelectedId(undefined)
    }
  }, [focusOpenBook])
  const openDetail = (id: number) => {
    // Put the phone keyboard away so it doesn't cover the details.
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
    // Not on desktop, where going back would also jump the scroll position.
    if (!selected && window.matchMedia('(max-width: 1100px)').matches) {
      window.history.pushState(window.history.state, '', window.location.href)
      pushedEntry.current = true
    }
    setSelectedId(id)
  }

  // On phones the keyboard hides the lower half of the screen, so keep the
  // first results right under the search box while typing.
  const searching = searchTerm.trim() !== ''
  useEffect(() => {
    if (searching && window.matchMedia('(max-width: 600px)').matches) {
      resultsRef.current?.scrollIntoView({ behavior: 'instant' })
    }
  }, [searchTerm, searching])

  const handleSorting = (field: SortField) => {
    const nextOrder: SortOrder =
      field === sortField && sortOrder === 'asc' ? 'desc' : 'asc'
    setSortField(field)
    setSortOrder(nextOrder)
  }

  // Derive the visible rows — never mutate `books`, never copy it into state.
  const rows = useMemo(() => {
    const direction = sortOrder === 'asc' ? 1 : -1

    return books
      .filter(
        (book) =>
          (statusFilter === 'all' ||
            (statusFilter === 'loaned') === book.isLoaned) &&
          (readFilter === 'any' || (readFilter === 'read') === !!book.isRead) &&
          matches(book, searchTerm),
      )
      .sort(
        (a, b) =>
          sortKey(a, sortField).localeCompare(sortKey(b, sortField), 'en', {
            numeric: true,
          }) * direction,
      )
  }, [books, searchTerm, statusFilter, readFilter, sortField, sortOrder])

  const narrowed = statusFilter !== 'all' || readFilter !== 'any'
  const filtering = searching || narrowed
  // Before the first load the number of books isn't known, which is not the same as 0.
  const counted = books.length > 0 || status === 'synced'
  const loanedCount = books.filter((b) => b.isLoaned).length
  const readCount = books.filter((b) => b.isRead).length

  // First visible book under each letter, for the A-Z jump.
  const jumps = useMemo(() => {
    const first = new Map<string, number>()
    for (const book of rows) {
      const letter = letterOf(sortKey(book, sortField))
      if (!first.has(letter)) first.set(letter, book.id)
    }
    return first
  }, [rows, sortField])

  const jumpTo = (nav: HTMLElement, id: number) => {
    const target = resultsRef.current?.querySelector<HTMLElement>(`[data-book="${id}"]`)
    const toolbar = nav.parentElement
    if (!target || !toolbar) return
    // On phones the toolbar has no box of its own; the letter bar is what sticks.
    const bar = getComputedStyle(toolbar).display === 'contents' ? nav : toolbar
    target.style.scrollMarginTop = `${parseFloat(getComputedStyle(bar).top) + bar.offsetHeight + 8}px`
    // Instant: gliding past hundreds of covers would look each of them up.
    target.scrollIntoView({ behavior: 'instant' })
  }

  const clearFilters = () => {
    setSearchTerm('')
    setStatusFilter('all')
    setReadFilter('any')
  }

  const changeView = (next: View) => {
    setView(next)
    try {
      localStorage.setItem(VIEW_KEY, next)
    } catch {
      // Storage unavailable — the choice just isn't remembered.
    }
  }

  const clearButton = (
    <button type="button" className={styles.textButton} onClick={clearFilters}>
      Clear filters
    </button>
  )

  const openAdd = (title = '') => {
    setNewTitle(title)
    setEditing(false)
    setFormOpen(true)
  }

  return (
    <div className={`container ${selected ? styles.splitOpen : styles.split}`}>
      <div className={styles.listCol}>
        <div className={styles.pageHead}>
          <div>
            <h1>Catalogue</h1>
            <p className={styles.count}>
              {counted && `${books.length} ${books.length === 1 ? 'book' : 'books'}`}
              {loanedCount > 0 && ` · ${loanedCount} on loan`}
              {readCount > 0 && ` · ${readCount} read`}
              <span className={styles.sync} data-status={status} role="status">
                {counted && syncLabels[status] && ' · '}
                {syncLabels[status]}
              </span>
            </p>
          </div>
          <button type="button" className={styles.primaryButton} onClick={() => openAdd()}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add book
          </button>
        </div>

        <div className={styles.toolbar}>
          <SearchBar searchTerm={searchTerm} onSearchTermChange={setSearchTerm} />
          <div className={styles.controls}>
            <div className={styles.segmented} role="group" aria-label="Filter by status">
              {filters.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={statusFilter === value}
                  onClick={() => setStatusFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <select
              className={styles.sortSelect}
              aria-label="Filter by read status"
              value={readFilter}
              onChange={(e) => setReadFilter(e.target.value as ReadFilter)}
            >
              {readFilters.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <select
              className={styles.sortSelect}
              aria-label="Sort books"
              value={`${sortField}-${sortOrder}`}
              onChange={(e) => {
                const [field, order] = e.target.value.split('-')
                setSortField(field as SortField)
                setSortOrder(order as SortOrder)
              }}
            >
              {sorts.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <div className={styles.segmented} role="group" aria-label="View">
              {views.map(({ value, label, icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-label={label}
                  aria-pressed={view === value}
                  onClick={() => changeView(value)}
                >
                  <svg className={styles.viewIcon} viewBox="0 0 24 24" aria-hidden="true">
                    <path d={icon} />
                  </svg>
                </button>
              ))}
            </div>
          </div>
          {!searching && rows.length > 60 && (
            <nav className={styles.letters} aria-label="Jump to letter">
              {letters.map((letter) => {
                const id = jumps.get(letter)
                return (
                  <button
                    key={letter}
                    type="button"
                    disabled={id === undefined}
                    onClick={(e) => jumpTo(e.currentTarget.parentElement!, id!)}
                  >
                    {letter}
                  </button>
                )
              })}
            </nav>
          )}
        </div>

        <div ref={resultsRef} className={searching ? styles.searching : undefined}>
          {filtering && books.length > 0 && (
            <p className={styles.showing} role="status">
              Showing {rows.length} of {books.length}
              {rows.length > 0 && clearButton}
            </p>
          )}

          {!books.length && status === 'loading' ? (
            <>
              <p className={styles.srOnly} role="status">Loading your books…</p>
              <ul className={styles.grid} aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => (
                  <li key={i} className={styles.skeleton}>
                    <span />
                    <span />
                    <span />
                  </li>
                ))}
              </ul>
            </>
          ) : rows.length === 0 ? (
            <div className={styles.empty}>
              {!books.length && (status === 'offline' || status === 'error') ? (
                <>
                  <p>Can’t reach the server. Check your connection and try again.</p>
                  <button type="button" className={styles.secondaryButton} onClick={reload}>
                    Try again
                  </button>
                </>
              ) : !books.length ? (
                <>
                  <p>Your catalogue is empty.</p>
                  <button type="button" className={styles.primaryButton} onClick={() => openAdd()}>
                    Add book
                  </button>
                </>
              ) : searching && !narrowed ? (
                <>
                  <h2>You don’t have “{searchTerm.trim()}”</h2>
                  <div className={styles.emptyActions}>
                    <button
                      type="button"
                      className={styles.primaryButton}
                      onClick={() => openAdd(searchTerm.trim())}
                    >
                      Add this book
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => setSearchTerm('')}
                    >
                      Clear search
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p>No books match these filters.</p>
                  {clearButton}
                </>
              )}
            </div>
          ) : view === 'grid' ? (
            <ul className={`${styles.grid} ${searching ? card.compact : ''}`}>
              {rows.map((b) => (
                <li key={b.id} data-book={b.id}>
                  <button
                    type="button"
                    className={card.card}
                    aria-pressed={b.id === selectedId}
                    onClick={() => openDetail(b.id)}
                  >
                    <BookCard book={b} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <BookTable
              books={rows}
              columns={columns}
              sortField={sortField}
              sortOrder={sortOrder}
              selectedId={selectedId}
              onSort={handleSorting}
              onSelect={openDetail}
            />
          )}
        </div>
      </div>

      {selected && (
        <BookDetail
          book={selected}
          books={books}
          onClose={closeDetail}
          onSelect={setSelectedId}
          onUpdate={updateBook}
          onEdit={() => {
            setEditing(true)
            setFormOpen(true)
          }}
          onDelete={() => {
            removeBook(selected)
            closeDetail()
          }}
        />
      )}

      <Toast notice={notice} onClose={clearNotice} onView={openDetail} />

      <PasscodeDialog request={passcodeRequest} />

      <BookForm
        open={formOpen}
        book={editing ? selected : undefined}
        initialTitle={newTitle}
        onClose={() => setFormOpen(false)}
        onSubmit={(fields) => {
          // An edit only holds the changed fields, so it must never become a new book.
          if (!editing) addBook(fields as BookFields)
          else if (selectedId) updateBook(selectedId, fields)
        }}
        isDuplicate={isDuplicate}
      />
    </div>
  )
}
