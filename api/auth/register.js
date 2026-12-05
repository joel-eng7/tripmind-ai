import crypto from 'node:crypto'
import { ensureSchema, getSql, hasDatabaseConfigured } from '../_lib/db.js'
import {
  createUserSession,
  hashPassword,
  normalizeEmail,
  sanitizeText,
  setSessionCookie,
} from '../_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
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
  if (password.length < 6 || password.length > 128) {
    return res.status(400).json({ error: 'Password must be between 6 and 128 characters.' })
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

    await sql`
      INSERT INTO users (id, name, email, password_hash, home_city, home_country, home_currency)
      VALUES (${userId}, ${name}, ${email}, ${passwordHash}, ${homeCity}, ${homeCountry}, ${homeCurrency})
    `
    await sql`
      INSERT INTO user_state (user_id, saved_gem_ids, saved_attraction_ids)
      VALUES (${userId}, '[]'::jsonb, '[]'::jsonb)
      ON CONFLICT (user_id) DO NOTHING
    `

    const session = await createUserSession(userId)
    setSessionCookie(req, res, session.signedToken)

    return res.status(201).json({
      authenticated: true,
      user: {
        id: userId,
        name,
        email,
        homeCity,
        homeCountry,
        homeCurrency,
      },
    })
  } catch (err) {
    console.error('[auth/register]', err)
    return res.status(500).json({ error: 'Could not create account. Please try again.' })
  }
}
