import type { Coordinates, TransportPreference } from '../types/trip'

const EARTH_RADIUS_KM = 6371

function toRad(deg: number): number {
  return (deg * Math.PI) / 180
}

export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100
}

export function chooseTravelMode(
  distanceKm: number,
  pref: TransportPreference,
  avoidLongWalking?: boolean,
): 'walking' | 'metro' | 'taxi' | 'bus' {
  if (pref === 'taxi') {
    return distanceKm <= 0.4 ? 'walking' : 'taxi'
  }
  if (avoidLongWalking) {
    if (distanceKm <= 0.55) return 'walking'
    return distanceKm <= 1.8 ? 'metro' : 'taxi'
  }
  if (pref === 'walking') {
    return distanceKm <= 2.4 ? 'walking' : 'metro'
  }
  if (pref === 'transit') {
    return distanceKm <= 0.65 ? 'walking' : 'metro'
  }
  // balanced
  if (distanceKm <= 1.25) return 'walking'
  if (distanceKm <= 4.5) return 'metro'
  return 'taxi'
}

export function estimateTravelTimeMinutes(
  distanceKm: number,
  mode: 'walking' | 'metro' | 'taxi' | 'bus',
): number {
  if (distanceKm <= 0.05) return 2
  switch (mode) {
    case 'walking':
      return Math.max(3, Math.round((distanceKm / 4.3) * 60))
    case 'metro':
      return Math.max(6, Math.round((distanceKm / 24) * 60 + 6))
    case 'bus':
      return Math.max(7, Math.round((distanceKm / 16) * 60 + 6))
    case 'taxi':
      return Math.max(5, Math.round((distanceKm / 22) * 60 + 4))
  }
}

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, Math.round(totalMinutes)))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function getWeekdayName(dayOfWeek: number): string {
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
    ((dayOfWeek % 7) + 7) % 7
  ]
}
