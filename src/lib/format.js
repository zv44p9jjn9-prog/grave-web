const AVATAR_COLORS = ['#3374b4', '#7a9445', '#b07a3d', '#59789f', '#8a6aa8', '#3c9078']
export const AVATAR_COLOR_OPTIONS = AVATAR_COLORS

// Same colour every time for the same name
export const colorFor = (seed = '') => {
  let h = 0
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

export const getInitials = (name = '') =>
  String(name)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('')

const toDate = (value) => {
  const s = String(value)
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  return new Date(value)
}

export const formatDate = (value) => {
  if (!value) return '—'
  const d = toDate(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export const formatTime = (value) => {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export const timeAgo = (value) => {
  if (!value) return ''
  const diff = (Date.now() - new Date(value).getTime()) / 1000
  if (!Number.isFinite(diff)) return ''
  if (diff < 5) return 'just now'
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1],
  ]
  for (const [name, sec] of units) {
    if (diff >= sec) {
      const n = Math.floor(diff / sec)
      return `${n} ${name}${n > 1 ? 's' : ''} ago`
    }
  }
  return 'just now'
}

export const isoToday = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// 'live' | 'scheduled' | 'expired' | 'draft'
export const noticeState = (n) => {
  if (String(n.status || '').toLowerCase() !== 'published') return 'draft'
  const today = isoToday()
  if (n.starts_on && String(n.starts_on).slice(0, 10) > today) return 'scheduled'
  if (n.ends_on && String(n.ends_on).slice(0, 10) < today) return 'expired'
  return 'live'
}

export const dateRange = (a, b) => {
  if (!a && !b) return 'Always visible'
  if (a && b) return `${formatDate(a).replace(/, \d{4}$/, '')} – ${formatDate(b)}`
  return a ? `From ${formatDate(a)}` : `Until ${formatDate(b)}`
}

// Public site link (set VITE_PUBLIC_SITE_URL in .env to show the buttons)
export const PUBLIC_SITE_URL = import.meta.env.VITE_PUBLIC_SITE_URL || ''