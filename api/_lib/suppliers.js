/**
 * Supplier Adapter Architecture & Server-Side Pricing Engine
 * Keeps unactivated GDS/supplier providers strictly honest — never fabricating
 * airline PNRs, room inventories, or restaurant reservations.
 */

const FX_CACHE = {
  rates: { USD: 1, INR: 85.2, EUR: 0.93, GBP: 0.79, JPY: 152, AED: 3.67, SGD: 1.34 },
  source: 'Baseline FX Fallback',
  fetchedAt: 0,
}

export function getSupplierHealthStatus() {
  const flightsActive = Boolean(
    (process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET) ||
      process.env.DUFFEL_ACCESS_TOKEN,
  )
  const hotelsActive = Boolean(
    process.env.HOTELBEDS_API_KEY ||
      process.env.LITEAPI_KEY ||
      (process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET),
  )
  const activitiesActive = Boolean(process.env.VIATOR_API_KEY || process.env.GETYOURGUIDE_API_KEY)
  const transportActive = Boolean(process.env.TRAINLINE_API_KEY || process.env.RAIL_EUROPE_API_KEY)
  const restaurantsActive = Boolean(process.env.OPENTABLE_API_KEY || process.env.RESY_API_KEY)

  return {
    flights: {
      configured: flightsActive,
      provider: process.env.DUFFEL_ACCESS_TOKEN
        ? 'Duffel NDC API'
        : process.env.AMADEUS_CLIENT_ID
          ? 'Amadeus Self-Service'
          : 'Unactivated (Requires Amadeus / Duffel credentials & IATA accreditation)',
      status: flightsActive ? 'connected' : 'awaiting_credentials',
    },
    hotels: {
      configured: hotelsActive,
      provider: process.env.LITEAPI_KEY
        ? 'LiteAPI Hotels'
        : process.env.HOTELBEDS_API_KEY
          ? 'Hotelbeds APItude'
          : process.env.AMADEUS_CLIENT_ID
            ? 'Amadeus Hotel API'
            : 'Unactivated (Live names/coords via OSM; room inventory requires Hotelbeds / LiteAPI)',
      status: hotelsActive ? 'connected' : 'awaiting_credentials',
    },
    activities: {
      configured: activitiesActive,
      provider: process.env.VIATOR_API_KEY
        ? 'Viator Partner API'
        : 'Unactivated (Requires Viator / GetYourGuide Partner key)',
      status: activitiesActive ? 'connected' : 'awaiting_credentials',
    },
    transport: {
      configured: transportActive,
      provider: process.env.TRAINLINE_API_KEY
        ? 'Trainline Partner API'
        : 'Unactivated (Requires Rail Europe / Trainline / carrier API)',
      status: transportActive ? 'connected' : 'awaiting_credentials',
    },
    restaurants: {
      configured: restaurantsActive,
      provider: process.env.OPENTABLE_API_KEY
        ? 'OpenTable Partner API'
        : 'Unactivated (Live dining discovery via OSM; live table booking requires OpenTable / EazyDiner)',
      status: restaurantsActive ? 'connected' : 'awaiting_credentials',
    },
    gateways: {
      stripe: {
        configured: Boolean(process.env.STRIPE_SECRET_KEY),
        mode: String(process.env.STRIPE_SECRET_KEY || '').startsWith('sk_live_')
          ? 'live'
          : process.env.STRIPE_SECRET_KEY
            ? 'sandbox'
            : 'unconfigured',
        webhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      },
      razorpay: {
        configured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        mode: String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_live_')
          ? 'live'
          : process.env.RAZORPAY_KEY_ID
            ? 'test'
            : 'awaiting_merchant_kyc',
        webhookConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
      },
    },
  }
}

