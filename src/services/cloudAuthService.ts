import type { BookingRecord, HomeLocation, Itinerary } from '../types/trip'

export interface AuthUser {
  id: string
  name: string
  email: string
  homeCity?: string | null
  homeCountry?: string | null
  homeCurrency?: string
}

export async function fetchAuthMe(): Promise<{
  authenticated: boolean
  databaseConfigured: boolean
  user: AuthUser | null
}> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' })
    if (!res.ok) {
      return { authenticated: false, databaseConfigured: false, user: null }
    }
    return (await res.json()) as {
      authenticated: boolean
      databaseConfigured: boolean
      user: AuthUser | null
    }
  } catch {
    return { authenticated: false, databaseConfigured: false, user: null }
  }
}

export async function registerAccountApi(payload: {
  name: string
  email: string
  password: string
  homeCity?: string
  homeCountry?: string
  homeCurrency?: string
}): Promise<{ user: AuthUser }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  })
  const data = (await res.json()) as { user?: AuthUser; error?: string }
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'Could not create account.')
  }
  return { user: data.user }
}

export async function loginAccountApi(payload: {
  email: string
  password: string
}): Promise<{ user: AuthUser }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  })
  const data = (await res.json()) as { user?: AuthUser; error?: string }
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'Invalid email or password.')
  }
  return { user: data.user }
}

export async function logoutAccountApi(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  }).catch(() => {})
}

export async function fetchCloudTripsAndState(): Promise<{
  trips: Itinerary[]
  savedGemIds: string[]
  savedAttractionIds: string[]
  homeLocation: HomeLocation | null
  syncedAt?: string
}> {
  const res = await fetch('/api/trips', { credentials: 'include' })
  if (!res.ok) {
    throw new Error('Could not fetch cloud trips.')
  }
  return (await res.json()) as {
    trips: Itinerary[]
    savedGemIds: string[]
    savedAttractionIds: string[]
    homeLocation: HomeLocation | null
    syncedAt?: string
  }
}

export async function pushCloudTripsAndState(payload: {
  trip?: Itinerary
  trips?: Itinerary[]
  savedGemIds?: string[]
  savedAttractionIds?: string[]
  homeLocation?: HomeLocation
}): Promise<{ ok: boolean; syncedAt?: string }> {
  const res = await fetch('/api/trips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error('Cloud sync request failed.')
  }
  return (await res.json()) as { ok: boolean; syncedAt?: string }
}

export async function deleteCloudTripApi(tripId: string): Promise<void> {
  await fetch(`/api/trips?id=${encodeURIComponent(tripId)}`, {
    method: 'DELETE',
    credentials: 'include',
  })
}

export async function fetchCloudBookingsApi(): Promise<BookingRecord[]> {
  try {
    const res = await fetch('/api/bookings/list', { credentials: 'include' })
    if (!res.ok) return []
    const data = (await res.json()) as { bookings?: BookingRecord[] }
    return Array.isArray(data.bookings) ? data.bookings : []
  } catch {
    return []
  }
}

export async function verifyStripeCheckoutSessionApi(sessionId: string): Promise<{
  paid: boolean
  status?: string
  booking?: BookingRecord
}> {
  const res = await fetch('/api/bookings/verify-stripe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ sessionId }),
  })
  const data = (await res.json()) as {
    paid?: boolean
    status?: string
    booking?: BookingRecord
    error?: string
  }
  if (!res.ok) {
    throw new Error(data.error || 'Unable to verify Stripe Checkout session.')
  }
  return {
    paid: Boolean(data.paid),
    status: data.status,
    booking: data.booking,
  }
}
