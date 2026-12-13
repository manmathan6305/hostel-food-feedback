import { useEffect, useState } from 'react'
import './App.css'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '')
const CONNECTION_ERROR = 'Could not reach the feedback API. Check that the backend is running.'
const MEALS = ['breakfast', 'lunch', 'dinner']

async function readErrorMessage(res) {
  try {
    const body = await res.json()
    return body?.message || `Request failed (${res.status})`
  } catch {
    return `Request failed (${res.status})`
  }
}

function RoleToggle({ role, onChange }) {
  return (
    <div className="role-toggle" role="group" aria-label="View as">
      <button
        type="button"
        className={role === 'student' ? 'active' : ''}
        aria-pressed={role === 'student'}
        onClick={() => onChange('student')}
      >
        Student
      </button>
      <button
        type="button"
        className={role === 'warden' ? 'active' : ''}
        aria-pressed={role === 'warden'}
        onClick={() => onChange('warden')}
      >
        Warden
      </button>
    </div>
  )
}

function StudentView() {
  const [meal, setMeal] = useState('lunch')
  const [rating, setRating] = useState(4)
  const [comment, setComment] = useState('')
  const [status, setStatus] = useState('idle') // idle | loading | success | error
  const [message, setMessage] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (status === 'loading') return

    setStatus('loading')
    setMessage('')

    const payload = { meal, rating: Number(rating) }
    if (comment.trim()) payload.comment = comment.trim()

    try {
      const res = await fetch(`${API_BASE}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        setStatus('error')
        setMessage(await readErrorMessage(res))
        return
      }

      setStatus('success')
      setMessage('Feedback submitted successfully.')
      setComment('')
    } catch {
      setStatus('error')
      setMessage(CONNECTION_ERROR)
    }
  }

  return (
    <section className="panel">
      <h2>Submit meal feedback</h2>
      <p className="lede">Choose a meal, rate it from 1 to 5, and optionally leave a comment.</p>

      <form className="form" onSubmit={handleSubmit}>
        <label>
          Meal
          <select value={meal} onChange={(e) => setMeal(e.target.value)} disabled={status === 'loading'} required>
            {MEALS.map((m) => (
              <option key={m} value={m}>
                {m.charAt(0).toUpperCase() + m.slice(1)}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="rating" disabled={status === 'loading'}>
          <legend>Rating</legend>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="rating-option">
              <input
                type="radio"
                name="rating"
                value={n}
                checked={Number(rating) === n}
                onChange={() => setRating(n)}
              />
              {n}
            </label>
          ))}
        </fieldset>

        <label>
          <span>Comment <span className="optional">(optional)</span></span>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            disabled={status === 'loading'}
            maxLength={500}
            rows={3}
            placeholder="What was good or could improve?"
          />
          <span className="hint">{comment.length}/500</span>
        </label>

        <button type="submit" disabled={status === 'loading'}>
          {status === 'loading' ? 'Submitting…' : 'Submit feedback'}
        </button>
      </form>

      {status === 'success' && (
        <p className="banner success" role="status">
          {message}
        </p>
      )}
      {status === 'error' && (
        <p className="banner error" role="alert">
          {message}
        </p>
      )}
    </section>
  )
}

function WardenView() {
  const [mealFilter, setMealFilter] = useState('')
  const [items, setItems] = useState([])
  const [stats, setStats] = useState({ averageRating: null, count: 0 })
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [error, setError] = useState('')

  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }
    const query = mealFilter ? `?meal=${encodeURIComponent(mealFilter)}` : ''

    async function loadFeedback() {
      try {
        const [listResponse, statsResponse] = await Promise.all([
          fetch(`${API_BASE}/api/feedback${query}`, options),
          fetch(`${API_BASE}/api/feedback/stats${query}`, options),
        ])

        const failedResponse = [listResponse, statsResponse].find((response) => !response.ok)
        if (failedResponse) {
          const message = await readErrorMessage(failedResponse)
          if (!controller.signal.aborted) {
            setError(message)
            setStatus('error')
          }
          return
        }

        const [list, summary] = await Promise.all([listResponse.json(), statsResponse.json()])
        if (controller.signal.aborted) return

        setItems(list.data)
        setStats(summary.data)
        setStatus('ready')
      } catch {
        if (controller.signal.aborted) return
        setError(CONNECTION_ERROR)
        setStatus('error')
      }
    }

    loadFeedback()
    return () => controller.abort()
  }, [mealFilter, refreshCount])

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Warden dashboard</h2>
          <p className="lede">Review feedback, filter by meal, and watch the average rating.</p>
        </div>
        <button type="button" className="ghost" onClick={() => {
          setStatus('loading')
          setRefreshCount((count) => count + 1)
        }} disabled={status === 'loading'}>
          Refresh
        </button>
      </div>

      <label className="filter">
        Meal filter
        <select
          value={mealFilter}
          onChange={(e) => {
            setStatus('loading')
            setMealFilter(e.target.value)
          }}
          disabled={status === 'loading'}
        >
          <option value="">All meals</option>
          {MEALS.map((m) => (
            <option key={m} value={m}>
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </option>
          ))}
        </select>
      </label>

      {status === 'loading' && (
        <p className="banner muted" role="status">
          Loading feedback…
        </p>
      )}

      {status === 'error' && (
        <p className="banner error" role="alert">
          {error}
        </p>
      )}

      {status === 'ready' && (
        <>
          <div className="stats">
            <div>
              <span className="stat-label">Feedback count</span>
              <strong className="stat-value">{stats.count ?? 0}</strong>
            </div>
            <div>
              <span className="stat-label">Average rating</span>
              <strong className="stat-value">
                {stats.averageRating === null || stats.averageRating === undefined
                  ? '—'
                  : `${stats.averageRating.toFixed(1)}/5`}
              </strong>
            </div>
          </div>

          {items.length === 0 ? (
            <p className="banner muted empty" role="status">
              No feedback yet{mealFilter ? ` for ${mealFilter}` : ''}.
            </p>
          ) : (
            <ul className="feedback-list">
              {items.map((item) => (
                <li key={item._id}>
                  <div className="row">
                    <span className="meal-tag">{item.meal}</span>
                    <span className="stars">{item.rating}/5</span>
                    <time dateTime={item.createdAt}>
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleString()
                        : ''}
                    </time>
                  </div>
                  {item.comment ? (
                    <p className="comment">{item.comment}</p>
                  ) : (
                    <p className="comment muted">No comment</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

export default function App() {
  const [role, setRole] = useState('student')

  return (
    <div className="app">
      <header className="header">
        <div>
          <p className="eyebrow">Hostel Food Feedback Tracker</p>
          <h1>Meal feedback</h1>
        </div>
        <RoleToggle role={role} onChange={setRole} />
      </header>

      <main>{role === 'student' ? <StudentView /> : <WardenView />}</main>
    </div>
  )
}