import { Link } from 'react-router-dom'
import shared from '../components/book.module.css'

export default function NotFoundPage() {
  return (
    <div className={`container ${shared.empty}`}>
      <h1>Page not found</h1>
      <p>There is nothing at this address.</p>
      <Link
        to="/books"
        className={shared.primaryButton}
        style={{ textDecoration: 'none' }}
      >
        Go to the catalogue
      </Link>
    </div>
  )
}
