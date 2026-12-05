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
    const proto = req.headers?.['x-forwarded-proto'] || (host.includes('localhost') || host.includes('127.0.0.1') ? 'http' : 'https')
    return `${proto}://${host}`
  }
  return 'https://tripmind-ai-chi.vercel.app'
}

export default async function handler(req, res) {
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
    // Allow guest checkout cleanly while saving to Neon DB if configured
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
              [sanitizeText(item.category, 24).toUpperCase(), sanitizeText(item.dateOrSlot, 60), sanitizeText(item.subtitle, 100)]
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
        error: err?.message || 'Unable to start Stripe Checkout session. Please verify payment details.',
      })
    }
  }

  // Fallback instant sandbox record (or non-Stripe sandbox test methods)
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
