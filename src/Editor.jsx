import React, { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { categories, day, format } from '../shared'
import { request } from './api'

export function Editor({ item, action, close, saved }) {
  const dialog = useRef(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    dialog.current.showModal()
  }, [])
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const path = item ? '/' + item._id + (item.loan ? '/return' : '/checkout') : ''
    setBusy(true)
    try {
      saved(await request(path, item?.loan ? { id: item.loan.id } : data))
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => (busy ? e.preventDefault() : close())}
      aria-label={action}
    >
      <div className="row">
        <h2>{action}</h2>
        <button disabled={busy} aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {item && (
        <p>
          {item.name} · {item._id}
        </p>
      )}
      {action === 'Loan history' ? (
        <>
          {!item.history.length && !item.loan && <p>No loans yet.</p>}
          {[item.loan, ...item.history].filter(Boolean).map((l) => (
            <p key={l.id}>
              <strong>{l.borrower}</strong>
              <br />
              Out {format(l.out)} ·{' '}
              {l.returned ? 'Returned ' + format(l.returned) : 'Due ' + format(l.due)}
            </p>
          ))}
        </>
      ) : (
        <form onSubmit={submit}>
          {!item ? (
            <>
              <label>
                Equipment name
                <input name="name" required maxLength={60} />
              </label>
              <label>
                Asset tag
                <input
                  name="tag"
                  required
                  maxLength={16}
                  placeholder="GS-109"
                  pattern="[A-Za-z0-9][A-Za-z0-9\-]*"
                />
              </label>
              <label>
                Category
                <select name="category">
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </>
          ) : item.loan ? (
            <p>Confirm that {item.loan.borrower} has brought this item back.</p>
          ) : (
            <>
              <label>
                Borrower
                <input name="borrower" required maxLength={60} />
              </label>
              <label>
                Due date (IST)
                <input type="date" name="due" min={day()} defaultValue={day(7)} required />
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary">
            {busy ? 'Saving…' : action}
          </button>
        </form>
      )}
    </dialog>
  )
}
