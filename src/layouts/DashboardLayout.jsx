import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  MdMenu,
  MdClose,
  MdOutlineCalendarToday,
  MdOutlineNotificationsNone,
  MdOutlineCheckCircle,
} from 'react-icons/md'
import Sidebar from '../components/Sidebar'
import { db } from '../lib/db'
import { getInitials } from '../lib/format'
import background from '../assets/background.webp'
import './dashboard-layout.css'

// [path, small label above the title, title]
const PAGES = [
  ['/dashboard', 'Cemetery administration', 'Dashboard'],
  ['/map', 'Layout & plot locations', 'Cemetery Map'],
  ['/users', 'Accounts & access', 'User Management'],
  ['/graves', 'Burial records', 'Grave Management'],
  ['/qr', 'Grave labels & scans', 'QR Management'],
  ['/feedback', 'Messages from families', 'Feedback Management'],
  ['/announcements', 'Public notices', 'Announcements'],
  ['/activity', 'Audit trail', 'Activity Log'],
  ['/settings', 'Portal preferences', 'Settings'],
]

export default function DashboardLayout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // Open by default on desktop, closed on small screens
  const [sidebarOpen, setSidebarOpen] = useState(
    () => window.matchMedia('(min-width: 901px)').matches
  )
  const [name, setName] = useState('')
  const [hasPending, setHasPending] = useState(false)
  const [welcome, setWelcome] = useState(false)
  const [selectedDate, setSelectedDate] = useState(() => {
    const saved = localStorage.getItem('grave-header-date')
    if (saved) return saved
    const now = new Date()
    const offset = now.getTimezoneOffset()
    return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10)
  })

  const loadProfile = async () => {
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user) return

    const { data } = await db
      .from('user_management')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle()

    setName(data?.full_name || user.user_metadata?.full_name || user.email || '')
  }

  // "Keep me signed in" unchecked: end the session once the browser has been closed
  useEffect(() => {
    const sessionOnly = localStorage.getItem('grave-session-only') === '1'
    if (sessionOnly && !document.cookie.includes('grave-active=1')) {
      db.auth.signOut().then(() => navigate('/login'))
    }
  }, [])

  useEffect(() => {
    loadProfile()
    window.addEventListener('profile-updated', loadProfile)

    db
      .from('user_management')
      .select('*', { count: 'exact', head: true })
      .ilike('status', 'pending')
      .then(({ count, error }) => setHasPending(!error && (count ?? 0) > 0))

    return () => window.removeEventListener('profile-updated', loadProfile)
  }, [])

  // "Welcome back" notice, once per browser session
  useEffect(() => {
    if (!name || sessionStorage.getItem('grave-welcomed')) return
    sessionStorage.setItem('grave-welcomed', '1')
    setWelcome(true)
    const t = setTimeout(() => setWelcome(false), 6000)
    return () => clearTimeout(t)
  }, [name])

  const formattedDate = new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  const updateDate = (event) => {
    const nextDate = event.target.value
    if (!nextDate) return
    setSelectedDate(nextDate)
    localStorage.setItem('grave-header-date', nextDate)
  }

  const page = PAGES.find(([path]) => pathname.startsWith(path)) || PAGES[0]

  return (
    <div className="dash-page" style={{ backgroundImage: `url(${background})` }}>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="dash-main">
        <header className="dash-header">
          <button
            type="button"
            className="dash-menu-btn"
            onClick={() => setSidebarOpen((open) => !open)}
            aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            aria-expanded={sidebarOpen}
            aria-controls="app-sidebar"
          >
            <MdMenu />
          </button>

          <div className="dash-header-text">
            <span className="dash-eyebrow">{page[1]}</span>
            <p className="dash-header-title">{page[2]}</p>
          </div>

          <div className="dash-header-actions">
            <label className="dash-date" title="Change date">
              <MdOutlineCalendarToday aria-hidden="true" />
              <span>{formattedDate}</span>
              <input
                className="dash-date-input"
                type="date"
                value={selectedDate}
                onChange={updateDate}
                onClick={(event) => event.currentTarget.showPicker?.()}
                aria-label="Select date"
              />
            </label>

            <Link to="/activity" className="dash-icon-btn" aria-label="Activity log">
              <MdOutlineNotificationsNone />
              {hasPending && <span className="dash-notify-dot" />}
            </Link>

            <span className="dash-avatar" aria-hidden="true">
              {getInitials(name)}
            </span>
          </div>
        </header>

        {welcome && (
          <div className="welcome-toast" role="status">
            <MdOutlineCheckCircle aria-hidden="true" />
            <span>Welcome back, {name}.</span>
            <button type="button" onClick={() => setWelcome(false)} aria-label="Dismiss">
              <MdClose />
            </button>
          </div>
        )}

        <main className="dash-content">
          <Outlet />
        </main>

        <footer className="dash-footer">
          <span>© {new Date().getFullYear()} GRAVE Memorial Park · Administrator Portal</span>
          <span>Find. Remember. Honor.</span>
        </footer>
      </div>
    </div>
  )
}