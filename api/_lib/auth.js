import crypto from 'node:crypto'
import { ensureSchema, getSql, hasDatabaseConfigured } from './db.js'
import { isAdminEmail } from './security.js'

const COOKIE_NAME = 'tripmind_session'
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30 // 30 days

function getAuthSecret() {
  return (
    process.env.AUTH_SECRET ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    'tripmind-local-ephemeral-secret'
  )
}

export function sanitizeText(input, max = 160) {
  if (typeof input !== 'string') return ''
  return input.replace(/[<>]/g, '').trim().slice(0, max)
}

export function normalizeEmail(email) {
  return sanitizeText(email, 160).toLowerCase()
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.startsWith('scrypt$')) {
    return false
  }
  const parts = storedHash.split('$')
  if (parts.length !== 3) return false
  const [, salt, originalHex] = parts
  const candidateBuf = crypto.scryptSync(password, salt, 64)
  const originalBuf = Buffer.from(originalHex, 'hex')
  if (candidateBuf.length !== originalBuf.length) return false
  return crypto.timingSafeEqual(candidateBuf, originalBuf)
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex')
}

function signToken(rawToken) {
  const sig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(rawToken)
    .digest('base64url')
  return `${rawToken}.${sig}`
}

function verifySignedToken(signedValue) {
  if (typeof signedValue !== 'string' || !signedValue.includes('.')) return null
  const [rawToken, sig] = signedValue.split('.')
  if (!rawToken || !sig) return null
  const expected = crypto
    .createHmac('sha256', getAuthSecret())
    .update(rawToken)
    .digest('base64url')
  const sigBuf = Buffer.from(sig)
  const expBuf = Buffer.from(expected)
  if (sigBuf.length !== expBuf.length) return null
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null
  return rawToken
}

export function parseCookies(cookieHeader) {
  const map = {}
  if (typeof cookieHeader !== 'string' || !cookieHeader) return map
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    try {
      map[k] = decodeURIComponent(v)
    } catch {
      map[k] = v
    }
  }
  return map
}

function isSecureRequest(req) {
  const proto = req?.headers?.['x-forwarded-proto']
  return proto === 'https' || process.env.VERCEL === '1'
}

export function setSessionCookie(req, res, signedToken) {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000)
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(signedToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ]
  if (isSecureRequest(req)) attrs.push('Secure')
  res.setHeader('Set-Cookie', attrs.join('; '))
}

export function clearSessionCookie(req, res) {
  const attrs = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ]
  if (isSecureRequest(req)) attrs.push('Secure')
  res.setHeader('Set-Cookie', attrs.join('; '))
}

export async function createUserSession(userId) {
  await ensureSchema()
  const sql = getSql()
  const sessionId = `sess_${crypto.randomUUID()}`
  const rawToken = crypto.randomBytes(32).toString('base64url')
  const tokenHash = hashToken(rawToken)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString()

  await sql`
    INSERT INTO sessions (id, user_id, token_hash, expires_at)
    VALUES (${sessionId}, ${userId}, ${tokenHash}, ${expiresAt})
  `
  return {
    sessionId,
    signedToken: signToken(rawToken),
    expiresAt,
  }
}

export async function getAuthenticatedUser(req) {
  if (!hasDatabaseConfigured()) return null
  const cookies = parseCookies(req?.headers?.cookie)
  const signedToken = cookies[COOKIE_NAME]
  const rawToken = verifySignedToken(signedToken)
  if (!rawToken) return null

  await ensureSchema()
  const sql = getSql()
  const tokenHash = hashToken(rawToken)
  const rows = await sql`
    SELECT u.id, u.name, u.email, u.role, u.home_city, u.home_country, u.home_currency, u.created_at, s.id AS session_id
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash}
      AND s.expires_at > NOW()
    LIMIT 1
  `
  if (!rows || rows.length === 0) return null
  const r = rows[0]
  const resolvedRole = isAdminEmail(r.email) ? 'admin' : r.role || 'customer'
  if (resolvedRole !== r.role) {
    await sql`UPDATE users SET role = ${resolvedRole} WHERE id = ${r.id}`.catch(() => {})
  }
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    role: resolvedRole,
    homeCity: r.home_city,
    homeCountry: r.home_country,
    homeCurrency: r.home_currency || 'USD',
    createdAt: r.created_at,
    sessionId: r.session_id,
  }
}

export async function requireAdminUser(req, res) {
  const user = await getAuthenticatedUser(req)
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' })
    return null
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' })
    return null
  }
  return user
}

export async function revokeSessionByRequest(req) {
  if (!hasDatabaseConfigured()) return
  const cookies = parseCookies(req?.headers?.cookie)
  const rawToken = verifySignedToken(cookies[COOKIE_NAME])
  if (!rawToken) return
  await ensureSchema()
  const sql = getSql()
  const tokenHash = hashToken(rawToken)
  await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`
}
