import type {
  Attraction,
  City,
  EssentialService,
  Hotel,
  Restaurant,
} from '../types/trip'

export interface DailyWeatherForecast {
  dayIndex: number
  date: string
  maxC: number
  minC: number
  rainProbability: number
  isRainy: boolean
}

export interface LiveDestinationBundle {
  live: boolean
  city: string
  country: string
  latitude: number
  longitude: number
  currentTempC: number | null
  wikiExtract: string | null
  wikiImage: string | null
  hotels: Hotel[]
  restaurants: Restaurant[]
  attractions: Attraction[]
  essentials: EssentialService[]
  forecast: DailyWeatherForecast[]
  sources: string[]
}

const MEMORY_CACHE = new Map<string, LiveDestinationBundle>()

export async function fetchLiveDestinationBundle(params: {
  cityId: string
  cityName: string
  countryName: string
  lat: number
  lng: number
}): Promise<LiveDestinationBundle | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return MEMORY_CACHE.get(params.cityId) ?? null
  }
  const existing = MEMORY_CACHE.get(params.cityId)
  if (existing) return existing

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 7500)
    const qs = new URLSearchParams({
      cityId: params.cityId,
      city: params.cityName,
      country: params.countryName,
      lat: String(params.lat),
      lng: String(params.lng),
    })
    const res = await fetch(`/api/destinations/live?${qs.toString()}`, {
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (!res.ok) return null
    const data = (await res.json()) as LiveDestinationBundle
    if (data && (data.hotels.length > 0 || data.restaurants.length > 0 || data.forecast.length > 0)) {
      MEMORY_CACHE.set(params.cityId, data)
    }
    return data
  } catch {
    return null
  }
}

export interface WorldSearchCityResult {
  id: string
  name: string
  country: string
  countryCode: string
  admin1?: string
  latitude: number
  longitude: number
  population?: number
}

export async function searchWorldwideCities(query: string): Promise<WorldSearchCityResult[]> {
  const clean = query.trim()
  if (clean.length < 2 || (typeof navigator !== 'undefined' && !navigator.onLine)) return []
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4000)
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=8&language=en&format=json`,
      { signal: controller.signal },
    )
    clearTimeout(timer)
    if (!res.ok) return []
    const json = (await res.json()) as {
      results?: Array<{
        id: number
        name: string
        country?: string
        country_code?: string
        admin1?: string
        latitude: number
        longitude: number
        population?: number
      }>
    }
    return (json.results ?? [])
      .filter((r) => r.country)
      .map((r) => ({
        id: `${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${r.id}`,
        name: r.name,
        country: r.country || 'World',
        countryCode: (r.country_code || 'US').toUpperCase(),
        admin1: r.admin1,
        latitude: r.latitude,
        longitude: r.longitude,
        population: r.population,
      }))
  } catch {
    return []
  }
}

export function buildLiveCityModelFromSearch(r: WorldSearchCityResult): City {
  return {
    id: r.id,
    name: r.name,
    countryId: r.country.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    countryName: r.country,
    region: r.admin1 || r.country,
    tagline: `Live OpenStreetMap & Open-Meteo Destination • ${r.country}`,
    overview: `${r.name}${r.admin1 ? `, ${r.admin1}` : ''}, ${r.country} — dynamically resolved with live OpenStreetMap places, Wikipedia overview, and real 7-day weather forecasts.`,
    latitude: r.latitude,
    longitude: r.longitude,
    recommendedDays: [3, 4, 5],
    popularStyles: ['history', 'food', 'nature', 'local'],
    bestExperiences: [`Historic Quarter of ${r.name}`, `${r.name} Local Markets & Cafés`],
    heroImage:
      'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1400&q=80',
    currencySymbol: '$',
    timezone: 'UTC',
    averageDailyBudgetUsd: {
      budget: 70,
      moderate: 145,
      premium: 260,
      luxury: 480,
    },
    airportName: `${r.name} International Gateway`,
    airportCode: r.name.slice(0, 3).toUpperCase(),
    weatherSummary: 'Fetching live 7-day Open-Meteo forecast…',
  }
}
