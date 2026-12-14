// Small API for the prototype: sign-in plus table access on Cloudflare D1.
import schema from '../db/schema.sql'
import sampleData from '../db/sample-data.sql'

// Creates the tables and demo records the first time the app is used, so there is no SQL to run by hand.
let ready = false
async function prepareDatabase(env) {
  if (ready) return
  const exists = await env.DB.prepare("select 1 from sqlite_master where name = 'user_management'").first()
  if (!exists) {
    const statements = `${schema}\n${sampleData}`
      .replace(/^\s*--.*$/gm, '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
    await env.DB.batch(statements.map((s) => env.DB.prepare(s)))
  }
  ready = true
}

const SESSION_SECONDS = 60 * 60 * 24 * 7
// Kept low so hashing fits the free plan's CPU limit. Raise this for real use.
const HASH_ROUNDS = 20000

// Only these tables and columns can be reached from the browser.
const TABLES = {
  user_management: 'id full_name email role status is_admin_applicant email_verified phone avatar_color notify_new_feedback last_active created_at',
  grave_management: 'id plot_no section occupant birth_date death_date burial_date epitaph status latitude longitude created_at',
  qr_management: 'id qr_id linked_plot link status scan_count created_at',
  feedback_management: 'id name email message rating status created_at',
  announcement_management: 'id title body category starts_on ends_on pinned status author created_at',
  activity_log: 'id user_id action description actor_name created_at',
  cemetery_info: 'id name tagline address contact_email contact_phone office_hours visitor_note',
}
const ACTIONS = {
  user_management: ['select', 'update'],
  activity_log: ['select', 'insert'],
  feedback_management: ['select', 'update', 'delete'],
}
const USER_EDITABLE = ['full_name', 'phone', 'avatar_color', 'notify_new_feedback', 'last_active', 'role', 'status']
const BOOLEANS = ['is_admin_applicant', 'email_verified', 'notify_new_feedback', 'pinned']

class ApiError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)))

async function hashPassword(password, salt = randomHex(16)) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: HASH_ROUNDS },
    key,
    256
  )
  return `${salt}:${hex(bits)}`
}

const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  created_at: u.created_at,
  email_confirmed_at: u.created_at,
  user_metadata: { full_name: u.full_name },
})

async function currentUser(request, env) {
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '')
  if (!token) return null
  return env.DB.prepare(
    'select u.* from sessions s join user_management u on u.id = s.user_id where s.token_hash = ? and s.expires_at > ?'
  ).bind(await sha256(token), Date.now()).first()
}

async function newSession(env, user) {
  const token = randomHex(32)
  await env.DB.prepare('insert into sessions (token_hash, user_id, expires_at) values (?, ?, ?)')
    .bind(await sha256(token), user.id, Date.now() + SESSION_SECONDS * 1000).run()
  return { token, user: publicUser(user) }
}

const checkPassword = (p) => {
  if (typeof p !== 'string' || p.length < 8 || p.length > 200) throw new ApiError('Password must be at least 8 characters.')
}

async function auth(action, body, request, env) {
  const email = String(body.email || '').trim().toLowerCase()

  if (action === 'signup') {
    if (!email.includes('@')) throw new ApiError('Enter a valid email address.')
    checkPassword(body.password)
    // The very first account becomes the active administrator; later ones wait for approval.
    try {
      await env.DB.prepare(
        `insert into user_management (id, full_name, email, password_hash, role, status)
         select ?, ?, ?, ?,
           case when exists (select 1 from user_management) then 'user' else 'admin' end,
           case when exists (select 1 from user_management) then 'pending' else 'active' end`
      ).bind(crypto.randomUUID(), String(body.full_name || '').trim(), email, await hashPassword(body.password)).run()
    } catch (e) {
      if (String(e).includes('UNIQUE')) throw new ApiError('That email is already registered.')
      throw e
    }
    return {}
  }

  if (action === 'login') {
    const user = await env.DB.prepare('select * from user_management where email = ?').bind(email).first()
    const ok = user && (await hashPassword(String(body.password || ''), user.password_hash.split(':')[0])) === user.password_hash
    if (!ok) throw new ApiError('Invalid email or password.', 401)
    return newSession(env, user)
  }

  const user = await currentUser(request, env)
  if (action === 'logout') {
    const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '')
    await env.DB.prepare('delete from sessions where token_hash = ?').bind(await sha256(token)).run()
    return {}
  }
  if (!user) throw new ApiError('Please sign in again.', 401)
  if (action === 'me') return { user: publicUser(user) }
  if (action === 'password') {
    checkPassword(body.password)
    await env.DB.prepare('update user_management set password_hash = ? where id = ?')
      .bind(await hashPassword(body.password), user.id).run()
    return {}
  }
  throw new ApiError('Not found', 404)
}

const isAdmin = (u) => u.role === 'admin' && u.status === 'active'
const value = (v) => (typeof v === 'boolean' ? Number(v) : v === undefined ? null : v)

function output(row) {
  const copy = { ...row }
  delete copy.password_hash
  for (const k of BOOLEANS) if (k in copy) copy[k] = Boolean(copy[k])
  return copy
}

