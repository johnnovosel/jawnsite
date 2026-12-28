import { useEffect, useLayoutEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import styles from './Layout.module.css'

export default function Layout() {
  const { pathname, key } = useLocation()
  const navigationType = useNavigationType()

  useEffect(() => {
    document.title = pathname === '/books' ? 'Catalogue · BookApp' : 'BookApp'
  }, [pathname])

  // Layout effect, so it runs before a page's own scrolling effects.
  useLayoutEffect(() => {
    if (navigationType !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' })
  }, [key, navigationType])

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.link} ${styles.active}` : styles.link

  return (
    <div className={styles.shell}>
      <a
        href="#main"
        className={styles.skip}
        // A real hash navigation would remount the catalogue and reset its filters.
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <header className={styles.header}>
        <div className={`container ${styles.inner}`}>
          <NavLink to="/" className={styles.brand}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 5c4-1 7 0 9 2v13c-2-2-5-3-9-2zM22 5c-4-1-7 0-9 2v13c2-2 5-3 9-2z" />
            </svg>
            BookApp
          </NavLink>
          <nav className={styles.nav} aria-label="Main">
            <NavLink to="/" end className={linkClass}>Home</NavLink>
            <NavLink to="/books" className={linkClass}>Catalogue</NavLink>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>
      <footer className={styles.footer}>
        <div className="container">
          BookApp · Covers from <a href="https://openlibrary.org">Open Library</a>
        </div>
      </footer>
    </div>
  )
}
