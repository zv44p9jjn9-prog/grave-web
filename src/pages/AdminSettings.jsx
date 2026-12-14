import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  MdOutlineOpenInNew,
  MdOutlinePersonOutline,
  MdOutlineNotificationsNone,
  MdOutlineLock,
  MdOutlineMap,
  MdOutlineLogout,
  MdCheck,
  MdOutlineVerifiedUser,
} from 'react-icons/md'
import { db } from '../lib/db'
import { TABLES, signOutAdmin } from '../lib/activity'
import { AVATAR_COLOR_OPTIONS, colorFor, formatDate, getInitials, timeAgo, PUBLIC_SITE_URL } from '../lib/format'
import { PageHead, Pill, Field, Note } from '../components/ui'
import PasswordInput from '../components/PasswordInput'
import './admin-settings.css'

const TABS = [
  { id: 'profile', label: 'Profile', icon: <MdOutlinePersonOutline /> },
  { id: 'notifications', label: 'Notifications', icon: <MdOutlineNotificationsNone /> },
  { id: 'security', label: 'Security', icon: <MdOutlineLock /> },
  { id: 'cemetery', label: 'Cemetery info', icon: <MdOutlineMap /> },
]

const EMPTY_INFO = {
  name: '',
  tagline: '',
  address: '',
  contact_email: '',
  contact_phone: '',
  office_hours: '',
  visitor_note: '',
}

