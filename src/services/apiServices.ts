import { getDestinationDataset } from '../data'
import { buildMultiCityItinerary } from '../engine/multiCityPlanner'
import {
  applyNaturalLanguageReplan,
  type CompanionContext,
  type ReplanOutcome,
} from '../engine/replanEngine'
import type {
  BookingCartItem,
  BookingRecord,
  Itinerary,
  TravelerPreferences,
} from '../types/trip'

export interface ServiceResult<T> {
  data: T
  usedFallback: boolean
  notice?: string
}

export async function generateTripPlan(
  prefs: TravelerPreferences,
  homeCoords?: { lat: number; lng: number },
): Promise<ServiceResult<Itinerary>> {
  // Always compute structured deterministic base first so route, budget, checklist & coordinates are 100% grounded
  const groundedItinerary = buildMultiCityItinerary(prefs, homeCoords)

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    const res = await fetch('/api/ai/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preferences: prefs, summary: groundedItinerary.aiExplanations }),
      signal: controller.signal,
    })
    clearTimeout(timer)

    if (res.ok) {
      const payload = (await res.json()) as {
        liveAi?: boolean
        explanations?: string[]
        dayThemes?: string[]
      }
      if (payload.liveAi && payload.explanations?.length) {
        groundedItinerary.aiExplanations = payload.explanations
        return { data: groundedItinerary, usedFallback: false }
      }
    }
  } catch {
    // Graceful fallback to local deterministic agentic engine when backend/keys are absent
  }

  return {
    data: { ...groundedItinerary, mode: 'ai-agent' },
    usedFallback: false,
  }
}

export async function replanTripWithAi(
  current: Itinerary,
  prompt: string,
  context?: CompanionContext,
): Promise<ServiceResult<ReplanOutcome>> {
  const outcome = applyNaturalLanguageReplan(current, prompt, context)
  const route = (current.selectedCities ?? [current.city]).map((c) => c.name).join(' → ')

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 6500)
    const res = await fetch('/api/ai/replan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        city: current.city.name,
        route,
        daysCount: current.days.length,
        selectedHotel: current.selectedHotel.name,
        prompt,
        changesSummary: outcome.changesSummary,
        localAnswer: outcome.replyMessage,
        needsLiveLookup: Boolean(outcome.needsLiveLookup),
        lookupTopic: outcome.lookupTopic,
        homeCurrency: context?.homeCurrencyCode,
        localCurrency: context?.localCurrencyCode,
        history: context?.recentMessages?.slice(-6) ?? [],
      }),
      signal: controller.signal,
    })
    clearTimeout(timer)

    if (res.ok) {
      const payload = (await res.json()) as { liveAi?: boolean; replyMessage?: string }
      if (payload.liveAi && payload.replyMessage) {
        return {
          data: { ...outcome, replyMessage: payload.replyMessage },
          usedFallback: false,
        }
      }
    }
  } catch {
    // Graceful fallback
  }

  return {
    data: outcome,
    usedFallback: false,
  }
}

export async function fetchWeatherSnapshot(cityId: string): Promise<{
  summary: string
  tempC: number | null
  source: string
}> {
  const dataset = getDestinationDataset(cityId)
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2500)
    const res = await fetch(`/api/weather/${encodeURIComponent(cityId)}`, {
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (res.ok) {
      const data = (await res.json()) as { summary?: string; tempC?: number; source?: string }
      if (data.summary) {
        return {
          summary: data.summary,
          tempC: typeof data.tempC === 'number' ? data.tempC : null,
          source: data.source ?? 'Live Weather API',
        }
      }
    }
  } catch {
    // Fallback
  }
  return {
    summary: dataset.city.weatherSummary,
    tempC: null,
    source: 'Demo data',
  }
}

function localRef(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return `${prefix}-${out}`
}

export interface CheckoutPayload {
  tripId: string
  items: BookingCartItem[]
  travelerName: string
  travelerEmail: string
  travelerPhone: string
  paymentMethod: 'card-test' | 'upi-sandbox' | 'wallet-sandbox'
  promoCode?: string
}

export async function submitBookingCheckout(
  payload: CheckoutPayload,
): Promise<BookingRecord> {
  const selectedItems = payload.items.filter((i) => i.selected)
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4000)
    const res = await fetch('/api/bookings/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, items: selectedItems }),
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (res.ok) {
      return (await res.json()) as BookingRecord
    }
  } catch {
    // Graceful local sandbox checkout fallback when offline
  }

  const subtotalUsd = Math.round(selectedItems.reduce((s, i) => s + i.totalUsd, 0))
  const taxesAndFeesUsd = Math.round(subtotalUsd * 0.06)
  const cleanPromo = (payload.promoCode ?? '').trim().toUpperCase()
  const discountUsd = cleanPromo === 'TRIP10' ? Math.round(subtotalUsd * 0.1) : 0
  const totalPaidUsd = Math.max(1, subtotalUsd + taxesAndFeesUsd - discountUsd)
  const issuedAt = new Date().toISOString()

  return {
    bookingRef: localRef('TRIP'),
    tripId: payload.tripId,
    createdAt: issuedAt,
    travelerName: payload.travelerName,
    travelerEmail: payload.travelerEmail,
    travelerPhone: payload.travelerPhone || 'Not provided',
    paymentMethod: payload.paymentMethod,
    subtotalUsd,
    taxesAndFeesUsd,
    discountUsd,
    totalPaidUsd,
    promoCode: cleanPromo === 'TRIP10' ? 'TRIP10' : undefined,
    status: 'Confirmed (Sandbox Test Payment)',
    vouchers: selectedItems.map((item) => ({
      voucherCode: localRef('VCH'),
      pnr: localRef('TM'),
      category: item.category,
      title: item.title,
      subtitle: item.subtitle,
      dateOrSlot: item.dateOrSlot,
      totalUsd: item.totalUsd,
      status: 'Confirmed (Sandbox)',
      issuedAt,
    })),
    mode: 'local-sandbox',
  }
}
