import { useEffect } from 'react'
import styles from './toast.module.css'
import type { Notice } from '../hooks/useBooks'

interface ToastProps {
  notice: Notice | null
  onClose: () => void
  onView?: (id: number) => void
}

export default function Toast({ notice, onClose, onView }: ToastProps) {
  useEffect(() => {
    if (!notice || notice.error) return
    const timer = setTimeout(onClose, 6000)
    return () => clearTimeout(timer)
  }, [notice, onClose])

  const bookId = notice?.bookId

  // The live region stays mounted so new messages are announced.
  return (
    <div className={styles.region} aria-live="polite">
      {notice && (
        <div
          className={`${styles.toast} ${notice.error ? styles.error : ''}`}
          role={notice.error ? 'alert' : undefined}
        >
          <span className={styles.text}>{notice.text}</span>
          {bookId !== undefined && onView && (
            <button
              type="button"
              className={styles.view}
              onClick={() => {
                onView(bookId)
                onClose()
              }}
            >
              View
            </button>
          )}
          <button type="button" className={styles.close} onClick={onClose} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}
    </div>
  )
}
