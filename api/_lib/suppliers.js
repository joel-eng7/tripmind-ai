/**
 * Modular Provider & Supplier Adapter Registry, Affiliate-First Redirect Builder,
 * State Enums (8 Payment States / 10 Booking States), and Server-Side INR + Global Pricing.
 */

export const PAYMENT_STATES = [
  'created',
  'pending',
  'authorised',
  'captured',
  'failed',
  'refunded',
  'partially_refunded',
  'disputed',
]

export const BOOKING_STATES = [
  'draft',
  'price_validation_pending',
  'pending_supplier_confirmation',
  'confirmed',
  'ticket_issued',
  'failed',
  'cancellation_requested',
  'cancelled',
  'refund_pending',
  'refunded',
]

const FX_CACHE = {
  rates: { USD: 1, INR: 85.2, EUR: 0.93, GBP: 0.79, JPY: 152, AED: 3.67, SGD: 1.34 },
  source: 'Baseline FX Fallback',
  fetchedAt: 0,
}

export function getSupplierRegistry() {
  const amadeusActive = Boolean(process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET)
  const duffelActive = Boolean(process.env.DUFFEL_ACCESS_TOKEN)
  const hotelbedsActive = Boolean(process.env.HOTELBEDS_API_KEY && process.env.HOTELBEDS_API_SECRET)
  const liteApiActive = Boolean(process.env.LITEAPI_KEY)
  const viatorActive = Boolean(process.env.VIATOR_API_KEY)
  const gygActive = Boolean(process.env.GETYOURGUIDE_API_KEY)
  const railActive = Boolean(process.env.RAILEUROPE_API_KEY || process.env.TRAINLINE_API_KEY)
  const restaurantActive = Boolean(process.env.OPENTABLE_API_KEY || process.env.RESY_API_KEY)
  const stripeKey = process.env.STRIPE_SECRET_KEY || ''
  const rzpKey = process.env.RAZORPAY_KEY_ID || ''

  return {
    amadeus_flights: {
      id: 'amadeus_flights',
      name: 'Amadeus Self-Service / Enterprise (Flights & Hotels)',
      category: 'flights',
      capabilities: {
        searchProvider: true,
        pricingProvider: true,
        availabilityProvider: true,
        bookingProvider: false, // Self-Service search requires consolidator/Enterprise for ticket issuance
        ticketingProvider: false,
      },
      apiEnvironment: amadeusActive ? 'test/production' : 'unconfigured',
      authMethod: 'OAuth 2.0 Client Credentials (`AMADEUS_CLIENT_ID`, `AMADEUS_CLIENT_SECRET`)',
      availableEndpoints: ['/v2/shopping/flight-offers', '/v1/shopping/flight-offers/pricing', '/v1/booking/flight-orders'],
      productionAccessStatus: amadeusActive ? 'credentials_configured' : 'awaiting_credentials',
      commercialAgreementStatus: 'Not Signed (Requires IATA / consolidator accreditation for ticketing)',
      bookingRights: 'Read/Search only until Enterprise ticketing agreement',
      cancellationRights: 'Governed by airline fare rules via consolidator',
      refundProcedure: 'BSP / consolidator settlement refund workflow',
      supportContact: 'developers.amadeus.com / Assigned Account Manager',
      rateLimits: '10 TPS Self-Service test (tier-dependent)',
      dataLicenceRestrictions: 'Live GDS results cannot be cached beyond offer TTL',
    },
    duffel_flights: {
      id: 'duffel_flights',
      name: 'Duffel NDC Flights API',
      category: 'flights',
      capabilities: {
        searchProvider: true,
        pricingProvider: true,
        availabilityProvider: true,
        bookingProvider: duffelActive,
        ticketingProvider: duffelActive,
      },
      apiEnvironment: duffelActive ? (String(process.env.DUFFEL_ACCESS_TOKEN).startsWith('duffel_live_') ? 'live' : 'test') : 'unconfigured',
      authMethod: 'Bearer Token (`DUFFEL_ACCESS_TOKEN`)',
      availableEndpoints: ['/air/offer_requests', '/air/offers/{id}', '/air/orders', '/air/order_cancellations'],
      productionAccessStatus: duffelActive ? 'connected' : 'awaiting_credentials',
      commercialAgreementStatus: 'Requires Duffel KYB/merchant onboarding',
      bookingRights: 'Instant ticket issuance & seat selection upon live activation',
      cancellationRights: 'Supports hold & refund quote endpoints per airline offer',
      refundProcedure: 'POST /air/order_cancellations -> Duffel balance settlement',
      supportContact: 'help@duffel.com',
      rateLimits: 'Partner tier quota',
      dataLicenceRestrictions: 'Airline NDC terms apply; store PNR safely',
    },
    hotelbeds_or_liteapi: {
      id: 'hotelbeds_or_liteapi',
      name: 'Hotelbeds APItude / LiteAPI Hotels',
      category: 'hotels',
      capabilities: {
        searchProvider: true,
        pricingProvider: true,
        availabilityProvider: true,
        bookingProvider: hotelbedsActive || liteApiActive,
        ticketingProvider: false,
      },
      apiEnvironment: hotelbedsActive || liteApiActive ? 'configured' : 'unconfigured',
      authMethod: hotelbedsActive ? 'SHA-256 Api-Key + X-Signature' : 'Bearer / X-API-Key (`LITEAPI_KEY`)',
      availableEndpoints: ['/hotel-api/1.0/hotels', '/hotel-api/1.0/checkrates', '/hotel-api/1.0/bookings'],
      productionAccessStatus: hotelbedsActive || liteApiActive ? 'connected' : 'awaiting_credentials',
      commercialAgreementStatus: 'Requires commercial wholesale/affiliate contract & certification',
      bookingRights: 'Room rate check & booking confirmation upon certification',
      cancellationRights: 'Property-level free cancellation deadlines enforced per rateKey',
      refundProcedure: 'DELETE /bookings/{reference}?cancellationFlag=CANCELLATION',
      supportContact: 'developer.hotelbeds.com / liteapi.travel',
      rateLimits: 'Partner QPS ceiling',
      dataLicenceRestrictions: 'Hotel content requires periodic sync and attribution',
    },
    viator_or_gyg: {
      id: 'viator_or_gyg',
      name: 'Viator / GetYourGuide Partner API',
      category: 'activities',
      capabilities: {
        searchProvider: true,
        pricingProvider: true,
        availabilityProvider: viatorActive || gygActive,
        bookingProvider: viatorActive,
        ticketingProvider: viatorActive,
      },
      apiEnvironment: viatorActive || gygActive ? 'configured' : 'unconfigured',
      authMethod: 'API Key (`VIATOR_API_KEY` or `GETYOURGUIDE_API_KEY`)',
      availableEndpoints: ['/partner/products/search', '/partner/availability/check', '/partner/bookings/book'],
      productionAccessStatus: viatorActive || gygActive ? 'connected' : 'awaiting_credentials',
      commercialAgreementStatus: 'Affiliate partner program open; Full Booking API requires merchant vetting',
      bookingRights: viatorActive ? 'Partner booking supported upon Merchant tier approval' : 'Affiliate redirect in Stage B',
      cancellationRights: 'Activity-specific (typically 24h free cancellation)',
      refundProcedure: 'POST /partner/bookings/{ref}/cancel',
      supportContact: 'partners.viator.com',
      rateLimits: 'Partner API key rate limits',
      dataLicenceRestrictions: 'Prices/reviews subject to Viator freshness SLA (<=24h)',
    },
    rail_and_transport: {
      id: 'rail_and_transport',
      name: 'Rail Europe / Trainline Partner',
      category: 'transport',
      capabilities: {
        searchProvider: railActive,
        pricingProvider: railActive,
        availabilityProvider: railActive,
        bookingProvider: railActive,
        ticketingProvider: railActive,
      },
      apiEnvironment: railActive ? 'configured' : 'unconfigured',
      authMethod: 'Partner OAuth / API Key (`RAILEUROPE_API_KEY` / `TRAINLINE_API_KEY`)',
      availableEndpoints: ['/offers/point-to-point/searches', '/bookings', '/bookings/{id}/refunds'],
      productionAccessStatus: railActive ? 'connected' : 'awaiting_credentials',
      commercialAgreementStatus: 'Affiliate referral / agency agreement required',
      bookingRights: 'Carrier e-ticket issuance only after commercial approval',
      cancellationRights: 'Per rail operator tariff',
      refundProcedure: 'Refund quotation + confirmation via partner API',
      supportContact: 'partners.raileurope.com',
      rateLimits: 'Assigned agency quota',
      dataLicenceRestrictions: 'Live timetable data cannot be redistributed raw',
    },
    restaurant_reservations: {
      id: 'restaurant_reservations',
      name: 'OpenTable / EazyDiner / Resy Partner',
      category: 'restaurants',
      capabilities: {
        searchProvider: restaurantActive,
        pricingProvider: false,
        availabilityProvider: restaurantActive,
        bookingProvider: restaurantActive,
        ticketingProvider: false,
      },
      apiEnvironment: restaurantActive ? 'configured' : 'unconfigured',
      authMethod: 'OAuth / Partner Secret (`OPENTABLE_API_KEY`)',
      availableEndpoints: ['/availability', '/reservations'],
      productionAccessStatus: restaurantActive ? 'connected' : 'awaiting_credentials',
      commercialAgreementStatus: 'Requires direct affiliate/partner agreement',
      bookingRights: 'Slot locking upon partner approval; OSM discovery active in Stage A',
      cancellationRights: 'Free cancellation unless restaurant no-show hold applies',
      refundProcedure: 'Restaurant deposit rules apply',
      supportContact: 'partner-support per network',
      rateLimits: 'Strictly throttled per restaurant search window',
      dataLicenceRestrictions: 'Do not scrape consumer reservation portals',
    },
    razorpay_gateway: {
      id: 'razorpay_gateway',
      name: 'Razorpay (India INR / UPI / Cards / Global)',
      category: 'paymentGateway',
      capabilities: {
        paymentGateway: Boolean(rzpKey && process.env.RAZORPAY_KEY_SECRET),
        refundProvider: Boolean(rzpKey && process.env.RAZORPAY_KEY_SECRET),
      },
      apiEnvironment: rzpKey ? (rzpKey.startsWith('rzp_live_') ? 'live' : 'test') : 'unconfigured',
      authMethod: 'HTTP Basic (`RAZORPAY_KEY_ID`:`RAZORPAY_KEY_SECRET`) + HMAC-SHA256 webhook signature',
      availableEndpoints: ['/v1/orders', '/v1/payments/{id}', '/v1/payments/{id}/refund'],
      productionAccessStatus: rzpKey ? (rzpKey.startsWith('rzp_live_') ? 'live' : 'test_mode') : 'awaiting_merchant_kyc',
      commercialAgreementStatus: rzpKey ? 'Configured' : 'Requires Indian KYC, PAN/Bank verification & website compliance review',
      bookingRights: 'Payment collection only (international payments require Razorpay international enablement)',
      cancellationRights: 'Full & partial instant/standard refunds via API',
      refundProcedure: 'POST /v1/payments/{id}/refund',
      supportContact: 'razorpay.com/support',
      rateLimits: 'Standard Razorpay API limits',
      dataLicenceRestrictions: 'PCI DSS SAQ-A (hosted checkout only, zero card storage)',
    },
    stripe_gateway: {
      id: 'stripe_gateway',
      name: 'Stripe Checkout (Global Multi-Currency)',
      category: 'paymentGateway',
      capabilities: {
        paymentGateway: Boolean(stripeKey),
        refundProvider: Boolean(stripeKey),
      },
      apiEnvironment: stripeKey ? (stripeKey.startsWith('sk_live_') ? 'live' : 'sandbox') : 'unconfigured',
      authMethod: 'Bearer (`STRIPE_SECRET_KEY`) + `STRIPE_WEBHOOK_SECRET` verification',
      availableEndpoints: ['/v1/checkout/sessions', '/v1/refunds', '/v1/webhooks'],
      productionAccessStatus: stripeKey ? (stripeKey.startsWith('sk_live_') ? 'live' : 'sandbox') : 'unconfigured',
      commercialAgreementStatus: stripeKey.startsWith('sk_live_') ? 'Live Approved' : 'Unclaimed Vercel Sandbox (`tripmind-stripe`) — needs KYC claim for live funds',
      bookingRights: 'Hosted payment collection only',
      cancellationRights: 'Full & partial refunds supported',
      refundProcedure: 'POST /v1/refunds',
      supportContact: 'support.stripe.com',
      rateLimits: '100 req/s default',
      dataLicenceRestrictions: 'PCI DSS SAQ-A (zero PAN/CVV handled by TripMind)',
    },
  }
}

