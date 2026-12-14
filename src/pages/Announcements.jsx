import { useEffect, useState } from 'react'
import {
  MdOutlineOpenInNew,
  MdOutlineAdd,
  MdOutlineCampaign,
  MdOutlineVisibility,
  MdOutlineVisibilityOff,
  MdOutlineBookmarkBorder,
  MdOutlineAccessTime,
  MdOutlineEdit,
  MdOutlineDeleteOutline,
} from 'react-icons/md'
import { db } from '../lib/db'
import { TABLES } from '../lib/activity'
import { formatDate, dateRange, noticeState, PUBLIC_SITE_URL } from '../lib/format'
import {
  PageHead,
  StatGrid,
  StatTile,
  Panel,
  PanelHead,
  FilterForm,
  Pill,
  IconButton,
  TableFooter,
  Modal,
  Field,
  Note,
} from '../components/ui'
import './announcements.css'

const PAGE_SIZE = 10
const CATEGORIES = ['Event', 'Maintenance', 'General notice']

const EMPTY = {
  title: '',
  body: '',
  category: 'General notice',
  starts_on: '',
  ends_on: '',
  pinned: false,
  status: 'published',
}

export default function Announcements() {
  const [notices, setNotices] = useState([])
  const [filters, setFilters] = useState({ q: '', category: 'all', status: 'all' })
  const [page, setPage] = useState(1)
  const [unavailable, setUnavailable] = useState(false)
  const [editing, setEditing] = useState(null) // { id?, values }
  const [error, setError] = useState('')
  const [author, setAuthor] = useState('')

  const fetchNotices = async () => {
    const { data, error: err } = await db
      .from(TABLES.announcements)
      .select('*')
      .order('created_at', { ascending: false })
    if (err) {
      console.error('Announcements unavailable:', err.message)
      setUnavailable(true)
      return
    }
    setUnavailable(false)
    setNotices(data)
  }

  useEffect(() => {
    fetchNotices()
    db.auth.getUser().then(async ({ data }) => {
      const user = data?.user
      if (!user) return
      const { data: me } = await db.from('user_management').select('full_name').eq('id', user.id).maybeSingle()
      setAuthor(me?.full_name || user.email || '')
    })
  }, [])

  const stateOf = (n) => noticeState(n)
  const count = (s) => notices.filter((n) => stateOf(n) === s).length

  const filtered = notices.filter((n) => {
    const s = filters.q.trim().toLowerCase()
    const okSearch = !s || n.title?.toLowerCase().includes(s) || n.body?.toLowerCase().includes(s)
    const okCat = filters.category === 'all' || n.category === filters.category
    const okStatus = filters.status === 'all' || stateOf(n) === filters.status
    return okSearch && okCat && okStatus
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const first = filtered.length === 0 ? 0 : (current - 1) * PAGE_SIZE + 1
  const last = Math.min(current * PAGE_SIZE, filtered.length)

  const openEdit = (n) =>
    setEditing({
      id: n.id,
      values: {
        title: n.title ?? '',
        body: n.body ?? '',
        category: n.category ?? 'General notice',
        starts_on: n.starts_on ? String(n.starts_on).slice(0, 10) : '',
        ends_on: n.ends_on ? String(n.ends_on).slice(0, 10) : '',
        pinned: !!n.pinned,
        status: String(n.status || 'draft').toLowerCase(),
      },
    })

  const setValue = (field) => (e) =>
    setEditing({
      ...editing,
      values: { ...editing.values, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value },
    })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const v = editing.values
    const payload = {
      title: v.title.trim(),
      body: v.body.trim(),
      category: v.category,
      starts_on: v.starts_on || null,
      ends_on: v.ends_on || null,
      pinned: v.pinned,
      status: v.status,
    }

    const { error: err } = editing.id
      ? await db.from(TABLES.announcements).update(payload).eq('id', editing.id)
      : await db.from(TABLES.announcements).insert([{ ...payload, author }])

    if (err) {
      setError(err.message)
      return
    }
    setEditing(null)
    fetchNotices()
  }

  const toggleVisible = async (n) => {
    const status = String(n.status).toLowerCase() === 'published' ? 'draft' : 'published'
    const { error: err } = await db.from(TABLES.announcements).update({ status }).eq('id', n.id)
    if (err) {
      window.alert(err.message)
      return
    }
    fetchNotices()
  }

  const handleDelete = async (n) => {
    if (!window.confirm(`Delete "${n.title}"? This cannot be undone.`)) return
    const { error: err } = await db.from(TABLES.announcements).delete().eq('id', n.id)
    if (err) {
      window.alert(err.message)
      return
    }
    fetchNotices()
  }

  return (
    <>
      <PageHead
        title="Announcements"
        description="Post park notices, service changes, and events. Published announcements appear on the public home page and the announcements board."
      >
        {PUBLIC_SITE_URL && (
          <a className="btn" href={PUBLIC_SITE_URL} target="_blank" rel="noreferrer">
            <MdOutlineOpenInNew /> Public board
          </a>
        )}
        <button type="button" className="btn btn-primary" onClick={() => setEditing({ values: EMPTY })} disabled={unavailable}>
          <MdOutlineAdd /> New announcement
        </button>
      </PageHead>

      {unavailable && (
        <Note tone="cream" icon={<MdOutlineCampaign />}>
          Announcements aren’t available yet — this page reads from the <code>{TABLES.announcements}</code> table, which
          couldn’t be found.
        </Note>
      )}

      <StatGrid>
        <StatTile tone="blue" label="All announcements" value={notices.length} note="Notices written" icon={<MdOutlineCampaign />} />
        <StatTile tone="green" label="Live now" value={count('live')} note="Visible to visitors" icon={<MdOutlineVisibility />} />
        <StatTile tone="cream" label="Pinned" value={notices.filter((n) => n.pinned).length} note="Highlighted at the top" icon={<MdOutlineBookmarkBorder />} />
        <StatTile tone="lime" label="Scheduled" value={count('scheduled')} note="Waiting to go live" icon={<MdOutlineAccessTime />} />
        <StatTile tone="white" label="Drafts" value={count('draft')} note="Not yet published" icon={<MdOutlineEdit />} />
      </StatGrid>

      <Panel>
        <PanelHead title="Notice board" subtitle="Search titles and notice text, or filter by category and status">
          <FilterForm
            placeholder="Search announcements…"
            values={filters}
            onApply={(v) => {
              setFilters(v)
              setPage(1)
            }}
            selects={[
              {
                key: 'category',
                label: 'Category',
                options: [{ value: 'all', label: 'Any category' }, ...CATEGORIES.map((c) => ({ value: c, label: c }))],
              },
              {
                key: 'status',
                label: 'Status',
                options: [
                  { value: 'all', label: 'Any status' },
                  { value: 'live', label: 'Published' },
                  { value: 'scheduled', label: 'Scheduled' },
                  { value: 'draft', label: 'Draft' },
                  { value: 'expired', label: 'Expired' },
                ],
              },
            ]}
          />
        </PanelHead>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Announcement</th>
                <th>Category</th>
                <th>Visibility</th>
                <th>Author</th>
                <th>Status</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={6} className="empty">No announcements to show.</td></tr>
              ) : (
                pageRows.map((n) => {
                  const state = stateOf(n)
                  return (
                    <tr key={n.id}>
                      <td className="notice-cell">
                        <div className="notice-title">
                          <b>{n.title}</b>
                          {n.pinned && (
                            <span className="pinned"><MdOutlineBookmarkBorder /> PINNED</span>
                          )}
                        </div>
                        <p className="notice-excerpt">{n.body}</p>
                      </td>
                      <td>{n.category && <span className="chip">{n.category}</span>}</td>
                      <td>
                        <span className="cell-main normal">{dateRange(n.starts_on, n.ends_on)}</span>
                        <span className="cell-sub">{state === 'draft' ? 'Draft' : 'Published'}</span>
                      </td>
                      <td>
                        <span className="cell-main normal">{n.author || '—'}</span>
                        <span className="cell-sub">{formatDate(n.created_at)}</span>
                      </td>
                      <td>
                        <Pill status={state === 'live' ? 'published' : state} />
                      </td>
                      <td>
                        <div className="actions-cell">
                          <button type="button" className="btn btn-sm" onClick={() => openEdit(n)}>
                            <MdOutlineEdit /> Edit
                          </button>
                          <IconButton
                            label={state === 'draft' ? 'Publish' : 'Hide from visitors'}
                            onClick={() => toggleVisible(n)}
                          >
                            {state === 'draft' ? <MdOutlineVisibility /> : <MdOutlineVisibilityOff />}
                          </IconButton>
                          <IconButton label="Delete" danger onClick={() => handleDelete(n)}>
                            <MdOutlineDeleteOutline />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <TableFooter
          summary={`Showing ${first}–${last} of ${filtered.length.toLocaleString()} announcements`}
          page={current}
          totalPages={totalPages}
          onChange={setPage}
        />
      </Panel>

      {editing && (
        <Modal
          wide
          title={editing.id ? 'Edit announcement' : 'New announcement'}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" form="notice-form" className="btn btn-primary">
                {editing.id ? 'Save changes' : 'Save announcement'}
              </button>
            </>
          }
        >
          <form id="notice-form" onSubmit={handleSubmit} className="form-grid">
            <Field label="Title" htmlFor="n-title" full>
              <input id="n-title" type="text" value={editing.values.title} onChange={setValue('title')} required />
            </Field>
            <Field label="Category" htmlFor="n-cat">
              <select id="n-cat" value={editing.values.category} onChange={setValue('category')}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Visibility" htmlFor="n-status">
              <select id="n-status" value={editing.values.status} onChange={setValue('status')}>
                <option value="published">Publish</option>
                <option value="draft">Save as draft</option>
              </select>
            </Field>
            <Field label="Message" htmlFor="n-body" full>
              <textarea id="n-body" rows={4} value={editing.values.body} onChange={setValue('body')} required />
            </Field>
            <Field label="Starts on" htmlFor="n-start">
              <input id="n-start" type="date" value={editing.values.starts_on} onChange={setValue('starts_on')} />
            </Field>
            <Field label="Ends on" htmlFor="n-end">
              <input id="n-end" type="date" value={editing.values.ends_on} onChange={setValue('ends_on')} />
            </Field>
            <label className="check-row full-row">
              <input type="checkbox" checked={editing.values.pinned} onChange={setValue('pinned')} />
              Pin to the top of the board
            </label>
          </form>
          {error && <p className="form-error">{error}</p>}
        </Modal>
      )}
    </>
  )
}