import type { HomeLocation } from '../types/trip'
import { getCurrencyForCountry } from './currencyService'

function enrichWithCurrency(loc: Omit<HomeLocation, 'currencyCode' | 'currencySymbol' | 'currencyName'>): HomeLocation {
  const c = getCurrencyForCountry(loc.countryCode || loc.country)
  return {
    ...loc,
    currencyCode: c.code,
    currencySymbol: c.symbol,
    currencyName: c.name,
  }
}

export const PRESET_HOME_LOCATIONS: HomeLocation[] = [
  enrichWithCurrency({
    city: 'Visakhapatnam',
    region: 'Andhra Pradesh',
    country: 'India',
    countryCode: 'IN',
    label: 'Visakhapatnam, India',
    latitude: 17.6868,
    longitude: 83.2185,
    source: 'manual',
  }),
  enrichWithCurrency({
    city: 'Hyderabad',
    region: 'Telangana',
    country: 'India',
    countryCode: 'IN',
    label: 'Hyderabad, India',
    latitude: 17.385,
    longitude: 78.4867,
    source: 'manual',
  }),
  enrichWithCurrency({
    city: 'Bengaluru',
    region: 'Karnataka',
    country: 'India',
    countryCode: 'IN',
    label: 'Bengaluru, India',
    latitude: 12.9716,
    longitude: 77.5946,
    source: 'manual',
  }),
  enrichWithCurrency({
    city: 'Mumbai',
    region: 'Maharashtra',
    country: 'India',
    countryCode: 'IN',
    label: 'Mumbai, India',
    latitude: 19.076,
    longitude: 72.8777,
    source: 'manual',
  }),
  enrichWithCurrency({
    city: 'New Delhi',
    region: 'Delhi',
    country: 'India',
    countryCode: 'IN',
    label: 'New Delhi, India',
    latitude: 28.6139,
    longitude: 77.209,
    source: 'manual',
  }),
  enrichWithCurrency({
    city: 'London',
    region: 'Greater London',
    country: 'United Kingdom',
    countryCode: 'GB',
    label: 'London, United Kingdom',
    latitude: 51.5072,
    longitude: -0.1276,
    source: 'manual',
  }),
  enrichWithCurrency({
    city: 'New York',
    region: 'New York',
    country: 'United States',
    countryCode: 'US',
    label: 'New York, United States',
    latitude: 40.7128,
    longitude: -74.006,
    source: 'manual',
  }),
  enrichWithCurrency({
    city: 'Singapore',
    region: 'Central',
    country: 'Singapore',
    countryCode: 'SG',
    label: 'Singapore',
    latitude: 1.3521,
    longitude: 103.8198,
    source: 'manual',
  }),
  enrichWithCurrency({
    city: 'Dubai',
    region: 'Dubai',
    country: 'United Arab Emirates',
    countryCode: 'AE',
    label: 'Dubai, UAE',
    latitude: 25.2048,
    longitude: 55.2708,
    source: 'manual',
  }),
  enrichWithCurrency({
    city: 'Tokyo',
    region: 'Kanto',
    country: 'Japan',
    countryCode: 'JP',
    label: 'Tokyo, Japan',
    latitude: 35.6762,
    longitude: 139.6503,
    source: 'manual',
  }),
  enrichWithCurrency({
    city: 'Rome',
    region: 'Lazio',
    country: 'Italy',
    countryCode: 'IT',
    label: 'Rome, Italy',
    latitude: 41.9028,
    longitude: 12.4964,
    source: 'manual',
  }),
]

export interface LiveWeatherReport {
  tempC: number
  windKmh: number
  condition: string
  dailyHighC: number
  dailyLowC: number
  precipitationProb: number
  source: 'Live Open-Meteo API' | 'Seasonal estimate'
  updatedAt: string
}

const WEATHER_CODE_LABELS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  61: 'Light rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Snow showers',
  80: 'Rain showers',
  95: 'Thunderstorm',
}

