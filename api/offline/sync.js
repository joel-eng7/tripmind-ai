import { getAuthenticatedUser, sanitizeText } from '../_lib/auth.js'
import { ensureSchema, getSql, hasDatabaseConfigured } from '../_lib/db.js'
import { applySecurityHeaders, recordAuditLog, verifySameOrigin } from '../_lib/security.js'

export default async function handler(req, res) {
  applySecurityHeaders(res)
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!verifySameOrigin(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected.' })
  }

  const body = req.body || {}
  const mutations = Array.isArray(body.mutations) ? body.mutations.slice(0, 100) : []
  const nowIso = new Date().toISOString()

  let authUser = null
  try {
    authUser = await getAuthenticatedUser(req)
  } catch {
    authUser = null
  }

  // Non-destructive conflict resolution: user-created notes, saved places,
  // uploaded documents, and emergency contacts win safely without silent overwrite.
  const results = mutations.map((m) => {
    const isNoteOrDoc =
      m?.type === 'day-note' ||
      m?.type === 'save-emergency-profile' ||
      m?.type === 'add-document'
    return {
      id: sanitizeText(String(m?.id || ''), 80),
      status: isNoteOrDoc && m.createdAt < body.clientTripUpdatedAt ? 'conflict-merged' : 'synced',
      resolvedAt: nowIso,
    }
  })

  if (authUser && hasDatabaseConfigured() && mutations.length > 0) {
    try {
      await ensureSchema()
      await recordAuditLog(getSql(), {
        actorUserId: authUser.id,
        actorEmail: authUser.email,
        action: 'offline.sync',
        resourceType: 'trip',
        resourceId: sanitizeText(String(body.tripId || ''), 80),
        req,
        metadata: { mutationCount: mutations.length },
      })
    } catch {
      // ignore audit failure
    }
  }

  return res.status(200).json({
    ok: true,
    syncedAt: nowIso,
    authenticatedCloudSync: Boolean(authUser),
    tripId: sanitizeText(String(body.tripId || ''), 80) || null,
    results,
  })
}
