import { MdOutlineLock, MdOutlineVerifiedUser } from 'react-icons/md'
import background from '../assets/background.webp'
import logo from '../assets/logo.webp'
import './auth.css'

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth-page" style={{ backgroundImage: `url(${background})` }}>
      <header className="auth-brand">
        <img className="auth-brand-logo" src={logo} alt="GRAVE Memorial Park" />
      </header>

      <section className="auth-hero">
        <p className="auth-eyebrow">Cemetery Administration Portal</p>
        <h2 className="auth-headline">
          Every name
          <br />
          is a story
          <br />
          worth <em>keeping.</em>
        </h2>
        <p className="auth-lead">
          Care for burial records, guide families with a QR-linked map, and preserve the memories
          entrusted to this resting place.
        </p>
      </section>

      <div className="auth-card">
        <span className="auth-badge" aria-hidden="true">
          <MdOutlineLock />
        </span>
        <h1>{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
        {children}
        <p className="auth-note">
          <MdOutlineVerifiedUser aria-hidden="true" />
          Authorized administrators only.
        </p>
      </div>

      <p className="auth-tagline">Find · Remember · Honor</p>
    </div>
  )
}