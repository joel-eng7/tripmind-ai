import crypto from 'node:crypto'
import { ensureSchema, getSql, hasDatabaseConfigured } from '../_lib/db.js'
import {
  clearSessionCookie,
  createUserSession,
  getAuthenticatedUser,
  hashPassword,
  normalizeEmail,
  revokeSessionByRequest,
  sanitizeText,
  setSessionCookie,
  verifyPassword,
} from '../_lib/auth.js'
import {
  applySecurityHeaders,
  checkRateLimit,
  getClientIp,
  isAdminEmail,
  recordAuditLog,
  verifySameOrigin,
} from '../_lib/security.js'

function resolveAction(req) {
  if (typeof req.query?.action === 'string' && req.query.action) {
    return sanitizeText(req.query.action, 40)
  }
  const pathPart = (req.url || '').split('?')[0]
  return sanitizeText(pathPart.split('/').filter(Boolean).pop() || '', 40)
}

export default async function handler(req, res) {
  applySecurityHeaders(res)
  if (!verifySameOrigin(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected.' })
  }

  const action = resolveAction(req)
  const ip = getClientIp(req)

  if (action === 'me') {
    if (req.method !== 'GET') {
      return res.status(405).json({ error: 'Method not allowed' })
    }
    if (!hasDatabaseConfigured()) {
      return res.status(200).json({ authenticated: false, databaseConfigured: false, user: null })
    }
    try {
      const user = await getAuthenticatedUser(req)
      if (!user) {
        return res.status(200).json({ authenticated: false, databaseConfigured: true, user: null })
      }
      return res.status(200).json({
        authenticated: true,
        databaseConfigured: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          homeCity: user.homeCity,
          homeCountry: user.homeCountry,
          homeCurrency: user.homeCurrency,
        },
      })
    } catch (err) {
      console.error('[auth/me]', err)
      return res.status(200).json({ authenticated: false, databaseConfigured: true, user: null })
    }
  }

  if (action === 'logout') {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' })
    }
    try {
      const current = await getAuthenticatedUser(req).catch(() => null)
      await revokeSessionByRequest(req)
      if (current && hasDatabaseConfigured()) {
        await recordAuditLog(getSql(), {
          actorUserId: current.id,
          actorEmail: current.email,
          action: 'auth.logout',
          resourceType: 'session',
          resourceId: current.sessionId,
          req,
        })
      }
    } catch {
      // ignore
    }
    clearSessionCookie(req, res)
    return res.status(200).json({ ok: true, authenticated: false })
  }

  if (action === 'register') {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' })
    }
    const rl = checkRateLimit('auth-register', ip, 8, 10 * 60_000)
    if (!rl.allowed) {
      return res.status(429).json({
        error: `Too many signup attempts. Please wait ${rl.retryAfterSec}s before retrying.`,
      })
    }
    if (!hasDatabaseConfigured()) {
      return res.status(503).json({ error: 'Cloud database is not configured on this server.' })
    }

    const name = sanitizeText(req.body?.name, 80)
    const email = normalizeEmail(req.body?.email)
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    const homeCity = sanitizeText(req.body?.homeCity, 80) || null
    const homeCountry = sanitizeText(req.body?.homeCountry, 80) || null
    const homeCurrency = sanitizeText(req.body?.homeCurrency, 10) || 'USD'

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' })
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' })
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' })
    }

    try {
      await ensureSchema()
      const sql = getSql()
      const existing = await sql`SELECT id FROM users WHERE email = ${email} LIMIT 1`
      if (existing.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists. Please log in.' })
      }

      const userId = `usr_${crypto.randomUUID()}`
      const passwordHash = hashPassword(password)
      const role = isAdminEmail(email) ? 'admin' : 'customer'

      await sql`
        INSERT INTO users (id, name, email, password_hash, role, home_city, home_country, home_currency)
        VALUES (${userId}, ${name}, ${email}, ${passwordHash}, ${role}, ${homeCity}, ${homeCountry}, ${homeCurrency})
      `
      await sql`
        INSERT INTO user_state (user_id, saved_gem_ids, saved_attraction_ids)
        VALUES (${userId}, '[]'::jsonb, '[]'::jsonb)
        ON CONFLICT (user_id) DO NOTHING
      `
      const session = await createUserSession(userId)
      setSessionCookie(req, res, session.signedToken)

      await recordAuditLog(sql, {
        actorUserId: userId,
        actorEmail: email,
        action: 'auth.register',
        resourceType: 'user',
        resourceId: userId,
        req,
        metadata: { role },
      })

      return res.status(201).json({
        authenticated: true,
        user: { id: userId, name, email, role, homeCity, homeCountry, homeCurrency },
      })
    } catch (err) {
      console.error('[auth/register]', err)
      return res.status(500).json({ error: 'Could not create account. Please try again.' })
    }
  }

  if (action === 'login') {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' })
    }
    const rl = checkRateLimit('auth-login', ip, 12, 5 * 60_000)
    if (!rl.allowed) {
      return res.status(429).json({
        error: `Too many sign-in attempts. Please wait ${rl.retryAfterSec}s before retrying.`,
      })
    }
    if (!hasDatabaseConfigured()) {
      return res.status(503).json({ error: 'Cloud database is not configured on this server.' })
    }

    const email = normalizeEmail(req.body?.email)
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' })
    }

    try {
      await ensureSchema()
      const sql = getSql()
      const rows = await sql`
        SELECT id, name, email, role, password_hash, home_city, home_country, home_currency
        FROM users WHERE email = ${email} LIMIT 1
      `
      if (!rows || rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
        await recordAuditLog(sql, {
          actorEmail: email,
          action: 'auth.login_failed',
          resourceType: 'user',
          req,
        })
        return res.status(401).json({ error: 'Invalid email or password.' })
      }

      const user = rows[0]
      const resolvedRole = isAdminEmail(user.email) ? 'admin' : user.role || 'customer'
      if (resolvedRole !== user.role) {
        await sql`UPDATE users SET role = ${resolvedRole} WHERE id = ${user.id}`
      }

      const session = await createUserSession(user.id)
      setSessionCookie(req, res, session.signedToken)

      await recordAuditLog(sql, {
        actorUserId: user.id,
        actorEmail: user.email,
        action: 'auth.login',
        resourceType: 'user',
        resourceId: user.id,
        req,
      })

      return res.status(200).json({
        authenticated: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: resolvedRole,
          homeCity: user.home_city,
          homeCountry: user.home_country,
          homeCurrency: user.home_currency || 'USD',
        },
      })
    } catch (err) {
      console.error('[auth/login]', err)
      return res.status(500).json({ error: 'Sign in failed. Please try again.' })
    }
  }

  return res.status(404).json({ error: 'Unknown auth action' })
}
