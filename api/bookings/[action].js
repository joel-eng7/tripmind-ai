import Stripe from 'stripe'
import { ensureSchema, getSql, hasDatabaseConfigured } from '../_lib/db.js'
import { getAuthenticatedUser, sanitizeText } from '../_lib/auth.js'

function makeRef(prefix) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return `${prefix}-${out}`
}

function resolveOrigin(req) {
  const originHeader = req.headers?.origin
  if (typeof originHeader === 'string' && /^https?:\/\//i.test(originHeader)) {
    return originHeader.replace(/\/$/, '')
  }
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host
  if (typeof host === 'string' && host) {
    const proto =
      req.headers?.['x-forwarded-proto'] ||
      (host.includes('localhost') || host.includes('127.0.0.1') ? 'http' : 'https')
    return `${proto}://${host}`
  }
  return 'https://tripmind-ai-chi.vercel.app'
}

function resolveAction(req) {
  if (typeof req.query?.action === 'string' && req.query.action) {
    return sanitizeText(req.query.action, 40)
  }
  const pathPart = (req.url || '').split('?')[0]
  return sanitizeText(pathPart.split('/').filter(Boolean).pop() || '', 40)
}

async function handleList(req, res) {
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
    return res.status(200).json({ bookings: rows.map((r) => r.record_json) })
  } catch (err) {
    console.error('[bookings/list]', err)
    return res.status(500).json({ error: 'Could not load cloud bookings.' })
  }
}

