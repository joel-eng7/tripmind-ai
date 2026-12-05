import { CITY_BY_ID } from '../data/countries'
import { getDestinationDataset } from '../data'
import { discoveryCityToCity, getDiscoveryCitiesForCountry } from '../data/worldCatalog'
import type {
  BudgetBreakdown,
  ChecklistItem,
  City,
  CitySegment,
  Itinerary,
  ItineraryDay,
  TravelerPreferences,
} from '../types/trip'
import { haversineDistanceKm } from './geo'
import { buildOptimizedItinerary } from './itineraryPlanner'

export function resolveCityList(cityIds: string[]): City[] {
  const seen = new Set<string>()
  const out: City[] = []
  for (const id of cityIds) {
    if (seen.has(id)) continue
    seen.add(id)
    if (CITY_BY_ID[id]) {
      out.push(CITY_BY_ID[id])
      continue
    }
    // Search discovery catalog by id
    const allDiscovery = ['japan', 'italy', 'france', 'india', 'uk', 'usa', 'uae', 'thailand', 'singapore', 'spain']
      .flatMap((c) => getDiscoveryCitiesForCountry(c))
    const match = allDiscovery.find((d) => d.id === id)
    if (match) {
      out.push(discoveryCityToCity(match))
    }
  }
  return out.length > 0 ? out : [CITY_BY_ID['rome']]
}

/**
 * Nearest-neighbor route ordering starting from the traveler's origin coordinates
 * to minimize backtracking and inter-city transit costs.
 */
export function optimizeCityRouteOrder(
  cities: City[],
  originCoords?: { lat: number; lng: number },
): City[] {
  if (cities.length <= 1) return cities
  const remaining = [...cities]
  const ordered: City[] = []
  let currentCoords = originCoords ?? { lat: remaining[0].latitude, lng: remaining[0].longitude }

  while (remaining.length > 0) {
    let bestIdx = 0
    let bestDist = Infinity
    for (let i = 0; i < remaining.length; i++) {
      const dist = haversineDistanceKm(currentCoords, {
        lat: remaining[i].latitude,
        lng: remaining[i].longitude,
      })
      if (dist < bestDist) {
        bestDist = dist
        bestIdx = i
      }
    }
    const chosen = remaining.splice(bestIdx, 1)[0]
    ordered.push(chosen)
    currentCoords = { lat: chosen.latitude, lng: chosen.longitude }
  }
  return ordered
}

export function computeBudgetBreakdown(
  prefs: TravelerPreferences,
  cities: City[],
  segments: CitySegment[],
  itineraryDays: ItineraryDay[],
  homeCoords?: { lat: number; lng: number },
): BudgetBreakdown {
  const travelers = Math.max(1, prefs.travelers || 1)
  const firstCity = cities[0]
  const flightDistKm = homeCoords
    ? haversineDistanceKm(homeCoords, { lat: firstCity.latitude, lng: firstCity.longitude })
    : 4800
  const baseFlightPerPerson =
    flightDistKm < 600 ? 110 : flightDistKm < 2500 ? 280 : flightDistKm < 6500 ? 640 : 960
  const cabinMultiplier =
    prefs.budget === 'luxury' ? 2.4 : prefs.budget === 'premium' ? 1.55 : prefs.budget === 'moderate' ? 1.15 : 0.85

  const flights = Math.round(baseFlightPerPerson * cabinMultiplier * travelers)

  let accommodation = 0
  let food = 0
  let attractions = 0
  let localTransit = 0

  for (const day of itineraryDays) {
    for (const item of day.items) {
      if (item.type === 'restaurant') {
        food += item.estimatedCostUsd * travelers
      } else if (item.type === 'attraction') {
        attractions += item.estimatedCostUsd * travelers
      }
      if (item.travelModeToNext !== 'walking') {
        localTransit += Math.round((item.travelModeToNext === 'taxi' ? 14 : 3.5) * travelers)
      }
    }
  }

  const nightlyAvg =
    cities.reduce((sum, c) => sum + c.averageDailyBudgetUsd[prefs.budget] * 0.48, 0) /
    Math.max(1, cities.length)
  accommodation = Math.round(nightlyAvg * Math.max(1, itineraryDays.length))

  const interCityTransit = segments.reduce(
    (s, seg) => s + seg.estimatedTransitCostUsd * travelers,
    0,
  )
  const transportation = Math.round(localTransit + interCityTransit)

  const shopping = Math.round(
    (prefs.excludeShopping ? 0 : prefs.budget === 'luxury' ? 140 : prefs.budget === 'premium' ? 85 : 40) *
      itineraryDays.length,
  )
  const subtotal = flights + accommodation + transportation + food + attractions + shopping
  const emergency = Math.round(subtotal * 0.08)
  const total = subtotal + emergency

  return {
    flights,
    accommodation,
    transportation,
    food: Math.round(food),
    attractions: Math.round(attractions),
    shopping,
    emergency,
    total,
    perDay: Math.round(total / Math.max(1, itineraryDays.length)),
    sourceTag: 'Estimated baseline',
  }
}

