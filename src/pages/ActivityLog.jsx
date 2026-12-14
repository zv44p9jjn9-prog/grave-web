import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  MdOutlineGridView,
  MdOutlineLogin,
  MdOutlineLogout,
  MdOutlineHistory,
  MdSearch,
} from 'react-icons/md'
import { db } from '../lib/db'
import { TABLES } from '../lib/activity'
import { formatDate, formatTime } from '../lib/format'
import { PageHead, Panel, TableFooter, Note } from '../components/ui'
import './activity-log.css'

const PAGE_SIZE = 20

export default function ActivityLog() {
  const [events, setEvents] = useState([])
  const [count, setCount] = useState(0)
  const [search, setSearch] = useState('')
  const [applied, setApplied] = useState('')
  const [page, setPage] = useState(1)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    const load = async () => {
      const from = (page - 1) * PAGE_SIZE
      let query = db.from(TABLES.activity).select('*', { count: 'exact' })
      const q = applied.trim()
      if (q) query = query.or(`description.ilike.%${q}%,actor_name.ilike.%${q}%,action.ilike.%${q}%`)

      const { data, count: total, error } = await query
        .order('created_at', { ascending: false })
        .range(from, from + PAGE_SIZE - 1)

      if (error) {
        console.error('Activity log unavailable:', error.message)
        setUnavailable(true)
        return
      }
      setUnavailable(false)
      setEvents(data)
      setCount(total || 0)
    }
    load()
  }, [applied, page])

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE))
  const first = count === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const last = Math.min(page * PAGE_SIZE, count)

  return (
    <>
      <PageHead title="Activity log" description="A running record of changes made in the administration portal, newest first.">
        <Link className="btn" to="/dashboard">
          <MdOutlineGridView /> Dashboard
        </Link>
      </PageHead>

      {unavailable && (
        <Note tone="cream" icon={<MdOutlineHistory />}>
          The activity log isn’t available yet — this page reads from the <code>{TABLES.activity}</code> table, which
          couldn’t be found.
        </Note>
      )}

      <Panel>
        <div className="log-head">
          <div>
            <h2 className="panel-title">Recent activity</h2>
            <p className="panel-sub">{count} recorded events</p>
          </div>
          <form
            className="log-search"
            onSubmit={(e) => {
              e.preventDefault()
              setApplied(search)
              setPage(1)
            }}
          >
            <label>
              <MdSearch aria-hidden="true" />
              <input type="text" placeholder="Search the log…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <button type="submit" className="btn btn-soft">
              <MdSearch /> Search
            </button>
          </form>
        </div>

        <ul className="log-list">
          {events.map((ev) => (
            <li key={ev.id}>
              <span className="log-icon">{ev.action === 'logout' ? <MdOutlineLogout /> : <MdOutlineLogin />}</span>
              <div className="log-text">
                <p>{ev.description}</p>
                <span>
                  {ev.action ? ev.action.charAt(0).toUpperCase() + ev.action.slice(1) : 'Event'}
                  {ev.actor_name ? ` · ${ev.actor_name}` : ''}
                </span>
              </div>
              <div className="log-when">
                <span>{formatDate(ev.created_at)}</span>
                <span>{formatTime(ev.created_at)}</span>
              </div>
            </li>
          ))}
          {events.length === 0 && <li className="empty">No activity recorded yet.</li>}
        </ul>

        <TableFooter
          summary={`Showing ${first}–${last} of ${count.toLocaleString()} events`}
          page={page}
          totalPages={totalPages}
          onChange={setPage}
        />
      </Panel>
    </>
  )
}