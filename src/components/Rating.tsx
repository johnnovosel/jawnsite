import styles from './rating.module.css'

const star = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1L7.3 14 2.5 9.4l6.6-.9z" />
  </svg>
)

interface RatingProps {
  value?: number
  onChange?: (value: number) => void
  size?: 'sm' | 'lg'
}

export default function Rating({ value = 0, onChange, size = 'sm' }: RatingProps) {
  const stars = [1, 2, 3, 4, 5]
  return (
    <span
      className={`${styles.rating} ${size === 'lg' ? styles.lg : ''}`}
      role={onChange ? 'group' : 'img'}
      aria-label={onChange ? 'Your rating' : value ? `Rated ${value} out of 5` : 'Not rated'}
    >
      {stars.map((n) => {
        const filled = n <= value
        return onChange ? (
          <button
            key={n}
            type="button"
            aria-pressed={n === value}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className={filled ? styles.starOn : styles.starOff}
            // Clicking the current rating clears it.
            onClick={(e) => {
              e.stopPropagation()
              onChange(n === value ? 0 : n)
            }}
          >
            {star}
          </button>
        ) : (
          <span key={n} className={filled ? styles.starOn : styles.starOff} aria-hidden="true">
            {star}
          </span>
        )
      })}
    </span>
  )
}
