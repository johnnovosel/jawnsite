import { useEffect, useRef, useState } from 'react'
import { findCover, knownCover } from '../lib/openLibrary'
import styles from './cover.module.css'
import type { Book } from '../types/book'

// All give at least 4.5:1 contrast with white.
const colours = ['#1f4e5f', '#7a2e2e', '#2f5d3a', '#5b3a6b', '#8a4b16', '#28406f', '#6b2548', '#3d4a4f']
const patterns = [styles.bands, styles.circle, styles.stripes, styles.block]

export default function Cover({ book }: { book: Book }) {
  const { title, author, coverUrl } = book
  const ref = useRef<HTMLSpanElement>(null)
  const key = `${title}|${author}`
  const [found, setFound] = useState<{ key: string; id: number }>()
  const known = knownCover(title, author)

  useEffect(() => {
    if (coverUrl !== undefined || known !== undefined) return
    let stale = false
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        findCover(title, author).then(
          (id) => {
            if (!stale && id) setFound({ key: `${title}|${author}`, id })
          },
          () => {}, // Failed lookups keep the jacket and are retried next time.
        )
      },
      { rootMargin: '200px' },
    )
    observer.observe(ref.current!)
    return () => {
      stale = true
      observer.disconnect()
    }
  }, [title, author, coverUrl, known])

  const coverId = known ?? (found?.key === key ? found.id : undefined)
  const image =
    coverUrl === undefined && coverId
      ? `https://covers.openlibrary.org/b/id/${coverId}`
      : undefined
  const src = coverUrl || (image && `${image}-M.jpg`)

  // By author, so one author's books match like a series.
  const hash = [...author.trim().toLowerCase()].reduce(
    (h, c) => (h * 31 + c.charCodeAt(0)) >>> 0,
    0,
  )

  return (
    <span ref={ref} className={styles.cover}>
      <span
        className={`${styles.jacket} ${patterns[(hash >>> 3) % patterns.length]}`}
        style={{ background: colours[hash % colours.length] }}
        aria-hidden="true"
      >
        <span className={title.length > 32 ? styles.longTitle : styles.title}>{title}</span>
        <span className={styles.author}>{author}</span>
      </span>
      {src && (
        <img
          key={src}
          src={src}
          srcSet={image && `${image}-M.jpg 180w, ${image}-L.jpg 500w`}
          sizes={image && 'auto, (max-width: 600px) 45vw, 180px'}
          alt=""
          loading="lazy"
          onLoad={(e) => e.currentTarget.classList.add(styles.loaded)}
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      )}
    </span>
  )
}