async function handleCheckout(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body || {}
  const items = Array.isArray(body.items) ? body.items.filter((i) => i && i.selected !== false) : []
  const travelerName = sanitizeText(body.travelerName, 80)
  const travelerEmail = sanitizeText(body.travelerEmail, 100)
  const travelerPhone = sanitizeText(body.travelerPhone, 30)
  const paymentMethod = sanitizeText(body.paymentMethod, 30) || 'stripe-checkout'
  const promoCode = sanitizeText(body.promoCode, 20).toUpperCase()
  const tripId = sanitizeText(body.tripId, 60) || 'tripmind-trip'

  if (!travelerName || !travelerEmail || !travelerEmail.includes('@')) {
    return res.status(400).json({ error: 'Please provide a valid traveler name and email.' })
  }
  if (items.length === 0) {
    return res.status(400).json({ error: 'Select at least one booking item to confirm.' })
  }

  const subtotalUsd = Math.round(
    items.reduce((sum, item) => sum + Math.max(0, Number(item.totalUsd) || 0), 0),
  )
  const taxesAndFeesUsd = Math.round(subtotalUsd * 0.06)
  const discountUsd = promoCode === 'TRIP10' ? Math.round(subtotalUsd * 0.1) : 0
  const totalPaidUsd = Math.max(1, subtotalUsd + taxesAndFeesUsd - discountUsd)
  const issuedAt = new Date().toISOString()
  const bookingRef = makeRef('TRIP')

  let authUser = null
  try {
    authUser = await getAuthenticatedUser(req)
  } catch {
    // Allow guest checkout cleanly
  }

  const stripeSecret = process.env.STRIPE_SECRET_KEY
  const wantsStripe =
    Boolean(stripeSecret) &&
    (paymentMethod === 'stripe-checkout' || paymentMethod === 'card-test')

  if (wantsStripe) {
    try {
      const stripe = new Stripe(stripeSecret)
      const origin = resolveOrigin(req)

      const lineItems = items.map((item) => ({
        price_data: {
          currency: 'usd',
          unit_amount: Math.max(100, Math.round((Number(item.totalUsd) || 1) * 100)),
          product_data: {
            name: sanitizeText(item.title, 100) || 'TripMind Arrangement',
            description:
              [
                sanitizeText(item.category, 24).toUpperCase(),
                sanitizeText(item.dateOrSlot, 60),
                sanitizeText(item.subtitle, 100),
              ]
                .filter(Boolean)
                .join(' • ') || undefined,
          },
        },
        quantity: 1,
      }))

      if (taxesAndFeesUsd > 0) {
        lineItems.push({
          price_data: {
            currency: 'usd',
            unit_amount: taxesAndFeesUsd * 100,
            product_data: {
              name: 'Taxes & Carrier Fees (6%)',
              description: `Trip booking reference ${bookingRef}`,
            },
          },
          quantity: 1,
        })
      }

      let discounts
      if (discountUsd > 0) {
        const coupon = await stripe.coupons.create({
          amount_off: discountUsd * 100,
          currency: 'usd',
          duration: 'once',
          name: 'TRIP10 Promo (10% off)',
        })
        discounts = [{ coupon: coupon.id }]
      }

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: travelerEmail,
        line_items: lineItems,
        ...(discounts ? { discounts } : {}),
        success_url: `${origin}/booking?stripe_session_id={CHECKOUT_SESSION_ID}&booking_ref=${encodeURIComponent(bookingRef)}`,
        cancel_url: `${origin}/booking?stripe_canceled=1`,
        metadata: {
          bookingRef,
          tripId,
          travelerName,
          promoCode: promoCode === 'TRIP10' ? 'TRIP10' : '',
        },
      })

      const vouchers = items.map((item) => ({
        voucherCode: makeRef('VCH'),
        pnr: makeRef('TM'),
        category: sanitizeText(item.category, 20) || 'activity',
        title: sanitizeText(item.title, 140),
        subtitle: sanitizeText(item.subtitle, 180),
        dateOrSlot: sanitizeText(item.dateOrSlot, 60),
        totalUsd: Math.round(Number(item.totalUsd) || 0),
        status: 'Pending Stripe Payment',
        issuedAt,
      }))

      const pendingRecord = {
        bookingRef,
        tripId,
        createdAt: issuedAt,
        travelerName,
        travelerEmail,
        travelerPhone: travelerPhone || 'Not provided',
        paymentMethod: 'stripe-checkout',
        subtotalUsd,
        taxesAndFeesUsd,
        discountUsd,
        totalPaidUsd,
        promoCode: promoCode === 'TRIP10' ? 'TRIP10' : undefined,
        status: 'Pending Stripe Payment',
        stripeSessionId: session.id,
        vouchers,
        mode: 'api-verified',
      }

      if (hasDatabaseConfigured()) {
        await ensureSchema()
        const sql = getSql()
        await sql`
          INSERT INTO bookings (
            booking_ref, user_id, trip_id, stripe_session_id,
            traveler_name, traveler_email, total_paid_usd, currency,
            status, payment_mode, record_json
          )
          VALUES (
            ${bookingRef}, ${authUser?.id || null}, ${tripId}, ${session.id},
            ${travelerName}, ${travelerEmail}, ${totalPaidUsd}, 'usd',
            'Pending Stripe Payment', 'stripe-checkout', ${JSON.stringify(pendingRecord)}::jsonb
          )
          ON CONFLICT (booking_ref) DO NOTHING
        `
      }

      return res.status(200).json({
        pending: true,
        checkoutUrl: session.url,
        stripeSessionId: session.id,
        bookingRef,
        record: pendingRecord,
      })
    } catch (err) {
      console.error('[bookings/checkout Stripe]', err)
      return res.status(502).json({
        error: err?.message || 'Unable to start Stripe Checkout session.',
      })
    }
  }

  const vouchers = items.map((item) => ({
    voucherCode: makeRef('VCH'),
    pnr: makeRef('TM'),
    category: sanitizeText(item.category, 20) || 'activity',
    title: sanitizeText(item.title, 140),
    subtitle: sanitizeText(item.subtitle, 180),
    dateOrSlot: sanitizeText(item.dateOrSlot, 60),
    totalUsd: Math.round(Number(item.totalUsd) || 0),
    status: 'Confirmed (Sandbox)',
    issuedAt,
  }))

  const record = {
    bookingRef,
    tripId,
    createdAt: issuedAt,
    travelerName,
    travelerEmail,
    travelerPhone: travelerPhone || 'Not provided',
    paymentMethod,
    subtotalUsd,
    taxesAndFeesUsd,
    discountUsd,
    totalPaidUsd,
    promoCode: promoCode === 'TRIP10' ? 'TRIP10' : undefined,
    status: 'Confirmed (Sandbox Test Payment)',
    vouchers,
    mode: 'api-verified',
  }

  if (hasDatabaseConfigured()) {
    try {
      await ensureSchema()
      const sql = getSql()
      await sql`
        INSERT INTO bookings (
          booking_ref, user_id, trip_id, stripe_session_id,
          traveler_name, traveler_email, total_paid_usd, currency,
          status, payment_mode, record_json
        )
        VALUES (
          ${bookingRef}, ${authUser?.id || null}, ${tripId}, ${null},
          ${travelerName}, ${travelerEmail}, ${totalPaidUsd}, 'usd',
          ${record.status}, ${paymentMethod}, ${JSON.stringify(record)}::jsonb
        )
        ON CONFLICT (booking_ref) DO NOTHING
      `
    } catch (err) {
      console.error('[bookings/checkout DB insert]', err)
    }
  }

  return res.status(200).json(record)
}

