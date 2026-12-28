import { Link, useNavigate } from 'react-router-dom'
import BookCard from '../components/BookCard'
import card from '../components/bookCard.module.css'
import { useBooks } from '../hooks/useBooks'
import styles from './HomePage.module.css'
import type { Book } from '../types/book'

function Row({ books }: { books: Book[] }) {
  return (
    <ul className={styles.row}>
      {books.map((b) => (
        <li key={b.id}>
          <Link to={`/books?book=${b.id}`} className={card.card}>
            <BookCard book={b} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default function HomePage() {
  const { books, status } = useBooks()
  const navigate = useNavigate()

  const newest = [...books].sort((a, b) => b.id - a.id)
  const loaned = newest.filter((b) => b.isLoaned)

  const authors = new Map<string, { name: string; count: number }>()
  for (const b of books) {
    const name = b.author.trim()
    const entry = authors.get(name.toLowerCase()) ?? { name, count: 0 }
    entry.count += 1
    authors.set(name.toLowerCase(), entry)
  }
  const topAuthors = [...authors.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 12)

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const q = String(new FormData(e.currentTarget).get('q') ?? '').trim()
    navigate(q ? `/books?q=${encodeURIComponent(q)}` : '/books')
  }

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className="container">
          <h1 className={styles.title}>Do I have this book?</h1>
          <p className={styles.tagline}>
            {books.length
              ? `Search all ${books.length} books by ${authors.size} authors.`
              : status === 'offline'
                ? 'Can’t reach the server. Check your connection and try again.'
                : 'Search the whole collection.'}
          </p>
          <form className={styles.form} role="search" onSubmit={handleSearch}>
            <input type="search" name="q" aria-label="Search books" placeholder="Title or author" />
            <button type="submit">Search</button>
          </form>
        </div>
      </section>

      {books.length > 0 && (
        <>
          <section className={styles.recent}>
            <div className="container">
              <div className={styles.recentHead}>
                <h2>Recently added</h2>
                <Link to="/books">View catalogue</Link>
              </div>
              <Row books={newest.slice(0, 12)} />
            </div>
          </section>

          {loaned.length > 0 && (
            <section className={`container ${styles.section}`}>
              <h2>Out on loan</h2>
              <Row books={loaned} />
            </section>
          )}

          <section className={`container ${styles.section}`}>
            <h2>Most collected authors</h2>
            <ul className={styles.authors}>
              {topAuthors.map((a) => (
                <li key={a.name}>
                  <Link to={`/books?q=${encodeURIComponent(a.name)}`}>
                    <span>{a.name}</span>
                    <span className={styles.authorCount}>{a.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
