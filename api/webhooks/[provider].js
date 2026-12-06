import crypto from 'node:crypto'
import Stripe from 'stripe'
import { ensureSchema, getSql, hasDatabaseConfigured } from '../_lib/db.js'
import { verifyRazorpayWebhookSignature } from '../_lib/razorpay.js'
import { recordAuditLog } from '../_lib/security.js'

// Disable Vercel automatic JSON body parsing so raw bytes preserve HMAC signatures
export const config = {
  api: {
    bodyParser: false,
  },
}

async function readRawBody(req) {
  if (typeof req.rawBody === 'string') return req.rawBody
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8')
  if (typeof req.body === 'string') return req.body
  if (req.readableEnded && req.body && typeof req.body === 'object') {
    return JSON.stringify(req.body)
  }
  const chunks = []
  for await (const c of req) chunks.push(c)
  return Buffer.concat(chunks).toString('utf8')
}

function resolveProvider(req) {
  if (typeof req.query?.provider === 'string' && req.query.provider) {
    return req.query.provider.toLowerCase()
  }
  return String((req.url || '').split('?')[0].split('/').filter(Boolean).pop() || '').toLowerCase()
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const provider = resolveProvider(req)
  const rawBody = await readRawBody(req)

  if (!hasDatabaseConfigured()) {
    return res.status(503).json({ error: 'Database not configured.' })
  }
  await ensureSchema()
  const sql = getSql()

  if (provider === 'stripe') {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
    const stripeKey = process.env.STRIPE_SECRET_KEY
    const sig = req.headers?.['stripe-signature']
    if (!webhookSecret || !stripeKey || !sig) {
      return res.status(400).json({ error: 'Stripe webhook secret or signature missing.' })
    }

    let event
    try {
      const stripe = new Stripe(stripeKey)
      event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret)
    } catch (err) {
      return res.status(400).json({ error: `Webhook signature verification failed: ${err.message}` })
    }

    // Idempotent duplicate webhook guard
    const existing = await sql`
      SELECT event_id FROM payment_events WHERE event_id = ${event.id} LIMIT 1
    `
    if (existing.length > 0) {
      return res.status(200).json({ received: true, duplicate: true })
    }

    const obj = event.data?.object || {}
    const orderRef = obj.metadata?.orderRef || obj.metadata?.bookingRef || null

    if (event.type === 'checkout.session.completed' && obj.payment_status === 'paid') {
      const isLive = String(stripeKey).startsWith('sk_live_')
      const paymentStatus = isLive ? 'paid_live' : 'paid_sandbox'

      await sql`
        UPDATE orders
        SET payment_status = ${paymentStatus}, updated_at = NOW()
        WHERE order_ref = ${orderRef}
      `
      await sql`
        UPDATE payments
        SET status = ${paymentStatus},
            gateway_payment_id = ${obj.payment_intent || obj.id},
            payment_intent_id = ${obj.payment_intent || null},
            signature_verified = true,
            raw_status = ${obj.payment_status},
            paid_at = NOW()
        WHERE gateway_order_id = ${obj.id}
      `
    } else if (event.type === 'checkout.session.expired' || event.type === 'payment_intent.payment_failed') {
      await sql`
        UPDATE orders
        SET payment_status = 'failed', updated_at = NOW()
        WHERE order_ref = ${orderRef}
      `
      await sql`
        UPDATE payments
        SET status = 'failed', raw_status = ${event.type}
        WHERE gateway_order_id = ${obj.id} OR payment_intent_id = ${obj.id}
      `
    } else if (event.type === 'charge.refunded') {
      const refundStatus =
        obj.amount_refunded && obj.amount && obj.amount_refunded < obj.amount
          ? 'partially_refunded'
          : 'refunded'
      await sql`
        UPDATE orders
        SET payment_status = ${refundStatus}, supplier_status = 'cancelled', updated_at = NOW()
        WHERE id IN (
          SELECT order_id FROM payments WHERE payment_intent_id = ${obj.payment_intent}
        )
      `
    } else if (event.type === 'charge.dispute.created') {
      await sql`
        UPDATE orders
        SET payment_status = 'disputed', updated_at = NOW()
        WHERE id IN (
          SELECT order_id FROM payments WHERE payment_intent_id = ${obj.payment_intent}
        )
      `
    }

    await sql`
      INSERT INTO payment_events (event_id, gateway, event_type, order_id, payload)
      VALUES (${event.id}, 'stripe', ${event.type}, ${orderRef}, ${JSON.stringify(event)}::jsonb)
      ON CONFLICT (event_id) DO NOTHING
    `
    await recordAuditLog(sql, {
      action: `webhook.stripe.${event.type}`,
      resourceType: 'order',
      resourceId: orderRef || obj.id,
      req,
    })

    return res.status(200).json({ received: true, eventId: event.id })
  }

  if (provider === 'razorpay') {
    const sig = req.headers?.['x-razorpay-signature']
    if (!verifyRazorpayWebhookSignature({ rawBody, signatureHeader: sig })) {
      return res.status(400).json({ error: 'Razorpay webhook signature verification failed.' })
    }

    let payload = {}
    try {
      payload = JSON.parse(rawBody || '{}')
    } catch {
      return res.status(400).json({ error: 'Invalid webhook JSON.' })
    }

    const paymentEntity = payload?.payload?.payment?.entity || {}
    const refundEntity = payload?.payload?.refund?.entity || {}
    const eventType = String(payload.event || 'unknown')
    const eventId = String(
      req.headers?.['x-razorpay-event-id'] ||
        `rzp_${eventType}_${paymentEntity.id || refundEntity.id || crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`,
    )

    const existing = await sql`
      SELECT event_id FROM payment_events WHERE event_id = ${eventId} LIMIT 1
    `
    if (existing.length > 0) {
      return res.status(200).json({ received: true, duplicate: true })
    }

    const rzpOrderId = paymentEntity.order_id || refundEntity.payment_id || null
    const isLive = String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_live_')

    if (eventType === 'payment.captured') {
      const paymentStatus = isLive ? 'paid_live' : 'paid_sandbox'
      await sql`
        UPDATE payments
        SET status = ${paymentStatus},
            gateway_payment_id = ${paymentEntity.id},
            signature_verified = true,
            raw_status = 'captured',
            paid_at = NOW()
        WHERE gateway_order_id = ${rzpOrderId}
      `
      await sql`
        UPDATE orders
        SET payment_status = ${paymentStatus}, updated_at = NOW()
        WHERE id IN (SELECT order_id FROM payments WHERE gateway_order_id = ${rzpOrderId})
      `
    } else if (eventType === 'payment.failed') {
      await sql`
        UPDATE payments
        SET status = 'failed', gateway_payment_id = ${paymentEntity.id}, raw_status = 'failed'
        WHERE gateway_order_id = ${rzpOrderId}
      `
      await sql`
        UPDATE orders
        SET payment_status = 'failed', updated_at = NOW()
        WHERE id IN (SELECT order_id FROM payments WHERE gateway_order_id = ${rzpOrderId})
      `
    } else if (eventType === 'refund.processed') {
      await sql`
        UPDATE refunds
        SET status = 'processed'
        WHERE gateway_refund_id = ${refundEntity.id}
      `
    }

    await sql`
      INSERT INTO payment_events (event_id, gateway, event_type, order_id, payload)
      VALUES (${eventId}, 'razorpay', ${eventType}, ${rzpOrderId}, ${JSON.stringify(payload)}::jsonb)
      ON CONFLICT (event_id) DO NOTHING
    `
    await recordAuditLog(sql, {
      action: `webhook.razorpay.${eventType}`,
      resourceType: 'payment',
      resourceId: rzpOrderId,
      req,
    })

    return res.status(200).json({ received: true, eventId })
  }

  return res.status(404).json({ error: 'Unknown webhook provider.' })
}
