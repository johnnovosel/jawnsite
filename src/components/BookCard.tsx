import Cover from './Cover'
import Rating from './Rating'
import styles from './bookCard.module.css'
import type { Book } from '../types/book'

export function Badges({ book }: { book: Book }) {
  return (
    <>
      {book.isLoaned && <span className={styles.badgeLoaned}>On loan</span>}
      {book.isRead && <span className={styles.badgeRead}>Read</span>}
    </>
  )
}

// The inside of a card; the caller wraps it in a link or button with the `card` class.
export default function BookCard({ book }: { book: Book }) {
  return (
    <>
      <span className={styles.art}>
        <Cover book={book} />
      </span>
      <span className={styles.title}>{book.title}</span>
      <span className={styles.author}>{book.author}</span>
      {(book.isLoaned || book.isRead || !!book.rating) && (
        <span className={styles.meta}>
          <Badges book={book} />
          {book.rating ? <Rating value={book.rating} /> : null}
        </span>
      )}
    </>
  )
}
