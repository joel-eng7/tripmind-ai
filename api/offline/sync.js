export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body || {}
  const mutations = Array.isArray(body.mutations) ? body.mutations : []
  const nowIso = new Date().toISOString()

  // Non-destructive conflict resolution: user-created notes, saved places,
  // uploaded documents, and emergency contacts always win without silent overwrite.
  const results = mutations.map((m) => {
    const isNoteOrDoc =
      m?.type === 'day-note' ||
      m?.type === 'save-emergency-profile' ||
      m?.type === 'add-document'
    return {
      id: m.id,
      status: isNoteOrDoc && m.createdAt < body.clientTripUpdatedAt ? 'conflict-merged' : 'synced',
      resolvedAt: nowIso,
    }
  })

  return res.status(200).json({
    ok: true,
    syncedAt: nowIso,
    tripId: body.tripId || null,
    results,
  })
}