export async function detectApproximateIpLocation(): Promise<HomeLocation | null> {
  // 1. Try backend / Vercel Edge Geo endpoint
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3200)
    const res = await fetch('/api/geo/detect', { signal: controller.signal })
    clearTimeout(timer)
    if (res.ok) {
      const data = (await res.json()) as {
        country?: string
        countryCode?: string
        region?: string
        city?: string
        latitude?: number
        longitude?: number
        source?: 'ip-geo' | 'manual'
      }
      if (data.country && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
        const city = data.city || data.country
        return enrichWithCurrency({
          city,
          region: data.region,
          country: data.country,
          countryCode: data.countryCode,
          label: `${city}, ${data.country}`,
          latitude: data.latitude,
          longitude: data.longitude,
          source: data.source ?? 'ip-geo',
        })
      }
    }
  } catch {
    // Fall through to client ipwho.is lookup
  }

  // 2. Direct IP geolocation fallback via ipwho.is
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    const res = await fetch('https://ipwho.is/', { signal: controller.signal })
    clearTimeout(timer)
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean
        country?: string
        country_code?: string
        region?: string
        city?: string
        latitude?: number
        longitude?: number
      }
      if (data.success && data.country && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
        const city = data.city || data.country
        return enrichWithCurrency({
          city,
          region: data.region,
          country: data.country,
          countryCode: data.country_code,
          label: `${city}, ${data.country}`,
          latitude: data.latitude,
          longitude: data.longitude,
          source: 'ip-geo',
        })
      }
    }
  } catch {
    // Graceful null fallback
  }
  return null
}

export async function detectBrowserHomeLocation(): Promise<HomeLocation> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Browser geolocation is unavailable.')
  }

  const coords = await new Promise<GeolocationCoordinates>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 6500, maximumAge: 600000 },
    )
  })

  const lat = Number(coords.latitude.toFixed(4))
  const lng = Number(coords.longitude.toFixed(4))

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=10`,
      {
        signal: controller.signal,
        headers: { 'Accept-Language': 'en' },
      },
    )
    clearTimeout(timer)
    if (res.ok) {
      const data = (await res.json()) as {
        address?: {
          city?: string
          town?: string
          state_district?: string
          state?: string
          country?: string
          country_code?: string
        }
      }
      const city =
        data.address?.city ||
        data.address?.town ||
        data.address?.state_district ||
        data.address?.state ||
        'Your City'
      const country = data.address?.country || 'Earth'
      return enrichWithCurrency({
        city,
        region: data.address?.state || data.address?.state_district,
        country,
        countryCode: data.address?.country_code?.toUpperCase(),
        label: `${city}, ${country}`,
        latitude: lat,
        longitude: lng,
        source: 'browser-gps',
      })
    }
  } catch {
    // Fallback to coordinate label if reverse geocoder is unreachable
  }

  return enrichWithCurrency({
    city: `${lat.toFixed(2)}°, ${lng.toFixed(2)}°`,
    country: 'Detected Coordinates',
    label: `Detected Location (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
    latitude: lat,
    longitude: lng,
    source: 'browser-gps',
  })
}

export async function fetchLiveWeatherByCoords(
  lat: number,
  lng: number,
  fallbackSummary?: string,
): Promise<LiveWeatherReport> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4000)
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=temperature_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=3&timezone=auto`
    const res = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)

    if (res.ok) {
      const json = (await res.json()) as {
        current?: { temperature_2m?: number; weather_code?: number; wind_speed_10m?: number }
        daily?: {
          temperature_2m_max?: number[]
          temperature_2m_min?: number[]
          precipitation_probability_max?: number[]
        }
      }
      if (typeof json.current?.temperature_2m === 'number') {
        const code = json.current.weather_code ?? 0
        return {
          tempC: Math.round(json.current.temperature_2m),
          windKmh: Math.round(json.current.wind_speed_10m ?? 10),
          condition: WEATHER_CODE_LABELS[code] ?? fallbackSummary ?? 'Clear conditions',
          dailyHighC: Math.round(json.daily?.temperature_2m_max?.[0] ?? json.current.temperature_2m + 3),
          dailyLowC: Math.round(json.daily?.temperature_2m_min?.[0] ?? json.current.temperature_2m - 4),
          precipitationProb: Math.round(json.daily?.precipitation_probability_max?.[0] ?? 10),
          source: 'Live Open-Meteo API',
          updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }
      }
    }
  } catch {
    // Graceful honest seasonal fallback
  }

  return {
    tempC: 21,
    windKmh: 12,
    condition: fallbackSummary || 'Clear & walkable conditions',
    dailyHighC: 24,
    dailyLowC: 16,
    precipitationProb: 15,
    source: 'Seasonal estimate',
    updatedAt: 'Estimated baseline',
  }
}