export function generateTripChecklist(cities: City[], daysCount: number): ChecklistItem[] {
  const first = cities[0]
  const multiCountry = new Set(cities.map((c) => c.countryName)).size > 1
  return [
    {
      id: 'chk-passport',
      label: `Verify passport validity (6+ months) & entry visa for ${first.countryName}${multiCountry ? ' & route countries' : ''}`,
      category: 'Booking',
      done: false,
    },
    {
      id: 'chk-stay',
      label: `Confirm stay reservations (${cities.map((c) => c.name).join(', ')})`,
      category: 'Booking',
      done: false,
    },
    {
      id: 'chk-rail',
      label:
        cities.length > 1
          ? `Pre-book inter-city rail/transfers (${cities.map((c) => c.name).join(' → ')})`
          : `Save airport transfer & local IC/transit pass (${first.airportCode})`,
      category: 'Transit',
      done: false,
    },
    {
      id: 'chk-esim',
      label: `Activate international eSIM or offline maps for ${daysCount}-day trip`,
      category: 'Transit',
      done: false,
    },
    {
      id: 'chk-pack',
      label: `Pack weather-appropriate walking layers & universal power adapter`,
      category: 'Packing',
      done: false,
    },
    {
      id: 'chk-safety',
      label: `Save local emergency contacts & nearest pharmacy pins in TripMind Essentials`,
      category: 'Safety',
      done: false,
    },
  ]
}

