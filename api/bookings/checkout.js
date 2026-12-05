function sanitize(input, max = 120) {
  if (typeof input !== 'string') return ''
  return input.replace(/[<>]/g, '').trim().slice(0, max)
}

function makeRef(prefix) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return `${prefix}-${out}`
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body || {}
  const items = Array.isArray(body.items) ? body.items.filter((i) => i && i.selected !== false) : []
  const travelerName = sanitize(body.travelerName, 80)
  const travelerEmail = sanitize(body.travelerEmail, 100)
  const travelerPhone = sanitize(body.travelerPhone, 30)
  const paymentMethod = sanitize(body.paymentMethod, 30) || 'card-test'
  const promoCode = sanitize(body.promoCode, 20).toUpperCase()
  const tripId = sanitize(body.tripId, 60) || 'tripmind-trip'

  if (!travelerName || !travelerEmail || !travelerEmail.includes('@')) {
    return res.status(400).json({ error: 'Please provide a valid traveler name and email.' })
  }
  if (items.length === 0) {
    return res.status(400).json({ error: 'Select at least one booking item to confirm.' })
  }

  const subtotalUsd = items.reduce((sum, item) => sum + Math.max(0, Number(item.totalUsd) || 0), 0)
  const taxesAndFeesUsd = Math.round(subtotalUsd * 0.06)
  const discountUsd = promoCode === 'TRIP10' ? Math.round(subtotalUsd * 0.1) : 0
  const totalPaidUsd = Math.max(1, subtotalUsd + taxesAndFeesUsd - discountUsd)
  const issuedAt = new Date().toISOString()

  const vouchers = items.map((item) => ({
    voucherCode: makeRef('VCH'),
    pnr: makeRef('TM'),
    category: sanitize(item.category, 20) || 'activity',
    title: sanitize(item.title, 140),
    subtitle: sanitize(item.subtitle, 180),
    dateOrSlot: sanitize(item.dateOrSlot, 60),
    totalUsd: Math.round(Number(item.totalUsd) || 0),
    status: 'Confirmed (Sandbox)',
    issuedAt,
  }))

  return res.status(200).json({
    bookingRef: makeRef('TRIP'),
    tripId,
    createdAt: issuedAt,
    travelerName,
    travelerEmail,
    travelerPhone: travelerPhone || 'Not provided',
    paymentMethod,
    subtotalUsd: Math.round(subtotalUsd),
    taxesAndFeesUsd,
    discountUsd,
    totalPaidUsd,
    promoCode: promoCode === 'TRIP10' ? 'TRIP10' : undefined,
    status: 'Confirmed (Sandbox Test Payment)',
    vouchers,
    mode: 'api-verified',
  })
}
