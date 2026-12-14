// Browser side of the prototype database. Every call goes to the Worker in /worker.
const TOKEN_KEY = 'grave-token'

async function call(path, body) {
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    const res = await fetch(`/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body || {}),
    })
    const json = await res.json()
    if (!res.ok) return { data: null, error: { message: json.error || 'Request failed' } }
    return { ...json, error: null }
  } catch (err) {
    return { data: null, error: { message: err.message } }
  }
}

class Query {
  constructor(table) {
    this.q = { table, action: 'select', filters: [] }
  }
  select(columns = '*', options = {}) {
    this.q.columns = columns
    Object.assign(this.q, options)
    return this
  }
  insert(values) { return this.change('insert', values) }
  update(values) { return this.change('update', values) }
  upsert(values) { return this.change('upsert', values) }
  delete() { return this.change('delete') }
  change(action, values) {
    this.q.action = action
    this.q.values = values
    return this
  }
  eq(column, val) { this.q.filters.push(['eq', column, val]); return this }
  ilike(column, val) { this.q.filters.push(['ilike', column, val]); return this }
  or(text) { this.q.or = text; return this }
  order(column, { ascending = true } = {}) { this.q.order = { column, ascending }; return this }
  limit(n) { this.q.limit = n; return this }
  range(from, to) { this.q.offset = from; this.q.limit = to - from + 1; return this }
  single() { this.one = 'single'; return this }
  maybeSingle() { this.one = 'maybe'; return this }

  async run() {
    const res = await call('db', this.q)
    if (res.error || !this.one) return res
    const rows = res.data || []
    if (rows.length > 1 || (this.one === 'single' && rows.length === 0)) {
      return { data: null, error: { message: 'Expected one record' } }
    }
    return { ...res, data: rows[0] || null }
  }
  then(resolve, reject) { return this.run().then(resolve, reject) }
}

async function getUser() {
  if (!localStorage.getItem(TOKEN_KEY)) return { data: { user: null }, error: null }
  const res = await call('auth/me')
  return { data: { user: res.user || null }, error: res.error }
}

export const db = {
  from: (table) => new Query(table),
  rpc: (name, args) => call(`rpc/${name}`, args),
  auth: {
    getUser,
    async signUp({ email, password, fullName }) {
      const { error } = await call('auth/signup', { email, password, full_name: fullName })
      return { error }
    },
    async signInWithPassword(credentials) {
      const res = await call('auth/login', credentials)
      if (res.token) localStorage.setItem(TOKEN_KEY, res.token)
      return { data: { user: res.user || null }, error: res.error }
    },
    async signOut() {
      const { error } = await call('auth/logout')
      localStorage.removeItem(TOKEN_KEY)
      return { error }
    },
    async updateUser({ password }) {
      const { error } = await call('auth/password', { password })
      return { error }
    },
  },
}