export function getSupplierHealthStatus() {
  const registry = getSupplierRegistry()
  const flightsActive =
    registry.amadeus_flights.productionAccessStatus !== 'awaiting_credentials' ||
    registry.duffel_flights.productionAccessStatus !== 'awaiting_credentials'
  const hotelsActive = registry.hotelbeds_or_liteapi.productionAccessStatus !== 'awaiting_credentials'
  const activitiesActive = registry.viator_or_gyg.productionAccessStatus !== 'awaiting_credentials'
  const transportActive = registry.rail_and_transport.productionAccessStatus !== 'awaiting_credentials'
  const restaurantsActive = registry.restaurant_reservations.productionAccessStatus !== 'awaiting_credentials'

  return {
    flights: {
      configured: flightsActive,
      provider: flightsActive ? 'Connected (Amadeus / Duffel)' : registry.amadeus_flights.name + ' — Awaiting IATA & API Keys',
      status: flightsActive ? 'connected' : 'awaiting_credentials',
    },
    hotels: {
      configured: hotelsActive,
      provider: hotelsActive ? 'Connected' : registry.hotelbeds_or_liteapi.name + ' — Stage B Affiliate Redirect Active',
      status: hotelsActive ? 'connected' : 'awaiting_credentials',
    },
    activities: {
      configured: activitiesActive,
      provider: activitiesActive ? 'Connected' : registry.viator_or_gyg.name + ' — Stage B Affiliate Redirect Active',
      status: activitiesActive ? 'connected' : 'awaiting_credentials',
    },
    transport: {
      configured: transportActive,
      provider: transportActive ? 'Connected' : registry.rail_and_transport.name + ' — Stage B Redirect Active',
      status: transportActive ? 'connected' : 'awaiting_credentials',
    },
    restaurants: {
      configured: restaurantsActive,
      provider: restaurantsActive ? 'Connected' : registry.restaurant_reservations.name + ' — Live OSM Discovery Active',
      status: restaurantsActive ? 'connected' : 'awaiting_credentials',
    },
    gateways: {
      stripe: {
        configured: Boolean(process.env.STRIPE_SECRET_KEY),
        mode: registry.stripe_gateway.apiEnvironment,
        webhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      },
      razorpay: {
        configured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        mode: registry.razorpay_gateway.apiEnvironment === 'unconfigured' ? 'awaiting_merchant_kyc' : registry.razorpay_gateway.apiEnvironment,
        webhookConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
      },
    },
    registry,
  }
}

