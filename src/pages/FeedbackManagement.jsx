import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  MdOutlineOpenInNew,
  MdOutlineQrCode2,
  MdOutlineChatBubbleOutline,
  MdOutlineStarBorder,
  MdOutlineCheckCircle,
  MdOutlineNotificationsNone,
  MdOutlineAutoAwesome,
  MdOutlineEdit,
  MdOutlineDeleteOutline,
  MdOutlineThumbUpAlt,
  MdOutlineMarkEmailRead,
} from 'react-icons/md'
import { db } from '../lib/db'
import { formatDate, formatTime, PUBLIC_SITE_URL } from '../lib/format'
import {
  PageHead,
  StatGrid,
  StatTile,
  Panel,
  PanelHead,
  FilterForm,
  Pill,
  Avatar,
  Stars,
  IconButton,
  TableFooter,
  Modal,
} from '../components/ui'
import './feedback-management.css'
import { logActivity } from '../lib/activity'

const PAGE_SIZE = 10

export default function FeedbackManagement() {
  const [feedback, setFeedback] = useState([])
  const [filters, setFilters] = useState({ q: '', rating: 'all', status: 'all' })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const fetchFeedback = async () => {
    const { data, error } = await db
      .from('feedback_management')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) {
      console.error('Error fetching feedback:', error.message)
      setLoading(false)
      return
    }
    setFeedback(data)
    setLoading(false)
  }

  useEffect(() => {
    fetchFeedback()
  }, [])

  // Open / Resolved only appears when the table has a "status" column
  const hasStatus = feedback.some((f) => 'status' in f)
  const statusOf = (f) => String(f.status || 'open').toLowerCase()

  const rated = feedback.filter((f) => Number(f.rating) > 0)
  const average = rated.length ? rated.reduce((s, f) => s + Number(f.rating), 0) / rated.length : null
  const fiveStar = feedback.filter((f) => Number(f.rating) === 5).length
  const positive = feedback.filter((f) => Number(f.rating) >= 4).length
  const resolved = feedback.filter((f) => statusOf(f) === 'resolved').length

  const filtered = feedback.filter((f) => {
    const s = filters.q.trim().toLowerCase()
    const okSearch =
      !s ||
      f.name?.toLowerCase().includes(s) ||
      f.email?.toLowerCase().includes(s) ||
      f.message?.toLowerCase().includes(s)
    const okRating = filters.rating === 'all' || Number(f.rating) === Number(filters.rating)
    const okStatus = filters.status === 'all' || statusOf(f) === filters.status
    return okSearch && okRating && okStatus
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const first = filtered.length === 0 ? 0 : (current - 1) * PAGE_SIZE + 1
  const last = Math.min(current * PAGE_SIZE, filtered.length)

  const toggleResolved = async (f) => {
    const status = statusOf(f) === 'resolved' ? 'open' : 'resolved'
    const { error } = await db.from('feedback_management').update({ status }).eq('id', f.id)
    if (error) {
      window.alert(error.message)
      return
    }
    logActivity('update', `Marked feedback from ${f.name} as ${status}`)
    if (selected?.id === f.id) setSelected({ ...selected, status })
    fetchFeedback()
  }

  const requestDelete = (f) => {
  setDeleteError('')
  setDeleteTarget(f)
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setDeleteError('')
    const { error } = await db.from('feedback_management').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) {
      setDeleteError('Failed to delete message. ' + error.message)
      return
    }
    logActivity('delete', `Deleted feedback from ${deleteTarget.name}`)
    if (selected?.id === deleteTarget.id) setSelected(null)
    setDeleteTarget(null)
    fetchFeedback()
  }

  const mailto = (f) =>
    `mailto:${f.email}?subject=${encodeURIComponent('Re: your message to the cemetery')}`

  const selects = [
    {
      key: 'rating',
      label: 'Rating',
      options: [
        { value: 'all', label: 'Any rating' },
        ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n > 1 ? 's' : ''}` })),
      ],
    },
  ]
  if (hasStatus) {
    selects.push({
      key: 'status',
      label: 'Status',
      options: [
        { value: 'all', label: 'Any status' },
        { value: 'open', label: 'Open' },
        { value: 'resolved', label: 'Resolved' },
      ],
    })
  }

  return (
    <>
      <PageHead
        title="Feedback management"
        description="Messages and memorial tributes left by visitors. Reply, resolve, or archive each one."
      >
        {PUBLIC_SITE_URL && (
          <a className="btn" href={PUBLIC_SITE_URL} target="_blank" rel="noreferrer">
            <MdOutlineOpenInNew /> Public site
          </a>
        )}
        <Link className="btn btn-primary" to="/qr">
          <MdOutlineQrCode2 /> QR codes
        </Link>
      </PageHead>

      <StatGrid>
        <StatTile tone="blue" label="Total messages" value={feedback.length} note="All time" icon={<MdOutlineChatBubbleOutline />} />
        <StatTile
          tone="cream"
          label="Average rating"
          value={average === null ? '—' : <>{average.toFixed(1)} <small>/ 5</small></>}
          icon={<MdOutlineStarBorder />}
        >
          <Stars value={average} />
        </StatTile>
        {hasStatus ? (
          <>
            <StatTile tone="green" label="Resolved" value={resolved} note="Closed by the office" icon={<MdOutlineCheckCircle />} />
            <StatTile tone="lime" label="Open" value={feedback.length - resolved} note="Needs a reply" icon={<MdOutlineNotificationsNone />} />
          </>
        ) : (
          <>
            <StatTile tone="green" label="Positive" value={positive} note="Rated 4 or 5 stars" icon={<MdOutlineThumbUpAlt />} />
            <StatTile tone="lime" label="Latest" value={feedback[0] ? formatDate(feedback[0].created_at) : '—'} note="Most recent message" icon={<MdOutlineNotificationsNone />} />
          </>
        )}
        <StatTile tone="white" label="Five-star" value={fiveStar} note="Highest rating" icon={<MdOutlineAutoAwesome />} />
      </StatGrid>

      <Panel>
        <PanelHead title="Inbox" subtitle="Search names, emails, and message text">
          <FilterForm
            placeholder="Search feedback…"
            values={filters}
            selects={selects}
            onApply={(v) => {
              setFilters(v)
              setPage(1)
            }}
          />
        </PanelHead>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>From</th>
                <th>Message</th>
                <th>Rating</th>
                <th>Date</th>
                {hasStatus && <th>Status</th>}
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={hasStatus ? 6 : 5} className="empty">
                    {loading ? 'Loading…' : 'No feedback to show yet.'}
                  </td>
                </tr>
              ) : (
                pageRows.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <div className="cell-flex">
                        <Avatar name={f.name} size={42} />
                        <div>
                          <span className="cell-main">{f.name}</span>
                          <span className="cell-sub">{f.email}</span>
                        </div>
                      </div>
                    </td>
                    <td><div className="fb-message">{f.message}</div></td>
                    <td>
                      <Stars value={f.rating} />
                      <span className="cell-sub">{f.rating} / 5</span>
                    </td>
                    <td>
                      <span className="cell-main">{formatDate(f.created_at)}</span>
                      <span className="cell-sub">{formatTime(f.created_at)}</span>
                    </td>
                    {hasStatus && <td><Pill status={statusOf(f)} /></td>}
                    <td>
                      <div className="actions-cell">
                        <button type="button" className="btn btn-sm" onClick={() => setSelected(f)}>
                          <MdOutlineEdit /> Reply
                        </button>
                        <IconButton label="Delete" danger onClick={() => requestDelete(f)}>
                          <MdOutlineDeleteOutline />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TableFooter
          summary={`Showing ${first}–${last} of ${filtered.length.toLocaleString()} messages`}
          page={current}
          totalPages={totalPages}
          onChange={setPage}
        />
      </Panel>

      {selected && (
        <Modal
          title="Feedback details"
          onClose={() => setSelected(null)}
          footer={
            <>
              {hasStatus && (
                <button type="button" className="btn" onClick={() => toggleResolved(selected)}>
                  <MdOutlineMarkEmailRead /> {statusOf(selected) === 'resolved' ? 'Reopen' : 'Mark resolved'}
                </button>
              )}
              <a className="btn btn-primary" href={mailto(selected)}>Reply by email</a>
            </>
          }
        >
          <div className="cell-flex fb-who">
            <Avatar name={selected.name} size={46} />
            <div>
              <span className="cell-main">{selected.name}</span>
              <span className="cell-sub">{selected.email}</span>
            </div>
          </div>
          <div className="fb-meta">
            <Stars value={selected.rating} />
            <span>{selected.rating} / 5 · {formatDate(selected.created_at)} {formatTime(selected.created_at)}</span>
          </div>
          <p className="fb-full">{selected.message}</p>
        </Modal>
      )}

      {deleteTarget && (
        <Modal
          title="Delete message"
          onClose={() => !deleting && setDeleteTarget(null)}
          footer={
            <>
              <button type="button" className="btn" disabled={deleting} onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" disabled={deleting} onClick={confirmDelete}>
                {deleting ? 'Deleting…' : 'Delete message'}
              </button>
            </>
          }
        >
          <div className="cell-flex fb-who">
            <Avatar name={deleteTarget.name} size={46} />
            <div>
              <span className="cell-main">{deleteTarget.name}</span>
              <span className="cell-sub">{deleteTarget.email}</span>
            </div>
          </div>
          <p className="invite-text">
            Are you sure you want to delete this message? This cannot be undone.
          </p>
          {deleteError && <p className="form-error">{deleteError}</p>}
        </Modal>
      )}
    </>
  )
}