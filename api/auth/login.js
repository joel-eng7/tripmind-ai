import { ensureSchema, getSql, hasDatabaseConfigured } from '../_lib/db.js'
import {
  createUserSession,
  normalizeEmail,
  setSessionCookie,
  verifyPassword,
} from '../_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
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
      SELECT id, name, email, password_hash, home_city, home_country, home_currency
      FROM users
      WHERE email = ${email}
      LIMIT 1
    `
    if (!rows || rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' })
    }

    const user = rows[0]
    if (!verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' })
    }

    const session = await createUserSession(user.id)
    setSessionCookie(req, res, session.signedToken)

    return res.status(200).json({
      authenticated: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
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