/**
 * Affiliate-First Stage B Redirect Builder:
 * Generates authorized supplier-direct links, attaching affiliate partner IDs strictly
 * when configured in environment variables (`BOOKING_AFFILIATE_AID`, `VIATOR_PID`, etc.).
 */
export function buildSupplierRedirectOffer({
  category,
  itemTitle,
  cityName = '',
  countryName = '',
  arrivalDate = '',
  departureDate = '',
  travelers = 2,
}) {
  const qCity = encodeURIComponent([cityName, countryName].filter(Boolean).join(', ') || itemTitle)
  const qItem = encodeURIComponent(`${itemTitle} ${cityName}`.trim())
  const cat = String(category || 'activity').toLowerCase()

  if (cat === 'stay' || cat === 'hotel') {
    const aid = process.env.BOOKING_AFFILIATE_AID || ''
    const params = new URLSearchParams({
      ss: `${itemTitle} ${cityName}`.trim(),
      group_adults: String(Math.max(1, travelers)),
    })
    if (arrivalDate) params.set('checkin', arrivalDate)
    if (departureDate) params.set('checkout', departureDate)
    if (aid) params.set('aid', aid)
    return {
      partnerId: 'booking_com',
      supplierName: 'Booking.com (Direct Hotel Partner)',
      targetUrl: `https://www.booking.com/searchresults.html?${params.toString()}`,
      affiliateTagged: Boolean(aid),
      disclosure: aid
        ? 'Affiliate link (Booking.com Partner AID active). You will complete booking & payment directly on Booking.com.'
        : 'Official supplier search link (Affiliate AID awaiting approval). Payment is completed directly on Booking.com.',
    }
  }

  if (cat === 'flight') {
    const skyId = process.env.SKYSCANNER_AFFILIATE_ID || ''
    const base = `https://www.skyscanner.net/transport/flights/?adults=${Math.max(1, travelers)}&q=${qCity}`
    const targetUrl = skyId ? `${base}&associateid=${encodeURIComponent(skyId)}` : base
    return {
      partnerId: 'skyscanner',
      supplierName: 'Skyscanner / Airline Direct',
      targetUrl,
      affiliateTagged: Boolean(skyId),
      disclosure: skyId
        ? 'Tracked Skyscanner referral link. Ticket purchase occurs directly with the selected airline or OTA.'
        : 'Official flight search link (Affiliate associate ID awaiting approval). Booking & ticketing occur directly on the airline/OTA.',
    }
  }

  if (cat === 'transport') {
    const railId = process.env.RAILEUROPE_PARTNER_ID || ''
    const base = `https://www.rome2rio.com/s/${encodeURIComponent(cityName || 'Rome')}`
    const targetUrl = railId ? `https://www.raileurope.com/?partnerId=${encodeURIComponent(railId)}&q=${qCity}` : base
    return {
      partnerId: railId ? 'rail_europe' : 'rome2rio',
      supplierName: railId ? 'Rail Europe' : 'Rail Europe / Rome2Rio Route Direct',
      targetUrl,
      affiliateTagged: Boolean(railId),
      disclosure: railId
        ? 'Tracked Rail Europe partner link. Payment occurs directly on Rail Europe.'
        : 'Official rail/transit search link (Partner ID awaiting activation).',
    }
  }

  if (cat === 'restaurant') {
    const base = `https://www.opentable.com/s?term=${qItem}`
    return {
      partnerId: 'opentable',
      supplierName: 'OpenTable / Venue Direct',
      targetUrl: base,
      affiliateTagged: false,
      disclosure: 'Direct restaurant discovery redirect. Reservation availability is managed directly by the venue or OpenTable.',
    }
  }

  // Activity / Attraction / Experience
  const viatorPid = process.env.VIATOR_PID || ''
  const gygId = process.env.GETYOURGUIDE_PARTNER_ID || ''
  if (gygId && !viatorPid) {
    return {
      partnerId: 'getyourguide',
      supplierName: 'GetYourGuide',
      targetUrl: `https://www.getyourguide.com/s/?q=${qItem}&partner_id=${encodeURIComponent(gygId)}`,
      affiliateTagged: true,
      disclosure: 'Tracked GetYourGuide partner link. Ticket booking & payment are handled directly by GetYourGuide.',
    }
  }
  const viatorUrl = `https://www.viator.com/searchResults/all?text=${qItem}${viatorPid ? `&pid=${encodeURIComponent(viatorPid)}&mcid=42383&medium=link` : ''}`
  return {
    partnerId: 'viator',
    supplierName: 'Viator (Tripadvisor Experiences)',
    targetUrl: viatorUrl,
    affiliateTagged: Boolean(viatorPid),
    disclosure: viatorPid
      ? 'Tracked Viator partner link (PID active). Booking & cancellation policies are handled directly by Viator.'
      : 'Official Viator activity search link (Affiliate PID awaiting approval). Booking is completed directly on Viator.',
  }
}