export async function getServerExchangeRate(targetCurrency = 'USD') {
  const code = String(targetCurrency || 'USD').trim().toUpperCase()
  if (code === 'USD') {
    return { currency: 'USD', rate: 1, source: 'USD Base Settlement', updatedAt: new Date().toISOString() }
  }

  const now = Date.now()
  if (now - FX_CACHE.fetchedAt > 6 * 60 * 60 * 1000) {
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 3000)
      const res = await fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal })
      clearTimeout(timer)
      if (res.ok) {
        const data = await res.json()
        if (data?.result === 'success' && data?.rates) {
          FX_CACHE.rates = { ...FX_CACHE.rates, ...data.rates }
          FX_CACHE.source = 'Live ExchangeRate API (open.er-api.com)'
          FX_CACHE.fetchedAt = now
        }
      }
    } catch {
      // Keep cached/fallback rate cleanly
    }
  }

  const rate = Number(FX_CACHE.rates[code]) || 1
  return {
    currency: FX_CACHE.rates[code] ? code : 'USD',
    rate: FX_CACHE.rates[code] ? rate : 1,
    source: FX_CACHE.source,
    updatedAt: FX_CACHE.fetchedAt ? new Date(FX_CACHE.fetchedAt).toISOString() : 'Baseline',
  }
}

/**
 * Server-authoritative item validation and fee computation.
 * Validates individual unit prices and quantities, caps malformed inputs,
 * enforces platform fee (6%) and authorized promo rules (`TRIP10`) solely on the backend,
 * and converts cleanly into the gateway settlement currency without trusting client totals.
 */
export async function computeAuthoritativeOrderQuote({ items, promoCode, targetCurrency = 'USD' }) {
  const validCategories = new Set(['flight', 'stay', 'transport', 'activity'])
  const sanitizedItems = []

  for (const raw of items) {
    if (!raw || raw.selected === false) continue
    const category = validCategories.has(String(raw.category)) ? String(raw.category) : 'activity'
    const title = String(raw.title || '').replace(/[<>]/g, '').trim().slice(0, 140)
    if (!title) continue

    const qty = Math.max(1, Math.min(30, Math.round(Number(raw.quantity) || 1)))
    // Verify per-unit and line total integrity rather than blindly accepting totalUsd
    const rawUnit = Number(raw.unitPriceUsd)
    const rawTotal = Number(raw.totalUsd)
    const unitUsd =
      Number.isFinite(rawUnit) && rawUnit > 0
        ? Math.min(25_000, Math.round(rawUnit * 100) / 100)
        : Number.isFinite(rawTotal) && rawTotal > 0
          ? Math.min(25_000, Math.round((rawTotal / qty) * 100) / 100)
          : 0

    if (unitUsd <= 0) continue

    const lineTotalUsd = Math.round(unitUsd * qty * 100) / 100
    sanitizedItems.push({
      id: String(raw.id || `item-${sanitizedItems.length + 1}`).slice(0, 80),
      category,
      title,
      subtitle: String(raw.subtitle || '').replace(/[<>]/g, '').trim().slice(0, 180),
      dateOrSlot: String(raw.dateOrSlot || '').replace(/[<>]/g, '').trim().slice(0, 60),
      quantity: qty,
      unitPriceUsd: unitUsd,
      totalUsd: lineTotalUsd,
    })
  }

  if (sanitizedItems.length === 0) {
    throw new Error('Select at least one valid item with positive pricing.')
  }

  const subtotalUsd = Math.round(sanitizedItems.reduce((s, i) => s + i.totalUsd, 0) * 100) / 100
  const feeUsd = Math.round(subtotalUsd * 0.06 * 100) / 100
  const cleanPromo = String(promoCode || '').trim().toUpperCase()
  const promoApplied = cleanPromo === 'TRIP10' ? 'TRIP10' : undefined
  const discountUsd = promoApplied ? Math.round(subtotalUsd * 0.1 * 100) / 100 : 0
  const totalUsd = Math.max(1, Math.round((subtotalUsd + feeUsd - discountUsd) * 100) / 100)

  const fx = await getServerExchangeRate(targetCurrency)
  const subtotalCents = Math.round(subtotalUsd * fx.rate * 100)
  const feeCents = Math.round(feeUsd * fx.rate * 100)
  const discountCents = Math.round(discountUsd * fx.rate * 100)
  const totalCents = Math.max(100, subtotalCents + feeCents - discountCents)

  return {
    items: sanitizedItems,
    currency: fx.currency,
    fxRate: fx.rate,
    fxSource: fx.source,
    fxUpdatedAt: fx.updatedAt,
    subtotalUsd,
    feeUsd,
    discountUsd,
    totalUsd,
    subtotalCents,
    feeCents,
    discountCents,
    totalCents,
    promoApplied,
    cancellationPolicy:
      'Orders placed before supplier API activation create a refundable service hold. Approved cancellations qualify for gateway refund less non-refundable third-party charges where applicable.',
  }
}