async function handleVerifyStripe(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const sessionId = sanitizeText(req.body?.sessionId, 160)
  if (!sessionId) {
    return res.status(400).json({ error: 'Missing Stripe sessionId.' })
  }
  const stripeSecret = process.env.STRIPE_SECRET_KEY
  if (!stripeSecret) {
    return res.status(503).json({ error: 'Stripe is not configured on this server.' })
  }

  try {
    const stripe = new Stripe(stripeSecret)
    const session = await stripe.checkout.sessions.retrieve(sessionId)
    const isPaid = session.payment_status === 'paid' || session.status === 'complete'

    if (!isPaid) {
      return res.status(200).json({
        paid: false,
        status: session.payment_status || session.status,
      })
    }

    let authUser = null
    try {
      authUser = await getAuthenticatedUser(req)
    } catch {
      // ignore
    }

    const totalPaidUsd = Math.max(1, Math.round((session.amount_total || 0) / 100))
    const bookingRef = session.metadata?.bookingRef || makeRef('TRIP')
    const confirmedStatus = 'Confirmed (Stripe Sandbox Paid)'
    const nowIso = new Date().toISOString()

    if (hasDatabaseConfigured()) {
      await ensureSchema()
      const sql = getSql()
      const existing = await sql`
        SELECT record_json FROM bookings
        WHERE stripe_session_id = ${sessionId} OR booking_ref = ${bookingRef}
        LIMIT 1
      `

      if (existing && existing.length > 0 && existing[0].record_json) {
        const rec = existing[0].record_json
        const updatedRecord = {
          ...rec,
          bookingRef: rec.bookingRef || bookingRef,
          status: confirmedStatus,
          stripeSessionId: sessionId,
          verifiedAt: nowIso,
          totalPaidUsd: rec.totalPaidUsd || totalPaidUsd,
          vouchers: Array.isArray(rec.vouchers)
            ? rec.vouchers.map((v) => ({ ...v, status: 'Confirmed (Stripe Verified)' }))
            : [],
          mode: 'api-verified',
        }
        await sql`
          UPDATE bookings
          SET status = ${confirmedStatus},
              user_id = COALESCE(user_id, ${authUser?.id || null}),
              record_json = ${JSON.stringify(updatedRecord)}::jsonb
          WHERE booking_ref = ${updatedRecord.bookingRef}
        `
        return res.status(200).json({ paid: true, booking: updatedRecord })
      }

      const fallbackRecord = {
        bookingRef,
        tripId: session.metadata?.tripId || 'tripmind-trip',
        createdAt: nowIso,
        verifiedAt: nowIso,
        travelerName:
          session.metadata?.travelerName || session.customer_details?.name || 'TripMind Traveler',
        travelerEmail:
          session.customer_email || session.customer_details?.email || 'traveler@tripmind.ai',
        travelerPhone: session.customer_details?.phone || 'Provided at Stripe',
        paymentMethod: 'stripe-checkout',
        subtotalUsd: totalPaidUsd,
        taxesAndFeesUsd: 0,
        discountUsd: 0,
        totalPaidUsd,
        status: confirmedStatus,
        stripeSessionId: sessionId,
        vouchers: [
          {
            voucherCode: makeRef('VCH'),
            pnr: makeRef('TM'),
            category: 'stay',
            title: `TripMind Paid Package (${bookingRef})`,
            subtitle: 'Verified via Stripe Checkout Session',
            dateOrSlot: nowIso.slice(0, 10),
            totalUsd: totalPaidUsd,
            status: 'Confirmed (Stripe Verified)',
            issuedAt: nowIso,
          },
        ],
        mode: 'api-verified',
      }
      await sql`
        INSERT INTO bookings (
          booking_ref, user_id, trip_id, stripe_session_id,
          traveler_name, traveler_email, total_paid_usd, currency,
          status, payment_mode, record_json
        )
        VALUES (
          ${bookingRef}, ${authUser?.id || null}, ${fallbackRecord.tripId}, ${sessionId},
          ${fallbackRecord.travelerName}, ${fallbackRecord.travelerEmail}, ${totalPaidUsd}, 'usd',
          ${confirmedStatus}, 'stripe-checkout', ${JSON.stringify(fallbackRecord)}::jsonb
        )
        ON CONFLICT (booking_ref) DO UPDATE SET
          status = ${confirmedStatus},
          record_json = ${JSON.stringify(fallbackRecord)}::jsonb
      `
      return res.status(200).json({ paid: true, booking: fallbackRecord })
    }

    return res.status(200).json({
      paid: true,
      booking: {
        bookingRef,
        tripId: session.metadata?.tripId || 'tripmind-trip',
        createdAt: nowIso,
        travelerName: session.metadata?.travelerName || 'TripMind Traveler',
        travelerEmail: session.customer_email || 'traveler@tripmind.ai',
        travelerPhone: 'Provided at Stripe',
        paymentMethod: 'stripe-checkout',
        subtotalUsd: totalPaidUsd,
        taxesAndFeesUsd: 0,
        discountUsd: 0,
        totalPaidUsd,
        status: confirmedStatus,
        vouchers: [],
        mode: 'api-verified',
      },
    })
  } catch (err) {
    console.error('[bookings/verify-stripe]', err)
    return res.status(500).json({ error: err?.message || 'Unable to verify Stripe payment.' })
  }
}

export default async function handler(req, res) {
  const action = resolveAction(req)
  if (action === 'list') return handleList(req, res)
  if (action === 'checkout') return handleCheckout(req, res)
  if (action === 'verify-stripe') return handleVerifyStripe(req, res)
  return res.status(404).json({ error: 'Unknown booking action' })
}