export async function getServerExchangeRate(targetCurrency = 'USD') {
  const code = String(targetCurrency || 'USD').trim().toUpperCase()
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

  const inrRate = Number(FX_CACHE.rates.INR) || 85.2
  if (code === 'USD') {
    return {
      currency: 'USD',
      rate: 1,
      inrRate,
      source: FX_CACHE.source === 'Baseline FX Fallback' ? 'USD Base (INR via Baseline)' : FX_CACHE.source,
      updatedAt: FX_CACHE.fetchedAt ? new Date(FX_CACHE.fetchedAt).toISOString() : 'Baseline',
    }
  }

  const rate = Number(FX_CACHE.rates[code]) || 1
  return {
    currency: FX_CACHE.rates[code] ? code : 'USD',
    rate: FX_CACHE.rates[code] ? rate : 1,
    inrRate,
    source: FX_CACHE.source,
    updatedAt: FX_CACHE.fetchedAt ? new Date(FX_CACHE.fetchedAt).toISOString() : 'Baseline',
  }
}

export async function computeAuthoritativeOrderQuote({ items, promoCode, targetCurrency = 'USD' }) {
  const validCategories = new Set(['flight', 'stay', 'transport', 'activity'])
  const sanitizedItems = []

  for (const raw of items) {
    if (!raw || raw.selected === false) continue
    const category = validCategories.has(String(raw.category)) ? String(raw.category) : 'activity'
    const title = String(raw.title || '').replace(/[<>]/g, '').trim().slice(0, 140)
    if (!title) continue

    const qty = Math.max(1, Math.min(30, Math.round(Number(raw.quantity) || 1)))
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
  const inrReportingPaise = Math.max(100, Math.round(totalUsd * fx.inrRate * 100))

  return {
    items: sanitizedItems,
    currency: fx.currency,
    fxRate: fx.rate,
    inrFxRate: fx.inrRate,
    inrReportingPaise,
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
      'Orders placed before direct supplier API activation create a refundable TripMind service hold. Approved cancellations trigger gateway refunds to the original payment instrument.',
  }
}
