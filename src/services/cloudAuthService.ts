import type { BookingRecord, HomeLocation, Itinerary } from '../types/trip'

export interface AuthUser {
  id: string
  name: string
  email: string
  role?: 'customer' | 'admin'
  homeCity?: string | null
  homeCountry?: string | null
  homeCurrency?: string
}

export interface SupplierHealthSnapshot {
  flights: { configured: boolean; provider: string; status: string }
  hotels: { configured: boolean; provider: string; status: string }
  activities: { configured: boolean; provider: string; status: string }
  transport: { configured: boolean; provider: string; status: string }
  restaurants: { configured: boolean; provider: string; status: string }
  gateways: {
    stripe: { configured: boolean; mode: string; webhookConfigured: boolean }
    razorpay: { configured: boolean; mode: string; webhookConfigured: boolean }
  }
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

export async function fetchSupplierHealthApi(): Promise<SupplierHealthSnapshot | null> {
  try {
    const res = await fetch('/api/bookings/suppliers')
    if (!res.ok) return null
    return (await res.json()) as SupplierHealthSnapshot
  } catch {
    return null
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

export async function requestOrderRefundApi(payload: {
  orderRef: string
  reason: string
  amountCents?: number
}): Promise<{ ok: boolean; gatewayRefundId?: string; status?: string; paymentStatus?: string }> {
  const res = await fetch('/api/bookings/refund', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  })
  const data = (await res.json()) as {
    ok?: boolean
    gatewayRefundId?: string
    status?: string
    paymentStatus?: string
    error?: string
  }
  if (!res.ok) {
    throw new Error(data.error || 'Refund request failed.')
  }
  return {
    ok: Boolean(data.ok),
    gatewayRefundId: data.gatewayRefundId,
    status: data.status,
    paymentStatus: data.paymentStatus,
  }
}

export async function submitSupportTicketApi(payload: {
  name: string
  email: string
  orderRef?: string
  category: string
  subject: string
  message: string
}): Promise<{ ok: boolean; ticketId: string }> {
  const res = await fetch('/api/bookings/support', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  })
  const data = (await res.json()) as { ok?: boolean; ticketId?: string; error?: string }
  if (!res.ok || !data.ticketId) {
    throw new Error(data.error || 'Could not submit support request.')
  }
  return { ok: true, ticketId: data.ticketId }
}

export async function fetchAdminOverviewApi() {
  const res = await fetch('/api/admin/overview', { credentials: 'include' })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error || 'Admin access denied.')
  }
  return data
}

export async function adminReconcileOrderApi(orderRef: string) {
  const res = await fetch('/api/admin/reconcile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ orderRef }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error || 'Reconciliation failed.')
  return data
}

export async function adminUpdateTicketApi(payload: {
  ticketId: string
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  adminNotes?: string
}) {
  const res = await fetch('/api/admin/update-ticket', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error || 'Could not update ticket.')
  return data
}
