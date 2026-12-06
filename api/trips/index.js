import { ensureSchema, getSql, hasDatabaseConfigured } from '../_lib/db.js'
import { getAuthenticatedUser, sanitizeText } from '../_lib/auth.js'
import { applySecurityHeaders, recordAuditLog, verifySameOrigin } from '../_lib/security.js'

async function upsertOneTrip(sql, userId, trip) {
  if (!trip || typeof trip !== 'object' || typeof trip.id !== 'string' || !trip.id) return
  const id = sanitizeText(trip.id, 80)
  const cityName = sanitizeText(trip.city?.name || 'Custom City', 80)
  const countryName = sanitizeText(trip.city?.countryName || 'World', 80)
  const routeCities = Array.isArray(trip.selectedCities) && trip.selectedCities.length
    ? trip.selectedCities.map((c) => c.name).filter(Boolean).join(' → ')
    : cityName
  const daysCount = Array.isArray(trip.days) ? trip.days.length : Number(trip.preferences?.days) || 4
  const title = sanitizeText(trip.title || `${routeCities} (${daysCount} Days)`, 140)

  await sql`
    INSERT INTO trips (id, user_id, title, city_name, country_name, days_count, data, updated_at)
    VALUES (${id}, ${userId}, ${title}, ${cityName}, ${countryName}, ${daysCount}, ${JSON.stringify(trip)}::jsonb, NOW())
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      city_name = EXCLUDED.city_name,
      country_name = EXCLUDED.country_name,
      days_count = EXCLUDED.days_count,
      data = EXCLUDED.data,
      updated_at = NOW()
    WHERE trips.user_id = ${userId}
  `
}

export default async function handler(req, res) {
  applySecurityHeaders(res)
  if (!verifySameOrigin(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected.' })
  }
  if (!hasDatabaseConfigured()) {
    return res.status(503).json({ error: 'Cloud database not configured.' })
  }

  const user = await getAuthenticatedUser(req)
  if (!user) {
    return res.status(401).json({ error: 'Please sign in to sync trips across devices.' })
  }

  try {
    await ensureSchema()
    const sql = getSql()

    if (req.method === 'GET') {
      const [tripRows, stateRows] = await Promise.all([
        sql`
          SELECT id, title, city_name, country_name, days_count, data, updated_at, created_at
          FROM trips
          WHERE user_id = ${user.id}
          ORDER BY updated_at DESC
          LIMIT 30
        `,
        sql`
          SELECT saved_gem_ids, saved_attraction_ids, home_location, updated_at
          FROM user_state
          WHERE user_id = ${user.id}
          LIMIT 1
        `,
      ])

      const state = stateRows?.[0] || null
      return res.status(200).json({
        trips: tripRows.map((r) => r.data),
        savedGemIds: Array.isArray(state?.saved_gem_ids) ? state.saved_gem_ids : [],
        savedAttractionIds: Array.isArray(state?.saved_attraction_ids) ? state.saved_attraction_ids : [],
        homeLocation: state?.home_location || null,
        syncedAt: new Date().toISOString(),
      })
    }

    if (req.method === 'POST') {
      const body = req.body || {}
      if (body.trip) {
        await upsertOneTrip(sql, user.id, body.trip)
      }
      if (Array.isArray(body.trips)) {
        for (const t of body.trips.slice(0, 15)) {
          await upsertOneTrip(sql, user.id, t)
        }
      }

      if (
        body.savedGemIds !== undefined ||
        body.savedAttractionIds !== undefined ||
        body.homeLocation !== undefined
      ) {
        const gemIdsJson = body.savedGemIds !== undefined ? JSON.stringify(body.savedGemIds) : null
        const attrIdsJson =
          body.savedAttractionIds !== undefined ? JSON.stringify(body.savedAttractionIds) : null
        const homeLocJson = body.homeLocation !== undefined ? JSON.stringify(body.homeLocation) : null

        await sql`
          INSERT INTO user_state (user_id, saved_gem_ids, saved_attraction_ids, home_location, updated_at)
          VALUES (
            ${user.id},
            COALESCE(${gemIdsJson}::jsonb, '[]'::jsonb),
            COALESCE(${attrIdsJson}::jsonb, '[]'::jsonb),
            ${homeLocJson}::jsonb,
            NOW()
          )
          ON CONFLICT (user_id) DO UPDATE SET
            saved_gem_ids = COALESCE(${gemIdsJson}::jsonb, user_state.saved_gem_ids),
            saved_attraction_ids = COALESCE(${attrIdsJson}::jsonb, user_state.saved_attraction_ids),
            home_location = COALESCE(${homeLocJson}::jsonb, user_state.home_location),
            updated_at = NOW()
        `
      }

      return res.status(200).json({
        ok: true,
        syncedAt: new Date().toISOString(),
      })
    }

    if (req.method === 'DELETE') {
      const tripId = sanitizeText(req.query?.id || req.body?.id, 80)
      if (!tripId) {
        return res.status(400).json({ error: 'Trip id is required' })
      }
      await sql`DELETE FROM trips WHERE id = ${tripId} AND user_id = ${user.id}`
      await recordAuditLog(sql, {
        actorUserId: user.id,
        actorEmail: user.email,
        action: 'trip.deleted',
        resourceType: 'trip',
        resourceId: tripId,
        req,
      })
      return res.status(200).json({ ok: true, deletedId: tripId })
    }

    return res.status(405).json({ error: 'Method not allowed' })
  } catch (err) {
    console.error('[api/trips]', err)
    return res.status(500).json({ error: 'Cloud trip sync failed.' })
  }
}
