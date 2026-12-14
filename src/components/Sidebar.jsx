import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  MdOutlineGridView,
  MdOutlineMap,
  MdOutlinePeopleAlt,
  MdOutlineQrCode2,
  MdOutlineChatBubbleOutline,
  MdOutlineCampaign,
  MdOutlineSettings,
  MdOutlineLogout,
} from 'react-icons/md'
import { db } from '../lib/db'
import { TABLES, signOutAdmin } from '../lib/activity'
import { getInitials, colorFor } from '../lib/format'
import logo2 from '../assets/logo2.webp'
import { Modal } from './ui'
import './sidebar.css'

// Tombstone icon for Grave Management
function TombIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 21V10a7 7 0 0 1 14 0v11" />
      <path d="M3 21h18" />
      <path d="M9 21v-8a3 3 0 0 1 6 0v8" />
    </svg>
  )
}

const workspaceLinks = [
  { to: '/dashboard', label: 'Dashboard', icon: <MdOutlineGridView /> },
  { to: '/map', label: 'Cemetery Map', icon: <MdOutlineMap /> },
  { to: '/users', label: 'User Management', icon: <MdOutlinePeopleAlt />, badge: 'users' },
  { to: '/graves', label: 'Grave Management', icon: <TombIcon /> },
  { to: '/qr', label: 'QR Management', icon: <MdOutlineQrCode2 /> },
  { to: '/feedback', label: 'Feedback Management', icon: <MdOutlineChatBubbleOutline /> },
  { to: '/announcements', label: 'Announcements', icon: <MdOutlineCampaign />, badge: 'announcements' },
]

const accountLinks = [{ to: '/settings', label: 'Settings', icon: <MdOutlineSettings /> }]

export default function Sidebar({ open = true, onClose }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const [user, setUser] = useState({ name: '', email: '', color: '' })
  const [badges, setBadges] = useState({ users: 0, announcements: 0 })
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  const fetchUser = async () => {
    const {
      data: { user: currentUser },
      error,
    } = await db.auth.getUser()
    if (error || !currentUser) return

    const { data } = await db
      .from('user_management')
      .select('*')
      .eq('id', currentUser.id)
      .maybeSingle()

    const name = data?.full_name || currentUser.user_metadata?.full_name || 'Admin'
    setUser({
      name,
      email: data?.email || currentUser.email || '',
      color: data?.avatar_color || colorFor(name),
    })
  }

  useEffect(() => {
    fetchUser()
    window.addEventListener('profile-updated', fetchUser)
    return () => window.removeEventListener('profile-updated', fetchUser)
  }, [])

  // Counts shown in the orange badges. A failed query simply hides its badge.
  useEffect(() => {
    const load = async () => {
      const count = (table, status) =>
        db
          .from(table)
          .select('*', { count: 'exact', head: true })
          .ilike('status', status)

      const [pending, drafts] = await Promise.all([
        count('user_management', 'pending'),
        count(TABLES.announcements, 'draft'),
      ])
      setBadges({
        users: pending.error ? 0 : pending.count ?? 0,
        announcements: drafts.error ? 0 : drafts.count ?? 0,
      })
    }
    load()
  }, [pathname])

  const handleLogout = async () => {
    setLoggingOut(true)
    const error = await signOutAdmin()
    setLoggingOut(false)
    if (error) {
      console.error('Logout error:', error.message)
      return
    }
    setShowLogoutConfirm(false)
    navigate('/login')
  }

  const renderLink = (link) => {
    const count = link.badge ? badges[link.badge] : 0
    return (
      <NavLink
        key={link.to}
        to={link.to}
        onClick={() => onClose?.()}
        className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
      >
        <span className="nav-icon">{link.icon}</span>
        {link.label}
        {count > 0 && <span className="nav-badge">{count}</span>}
      </NavLink>
    )
  }

  return (
    <>
      <button
        type="button"
        className={open ? 'sidebar-backdrop is-open' : 'sidebar-backdrop'}
        onClick={onClose}
        aria-label="Close sidebar"
        tabIndex={-1}
      />

      <aside id="app-sidebar" className={open ? 'sidebar is-open' : 'sidebar'} aria-hidden={!open}>
        <div className="sidebar-inner">
          <div className="sidebar-brand">
            <img src={logo2} alt="GRAVE Memorial Park" />
          </div>

          <div className="sidebar-profile">
            <span className="sidebar-avatar" style={{ background: user.color || undefined }}>
              {getInitials(user.name)}
            </span>
            <div className="sidebar-profile-text">
              <p className="sidebar-name">{user.name}</p>
              <p className="sidebar-email">{user.email}</p>
            </div>
          </div>

          <p className="sidebar-section">Workspace</p>
          <nav className="sidebar-nav">{workspaceLinks.map(renderLink)}</nav>

          <p className="sidebar-section">Account</p>
          <nav className="sidebar-nav">{accountLinks.map(renderLink)}</nav>

          <div className="sidebar-footer">
            <p className="sidebar-tagline">Find · Remember · Honor</p>
            <button className="logout-btn" onClick={() => setShowLogoutConfirm(true)}>
              <MdOutlineLogout aria-hidden="true" />
              Log Out
            </button>
          </div>
        </div>
      </aside>

      {showLogoutConfirm && (
        <Modal
          title="Confirm log out"
          onClose={() => !loggingOut && setShowLogoutConfirm(false)}
          footer={
            <>
              <button
                type="button"
                className="btn"
                disabled={loggingOut}
                onClick={() => setShowLogoutConfirm(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={loggingOut}
                onClick={handleLogout}
              >
                {loggingOut ? 'Logging out...' : 'Log Out'}
              </button>
            </>
          }
        >
          <p>Are you sure you want to log out of your account?</p>
        </Modal>
      )}
    </>
  )
}