export function buildMultiCityItinerary(
  prefs: TravelerPreferences,
  homeCoords?: { lat: number; lng: number },
): Itinerary {
  const requestedIds = prefs.cityIds && prefs.cityIds.length > 0 ? prefs.cityIds : [prefs.cityId]
  const rawCities = resolveCityList(requestedIds)
  const orderedCities = optimizeCityRouteOrder(rawCities, homeCoords)
  const totalDays = Math.max(1, Math.min(30, prefs.days || 4))

  // Single city path delegates cleanly and attaches budget + checklist + segment
  if (orderedCities.length === 1) {
    const city = orderedCities[0]
    const dataset = getDestinationDataset(city.id)
    const single = buildOptimizedItinerary(
      { ...prefs, cityId: city.id, days: totalDays },
      { ...dataset, city },
      { mode: 'ai-agent' },
    )
    const segments: CitySegment[] = [
      {
        cityId: city.id,
        cityName: city.name,
        countryName: city.countryName,
        latitude: city.latitude,
        longitude: city.longitude,
        daysAllocated: totalDays,
        arrivalFrom: prefs.startingLocation || 'Home Origin',
        transitMode: 'Direct Flight Arrival',
        estimatedTransitCostUsd: 0,
        estimatedTransitHours: 0,
      },
    ]
    return {
      ...single,
      selectedCities: [city],
      citySegments: segments,
      budgetBreakdown: computeBudgetBreakdown(prefs, [city], segments, single.days, homeCoords),
      checklist: generateTripChecklist([city], totalDays),
    }
  }

  // Multi-city day allocation proportional to totalDays
  const activeCities = orderedCities.slice(0, totalDays)
  const allocations = new Array(activeCities.length).fill(1)
  let remainingDays = totalDays - activeCities.length
  let cursor = 0
  while (remainingDays > 0) {
    allocations[cursor % activeCities.length] += 1
    remainingDays -= 1
    cursor += 1
  }

  const allDays: ItineraryDay[] = []
  const segments: CitySegment[] = []
  const allConflicts = []
  const allExplanations: string[] = []
  let dayCounter = 1
  let primaryItinerary: Itinerary | null = null

  for (let i = 0; i < activeCities.length; i++) {
    const city = activeCities[i]
    const cityDays = allocations[i]
    const dataset = getDestinationDataset(city.id)
    const subItinerary = buildOptimizedItinerary(
      { ...prefs, cityId: city.id, days: cityDays },
      { ...dataset, city },
      { mode: 'ai-agent' },
    )
    if (!primaryItinerary) primaryItinerary = subItinerary

    const prevCity = i > 0 ? activeCities[i - 1] : null
    const distKm = prevCity
      ? haversineDistanceKm(
          { lat: prevCity.latitude, lng: prevCity.longitude },
          { lat: city.latitude, lng: city.longitude },
        )
      : 0

    segments.push({
      cityId: city.id,
      cityName: city.name,
      countryName: city.countryName,
      latitude: city.latitude,
      longitude: city.longitude,
      daysAllocated: cityDays,
      arrivalFrom: prevCity ? prevCity.name : prefs.startingLocation || 'Home Origin',
      transitMode:
        i === 0 ? 'International Arrival' : distKm > 600 ? 'Regional Flight' : 'High-Speed Rail',
      estimatedTransitCostUsd: i === 0 ? 0 : Math.round(distKm > 600 ? 120 : Math.max(28, distKm * 0.22)),
      estimatedTransitHours: i === 0 ? 0 : Math.round((distKm > 600 ? distKm / 650 + 1.5 : distKm / 190 + 0.5) * 10) / 10,
    })

    for (const d of subItinerary.days) {
      allDays.push({
        ...d,
        dayNumber: dayCounter,
        theme: `${city.name} • ${d.theme}`,
      })
      dayCounter += 1
    }
    allConflicts.push(...subItinerary.conflictsResolved)
    if (subItinerary.aiExplanations[0]) {
      allExplanations.push(`${city.name}: ${subItinerary.aiExplanations[0]}`)
    }
  }

  const base = primaryItinerary!
  const budgetBreakdown = computeBudgetBreakdown(prefs, activeCities, segments, allDays, homeCoords)
  const totalDistanceKm = Math.round(allDays.reduce((s, d) => s + d.totalDistanceKm, 0) * 10) / 10

  // Deduplicate repeated conflict messages across segments
  const seenConflicts = new Set<string>()
  const uniqueConflicts = allConflicts.filter((c) => {
    const k = `${c.type}:${c.message}`
    if (seenConflicts.has(k)) return false
    seenConflicts.add(k)
    return true
  })

  return {
    ...base,
    id: `${activeCities.map((c) => c.id).slice(0, 3).join('-')}-${totalDays}d-${Date.now().toString(36)}`,
    preferences: { ...prefs, cityIds: activeCities.map((c) => c.id), days: totalDays },
    city: activeCities[0],
    selectedCities: activeCities,
    citySegments: segments,
    days: allDays,
    conflictsResolved: uniqueConflicts,
    aiExplanations: [
      `Route optimized geographically (${activeCities.map((c) => c.name).join(' → ')}) from ${prefs.startingLocation || 'your origin'} to reduce transit backtracking.`,
      ...allExplanations,
    ],
    totalEstimatedCostUsd: budgetBreakdown.total,
    totalDistanceKm,
    budgetBreakdown,
    checklist: generateTripChecklist(activeCities, totalDays),
  }
}
