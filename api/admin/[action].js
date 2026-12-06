import Stripe from 'stripe'
import { ensureSchema, getSql, hasDatabaseConfigured } from '../_lib/db.js'
import { requireAdminUser, sanitizeText } from '../_lib/auth.js'
import { applySecurityHeaders, recordAuditLog, verifySameOrigin } from '../_lib/security.js'
import { getActivationStagesStatus, getBusinessProfile } from '../_lib/businessConfig.js'
import { getSupplierHealthStatus } from '../_lib/suppliers.js'

function resolveAction(req) {
  if (typeof req.query?.action === 'string' && req.query.action) {
    return sanitizeText(req.query.action, 40)
  }
  const pathPart = (req.url || '').split('?')[0]
  return sanitizeText(pathPart.split('/').filter(Boolean).pop() || '', 40)
}

export default async function handler(req, res) {
  applySecurityHeaders(res)
  if (!verifySameOrigin(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected.' })
  }
  if (!hasDatabaseConfigured()) {
    return res.status(503).json({ error: 'Database not configured.' })
  }

  await ensureSchema()
  const admin = await requireAdminUser(req, res)
  if (!admin) return

  const sql = getSql()
  const action = resolveAction(req)

  if (action === 'overview' && req.method === 'GET') {
    const [
      counts,
      recentUsers,
      recentOrders,
      recentRefunds,
      recentTickets,
      recentAudits,
      securityAlerts,
      recentWebhooks,
      recentReferrals,
    ] = await Promise.all([
      sql`
        SELECT
          (SELECT COUNT(*)::int FROM users) AS users_count,
          (SELECT COUNT(*)::int FROM trips) AS trips_count,
          (SELECT COUNT(*)::int FROM orders) AS orders_count,
          (SELECT COUNT(*)::int FROM orders WHERE payment_status IN ('captured', 'authorised', 'paid_sandbox', 'paid_live')) AS paid_orders_count,
          (SELECT COALESCE(SUM(inr_reporting_paise), 0)::bigint FROM orders WHERE payment_status IN ('captured', 'authorised', 'paid_sandbox', 'paid_live')) AS inr_reporting_paise_total,
          (SELECT COUNT(*)::int FROM orders WHERE payment_status IN ('created', 'pending')) AS pending_orders_count,
          (SELECT COUNT(*)::int FROM orders WHERE payment_status IN ('failed', 'disputed')) AS failed_or_disputed_count,
          (SELECT COUNT(*)::int FROM refunds) AS refunds_count,
          (SELECT COUNT(*)::int FROM support_tickets WHERE status = 'open') AS open_tickets_count,
          (SELECT COUNT(*)::int FROM affiliate_referrals) AS affiliate_referrals_count
      `,
      sql`
        SELECT id, name, email, role, home_city, home_country, home_currency, created_at
        FROM users ORDER BY created_at DESC LIMIT 25
      `,
      sql`
        SELECT o.*,
          COALESCE(
            (SELECT json_agg(p ORDER BY p.created_at DESC) FROM payments p WHERE p.order_id = o.id),
            '[]'::json
          ) AS payments_json
        FROM orders o ORDER BY o.created_at DESC LIMIT 30
      `,
      sql`
        SELECT r.*, o.order_ref, o.traveler_email
        FROM refunds r JOIN orders o ON o.id = r.order_id
        ORDER BY r.created_at DESC LIMIT 25
      `,
      sql`
        SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 30
      `,
      sql`
        SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 40
      `,
      sql`
        SELECT * FROM audit_logs
        WHERE action LIKE '%failed%' OR action LIKE '%rejected%' OR action LIKE '%dispute%'
        ORDER BY created_at DESC LIMIT 20
      `,
      sql`
        SELECT event_id, gateway, event_type, order_id, processed_at
        FROM payment_events ORDER BY processed_at DESC LIMIT 25
      `,
      sql`
        SELECT * FROM affiliate_referrals ORDER BY updated_at DESC LIMIT 30
      `,
    ])

    const suppliers = getSupplierHealthStatus()
    return res.status(200).json({
      stats: counts[0] || {},
      businessProfile: getBusinessProfile(),
      activationStages: getActivationStagesStatus(suppliers),
      suppliers,
      users: recentUsers,
      orders: recentOrders,
      refunds: recentRefunds,
      tickets: recentTickets,
      auditLogs: recentAudits,
      securityAlerts,
      webhookEvents: recentWebhooks,
      affiliateReferrals: recentReferrals,
    })
  }

  if (action === 'update-ticket' && req.method === 'POST') {
    const ticketId = sanitizeText(req.body?.ticketId, 80)
    const status = sanitizeText(req.body?.status, 30)
    const adminNotes = sanitizeText(req.body?.adminNotes, 600)
    if (!ticketId || !['open', 'in_progress', 'resolved', 'closed'].includes(status)) {
      return res.status(400).json({ error: 'Valid ticketId and status required.' })
    }
    await sql`
      UPDATE support_tickets
      SET status = ${status}, admin_notes = ${adminNotes || null}, updated_at = NOW()
      WHERE id = ${ticketId}
    `
    await recordAuditLog(sql, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      action: 'admin.ticket_updated',
      resourceType: 'support_ticket',
      resourceId: ticketId,
      req,
      metadata: { status },
    })
    return res.status(200).json({ ok: true })
  }

  if (action === 'reconcile' && req.method === 'POST') {
    const orderRef = sanitizeText(req.body?.orderRef, 80)
    if (!orderRef) return res.status(400).json({ error: 'orderRef is required.' })

    const rows = await sql`
      SELECT o.*, p.gateway_order_id
      FROM orders o
      LEFT JOIN payments p ON p.order_id = o.id
      WHERE o.order_ref = ${orderRef}
      LIMIT 1
    `
    if (rows.length === 0) return res.status(404).json({ error: 'Order not found.' })
    const ord = rows[0]

    if (ord.gateway === 'stripe' && ord.gateway_order_id && process.env.STRIPE_SECRET_KEY) {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
      const s = await stripe.checkout.sessions.retrieve(ord.gateway_order_id)
      const nextStatus =
        s.payment_status === 'paid'
          ? 'captured'
          : s.status === 'expired'
            ? 'failed'
            : ord.payment_status

      await sql`UPDATE orders SET payment_status = ${nextStatus}, updated_at = NOW() WHERE id = ${ord.id}`
      await sql`
        UPDATE payments
        SET status = ${nextStatus},
            gateway_payment_id = COALESCE(${s.payment_intent || null}, gateway_payment_id),
            raw_status = ${s.payment_status || s.status}
        WHERE order_id = ${ord.id}
      `
      await recordAuditLog(sql, {
        actorUserId: admin.id,
        actorEmail: admin.email,
        action: 'admin.reconcile_order',
        resourceType: 'order',
        resourceId: orderRef,
        req,
        metadata: { stripeStatus: s.payment_status, resolvedStatus: nextStatus },
      })
      return res.status(200).json({ ok: true, orderRef, paymentStatus: nextStatus })
    }

    return res.status(400).json({ error: 'Reconciliation unavailable for this gateway record.' })
  }

  return res.status(404).json({ error: 'Unknown admin action' })
}
