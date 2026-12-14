import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  MdOutlineGridView,
  MdOutlineCheckCircle,
  MdOutlineLayers,
  MdOutlinePeopleAlt,
  MdOutlineStarBorder,
  MdOutlineAdd,
  MdOutlineMap,
  MdArrowForward,
  MdSearch,
  MdOutlineQrCode2,
  MdOutlineCampaign,
  MdOutlineLogin,
  MdOutlineLogout,
  MdOutlineAccessTime,
  MdOutlineBookmarkBorder,
} from 'react-icons/md'
import { db } from '../lib/db'
import { TABLES } from '../lib/activity'
import { formatDate, timeAgo, noticeState, dateRange } from '../lib/format'
import { STATUSES, withPlotStatus } from '../lib/plots'
import { PageHead, StatGrid, StatTile, Panel, Avatar, Stars } from '../components/ui'
import MapView from '../components/MapView'
import './dashboard.css'

const rows = (res) => (res.error ? [] : res.data ?? [])

function Donut({ percent }) {
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 130 130" className="donut" role="img" aria-label={`${percent}% used`}>
      <circle cx="65" cy="65" r={r} className="donut-track" />
      <circle
        cx="65"
        cy="65"
        r={r}
        className="donut-fill"
        strokeDasharray={`${(c * percent) / 100} ${c}`}
        transform="rotate(-90 65 65)"
      />
      <text x="65" y="70" textAnchor="middle" className="donut-num">{percent}%</text>
      <text x="65" y="88" textAnchor="middle" className="donut-lbl">USED</text>
    </svg>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [quick, setQuick] = useState('')
  const [data, setData] = useState({
    name: '',
    graves: [],
    users: [],
    feedback: [],
    qr: [],
    notices: [],
    activity: [],
  })

  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await db.auth.getUser()

      const [me, graves, users, feedback, qr, notices, activity] = await Promise.all([
        user
          ? db.from('user_management').select('full_name').eq('id', user.id).maybeSingle()
          : Promise.resolve({ data: null }),
        db.from('grave_management').select('*').order('plot_no', { ascending: true }),
        db.from('user_management').select('id, status'),
        db.from('feedback_management').select('*').order('created_at', { ascending: false }),
        db.from('qr_management').select('*'),
        db.from(TABLES.announcements).select('*').order('created_at', { ascending: false }),
        db.from(TABLES.activity).select('*').order('created_at', { ascending: false }).limit(6),
      ])

      setData({
        name: me.data?.full_name || user?.user_metadata?.full_name || '',
        graves: withPlotStatus(rows(graves)),
        users: rows(users),
        feedback: rows(feedback),
        qr: rows(qr),
        notices: rows(notices),
        activity: rows(activity),
      })
      setLoading(false)
    }
    load()
  }, [])

  const { graves, users, feedback, qr, notices, activity } = data

  const total = graves.length
  const occupied = graves.filter((g) => g.status === 'occupied').length
  const available = graves.filter((g) => g.status === 'available').length
  const reserved = graves.filter((g) => g.status === 'reserved').length
  const percent = total ? Math.round((occupied / total) * 100) : 0
  const upcoming = graves.filter((g) => g.status === 'upcoming').length
  const ORDER = ['NW', 'NE', 'SW', 'SE']
  const sectionNames = [...new Set(graves.map((g) => g.section).filter(Boolean))].sort(
    (a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b)
  )
  const sectionCount = sectionNames.length
  const countIn = (status, section) =>
    graves.filter((g) => g.status === status && (!section || g.section === section)).length
  const share = (n) => (total ? Math.round((n / total) * 100) : 0)

  const ratings = feedback.map((f) => Number(f.rating)).filter((n) => n > 0)
  const average = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null
  const pending = users.filter((u) => u.status === 'pending').length

  const qrActive = qr.filter((q) => q.status === 'active').length
  const hasScans = qr.some((q) => q.scan_count != null)
  const scans = qr.reduce((sum, q) => sum + (Number(q.scan_count) || 0), 0)

  const liveNotices = notices
    .filter((n) => noticeState(n) === 'live')
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))

  const recentBurials = graves
    .filter((g) => g.status === 'occupied' && g.occupant)
    .sort((a, b) => String(b.burial_date || '').localeCompare(String(a.burial_date || '')))
    .slice(0, 5)

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const firstName = data.name.split(' ')[0]

  const show = (v) => (loading ? '…' : v.toLocaleString())

  const handleQuick = (e) => {
    e.preventDefault()
    navigate(`/graves?q=${encodeURIComponent(quick.trim())}`)
  }

  return (
    <>
      <PageHead
        title={firstName ? `${greeting}, ${firstName}` : greeting}
        description="Here is the state of the park today — burial records, map occupancy, and the messages families have left for you."
      >
        <Link className="btn" to="/graves?new=1">
          <MdOutlineAdd /> Add grave plot
        </Link>
        <Link className="btn btn-blue" to="/map">
          <MdOutlineMap /> View map
        </Link>
      </PageHead>

      <StatGrid>
        <StatTile tone="blue" label="Total plots" value={show(total)} note={`Across ${sectionCount} sections`} icon={<MdOutlineGridView />} />
        <StatTile tone="green" label="Available" value={show(available)} note={`${share(available)}% of all plots`} icon={<MdOutlineLayers />} />
        <StatTile tone="lime" label="Occupied" value={show(occupied)} note={`${share(occupied)}% of all plots`} icon={<MdOutlineCheckCircle />} />
        <StatTile tone="cream" label="Not yet offered" value={show(reserved)} note={'Reserved'} icon={<MdOutlineBookmarkBorder />} />
        <StatTile tone="white" label="Upcoming activity" value={show(upcoming)} note={'Reserved'} icon={<MdOutlineAccessTime />} />
      </StatGrid>

      <StatGrid>
        <StatTile
          tone="cream"
          label="Registered users"
          value={show(users.length)}
          note={`${pending} pending approval`}
          icon={<MdOutlinePeopleAlt />}
        />
        <StatTile
          tone="white"
          label="Average rating"
          value={
            loading ? '…' : average === null ? '—' : (
              <>
                {average.toFixed(1)} <small>/ 5</small>
              </>
            )
          }
          note={`${feedback.length} reviews`}
          icon={<MdOutlineStarBorder />}
        >
          <Stars value={average} />
        </StatTile>
      </StatGrid>

      <div className="dash-columns">
        <div className="dash-left">
          <Panel>
            <div className="card-head">
              <div>
                <h2 className="panel-title">Cemetery map</h2>
                <p className="panel-sub">A live view of every section and plot. Click a plot to open its record.</p>
              </div>
              <div className="card-head-actions">
                <span className="pill pill-lime">{percent}% occupied</span>
                <Link className="btn btn-sm" to="/map">
                  View map <MdArrowForward />
                </Link>
              </div>
            </div>
            <MapView
              graves={graves}
              height={420}
              onSelect={(g) => navigate(`/graves?q=${encodeURIComponent(g.plot_no)}`)}
            />
            <div className="map-foot">
              {STATUSES.map(([key, label]) => (
                <span className="legend" key={key}><i className={`dot ${key}`} /> {label}</span>
              ))}
              <span className="map-tip">Tip: click a plot to manage it</span>
            </div>
          </Panel>

          <div className="dash-trio">
            <Panel>
              <div className="card-head">
                <div>
                  <h2 className="panel-title">Recent feedback</h2>
                  <p className="panel-sub">Messages left by visiting families</p>
                </div>
                <Link className="text-link" to="/feedback">All</Link>
              </div>
              <ul className="mini-list">
                {feedback.slice(0, 4).map((f) => (
                  <li key={f.id}>
                    <Avatar name={f.name} size={40} />
                    <div className="mini-body">
                      <div className="mini-row">
                        <b>{f.name}</b>
                        <Stars value={f.rating} />
                      </div>
                      <p className="mini-text">{f.message}</p>
                      <span className="mini-meta"><MdOutlineAccessTime /> {timeAgo(f.created_at)}</span>
                    </div>
                  </li>
                ))}
                {!loading && feedback.length === 0 && <li className="empty">No feedback yet.</li>}
              </ul>
            </Panel>

            <Panel>
              <div className="card-head">
                <div>
                  <h2 className="panel-title">Recent burials</h2>
                  <p className="panel-sub">Latest memorial records</p>
                </div>
                <Link className="text-link" to="/graves">All</Link>
              </div>
              <ul className="mini-list">
                {recentBurials.map((g) => (
                  <li key={g.id}>
                    <Avatar name={g.occupant} color="#7a9445" size={40} />
                    <div className="mini-body">
                      <b>{g.occupant}</b>
                      <span className="mini-meta">Plot {g.plot_no}{g.section ? ` · ${g.section}` : ''}</span>
                    </div>
                    <span className="mini-date">{formatDate(g.burial_date)}</span>
                  </li>
                ))}
                {!loading && recentBurials.length === 0 && <li className="empty">No burials recorded yet.</li>}
              </ul>
              <div className="card-foot">
                <span>{occupied} occupied plots in total</span>
                <Link className="text-link" to="/graves?new=1">Add grave</Link>
              </div>
            </Panel>

            <Panel>
              <div className="card-head">
                <div>
                  <h2 className="panel-title">Activity</h2>
                  <p className="panel-sub">What changed recently</p>
                </div>
                <Link className="text-link" to="/activity">Log</Link>
              </div>
              <ul className="timeline">
                {activity.map((a) => (
                  <li key={a.id}>
                    <span className="tl-icon">
                      {a.action === 'logout' ? <MdOutlineLogout /> : <MdOutlineLogin />}
                    </span>
                    <div>
                      <p>{a.description}</p>
                      <span className="mini-meta">{timeAgo(a.created_at)}</span>
                    </div>
                  </li>
                ))}
                {!loading && activity.length === 0 && <li className="empty">No activity recorded yet.</li>}
              </ul>
            </Panel>
          </div>
        </div>

        <div className="dash-right">
          <section className="quick-find">
            <span className="qf-eyebrow">Quick find</span>
            <h2>Locate a grave in seconds.</h2>
            <p>Search by occupant name, section, or plot number and jump straight to the record.</p>
            <form onSubmit={handleQuick} className="qf-search">
              <MdSearch aria-hidden="true" />
              <input
                type="text"
                placeholder="Search a name or plot…"
                value={quick}
                onChange={(e) => setQuick(e.target.value)}
                aria-label="Search a name or plot"
              />
            </form>
            <div className="qf-actions">
              <Link to="/graves?new=1"><MdOutlineAdd /> Grave</Link>
              <Link to="/qr"><MdOutlineQrCode2 /> QR code</Link>
              <Link to="/users" className="lime"><MdOutlinePeopleAlt /> Users</Link>
            </div>
            <div className="qf-stats">
              <div>
                <b>{qrActive} <small>/ {qr.length}</small></b>
                <span>QR labels live</span>
              </div>
              <div>
                <b>{hasScans ? scans.toLocaleString() : '—'}</b>
                <span>Memorial scans</span>
              </div>
              <div>
                <b>{feedback.length}</b>
                <span>Reviews</span>
              </div>
            </div>
          </section>

          <Panel>
            <div className="card-head">
              <div>
                <h2 className="panel-title">Announcements</h2>
                <p className="panel-sub">Live notices on the public site</p>
              </div>
              <Link className="text-link" to="/announcements">Manage</Link>
            </div>
            <ul className="notice-list">
              {liveNotices.slice(0, 4).map((n) => (
                <li key={n.id}>
                  <span className="notice-icon">
                    {n.pinned ? <MdOutlineBookmarkBorder /> : <MdOutlineCampaign />}
                  </span>
                  <div className="notice-body">
                    <div className="notice-top">
                      <b>{n.title}</b>
                      {n.category && <span className="chip">{n.category}</span>}
                    </div>
                    <p>{n.body}</p>
                    <span className="mini-meta">
                      {dateRange(n.starts_on, n.ends_on)} · {timeAgo(n.created_at)}
                    </span>
                  </div>
                </li>
              ))}
              {!loading && liveNotices.length === 0 && <li className="empty">No live notices.</li>}
            </ul>
            <div className="card-foot">
              <span>{liveNotices.length} live notices</span>
              <Link className="text-link" to="/announcements">New announcement</Link>
            </div>
          </Panel>

          <Panel>
            <div className="card-head">
              <div>
                <h2 className="panel-title">Occupancy</h2>
                <p className="panel-sub">Across {sectionCount || 'all'} sections</p>
              </div>
              <span className="pill pill-lime">{percent}%</span>
            </div>
            <div className="occupancy">
              <Donut percent={percent} />
              <dl>
                {STATUSES.map(([key, label]) => (
                  <div key={key}><dt>{label}</dt><dd>{countIn(key)}</dd></div>
                ))}
                <div><dt>Total plots</dt><dd>{total}</dd></div>
              </dl>
            </div>
            <table className="quad-table">
              <thead>
                <tr><th>By section</th>{sectionNames.map((s) => <th key={s}>{s}</th>)}</tr>
              </thead>
              <tbody>
                {STATUSES.map(([key, label]) => (
                  <tr key={key}>
                    <td><i className={`dot ${key}`} /> {label}</td>
                    {sectionNames.map((s) => <td key={s}>{countIn(key, s)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="card-foot">
              <span>Plan new layout</span>
              <Link className="btn btn-soft btn-sm" to="/map">
                Edit map <MdArrowForward />
              </Link>
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}