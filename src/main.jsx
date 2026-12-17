import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Layers,
  Plus,
  Search,
  RefreshCw,
  History,
  ArrowUpRight,
  Undo2,
  Camera,
  Headphones,
  Sun,
  Laptop,
  Cable,
  CalendarDays,
} from 'lucide-react'
import { day, status, format } from '../shared'
import { Editor } from './Editor'
import { request } from './api'
import './style.css'

const icons = { Camera, Audio: Headphones, Lighting: Sun, Computer: Laptop, Accessories: Cable }
const filters = ['All gear', 'Available', 'On loan', 'Overdue']

function App() {
  const [items, setItems] = useState([])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All gear')
  const [modal, setModal] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [today, setToday] = useState(day)
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      setItems(await request())
    } catch {
      setError('Couldn’t load your inventory. Check the connection and refresh.')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    load()
    const timer = setInterval(() => setToday(day()), 30000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 3000)
    return () => clearTimeout(timer)
  }, [notice])

  function saved(item) {
    if (modal.item) setItems((list) => list.map((i) => (i._id === item._id ? item : i)))
    else {
      setItems((list) => [item, ...list])
      setQuery('')
      setFilter('All gear')
    }
    setNotice(item.name + (item.loan ? ' checked out' : modal.item ? ' returned' : ' added'))
    setModal(null)
  }

  const matches = items.filter((i) =>
    [i.name, i._id, i.category, i.loan?.borrower]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const byStatus = (name) => matches.filter((i) => name === 'All gear' || status(i, today) === name)
  const visible = byStatus(filter)

  return (
    <>
      <header>
        <div className="wrap row">
          <strong>
            <Layers size={25} />
            GearShelf
          </strong>
          <span>
            <CalendarDays size={16} />
            {format(today)} · IST
          </span>
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <small>STUDIO INVENTORY</small>
            <h1>Equipment shelf</h1>
          </div>
          <button
            className="primary"
            onClick={() => setModal({ action: 'Add gear' })}
            disabled={loading || !!error}
          >
            <Plus />
            Add gear
          </button>
        </div>
        <section className="panel">
          <div className="tools row">
            <nav aria-label="Filter by status">
              {filters.map((f, i) => (
                <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f}
                  <b className={'count c' + i}>{byStatus(f).length}</b>
                </button>
              ))}
            </nav>
            <div className="search">
              <Search />
              <input
                aria-label="Search inventory"
                type="search"
                placeholder="Search gear or borrower"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button aria-label="Refresh" disabled={loading} onClick={load}>
                <RefreshCw />
              </button>
            </div>
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : loading ? (
            <p>Loading gear…</p>
          ) : visible.length ? (
            <>
              <div className="grid labels">
                <span>Equipment</span>
                <span>Status</span>
                <span>Borrower</span>
                <span>Due date</span>
                <span>Actions</span>
              </div>
              {visible.map((item) => (
                <GearRow key={item._id} item={item} today={today} open={setModal} />
              ))}
            </>
          ) : (
            <p>
              {items.length
                ? 'No matches. Try a different search or status.'
                : 'Add your first piece of gear to get started.'}
            </p>
          )}
        </section>
        <footer>
          Showing {visible.length} of {items.length} items
        </footer>
      </main>
      {modal && <Editor {...modal} close={() => setModal(null)} saved={saved} />}
      {notice && <aside role="status">{notice}</aside>}
    </>
  )
}

function GearRow({ item, today, open }) {
  const Icon = icons[item.category]
  const state = status(item, today)
  const action = item.loan ? 'Return' : 'Check out'
  return (
    <article className="grid" data-available={!item.loan}>
      <div className="gear">
        <i className={item.category}>
          <Icon />
        </i>
        <div>
          <strong>{item.name}</strong>
          <small>
            {item._id} · {item.category}
          </small>
        </div>
      </div>
      <div>
        <span className={'pill c' + filters.indexOf(state)}>{state}</span>
      </div>
      <span className="borrower">
        {item.loan && (
          <b aria-hidden="true">
            {item.loan.borrower
              .split(/\s+/)
              .slice(0, 2)
              .map((word) => Array.from(word)[0])
              .join('')
              .toUpperCase()}
          </b>
        )}
        <span>{item.loan?.borrower || '—'}</span>
      </span>
      <span className={state === 'Overdue' ? 'late' : ''}>
        {item.loan ? (item.loan.due === today ? 'Today' : format(item.loan.due)) : '—'}
      </span>
      <div className="actions">
        <button onClick={() => open({ item, action })}>
          {item.loan ? <Undo2 /> : <ArrowUpRight />}
          {action}
        </button>
        <button
          aria-label={'History for ' + item.name}
          title="Loan history"
          onClick={() => open({ item, action: 'Loan history' })}
        >
          <History />
        </button>
      </div>
    </article>
  )
}

createRoot(document.getElementById('root')).render(<App />)
