import { ensureSchema, getSql, hasDatabaseConfigured } from '../_lib/db.js'
import { getAuthenticatedUser } from '../_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!hasDatabaseConfigured()) {
    return res.status(200).json({ bookings: [] })
  }
  const user = await getAuthenticatedUser(req)
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  try {
    await ensureSchema()
    const sql = getSql()
    const rows = await sql`
      SELECT record_json, status, created_at
      FROM bookings
      WHERE (user_id = ${user.id} OR LOWER(traveler_email) = LOWER(${user.email}))
        AND status NOT LIKE 'Pending%'
      ORDER BY created_at DESC
      LIMIT 25
    `
    return res.status(200).json({
      bookings: rows.map((r) => r.record_json),
    })
  } catch (err) {
    console.error('[api/bookings]', err)
    return res.status(500).json({ error: 'Could not load cloud bookings.' })
  }
}
