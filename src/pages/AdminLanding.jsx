import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  MdOutlineMap,
  MdOutlinePeopleAlt,
  MdOutlineQrCode2,
  MdOutlineChatBubbleOutline,
  MdOutlineCampaign,
  MdOutlineLock,
  MdOutlineVpnKey,
  MdOutlineAccessTime,
  MdOutlineMailOutline,
} from 'react-icons/md'
import logo2 from '../assets/logo2.webp'
import verticalBackground from '../assets/background(vertical).webp'
import cemeteryOverview from '../assets/image.webp'
import './AdminLanding.css'

// Same tombstone icon used for Grave Management in the sidebar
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

const SECTIONS = ['home', 'tools', 'help']
const CURRENT_YEAR = new Date().getFullYear()

const tools = [
  {
    title: 'Cemetery map',
    text: 'See every section and plot at a glance, and open any record straight from the map.',
    icon: <MdOutlineMap />,
    tone: 'green',
  },
  {
    title: 'Grave management',
    text: 'Add, edit, and reserve grave plots, and keep each burial record accurate.',
    icon: <TombIcon />,
    tone: 'green',
  },
  {
    title: 'QR management',
    text: 'Create and track the QR label on each plot so visitors can open its memorial page.',
    icon: <MdOutlineQrCode2 />,
    tone: 'blue',
  },
  {
    title: 'User management',
    text: 'Review new registrations and approve the accounts that are waiting.',
    icon: <MdOutlinePeopleAlt />,
    tone: 'blue',
  },
  {
    title: 'Feedback',
    text: 'Read what families have shared and keep an eye on the park’s average rating.',
    icon: <MdOutlineChatBubbleOutline />,
    tone: 'gold',
  },
  {
    title: 'Announcements',
    text: 'Publish notices to the public site, and keep drafts until they are ready.',
    icon: <MdOutlineCampaign />,
    tone: 'gold',
  },
]

export default function AdminLanding() {
  const [active, setActive] = useState('home')

  // Highlights the nav link for the section currently on screen
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id)
        })
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    SECTIONS.forEach((id) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])

  const navClass = (id) => (active === id ? 'al-nav-link is-active' : 'al-nav-link')

  return (
    <div className="al" style={{ backgroundImage: `url(${verticalBackground})` }}>
      {/* Header */}
      <header className="al-header">
        <div className="al-header-inner">
          <a href="#home" className="al-brand" aria-label="GRAVE Memorial Park administration">
            {/* Swap this tile for your own icon image if you have one */}
            <span className="al-brand-mark">
              <TombIcon />
            </span>
            <span className="al-brand-text">
              <span className="al-brand-name">GRAVE</span>
              <span className="al-brand-sub">Memorial Park</span>
            </span>
          </a>

          <nav className="al-nav" aria-label="Page sections">
            <a href="#home" className={navClass('home')}>Home</a>
            <a href="#tools" className={navClass('tools')}>Admin tools</a>
            <a href="#help" className={navClass('help')}>Help</a>
          </nav>

          <Link to="/login" className="al-btn al-btn-primary al-header-cta">
            <MdOutlineLock aria-hidden="true" />
            Sign in
          </Link>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section id="home" className="al-hero">
          <div className="al-hero-copy">
            <p className="al-eyebrow">Administration</p>
            <h1 className="al-title">
              Cemetery records,
              <em>kept in order.</em>
            </h1>
            <p className="al-lead">
              The GRAVE administrator portal is where cemetery staff manage{' '}
              <strong>burial records</strong>, the <strong>park map</strong>,{' '}
              <strong>QR labels</strong>, visitor accounts, and the notices families see on the
              public site. Sign in with your staff account to continue.
            </p>
            <div className="al-actions">
              <Link to="/login" className="al-btn al-btn-primary">
                Sign in to dashboard
              </Link>
              <a href="#tools" className="al-btn al-btn-ghost">
                See what you can manage
              </a>
            </div>
          </div>

          <div className="al-scene" aria-hidden="true">
            <img className="al-map" src={cemeteryOverview} alt="" />

            <div className="al-scene-card">
              <div>
                <p className="al-scene-title">GRAVE Memorial Park</p>
                <p className="al-scene-sub">Administrator portal</p>
              </div>
              <span className="al-pill">
                <MdOutlineLock />
                Staff access only
              </span>
            </div>
          </div>
        </section>

        {/* Admin tools */}
        <section id="tools" className="al-section">
          <h2>Admin tools</h2>
          <p className="al-section-sub">Everything you can manage once you are signed in.</p>
          <div className="al-panel">
            <div className="al-grid al-grid-2">
              {tools.map((tool) => (
                <article key={tool.title} className="al-item">
                  <span className={`al-icon tone-${tool.tone}`}>{tool.icon}</span>
                  <h3>{tool.title}</h3>
                  <p>{tool.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Help */}
        <section id="help" className="al-section">
          <h2>Need access or help?</h2>
          <p className="al-section-sub">Administrator accounts are managed by the cemetery office.</p>
          <div className="al-panel">
            <div className="al-grid al-grid-3">
              <article className="al-item">
                <span className="al-icon tone-green">
                  <MdOutlineVpnKey />
                </span>
                <h3>Account access</h3>
                <p>
                  Ask the cemetery office if you need an administrator account or a password reset.
                </p>
              </article>
              <article className="al-item">
                <span className="al-icon tone-blue">
                  <MdOutlineAccessTime />
                </span>
                <h3>Office hours</h3>
                <p>Monday to Saturday, 8:00 AM – 5:00 PM</p>
              </article>
              <article className="al-item">
                <span className="al-icon tone-gold">
                  <MdOutlineMailOutline />
                </span>
                <h3>Contact</h3>
                <p>
                  <a href="mailto:office@gravememorial.ph">office@gravememorial.ph</a>
                  <br />
                  <a href="tel:+639175550142">+63 917 555 0142</a>
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="al-footer">
        <div className="al-footer-inner">
          <div className="al-footer-about">
            <img src={logo2} alt="GRAVE Cemetery Mapping and QR system" className="al-footer-logo" />
            <p>
              The administrator portal for GRAVE Memorial Park. Announcements you publish here
              appear on the public site.
            </p>
            <p className="al-tagline">Find · Remember · Honor</p>
          </div>

          <div>
            <h4>Quick links</h4>
            <ul className="al-footer-links">
              <li><Link to="/login">Sign in</Link></li>
              <li><a href="#tools">Admin tools</a></li>              
            </ul>
          </div>

          <div>
            <h4>Contact the office</h4>
            <ul className="al-footer-links">
              <li><a href="mailto:office@gravememorial.ph">office@gravememorial.ph</a></li>
              <li><a href="tel:+639175550142">+63 917 555 0142</a></li>
              <li>Monday to Saturday, 8:00 AM – 5:00 PM</li>
            </ul>
          </div>
        </div>

        <div className="al-footer-bar">
          <span>© {CURRENT_YEAR} GRAVE Memorial Park. All rights reserved.</span>
          <span>For authorised cemetery staff only.</span>
        </div>
      </footer>
    </div>
  )
}