export default function AdminSettings() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('profile')
  const [authUser, setAuthUser] = useState(null)
  const [me, setMe] = useState(null)
  const [loading, setLoading] = useState(true)

  const [profile, setProfile] = useState({ full_name: '', phone: '', avatar_color: '' })
  const [notify, setNotify] = useState(true)
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [info, setInfo] = useState(EMPTY_INFO)
  const [infoReady, setInfoReady] = useState(false)

  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null) // { type: 'ok' | 'error', text }

  const flash = (type, text) => {
    setMsg({ type, text })
    setTimeout(() => setMsg(null), 4500)
  }

  const load = async () => {
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user) {
      setLoading(false)
      return
    }
    setAuthUser(user)

    const [row, cemetery] = await Promise.all([
      db.from('user_management').select('*').eq('id', user.id).maybeSingle(),
      db.from(TABLES.cemetery).select('*').eq('id', 1).maybeSingle(),
    ])

    const data = row.data || {}
    setMe(data)
    setProfile({
      full_name: data.full_name ?? '',
      phone: data.phone ?? '',
      avatar_color: data.avatar_color ?? '',
    })
    setNotify(data.notify_new_feedback ?? true)

    if (!cemetery.error) {
      setInfoReady(true)
      setInfo({ ...EMPTY_INFO, ...(cemetery.data || {}) })
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  // Optional fields only appear when the table already has the column
  const hasPhone = me && 'phone' in me
  const hasColor = me && 'avatar_color' in me
  const displayName = profile.full_name || authUser?.email || ''
  const avatarColor = profile.avatar_color || colorFor(displayName)

  const saveProfile = async () => {
    if (!profile.full_name.trim()) {
      flash('error', 'Please enter your full name.')
      return
    }
    setBusy(true)
    const payload = { full_name: profile.full_name.trim() }
    if (hasPhone) payload.phone = profile.phone.trim() || null
    if (hasColor) payload.avatar_color = profile.avatar_color || null

    const { error } = await db.from('user_management').update(payload).eq('id', authUser.id)
    setBusy(false)
    if (error) {
      flash('error', error.message)
      return
    }
    window.dispatchEvent(new Event('profile-updated'))
    flash('ok', 'Profile saved.')
  }

  const saveNotifications = async () => {
    setBusy(true)
    const { error } = await db
      .from('user_management')
      .update({ notify_new_feedback: notify })
      .eq('id', authUser.id)
    setBusy(false)
    if (error) {
      flash('error', error.message)
      return
    }
    flash('ok', 'Preferences saved.')
  }

  const savePassword = async () => {
    if (!pw.current || !pw.next || !pw.confirm) return flash('error', 'Please complete all password fields.')
    if (pw.next.length < 8) return flash('error', 'Password must be at least 8 characters.')
    if (pw.next !== pw.confirm) return flash('error', 'New passwords do not match.')

    setBusy(true)
    const { error: verifyError } = await db.auth.signInWithPassword({
      email: authUser.email,
      password: pw.current,
    })
    if (verifyError) {
      setBusy(false)
      return flash('error', 'Current password is incorrect.')
    }
    const { error } = await db.auth.updateUser({ password: pw.next })
    setBusy(false)
    if (error) return flash('error', error.message || 'Failed to update password.')

    setPw({ current: '', next: '', confirm: '' })
    flash('ok', 'Password updated.')
  }

  const saveInfo = async () => {
    setBusy(true)
    const { error } = await db.from(TABLES.cemetery).upsert({ id: 1, ...info })
    setBusy(false)
    if (error) return flash('error', error.message)
    flash('ok', 'Cemetery information saved.')
  }

  const handleSignOut = async () => {
    const error = await signOutAdmin()
    if (error) return flash('error', error.message)
    navigate('/login')
  }

  const setInfoField = (field) => (e) => setInfo({ ...info, [field]: e.target.value })

  if (loading) return <PageHead title="Settings" description="Loading your settings…" />

  const footer = ({ hint, label, onSave, icon, disabled }) => (
    <div className="settings-foot">
      <span className={msg ? `flash ${msg.type}` : ''}>{msg ? msg.text : hint}</span>
      <button type="button" className="btn btn-primary" onClick={onSave} disabled={busy || disabled}>
        {icon || <MdCheck />} {busy ? 'Saving…' : label}
      </button>
    </div>
  )

  return (
    <>
      <PageHead
        title="Settings"
        description="Manage your administrator profile, notification preferences, password, and the public cemetery information."
      >
        {PUBLIC_SITE_URL && (
          <a className="btn" href={PUBLIC_SITE_URL} target="_blank" rel="noreferrer">
            <MdOutlineOpenInNew /> View public site
          </a>
        )}
      </PageHead>

      <div className="settings-layout">
        <section className="settings-main">
          <div className="tab-bar" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`tab ${tab === t.id ? 'on' : ''}`}
                onClick={() => {
                  setTab(t.id)
                  setMsg(null)
                }}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>

          {tab === 'profile' && (
            <>
              <div className="tab-body">
                <h2 className="panel-title">Your profile</h2>
                <p className="panel-sub">This name appears on activity records and in the sidebar.</p>

                <div className="profile-card">
                  <span className="big-avatar" style={{ background: avatarColor }}>{getInitials(displayName)}</span>
                  <div>
                    <p className="profile-name">{displayName}</p>
                    <p className="profile-email">{authUser?.email}</p>
                    <div className="profile-pills">
                      <Pill tone="blue">{me?.role === 'admin' ? 'Administrator' : me?.role || 'Account'}</Pill>
                      <Pill status={me?.status || 'active'} />
                    </div>
                  </div>
                </div>

                <div className="form-grid">
                  <Field label="Full name" htmlFor="s-name">
                    <input id="s-name" type="text" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} />
                  </Field>
                  {hasPhone && (
                    <Field label="Phone" htmlFor="s-phone">
                      <input id="s-phone" type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
                    </Field>
                  )}
                  <Field label="Email address" htmlFor="s-email" hint="Contact another administrator to change a sign-in email.">
                    <input id="s-email" type="email" value={authUser?.email || ''} disabled />
                  </Field>
                  {hasColor && (
                    <Field label="Avatar colour">
                      <div className="swatches">
                        {AVATAR_COLOR_OPTIONS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            className={`swatch ${avatarColor === c ? 'on' : ''}`}
                            style={{ background: c }}
                            onClick={() => setProfile({ ...profile, avatar_color: c })}
                            aria-label={`Colour ${c}`}
                          />
                        ))}
                      </div>
                    </Field>
                  )}
                </div>
              </div>
              {footer({ hint: 'Saved changes appear immediately across the portal.', label: 'Save profile', onSave: saveProfile })}
            </>
          )}

          {tab === 'notifications' && (
            <>
              <div className="tab-body">
                <h2 className="panel-title">Notifications</h2>
                <p className="panel-sub">Choose which messages reach your inbox from the public memorial pages.</p>

                <div className="pref-row">
                  <div>
                    <b>New feedback &amp; tributes</b>
                    <p>Email me when a family member leaves a message or rating on a memorial page.</p>
                  </div>
                  <label className="switch">
                    <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} aria-label="New feedback and tributes" />
                    <span />
                  </label>
                </div>
                <div className="pref-row">
                  <div>
                    <b>Pending account approvals</b>
                    <p>Administrator requests always appear in the sidebar and on the dashboard.</p>
                  </div>
                  <span className="pref-tag">Always on</span>
                </div>
                <div className="pref-row">
                  <div>
                    <b>QR scan summaries</b>
                    <p>Scan counts are shown live in QR Management and in the dashboard quick panel.</p>
                  </div>
                  <span className="pref-tag">Live</span>
                </div>

                {info.office_hours && (
                  <Note icon={<MdOutlineNotificationsNone />}>
                    The office inbox is reviewed during opening hours: {info.office_hours}
                  </Note>
                )}
              </div>
              {footer({ hint: 'You can change this at any time.', label: 'Save preferences', onSave: saveNotifications })}
            </>
          )}

          {tab === 'security' && (
            <>
              <div className="tab-body">
                <h2 className="panel-title">Security</h2>
                <p className="panel-sub">Change the password used to sign in to the administration portal.</p>

                <div className="form-grid">
                  <Field label="Current password" htmlFor="pw-current" full>
                    <PasswordInput id="pw-current" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
                  </Field>
                  <Field label="New password" htmlFor="pw-new" hint="At least 8 characters.">
                    <PasswordInput id="pw-new" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
                  </Field>
                  <Field label="Confirm new password" htmlFor="pw-confirm">
                    <PasswordInput id="pw-confirm" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
                  </Field>
                </div>

                <div className="signin-email">
                  <div>
                    <b>Sign-in email</b>
                    <p>{authUser?.email} · administrator approval required for portal access.</p>
                  </div>
                  {authUser?.email_confirmed_at && <Pill tone="green" plain><MdCheck /> Verified</Pill>}
                </div>

                <Note tone="cream" icon={<MdOutlineVerifiedUser />}>
                  Use a password unique to this portal. Signing out of all devices is not yet available — change your
                  password if a session is shared.
                </Note>
              </div>
              {footer({ hint: 'You will stay signed in after the change.', label: 'Update password', icon: <MdOutlineLock />, onSave: savePassword })}
            </>
          )}

          {tab === 'cemetery' && (
            <>
              <div className="tab-body">
                <h2 className="panel-title">Cemetery information</h2>
                <p className="panel-sub">Shown on the public home page, map, memorial pages, and printed QR labels.</p>

                {!infoReady && (
                  <Note tone="cream" icon={<MdOutlineMap />}>
                    Cemetery information can’t be saved yet — the <code>{TABLES.cemetery}</code> table couldn’t be found.
                  </Note>
                )}

                <div className="form-grid">
                  <Field label="Cemetery name" htmlFor="c-name">
                    <input id="c-name" type="text" value={info.name || ''} onChange={setInfoField('name')} disabled={!infoReady} />
                  </Field>
                  <Field label="Tagline" htmlFor="c-tag">
                    <input id="c-tag" type="text" value={info.tagline || ''} onChange={setInfoField('tagline')} disabled={!infoReady} />
                  </Field>
                  <Field label="Address" htmlFor="c-address" full>
                    <input id="c-address" type="text" value={info.address || ''} onChange={setInfoField('address')} disabled={!infoReady} />
                  </Field>
                  <Field label="Contact email" htmlFor="c-email">
                    <input id="c-email" type="email" value={info.contact_email || ''} onChange={setInfoField('contact_email')} disabled={!infoReady} />
                  </Field>
                  <Field label="Contact phone" htmlFor="c-phone">
                    <input id="c-phone" type="tel" value={info.contact_phone || ''} onChange={setInfoField('contact_phone')} disabled={!infoReady} />
                  </Field>
                  <Field label="Office hours" htmlFor="c-hours" full>
                    <input id="c-hours" type="text" value={info.office_hours || ''} onChange={setInfoField('office_hours')} disabled={!infoReady} />
                  </Field>
                  <Field label="Visitor note" htmlFor="c-note" full>
                    <input id="c-note" type="text" value={info.visitor_note || ''} onChange={setInfoField('visitor_note')} disabled={!infoReady} />
                  </Field>
                </div>
              </div>
              {footer({ hint: 'Public pages update as soon as you save.', label: 'Save cemetery info', onSave: saveInfo, disabled: !infoReady })}
            </>
          )}
        </section>

        <aside className="settings-side">
          <section className="panel side-card">
            <h2 className="panel-title">Signed in as</h2>
            <p className="panel-sub">Administrator session</p>

            <div className="side-who">
              <span className="big-avatar" style={{ background: avatarColor }}>{getInitials(displayName)}</span>
              <div>
                <p className="profile-name">{displayName}</p>
                <p className="profile-email">{authUser?.email}</p>
              </div>
            </div>

            <dl className="side-list">
              <div><dt>Role</dt><dd>{me?.role === 'admin' ? 'Administrator' : me?.role || '—'}</dd></div>
              <div><dt>Status</dt><dd>{me?.status ? me.status.charAt(0).toUpperCase() + me.status.slice(1) : '—'}</dd></div>
              <div><dt>Last active</dt><dd>{me?.last_active ? timeAgo(me.last_active) : 'Just now'}</dd></div>
              <div><dt>Member since</dt><dd>{formatDate(me?.created_at || authUser?.created_at)}</dd></div>
            </dl>

            <button type="button" className="btn side-signout" onClick={handleSignOut}>
              <MdOutlineLogout /> Sign out
            </button>
          </section>

          <section className="panel side-card">
            <h2 className="panel-title">Data &amp; privacy</h2>
            <p className="privacy-text">
              Memorial pages are public by design. Only publish dates, photographs, and biographies that the family
              has agreed to share. Internal notes on plots remain visible to administrators only.
            </p>
          </section>
        </aside>
      </div>
    </>
  )
}