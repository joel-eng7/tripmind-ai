import crypto from 'node:crypto'
import Stripe from 'stripe'
import { ensureSchema, getSql, hasDatabaseConfigured } from '../_lib/db.js'
import { getAuthenticatedUser, sanitizeText } from '../_lib/auth.js'
import {
  applySecurityHeaders,
  checkRateLimit,
  getClientIp,
  recordAuditLog,
  verifySameOrigin,
} from '../_lib/security.js'
import {
  buildSupplierRedirectOffer,
  computeAuthoritativeOrderQuote,
  getSupplierHealthStatus,
} from '../_lib/suppliers.js'
import { getActivationStagesStatus, getBusinessProfile } from '../_lib/businessConfig.js'
import {
  createRazorpayOrder,
  createRazorpayRefund,
  fetchRazorpayPayment,
  isRazorpayConfigured,
  verifyRazorpayCheckoutSignature,
} from '../_lib/razorpay.js'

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

async function handleSuppliers(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  const suppliers = getSupplierHealthStatus()
  return res.status(200).json({
    ...suppliers,
    businessProfile: getBusinessProfile(),
    activationStages: getActivationStagesStatus(suppliers),
  })
}

async function handleAffiliateRedirect(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const rl = checkRateLimit('affiliate-redirect', getClientIp(req), 40, 60_000)
  if (!rl.allowed) {
    return res.status(429).json({ error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` })
  }

  const body = req.body || {}
  const category = sanitizeText(body.category || 'activity', 30)
  const itemTitle = sanitizeText(body.itemTitle || body.title, 140)
  const cityName = sanitizeText(body.cityName, 80)
  const countryName = sanitizeText(body.countryName, 80)
  const arrivalDate = sanitizeText(body.arrivalDate, 20)
  const departureDate = sanitizeText(body.departureDate, 20)
  const travelers = Math.max(1, Math.min(20, Number(body.travelers) || 2))
  const tripId = sanitizeText(body.tripId, 60) || 'tripmind-trip'

  if (!itemTitle) {
    return res.status(400).json({ error: 'itemTitle is required for supplier redirect.' })
  }

  const offer = buildSupplierRedirectOffer({
    category,
    itemTitle,
    cityName,
    countryName,
    arrivalDate,
    departureDate,
    travelers,
  })

  const referralToken = makeRef('REF')
  let authUser = null
  try {
    authUser = await getAuthenticatedUser(req)
  } catch {
    authUser = null
  }

  if (hasDatabaseConfigured()) {
    try {
      await ensureSchema()
      const sql = getSql()
      await sql`
        INSERT INTO affiliate_referrals (
          id, referral_token, user_id, trip_id, partner_id, supplier_name,
          category, item_title, destination_city, target_url, affiliate_tagged
        )
        VALUES (
          ${`aff_${crypto.randomUUID()}`}, ${referralToken}, ${authUser?.id || null},
          ${tripId}, ${offer.partnerId}, ${offer.supplierName},
          ${category}, ${itemTitle}, ${cityName || null}, ${offer.targetUrl}, ${offer.affiliateTagged}
        )
      `
      await recordAuditLog(sql, {
        actorUserId: authUser?.id,
        actorEmail: authUser?.email,
        action: 'affiliate.redirect_created',
        resourceType: 'affiliate_referral',
        resourceId: referralToken,
        req,
        metadata: { partnerId: offer.partnerId, category, affiliateTagged: offer.affiliateTagged },
      })
    } catch (err) {
      console.error('[bookings/affiliate-redirect]', err)
    }
  }

  return res.status(200).json({
    ok: true,
    referralToken,
    ...offer,
  })
}

async function handleSaveExternalRef(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  if (!hasDatabaseConfigured()) {
    return res.status(503).json({ error: 'Database not configured.' })
  }
  const user = await getAuthenticatedUser(req)
  if (!user) {
    return res.status(401).json({ error: 'Please sign in to save your supplier booking references across devices.' })
  }

  const body = req.body || {}
  const referralToken = sanitizeText(body.referralToken, 40) || makeRef('EXT')
  const supplierName = sanitizeText(body.supplierName, 100) || 'External Travel Supplier'
  const category = sanitizeText(body.category, 30) || 'stay'
  const itemTitle = sanitizeText(body.itemTitle, 140)
  const externalBookingRef = sanitizeText(body.externalBookingRef, 80)
  const tripId = sanitizeText(body.tripId, 60) || 'tripmind-trip'
  const notes = sanitizeText(body.notes, 300)

  if (!itemTitle || !externalBookingRef) {
    return res.status(400).json({ error: 'Supplier item title and booking reference are required.' })
  }

  await ensureSchema()
  const sql = getSql()
  await sql`
    INSERT INTO affiliate_referrals (
      id, referral_token, user_id, trip_id, partner_id, supplier_name,
      category, item_title, target_url, affiliate_tagged,
      external_booking_ref, customer_reported_status, notes, updated_at
    )
    VALUES (
      ${`aff_${crypto.randomUUID()}`}, ${referralToken}, ${user.id}, ${tripId},
      'customer_direct', ${supplierName}, ${category}, ${itemTitle}, 'https://tripmind-ai-chi.vercel.app',
      false, ${externalBookingRef}, 'customer_reported_reference', ${notes || null}, NOW()
    )
    ON CONFLICT (referral_token) DO UPDATE SET
      user_id = COALESCE(affiliate_referrals.user_id, ${user.id}),
      external_booking_ref = EXCLUDED.external_booking_ref,
      customer_reported_status = 'customer_reported_reference',
      notes = COALESCE(EXCLUDED.notes, affiliate_referrals.notes),
      updated_at = NOW()
  `
  await recordAuditLog(sql, {
    actorUserId: user.id,
    actorEmail: user.email,
    action: 'affiliate.external_ref_saved',
    resourceType: 'affiliate_referral',
    resourceId: referralToken,
    req,
    metadata: { supplierName, externalBookingRef },
  })

  return res.status(200).json({
    ok: true,
    referralToken,
    externalBookingRef,
    customerReportedStatus: 'customer_reported_reference',
  })
}

async function handleReferralsList(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  if (!hasDatabaseConfigured()) return res.status(200).json({ referrals: [] })
  const user = await getAuthenticatedUser(req)
  if (!user) return res.status(200).json({ referrals: [] })

  await ensureSchema()
  const sql = getSql()
  const rows = await sql`
    SELECT referral_token, partner_id, supplier_name, category, item_title,
           destination_city, target_url, affiliate_tagged, external_booking_ref,
           customer_reported_status, notes, created_at, updated_at
    FROM affiliate_referrals
    WHERE user_id = ${user.id}
    ORDER BY updated_at DESC
    LIMIT 30
  `
  return res.status(200).json({ referrals: rows })
}

async function handleList(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!hasDatabaseConfigured()) {
    return res.status(200).json({ bookings: [], orders: [] })
  }
  const user = await getAuthenticatedUser(req)
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  try {
    await ensureSchema()
    const sql = getSql()
    const [legacyRows, orderRows] = await Promise.all([
      sql`
        SELECT record_json, status, created_at
        FROM bookings
        WHERE (user_id = ${user.id} OR LOWER(traveler_email) = LOWER(${user.email}))
          AND status NOT LIKE 'Pending%'
        ORDER BY created_at DESC
        LIMIT 25
      `,
      sql`
        SELECT o.*,
               COALESCE(
                 (SELECT json_agg(r ORDER BY r.created_at DESC) FROM refunds r WHERE r.order_id = o.id),
                 '[]'::json
               ) AS refunds_json,
               COALESCE(
                 (SELECT json_agg(p ORDER BY p.created_at DESC) FROM payments p WHERE p.order_id = o.id),
                 '[]'::json
               ) AS payments_json
        FROM orders o
        WHERE (o.user_id = ${user.id} OR LOWER(o.traveler_email) = LOWER(${user.email}))
        ORDER BY o.created_at DESC
        LIMIT 25
      `,
    ])

    return res.status(200).json({
      bookings: legacyRows.map((r) => r.record_json),
      orders: orderRows,
    })
  } catch (err) {
    console.error('[bookings/list]', err)
    return res.status(500).json({ error: 'Could not load cloud bookings.' })
  }
}

async function handleQuote(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  try {
    const body = req.body || {}
    const quote = await computeAuthoritativeOrderQuote({
      items: Array.isArray(body.items) ? body.items : [],
      promoCode: sanitizeText(body.promoCode, 20),
      targetCurrency: sanitizeText(body.targetCurrency || 'USD', 8),
    })
    return res.status(200).json({
      quote,
      suppliers: getSupplierHealthStatus(),
    })
  } catch (err) {
    return res.status(400).json({ error: err?.message || 'Unable to compute server quote.' })
  }
}

async function handleCheckout(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const rl = checkRateLimit('bookings-checkout', getClientIp(req), 20, 5 * 60_000)
  if (!rl.allowed) {
    return res.status(429).json({ error: `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.` })
  }

  const body = req.body || {}
  const items = Array.isArray(body.items) ? body.items.filter((i) => i && i.selected !== false) : []
  const travelerName = sanitizeText(body.travelerName, 80)
  const travelerEmail = sanitizeText(body.travelerEmail, 100)
  const travelerPhone = sanitizeText(body.travelerPhone, 30)
  const gateway = sanitizeText(body.paymentMethod || body.gateway, 30) || 'stripe-checkout'
  const promoCode = sanitizeText(body.promoCode, 20).toUpperCase()
  const tripId = sanitizeText(body.tripId, 60) || 'tripmind-trip'
  const idempotencyKey = sanitizeText(body.idempotencyKey, 100) || null
  const requestedCurrency = sanitizeText(body.targetCurrency || (gateway === 'razorpay' ? 'INR' : 'USD'), 8)

  if (!travelerName || !travelerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(travelerEmail)) {
    return res.status(400).json({ error: 'Please provide a valid traveler name and email.' })
  }

  let quote
  try {
    quote = await computeAuthoritativeOrderQuote({
      items,
      promoCode,
      targetCurrency: gateway === 'razorpay' ? 'INR' : requestedCurrency || 'USD',
    })
  } catch (err) {
    return res.status(400).json({ error: err?.message || 'Invalid booking cart items.' })
  }

  if (gateway !== 'stripe-checkout' && gateway !== 'card-test' && gateway !== 'razorpay') {
    return res.status(400).json({
      error:
        'Unverified sandbox payment methods are disabled in production mode. Choose Stripe Checkout or Razorpay.',
    })
  }

  let authUser = null
  try {
    authUser = await getAuthenticatedUser(req)
  } catch {
    authUser = null
  }

  if (!hasDatabaseConfigured()) {
    return res.status(503).json({ error: 'Cloud database not configured for order persistence.' })
  }
  await ensureSchema()
  const sql = getSql()

  if (idempotencyKey) {
    const dup = await sql`
      SELECT id, order_ref, payment_status, pricing_snapshot
      FROM orders
      WHERE idempotency_key = ${idempotencyKey}
      LIMIT 1
    `
    if (dup.length > 0 && dup[0].payment_status !== 'pending') {
      return res.status(409).json({
        error: `Order ${dup[0].order_ref} was already processed (${dup[0].payment_status}). Refresh Wallet instead of double-paying.`,
        orderRef: dup[0].order_ref,
      })
    }
  }

  const orderId = `ord_${crypto.randomUUID()}`
  const bookingRef = makeRef('TRIP')
  const issuedAt = new Date().toISOString()

  if (gateway === 'razorpay') {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        error:
          'Razorpay merchant account is not activated yet (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing). Complete merchant KYC or select Stripe Checkout.',
        awaitingActivation: 'razorpay',
      })
    }

    try {
      const rzpOrder = await createRazorpayOrder({
        amountPaise: quote.totalCents,
        currency: 'INR',
        receipt: bookingRef,
        notes: { tripId, travelerEmail, bookingRef },
      })

      await sql`
        INSERT INTO orders (
          id, order_ref, user_id, trip_id, idempotency_key,
          currency, subtotal_cents, fee_cents, discount_cents, total_cents,
          inr_reporting_paise, inr_fx_rate, fx_rate, fx_source, pricing_snapshot,
          payment_status, supplier_status, gateway, traveler_name, traveler_email,
          traveler_phone, cancellation_policy
        )
        VALUES (
          ${orderId}, ${bookingRef}, ${authUser?.id || null}, ${tripId}, ${idempotencyKey},
          'INR', ${quote.subtotalCents}, ${quote.feeCents}, ${quote.discountCents}, ${quote.totalCents},
          ${quote.inrReportingPaise}, ${quote.inrFxRate}, ${quote.fxRate}, ${quote.fxSource},
          ${JSON.stringify(quote)}::jsonb, 'pending', 'pending_supplier_confirmation',
          'razorpay', ${travelerName}, ${travelerEmail}, ${travelerPhone}, ${quote.cancellationPolicy}
        )
      `
      await sql`
        INSERT INTO payments (
          id, order_id, gateway, gateway_order_id, amount_cents, currency, status, raw_status
        )
        VALUES (
          ${`pay_${crypto.randomUUID()}`}, ${orderId}, 'razorpay', ${rzpOrder.id},
          ${quote.totalCents}, 'INR', 'pending', ${rzpOrder.status || 'created'}
        )
      `

      for (const item of quote.items) {
        await sql`
          INSERT INTO supplier_bookings (id, order_id, category, item_title, supplier_name, supplier_status, metadata)
          VALUES (
            ${`sb_${crypto.randomUUID()}`}, ${orderId}, ${item.category}, ${item.title},
            'Awaiting Supplier API Activation', 'awaiting_supplier_activation', ${JSON.stringify(item)}::jsonb
          )
        `
      }

      await recordAuditLog(sql, {
        actorUserId: authUser?.id,
        actorEmail: travelerEmail,
        action: 'order.created.razorpay',
        resourceType: 'order',
        resourceId: bookingRef,
        req,
        metadata: { totalCents: quote.totalCents, currency: 'INR' },
      })

      return res.status(200).json({
        pending: true,
        gateway: 'razorpay',
        bookingRef,
        orderId,
        razorpayOrderId: rzpOrder.id,
        razorpayKeyId: process.env.RAZORPAY_KEY_ID,
        amountPaise: quote.totalCents,
        currency: 'INR',
        quote,
      })
    } catch (err) {
      return res.status(502).json({ error: err?.message || 'Razorpay order initiation failed.' })
    }
  }

  // Stripe Checkout flow
  const stripeSecret = process.env.STRIPE_SECRET_KEY
  if (!stripeSecret) {
    return res.status(503).json({
      error: 'Stripe payment gateway is not configured on this server.',
    })
  }

  try {
    const stripe = new Stripe(stripeSecret)
    const origin = resolveOrigin(req)
    const settlementCurrency = quote.currency.toLowerCase()
    const stripeIsLive = stripeSecret.startsWith('sk_live_')

    const lineItems = quote.items.map((item) => ({
      price_data: {
        currency: settlementCurrency,
        unit_amount: Math.max(100, Math.round(item.totalUsd * quote.fxRate * 100)),
        product_data: {
          name: item.title.slice(0, 100),
          description:
            [
              `${item.category.toUpperCase()} Hold (Supplier API awaiting activation)`,
              item.dateOrSlot,
              item.subtitle,
            ]
              .filter(Boolean)
              .join(' • ')
              .slice(0, 200) || undefined,
        },
      },
      quantity: 1,
    }))

    if (quote.feeCents > 0) {
      lineItems.push({
        price_data: {
          currency: settlementCurrency,
          unit_amount: quote.feeCents,
          product_data: {
            name: 'Platform & Payment Processing Fee (6%)',
            description: `Order reference ${bookingRef}`,
          },
        },
        quantity: 1,
      })
    }

    let discounts
    if (quote.discountCents > 0) {
      const coupon = await stripe.coupons.create({
        amount_off: quote.discountCents,
        currency: settlementCurrency,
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
        orderId,
        orderRef: bookingRef,
        bookingRef,
        tripId,
        travelerName,
        promoCode: quote.promoApplied || '',
      },
    })

    const vouchers = quote.items.map((item) => ({
      voucherCode: makeRef('REQ'),
      pnr: 'PENDING-SUPPLIER',
      category: item.category,
      title: item.title,
      subtitle: item.subtitle,
      dateOrSlot: item.dateOrSlot,
      totalUsd: Math.round(item.totalUsd),
      status: 'Pending Stripe Payment (Awaiting Supplier Activation)',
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
      subtotalUsd: Math.round(quote.subtotalUsd),
      taxesAndFeesUsd: Math.round(quote.feeUsd),
      discountUsd: Math.round(quote.discountUsd),
      totalPaidUsd: Math.round(quote.totalUsd),
      promoCode: quote.promoApplied,
      status: 'Pending Stripe Payment',
      stripeSessionId: session.id,
      vouchers,
      mode: 'api-verified',
    }

    await sql`
      INSERT INTO orders (
        id, order_ref, user_id, trip_id, idempotency_key,
        currency, subtotal_cents, fee_cents, discount_cents, total_cents,
        inr_reporting_paise, inr_fx_rate, fx_rate, fx_source, pricing_snapshot,
        payment_status, supplier_status, gateway, traveler_name, traveler_email,
        traveler_phone, cancellation_policy
      )
      VALUES (
        ${orderId}, ${bookingRef}, ${authUser?.id || null}, ${tripId}, ${idempotencyKey},
        ${quote.currency}, ${quote.subtotalCents}, ${quote.feeCents}, ${quote.discountCents}, ${quote.totalCents},
        ${quote.inrReportingPaise}, ${quote.inrFxRate}, ${quote.fxRate}, ${quote.fxSource},
        ${JSON.stringify(quote)}::jsonb, 'pending', 'pending_supplier_confirmation',
        'stripe', ${travelerName}, ${travelerEmail}, ${travelerPhone}, ${quote.cancellationPolicy}
      )
    `
    await sql`
      INSERT INTO payments (
        id, order_id, gateway, gateway_order_id, amount_cents, currency, status, raw_status
      )
      VALUES (
        ${`pay_${crypto.randomUUID()}`}, ${orderId}, 'stripe', ${session.id},
        ${quote.totalCents}, ${quote.currency}, 'pending', 'open'
      )
    `
    for (const item of quote.items) {
      await sql`
        INSERT INTO supplier_bookings (id, order_id, category, item_title, supplier_name, supplier_status, metadata)
        VALUES (
          ${`sb_${crypto.randomUUID()}`}, ${orderId}, ${item.category}, ${item.title},
          'Awaiting Supplier API Activation', 'awaiting_supplier_activation', ${JSON.stringify(item)}::jsonb
        )
      `
    }
    await sql`
      INSERT INTO bookings (
        booking_ref, user_id, trip_id, stripe_session_id,
        traveler_name, traveler_email, total_paid_usd, currency,
        status, payment_mode, record_json
      )
      VALUES (
        ${bookingRef}, ${authUser?.id || null}, ${tripId}, ${session.id},
        ${travelerName}, ${travelerEmail}, ${Math.round(quote.totalUsd)}, ${settlementCurrency},
        'Pending Stripe Payment', ${stripeIsLive ? 'stripe-live' : 'stripe-sandbox'}, ${JSON.stringify(pendingRecord)}::jsonb
      )
      ON CONFLICT (booking_ref) DO NOTHING
    `

    await recordAuditLog(sql, {
      actorUserId: authUser?.id,
      actorEmail: travelerEmail,
      action: 'order.created.stripe',
      resourceType: 'order',
      resourceId: bookingRef,
      req,
      metadata: {
        stripeSessionId: session.id,
        totalCents: quote.totalCents,
        currency: quote.currency,
        stripeMode: stripeIsLive ? 'live' : 'sandbox',
      },
    })

    return res.status(200).json({
      pending: true,
      checkoutUrl: session.url,
      stripeSessionId: session.id,
      bookingRef,
      orderId,
      record: pendingRecord,
    })
  } catch (err) {
    console.error('[bookings/checkout Stripe]', err)
    return res.status(502).json({
      error: err?.message || 'Unable to start Stripe Checkout session.',
    })
  }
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
      authUser = null
    }

    const isLive = stripeSecret.startsWith('sk_live_')
    const paymentStatus = 'captured'
    const bookingRef = session.metadata?.bookingRef || makeRef('TRIP')
    const confirmedStatus = isLive
      ? 'Payment Captured (Stripe Live) — Pending Supplier Confirmation'
      : 'Payment Captured (Stripe Sandbox) — Pending Supplier Activation'
    const nowIso = new Date().toISOString()

    await ensureSchema()
    const sql = getSql()

    await sql`
      UPDATE payments
      SET status = ${paymentStatus},
          gateway_payment_id = ${session.payment_intent || session.id},
          payment_intent_id = ${session.payment_intent || null},
          signature_verified = true,
          raw_status = ${session.payment_status},
          paid_at = NOW()
      WHERE gateway_order_id = ${sessionId}
    `
    await sql`
      UPDATE orders
      SET payment_status = ${paymentStatus},
          user_id = COALESCE(user_id, ${authUser?.id || null}),
          updated_at = NOW()
      WHERE order_ref = ${bookingRef}
    `

    const existing = await sql`
      SELECT record_json FROM bookings
      WHERE stripe_session_id = ${sessionId} OR booking_ref = ${bookingRef}
      LIMIT 1
    `

    let updatedRecord
    if (existing && existing.length > 0 && existing[0].record_json) {
      const rec = existing[0].record_json
      updatedRecord = {
        ...rec,
        bookingRef: rec.bookingRef || bookingRef,
        status: confirmedStatus,
        stripeSessionId: sessionId,
        verifiedAt: nowIso,
        vouchers: Array.isArray(rec.vouchers)
          ? rec.vouchers.map((v) => ({
              ...v,
              pnr: 'AWAITING-SUPPLIER-API',
              status: 'Payment Verified — Supplier Activation Pending',
            }))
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
    } else {
      const totalPaidUsd = Math.max(1, Math.round((session.amount_total || 0) / 100))
      updatedRecord = {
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
            voucherCode: makeRef('REQ'),
            pnr: 'AWAITING-SUPPLIER-API',
            category: 'stay',
            title: `TripMind Paid Service Hold (${bookingRef})`,
            subtitle: 'Verified payment receipt — live GDS/hotel supplier awaiting activation',
            dateOrSlot: nowIso.slice(0, 10),
            totalUsd: totalPaidUsd,
            status: 'Payment Verified — Supplier Activation Pending',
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
          ${bookingRef}, ${authUser?.id || null}, ${updatedRecord.tripId}, ${sessionId},
          ${updatedRecord.travelerName}, ${updatedRecord.travelerEmail}, ${totalPaidUsd}, ${session.currency || 'usd'},
          ${confirmedStatus}, ${isLive ? 'stripe-live' : 'stripe-sandbox'}, ${JSON.stringify(updatedRecord)}::jsonb
        )
        ON CONFLICT (booking_ref) DO UPDATE SET
          status = ${confirmedStatus},
          record_json = ${JSON.stringify(updatedRecord)}::jsonb
      `
    }

    await recordAuditLog(sql, {
      actorUserId: authUser?.id,
      actorEmail: updatedRecord.travelerEmail,
      action: 'payment.stripe.verified',
      resourceType: 'order',
      resourceId: bookingRef,
      req,
      metadata: { sessionId, paymentStatus },
    })

    return res.status(200).json({ paid: true, booking: updatedRecord })
  } catch (err) {
    console.error('[bookings/verify-stripe]', err)
    return res.status(500).json({ error: err?.message || 'Unable to verify Stripe payment.' })
  }
}

async function handleVerifyRazorpay(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  if (!isRazorpayConfigured()) {
    return res.status(503).json({ error: 'Razorpay is not configured on this server.' })
  }

  const orderId = sanitizeText(req.body?.razorpayOrderId, 100)
  const paymentId = sanitizeText(req.body?.razorpayPaymentId, 100)
  const signature = sanitizeText(req.body?.razorpaySignature, 200)

  if (!verifyRazorpayCheckoutSignature({ orderId, paymentId, signature })) {
    return res.status(400).json({ error: 'Razorpay payment signature verification failed.' })
  }

  try {
    const payment = await fetchRazorpayPayment(paymentId)
    if (payment.status !== 'captured' && payment.status !== 'authorized') {
      return res.status(400).json({ error: `Payment is in "${payment.status}" state.` })
    }

    await ensureSchema()
    const sql = getSql()
    const paymentStatus = 'captured'

    await sql`
      UPDATE payments
      SET status = ${paymentStatus},
          gateway_payment_id = ${paymentId},
          signature_verified = true,
          raw_status = ${payment.status},
          paid_at = NOW()
      WHERE gateway_order_id = ${orderId}
    `
    await sql`
      UPDATE orders
      SET payment_status = ${paymentStatus}, updated_at = NOW()
      WHERE id IN (SELECT order_id FROM payments WHERE gateway_order_id = ${orderId})
    `

    await recordAuditLog(sql, {
      action: 'payment.razorpay.verified',
      resourceType: 'payment',
      resourceId: paymentId,
      req,
      metadata: { razorpayOrderId: orderId, status: payment.status, gatewayMode: process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ? 'live' : 'test' },
    })

    return res.status(200).json({ paid: true, paymentId, orderId, paymentStatus })
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Razorpay verification failed.' })
  }
}

async function handleRefund(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  if (!hasDatabaseConfigured()) {
    return res.status(503).json({ error: 'Database not configured.' })
  }

  const user = await getAuthenticatedUser(req)
  if (!user) {
    return res.status(401).json({ error: 'Please sign in to request a refund.' })
  }

  const orderRef = sanitizeText(req.body?.orderRef, 80)
  const reason = sanitizeText(req.body?.reason, 200) || 'Customer requested cancellation'
  const partialAmountCents = Number(req.body?.amountCents) || 0
  if (!orderRef) {
    return res.status(400).json({ error: 'orderRef is required.' })
  }

  await ensureSchema()
  const sql = getSql()

  const rows = await sql`
    SELECT o.*, p.id AS payment_id, p.gateway_order_id, p.gateway_payment_id, p.payment_intent_id
    FROM orders o
    LEFT JOIN payments p ON p.order_id = o.id AND p.status IN ('captured', 'authorised', 'paid_sandbox', 'paid_live')
    WHERE o.order_ref = ${orderRef}
    LIMIT 1
  `
  if (rows.length === 0) {
    return res.status(404).json({ error: 'Order not found.' })
  }

  const order = rows[0]
  if (
    user.role !== 'admin' &&
    order.user_id !== user.id &&
    String(order.traveler_email).toLowerCase() !== user.email.toLowerCase()
  ) {
    return res.status(403).json({ error: 'Not authorized to refund this order.' })
  }

  if (!['captured', 'authorised', 'paid_sandbox', 'paid_live'].includes(order.payment_status)) {
    return res.status(400).json({ error: `Cannot refund order with status "${order.payment_status}".` })
  }

  const refundAmountCents =
    partialAmountCents > 0 && partialAmountCents < order.total_cents
      ? Math.round(partialAmountCents)
      : order.total_cents
  const isPartial = refundAmountCents < order.total_cents

  try {
    let gatewayRefundId = null
    let gatewayRefundStatus = 'pending'

    if (order.gateway === 'stripe') {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
      const pi =
        order.payment_intent_id ||
        (order.gateway_order_id
          ? (await stripe.checkout.sessions.retrieve(order.gateway_order_id)).payment_intent
          : null)
      if (!pi) {
        return res.status(400).json({ error: 'Stripe PaymentIntent not found for this order.' })
      }
      const r = await stripe.refunds.create({
        payment_intent: String(pi),
        amount: refundAmountCents,
        reason: 'requested_by_customer',
      })
      gatewayRefundId = r.id
      gatewayRefundStatus = r.status || 'succeeded'
    } else if (order.gateway === 'razorpay') {
      if (!order.gateway_payment_id) {
        return res.status(400).json({ error: 'Razorpay payment ID missing.' })
      }
      const r = await createRazorpayRefund({
        paymentId: order.gateway_payment_id,
        amountPaise: refundAmountCents,
        notes: { reason, orderRef },
      })
      gatewayRefundId = r.id
      gatewayRefundStatus = r.status || 'processed'
    } else {
      return res.status(400).json({ error: `Refund unsupported for gateway "${order.gateway}".` })
    }

    const nextPaymentStatus = isPartial ? 'partially_refunded' : 'refunded'
    const refundId = `ref_${crypto.randomUUID()}`

    await sql`
      INSERT INTO refunds (
        id, order_id, payment_id, gateway, gateway_refund_id,
        amount_cents, currency, reason, status, created_by
      )
      VALUES (
        ${refundId}, ${order.id}, ${order.payment_id}, ${order.gateway}, ${gatewayRefundId},
        ${refundAmountCents}, ${order.currency}, ${reason}, ${gatewayRefundStatus}, ${user.email}
      )
    `
    await sql`
      UPDATE orders
      SET payment_status = ${nextPaymentStatus},
          supplier_status = ${isPartial ? 'cancelled' : 'refunded'},
          updated_at = NOW()
      WHERE id = ${order.id}
    `
    await sql`
      UPDATE bookings
      SET status = ${isPartial ? 'Partially Refunded' : 'Refunded & Cancelled'}
      WHERE booking_ref = ${orderRef}
    `

    await recordAuditLog(sql, {
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'order.refunded',
      resourceType: 'order',
      resourceId: orderRef,
      req,
      metadata: { gatewayRefundId, refundAmountCents, currency: order.currency, isPartial },
    })

    return res.status(200).json({
      ok: true,
      refundId,
      gatewayRefundId,
      status: gatewayRefundStatus,
      paymentStatus: nextPaymentStatus,
      amountCents: refundAmountCents,
      currency: order.currency,
    })
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Gateway refund failed.' })
  }
}

async function handleSupport(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const rl = checkRateLimit('support-ticket', getClientIp(req), 8, 10 * 60_000)
  if (!rl.allowed) {
    return res.status(429).json({ error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` })
  }
  if (!hasDatabaseConfigured()) {
    return res.status(503).json({ error: 'Support database unavailable.' })
  }

  const name = sanitizeText(req.body?.name, 80)
  const email = sanitizeText(req.body?.email, 100)
  const orderRef = sanitizeText(req.body?.orderRef, 60) || null
  const category = sanitizeText(req.body?.category, 40) || 'booking_help'
  const subject = sanitizeText(req.body?.subject, 140)
  const message = sanitizeText(req.body?.message, 1500)

  if (!name || !email || !email.includes('@') || !subject || !message) {
    return res.status(400).json({ error: 'Name, email, subject, and message are required.' })
  }

  const user = await getAuthenticatedUser(req).catch(() => null)
  await ensureSchema()
  const sql = getSql()
  const ticketId = `TKT-${makeRef('TM')}`

  await sql`
    INSERT INTO support_tickets (id, user_id, order_ref, name, email, category, subject, message)
    VALUES (${ticketId}, ${user?.id || null}, ${orderRef}, ${name}, ${email}, ${category}, ${subject}, ${message})
  `
  await recordAuditLog(sql, {
    actorUserId: user?.id,
    actorEmail: email,
    action: 'support.ticket_created',
    resourceType: 'support_ticket',
    resourceId: ticketId,
    req,
    metadata: { category, orderRef },
  })

  return res.status(201).json({ ok: true, ticketId, status: 'open' })
}

export default async function handler(req, res) {
  applySecurityHeaders(res)
  if (!verifySameOrigin(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected.' })
  }
  const action = resolveAction(req)
  if (action === 'suppliers') return handleSuppliers(req, res)
  if (action === 'affiliate-redirect') return handleAffiliateRedirect(req, res)
  if (action === 'save-external-ref') return handleSaveExternalRef(req, res)
  if (action === 'referrals') return handleReferralsList(req, res)
  if (action === 'list') return handleList(req, res)
  if (action === 'quote') return handleQuote(req, res)
  if (action === 'checkout') return handleCheckout(req, res)
  if (action === 'verify-stripe') return handleVerifyStripe(req, res)
  if (action === 'razorpay-verify') return handleVerifyRazorpay(req, res)
  if (action === 'refund') return handleRefund(req, res)
  if (action === 'support') return handleSupport(req, res)
  return res.status(404).json({ error: 'Unknown booking action' })
}
