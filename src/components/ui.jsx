import { useEffect, useState } from 'react'
import {
  MdSearch,
  MdOutlineFilterAlt,
  MdKeyboardArrowDown,
  MdChevronLeft,
  MdChevronRight,
  MdClose,
  MdStar,
  MdStarBorder,
} from 'react-icons/md'
import { getInitials, colorFor } from '../lib/format'
import './ui.css'

/* ---------- Page header (title, description, actions) ---------- */
export function PageHead({ title, description, children }) {
  return (
    <div className="page-head">
      <div className="page-head-text">
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-desc">{description}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  )
}

/* ---------- Stat tiles ---------- */
export function StatGrid({ children }) {
  return <div className="stat-grid">{children}</div>
}

// tone: blue | green | lime | cream | white
export function StatTile({ tone = 'white', label, value, note, icon, children }) {
  return (
    <div className={`stat-tile tone-${tone}`}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {icon && <span className="stat-icon">{icon}</span>}
      </div>
      <strong className="stat-value">{value}</strong>
      {children}
      {note && <span className="stat-note">{note}</span>}
    </div>
  )
}

/* ---------- Panels ---------- */
export function Panel({ children, className = '' }) {
  return <section className={`panel ${className}`}>{children}</section>
}

export function PanelHead({ title, subtitle, children }) {
  return (
    <div className="panel-head">
      <div className="panel-head-text">
        <h2 className="panel-title">{title}</h2>
        {subtitle && <p className="panel-sub">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

/* ---------- Search + selects + Filter button ----------
   values: { q, ...selectKeys }   onApply(values) runs when "Filter" is pressed */
export function FilterForm({ placeholder, selects = [], values, onApply }) {
  const [draft, setDraft] = useState(values)
  const set = (key) => (e) => setDraft({ ...draft, [key]: e.target.value })

  return (
    <form
      className="filter-form"
      onSubmit={(e) => {
        e.preventDefault()
        onApply(draft)
      }}
    >
      <label className="filter-search">
        <MdSearch aria-hidden="true" />
        <input
          type="text"
          placeholder={placeholder}
          value={draft.q}
          onChange={set('q')}
        />
      </label>

      {selects.map((s) => (
        <div className="filter-select" key={s.key}>
          <select value={draft[s.key]} onChange={set(s.key)} aria-label={s.label}>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <MdKeyboardArrowDown aria-hidden="true" />
        </div>
      ))}

      <button type="submit" className="btn btn-soft">
        <MdOutlineFilterAlt aria-hidden="true" />
        Filter
      </button>
    </form>
  )
}

/* ---------- Status pill ---------- */
const TONES = {
  occupied: 'red',
  active: 'green',
  published: 'green',
  live: 'green',
  resolved: 'green',
  verified: 'green',
  available: 'lime',
  reserved: 'gray',
  upcoming: 'cream',
  pending: 'cream',
  open: 'cream',
  scheduled: 'cream',
  unverified: 'cream',
  suspended: 'red',
  inactive: 'gray',
  draft: 'gray',
  expired: 'gray',
}
export const statusTone = (s) => TONES[String(s || '').toLowerCase()] || 'gray'

export function Pill({ status, tone, plain, children }) {
  const label =
    children ??
    (status ? String(status).charAt(0).toUpperCase() + String(status).slice(1) : '')
  return (
    <span className={`pill pill-${tone || statusTone(status)} ${plain ? 'pill-plain' : ''}`}>
      {label}
    </span>
  )
}

/* ---------- Avatar (rounded square with initials) ---------- */
export function Avatar({ name, color, size = 40 }) {
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.35),
        background: color || colorFor(name),
      }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  )
}

/* ---------- Buttons ---------- */
export function IconButton({ label, onClick, danger, disabled, children }) {
  return (
    <button
      type="button"
      className={`icon-btn ${danger ? 'danger' : ''}`}
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}

/* ---------- Stars ---------- */
export function Stars({ value }) {
  const filled = Math.round(Number(value) || 0)
  return (
    <span className="stars" aria-label={`${filled} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (n <= filled ? <MdStar key={n} /> : <MdStarBorder key={n} />))}
    </span>
  )
}

/* ---------- Pagination ---------- */
export function Pagination({ page, totalPages, onChange }) {
  const items = []
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) items.push(i)
    else if (items[items.length - 1] !== '…') items.push('…')
  }

  return (
    <div className="pager">
      <button type="button" disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <MdChevronLeft />
      </button>
      {items.map((n, i) =>
        n === '…' ? (
          <span key={`gap-${i}`} className="pager-gap">…</span>
        ) : (
          <button
            key={n}
            type="button"
            className={n === page ? 'active' : ''}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        )
      )}
      <button type="button" disabled={page === totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <MdChevronRight />
      </button>
    </div>
  )
}

export function TableFooter({ summary, page, totalPages, onChange }) {
  return (
    <div className="pager-bar">
      <span>{summary}</span>
      {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onChange={onChange} />}
    </div>
  )
}

/* ---------- Info note ---------- */
export function Note({ tone = 'blue', icon, children }) {
  return (
    <div className={`note note-${tone}`}>
      {icon}
      <div>{children}</div>
    </div>
  )
}

/* ---------- Modal ---------- */
export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`modal-card ${wide ? 'wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <MdClose />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  )
}

/* ---------- Form field ---------- */
export function Field({ label, htmlFor, full, hint, children }) {
  return (
    <div className={`field ${full ? 'full' : ''}`}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  )
}