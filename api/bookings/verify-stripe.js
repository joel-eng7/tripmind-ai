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

export default async function handler(req, res) {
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

    const isPaid =
      session.payment_status === 'paid' ||
      session.status === 'complete'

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
      // Optional user binding
    }

    const totalPaidUsd = Math.max(1, Math.round((session.amount_total || 0) / 100))
    const bookingRef = session.metadata?.bookingRef || makeRef('TRIP')
    const confirmedStatus = 'Confirmed (Stripe Sandbox Paid)'
    const nowIso = new Date().toISOString()

    if (hasDatabaseConfigured()) {
      await ensureSchema()
      const sql = getSql()
      const existing = await sql`
        SELECT record_json, user_id FROM bookings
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
        travelerName: session.metadata?.travelerName || session.customer_details?.name || 'TripMind Traveler',
        travelerEmail: session.customer_email || session.customer_details?.email || 'traveler@tripmind.ai',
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
