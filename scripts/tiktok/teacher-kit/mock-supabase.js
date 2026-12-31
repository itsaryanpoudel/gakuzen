// Tiny local stand-in for Supabase (PostgREST + the auth "user" endpoint), only for
// filming Gakuzen screens with made-up sample data. Never pointed at real data.
const http = require('http')
const crypto = require('crypto')
const { Pool } = require('pg')

const pool = new Pool({ host: '/var/tmp/gzpg', port: 54329, user: 'postgres', database: 'gz' })
const SECRET = 'local-only-secret'
const PORT = 54321
const log = (...a) => process.env.QUIET || console.log(...a)

const b64u = (b) => Buffer.from(b).toString('base64url')
function verify(tok) {
  try {
    const [h, p, s] = tok.split('.')
    const sig = crypto.createHmac('sha256', SECRET).update(h + '.' + p).digest('base64url')
    if (sig !== s) return null
    return JSON.parse(Buffer.from(p, 'base64url').toString())
  } catch { return null }
}
exports.sign = (claims) => {
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const p = b64u(JSON.stringify(claims))
  return h + '.' + p + '.' + crypto.createHmac('sha256', SECRET).update(h + '.' + p).digest('base64url')
}

const ident = (s) => '"' + String(s).replace(/"/g, '""') + '"'
const procCache = new Map()
async function procInfo(c, name) {
  if (procCache.has(name)) return procCache.get(name)
  const r = await c.query(`select p.proretset, t.typtype, t.typname from pg_proc p join pg_type t on t.oid = p.prorettype
    join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1 limit 1`, [name])
  const info = r.rows[0] || { proretset: false, typtype: 'b', typname: 'void' }
  procCache.set(name, info)
  return info
}

// PostgREST filter value → SQL
function filterSql(col, raw, params) {
  const add = (v) => { params.push(v); return '$' + params.length }
  let not = false
  let v = raw
  if (v.startsWith('not.')) { not = true; v = v.slice(4) }
  const i = v.indexOf('.')
  const op = v.slice(0, i), val = v.slice(i + 1)
  let sql
  const c = ident(col)
  switch (op) {
    case 'eq': sql = `${c} = ${add(val)}`; break
    case 'neq': sql = `${c} <> ${add(val)}`; break
    case 'gt': sql = `${c} > ${add(val)}`; break
    case 'gte': sql = `${c} >= ${add(val)}`; break
    case 'lt': sql = `${c} < ${add(val)}`; break
    case 'lte': sql = `${c} <= ${add(val)}`; break
    case 'like': sql = `${c} like ${add(val.replace(/\*/g, '%'))}`; break
    case 'ilike': sql = `${c} ilike ${add(val.replace(/\*/g, '%'))}`; break
    case 'is': sql = `${c} is ${val === 'null' ? 'null' : val === 'true' ? 'true' : 'false'}`; break
    case 'in': {
      const items = val.replace(/^\(|\)$/g, '').split(',').map((x) => x.replace(/^"|"$/g, ''))
      sql = items.length ? `${c}::text = any(${add(items)})` : 'false'
      break
    }
    default: throw new Error('unsupported filter ' + op)
  }
  return not ? `not (${sql})` : sql
}

async function asUser(claims, fn) {
  const c = await pool.connect()
  try {
    await c.query('begin')
    await c.query(`set local role ${claims ? 'authenticated' : 'anon'}`)
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims || { role: 'anon' })])
    const out = await fn(c)
    await c.query('commit')
    return out
  } catch (e) { await c.query('rollback').catch(() => {}); throw e } finally { c.release() }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  let body = ''
  for await (const ch of req) body += ch
  const send = (code, obj, headers = {}) => {
    res.writeHead(code, { 'content-type': 'application/json', ...headers })
    res.end(obj === undefined ? '' : JSON.stringify(obj))
  }
  try {
    const auth = (req.headers.authorization || '').replace(/^Bearer /, '')
    const claims = verify(auth)
    const user = claims && claims.sub ? claims : null

    if (url.pathname === '/auth/v1/user') {
      if (!user) return send(401, { msg: 'no user' })
      return send(200, { id: user.sub, aud: 'authenticated', role: 'authenticated', email: user.email,
        email_confirmed_at: '2026-12-01T00:00:00Z', app_metadata: { provider: 'email' }, user_metadata: {},
        created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' })
    }
    if (url.pathname.startsWith('/auth/v1/')) return send(200, {})

    const m = url.pathname.match(/^\/rest\/v1\/(rpc\/)?([a-z_0-9]+)$/)
    if (!m) return send(404, { message: 'not found' })
    const single = (req.headers.accept || '').includes('vnd.pgrst.object')

    if (m[1]) {
      const name = m[2]
      const args = req.method === 'GET' ? Object.fromEntries(url.searchParams) : (body ? JSON.parse(body) : {})
      const out = await asUser(user, async (c) => {
        const info = await procInfo(c, name)
        const keys = Object.keys(args)
        const params = keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))
        const call = `public.${ident(name)}(${keys.map((k, i) => `${ident(k)} := $${i + 1}`).join(', ')})`
        if (info.proretset || info.typtype === 'c') {
          const r = await c.query(`select * from ${call}`, params)
          return info.proretset ? r.rows : (r.rows[0] ?? null)
        }
        const r = await c.query(`select ${call} as v`, params)
        return r.rows[0] ? r.rows[0].v : null
      })
      log('rpc', name, req.method)
      return send(200, single && Array.isArray(out) ? out[0] ?? null : out)
    }

    // table read
    const table = m[2]
    if (req.method !== 'GET' && req.method !== 'HEAD') { log('write ignored', req.method, table); return send(201, single ? {} : []) }
    const params = []
    const where = []
    let order = '', limit = '', offset = ''
    let select = '*'
    for (const [k, v] of url.searchParams) {
      if (k === 'select') select = v
      else if (k === 'order') order = ' order by ' + v.split(',').map((o) => { const [col, dir, nulls] = o.split('.'); return `${ident(col)} ${dir === 'desc' ? 'desc' : 'asc'}${nulls ? ' ' + nulls.replace('nulls', 'nulls ') : ''}` }).join(', ')
      else if (k === 'limit') limit = ' limit ' + Number(v)
      else if (k === 'offset') offset = ' offset ' + Number(v)
      else if (k === 'or' || k === 'and') throw new Error('or/and not supported')
      else where.push(filterSql(k, v, params))
    }
    const cols = select === '*' ? '*' : select.split(',').map((s) => s.trim()).filter((s) => s && !s.includes('(')).map((s) => {
      const [alias, col] = s.includes(':') ? s.split(':') : [null, s]
      return alias ? `${ident(col)} as ${ident(alias)}` : ident(col)
    }).join(', ') || '*'
    const sql = `select ${cols} from public.${ident(table)}${where.length ? ' where ' + where.join(' and ') : ''}${order}${limit}${offset}`
    const rows = await asUser(user, async (c) => (await c.query(sql, params)).rows)
    log('table', table, rows.length)
    const prefer = req.headers.prefer || ''
    const headers = prefer.includes('count=') ? { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` } : {}
    if (req.method === 'HEAD') { res.writeHead(200, { 'content-type': 'application/json', ...headers }); return res.end() }
    if (single) return rows[0] ? send(200, rows[0], headers) : send(406, { message: 'no rows', code: 'PGRST116' })
    return send(200, rows, headers)
  } catch (e) {
    log('ERROR', req.method, req.url, e.message)
    return send(400, { message: e.message, code: e.code || 'XX000' })
  }
})
if (require.main === module) server.listen(PORT, () => console.log('mock supabase on', PORT))
