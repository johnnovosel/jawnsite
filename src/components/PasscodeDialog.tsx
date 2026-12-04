import { useEffect, useRef, useState } from 'react'
import styles from './book.module.css'

export interface PasscodeRequest {
  error: string
  // Called with null when the user cancels.
  resolve: (passcode: string | null) => void
}

export default function PasscodeDialog({ request }: { request: PasscodeRequest | null }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [value, setValue] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    setValue('')
    if (request && !dialog.open) dialog.showModal()
    if (!request && dialog.open) dialog.close()
  }, [request])

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      onCancel={(e) => {
        e.preventDefault()
        request?.resolve(null)
      }}
    >
      <form
        className={styles.formContainer}
        onSubmit={(e) => {
          e.preventDefault()
          if (value) request?.resolve(value)
        }}
      >
        <h2 className={styles.formTitle}>Sign in this device</h2>
        <p>Enter your passcode once and this device will remember it.</p>

        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor="passcode">Passcode</label>
          <input
            id="passcode"
            type="password"
            autoComplete="current-password"
            className={styles.formInput}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
          />
        </div>

        {request?.error && <p className={styles.formError} role="alert">{request.error}</p>}

        <div className={styles.buttonGroup}>
          <button type="button" className={styles.secondaryButton} onClick={() => request?.resolve(null)}>
            Cancel
          </button>
          <button type="submit" className={styles.primaryButton}>Sign in</button>
        </div>
      </form>
    </dialog>
  )
}