async function query(q, user, env) {
  const { table, action = 'select' } = q
  if (!Object.hasOwn(TABLES, table)) throw new ApiError('Unknown table')
  const columns = TABLES[table].split(' ')
  const column = (c) => {
    if (!columns.includes(c)) throw new ApiError(`Unknown column: ${c}`)
    return c
  }
  if (!['select', 'insert', 'update', 'delete', 'upsert'].includes(action)) throw new ApiError('Unknown action')
  if (ACTIONS[table] && !ACTIONS[table].includes(action)) throw new ApiError('Not allowed', 403)

  const where = []
  const params = []
  if (!isAdmin(user)) {
    // Someone not yet approved may only read their own account row (the login check needs it).
    if (table !== 'user_management' || action !== 'select') throw new ApiError('Administrators only', 403)
    where.push('id = ?')
    params.push(user.id)
  }
  for (const [op, col, val] of q.filters || []) {
    if (op === 'eq') where.push(`${column(col)} = ?`)
    else if (op === 'ilike') where.push(`${column(col)} like ?`)
    else throw new ApiError('Unknown filter')
    params.push(value(val))
  }
  if (q.or) {
    const parts = q.or.split(/,(?=[a-z_]+\.ilike\.)/).map((part) => {
      const m = part.match(/^([a-z_]+)\.ilike\.([\s\S]*)$/)
      if (!m) throw new ApiError('Unknown filter')
      params.push(m[2])
      return `${column(m[1])} like ?`
    })
    where.push(`(${parts.join(' or ')})`)
  }
  const filter = where.length ? ` where ${where.join(' and ')}` : ''
  const run = async (sql, args) => (await env.DB.prepare(sql).bind(...args).all()).results.map(output)

  if (action === 'select') {
    let count = null
    if (q.count) {
      count = (await env.DB.prepare(`select count(*) as n from ${table}${filter}`).bind(...params).first()).n
      if (q.head) return { data: null, count }
    }
    let sql = `select * from ${table}${filter}`
    if (q.order) sql += ` order by ${column(q.order.column)} ${q.order.ascending ? 'asc' : 'desc'}, id ${q.order.ascending ? 'asc' : 'desc'}`
    if (q.limit != null) sql += ` limit ${Math.max(0, Math.trunc(Number(q.limit)) || 0)} offset ${Math.max(0, Math.trunc(Number(q.offset)) || 0)}`
    const data = await run(sql, params)
    if (table === 'qr_management' && String(q.columns).includes('grave_management(')) {
      const graves = await run('select id, plot_no, occupant from grave_management', [])
      const byId = new Map(graves.map((g) => [g.id, g]))
      for (const row of data) row.grave_management = byId.get(row.linked_plot) || null
    }
    return { data, count }
  }

  if (action === 'insert' || action === 'upsert') {
    const data = []
    const rows = Array.isArray(q.values) ? q.values : [q.values]
    for (const row of rows) {
      if (table === 'activity_log') row.user_id = user.id
      const keys = Object.keys(row).map(column)
      let sql = `insert into ${table} (${keys.join(', ')}) values (${keys.map(() => '?').join(', ')})`
      if (action === 'upsert') {
        sql += ` on conflict(id) do update set ${keys.filter((k) => k !== 'id').map((k) => `${k} = excluded.${k}`).join(', ')}`
      }
      data.push(...(await run(`${sql} returning *`, keys.map((k) => value(row[k])))))
    }
    return { data }
  }

  // update and delete must name the rows they change
  if (!where.length) throw new ApiError('A filter is required')

  if (action === 'update') {
    const keys = Object.keys(q.values).map(column)
    if (table === 'user_management' && keys.some((k) => !USER_EDITABLE.includes(k))) throw new ApiError('Not allowed', 403)
    const sql = `update ${table} set ${keys.map((k) => `${k} = ?`).join(', ')}${filter} returning *`
    return { data: await run(sql, [...keys.map((k) => value(q.values[k])), ...params]) }
  }

  return { data: await run(`delete from ${table}${filter} returning *`, params) }
}

async function handle(path, body, request, env) {
  if (path.startsWith('/api/auth/')) return auth(path.slice('/api/auth/'.length), body, request, env)
  const user = await currentUser(request, env)
  if (!user) throw new ApiError('Please sign in again.', 401)
  if (path === '/api/db') return query(body, user, env)
  if (path === '/api/rpc/admin_delete_user') {
    if (!isAdmin(user)) throw new ApiError('Administrators only', 403)
    if (body.target_id === user.id) throw new ApiError('You cannot delete your own account')
    await env.DB.batch([
      env.DB.prepare('delete from sessions where user_id = ?').bind(body.target_id),
      env.DB.prepare('delete from user_management where id = ?').bind(body.target_id),
    ])
    return {}
  }
  throw new ApiError('Not found', 404)
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    try {
      if (request.method !== 'POST') throw new ApiError('Use POST', 405)
      const body = await request.json().catch(() => ({}))
      await prepareDatabase(env)
      return Response.json(await handle(pathname, body, request, env))
    } catch (e) {
      if (!(e instanceof ApiError)) console.error(e)
      const message = String(e.message || e)
      const known = e instanceof ApiError || /constraint/i.test(message)
      return Response.json({ error: known ? message : 'Server error' }, { status: e.status || (known ? 400 : 500) })
    }
  },
}
