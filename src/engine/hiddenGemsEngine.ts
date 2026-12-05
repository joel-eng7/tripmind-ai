import { CURATED_HIDDEN_GEMS } from '../data/hiddenGemsData'
import {
  chooseTravelMode,
  estimateTravelTimeMinutes,
  formatMinutesToTime,
  haversineDistanceKm,
  parseTimeToMinutes,
} from './geo'
import type {
  BudgetLevel,
  ConflictResolution,
  HiddenGem,
  HiddenGemCategory,
  Itinerary,
  ItineraryDay,
  ItineraryItem,
  TravelStyle,
} from '../types/trip'

export const HIDDEN_GEM_CATEGORY_META: Record<
  HiddenGemCategory,
  { label: string; badge: string; color: string; borderColor: string }
> = {
  'secret-beach': {
    label: 'Secret Beach',
    badge: '🏖️',
    color: '#0284C7',
    borderColor: '#7DD3FC',
  },
  'hidden-waterfall': {
    label: 'Hidden Waterfall',
    badge: '💧',
    color: '#0D9488',
    borderColor: '#5EEAD4',
  },
  'mountain-village': {
    label: 'Mountain Village',
    badge: '⛰️',
    color: '#6D28D9',
    borderColor: '#C4B5FD',
  },
  'food-street': {
    label: 'Local Food Street',
    badge: '🍜',
    color: '#D97706',
    borderColor: '#FDE68A',
  },
  'quiet-viewpoint': {
    label: 'Quiet Viewpoint',
    badge: '🌅',
    color: '#DB2777',
    borderColor: '#F9A8D4',
  },
  'cultural-village': {
    label: 'Cultural Village',
    badge: '🏮',
    color: '#E11D48',
    borderColor: '#FDA4AF',
  },
  'historic-gem': {
    label: 'Historic Gem',
    badge: '🏛️',
    color: '#4F46E5',
    borderColor: '#A5B4FC',
  },
  'nature-trail': {
    label: 'Nature Trail',
    badge: '🌿',
    color: '#059669',
    borderColor: '#6EE7B7',
  },
  'local-experience': {
    label: 'Local Experience',
    badge: '☕',
    color: '#9333EA',
    borderColor: '#D8B4FE',
  },
  'photography-spot': {
    label: 'Photography Spot',
    badge: '📷',
    color: '#2563EB',
    borderColor: '#93C5FD',
  },
}

export interface RankedHiddenGem {
  gem: HiddenGem
  score: number
  distanceKm: number
  estimatedTransitMin: number
  matchReasons: string[]
  seasonFit: boolean
}

export function getSeasonFromDate(dateStr?: string, lat = 35): string {
  const d = dateStr ? new Date(dateStr) : new Date()
  const month = Number.isNaN(d.getTime()) ? new Date().getMonth() + 1 : d.getMonth() + 1
  const northern = lat >= 0
  if (month >= 3 && month <= 5) return northern ? 'Spring' : 'Autumn'
  if (month >= 6 && month <= 8) return northern ? 'Summer' : 'Winter'
  if (month >= 9 && month <= 11) return northern ? 'Autumn' : 'Spring'
  return northern ? 'Winter' : 'Summer'
}

const BUDGET_MAX_GEM_USD: Record<BudgetLevel, number> = {
  budget: 15,
  moderate: 35,
  premium: 80,
  luxury: 250,
}

export function estimateGemTransitMinutes(distanceKm: number): number {
  if (distanceKm <= 2.5) return estimateTravelTimeMinutes(distanceKm, 'walking')
  if (distanceKm <= 22) return estimateTravelTimeMinutes(distanceKm, 'metro')
  return Math.max(25, Math.round((distanceKm / 46) * 60 + 15))
}

export function rankHiddenGemsForTraveler(
  gems: HiddenGem[],
  itinerary: Itinerary,
  anchorOverride?: { lat: number; lng: number; cityId?: string; countryId?: string },
): RankedHiddenGem[] {
  const anchorLat = anchorOverride?.lat ?? itinerary.selectedHotel.latitude
  const anchorLng = anchorOverride?.lng ?? itinerary.selectedHotel.longitude
  const activeCityIds = new Set(
    (itinerary.selectedCities ?? [itinerary.city]).map((c) => c.id),
  )
  const activeCountryIds = new Set(
    (itinerary.selectedCities ?? [itinerary.city]).map((c) => c.countryId),
  )
  const userStyles = new Set<TravelStyle>(itinerary.preferences.styles ?? [])
  const maxGemCost = BUDGET_MAX_GEM_USD[itinerary.preferences.budget ?? 'moderate']
  const tripSeason = getSeasonFromDate(itinerary.preferences.arrivalDate, anchorLat)

  return gems
    .map((gem) => {
      const distanceKm = haversineDistanceKm(
        { lat: anchorLat, lng: anchorLng },
        { lat: gem.latitude, lng: gem.longitude },
      )
      const estimatedTransitMin = estimateGemTransitMinutes(distanceKm)
      let score = 45
      const matchReasons: string[] = []

      if (anchorOverride?.cityId && gem.cityId === anchorOverride.cityId) {
        score += 24
        matchReasons.push(`Near ${gem.nearestCityName}`)
      } else if (activeCityIds.has(gem.cityId)) {
        score += 22
        matchReasons.push(`Near planned stop (${gem.nearestCityName})`)
      } else if (activeCountryIds.has(gem.countryId)) {
        score += 12
        matchReasons.push(`Inside ${gem.countryName}`)
      }

      if (distanceKm <= 12) {
        score += 16
        matchReasons.push(`${distanceKm.toFixed(1)} km from stay`)
      } else if (distanceKm <= 45) {
        score += 10
        matchReasons.push(`Easy ${estimatedTransitMin}-min excursion`)
      } else if (distanceKm <= 160 && itinerary.days.length >= 4) {
        score += 5
        matchReasons.push(`Day-trip distance (${Math.round(distanceKm)} km)`)
      }

      const styleOverlap = gem.styles.filter((s) => userStyles.has(s))
      if (styleOverlap.length > 0) {
        score += styleOverlap.length * 8
        matchReasons.push(`Fits your ${styleOverlap.slice(0, 2).join(' + ')} interest`)
      }

      const seasonFit =
        gem.suitableSeasons.length === 0 || gem.suitableSeasons.includes(tripSeason)
      if (seasonFit) {
        score += 6
        matchReasons.push(`Matches ${tripSeason} season`)
      }

      if (gem.estimatedCostUsd === null || gem.estimatedCostUsd <= maxGemCost) {
        score += 6
        if (gem.estimatedCostUsd === 0) matchReasons.push('Free entry')
      } else {
        score -= 8
      }

      if (
        (itinerary.preferences.avoidLongWalking ||
          itinerary.preferences.mobility !== 'standard') &&
        gem.accessibilityNote.toLowerCase().includes('steep')
      ) {
        score -= 14
      }

      return {
        gem,
        score: Math.max(10, Math.min(99, score)),
        distanceKm,
        estimatedTransitMin,
        matchReasons: matchReasons.slice(0, 3),
        seasonFit,
      }
    })
    .sort((a, b) => b.score - a.score || a.distanceKm - b.distanceKm)
}

export function findNearbyHiddenGems(
  source: HiddenGem,
  allGems: HiddenGem[],
  maxResults = 6,
): Array<{ gem: HiddenGem; distanceKm: number; transitMin: number }> {
  return allGems
    .filter((g) => g.id !== source.id)
    .map((g) => {
      const distanceKm = haversineDistanceKm(
        { lat: source.latitude, lng: source.longitude },
        { lat: g.latitude, lng: g.longitude },
      )
      return {
        gem: g,
        distanceKm,
        transitMin: estimateGemTransitMinutes(distanceKm),
      }
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, maxResults)
}

function recalculateDayMetrics(day: ItineraryDay, itinerary: Itinerary): ItineraryDay {
  const anchor = {
    lat: itinerary.selectedHotel.latitude,
    lng: itinerary.selectedHotel.longitude,
  }
  const items = day.items.map((item) => ({ ...item }))

  // Reschedule sequentially starting cleanly from first item start time
  if (items.length > 0) {
    let cursorMin = Math.max(510, parseTimeToMinutes(items[0].startTime || '09:00'))
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      const next = items[i + 1]
      const startTime = formatMinutesToTime(cursorMin)
      const endMin = cursorMin + item.durationMinutes
      const endTime = formatMinutesToTime(endMin)

      const distKm = next
        ? haversineDistanceKm(
            { lat: item.latitude, lng: item.longitude },
            { lat: next.latitude, lng: next.longitude },
          )
        : haversineDistanceKm({ lat: item.latitude, lng: item.longitude }, anchor)
      const mode = chooseTravelMode(
        distKm,
        itinerary.preferences.preferredTransport,
        itinerary.preferences.avoidLongWalking,
      )
      const travelMin = estimateTravelTimeMinutes(distKm, mode)

      items[i] = {
        ...item,
        startTime,
        endTime,
        distanceToNextKm: distKm,
        travelTimeToNextMin: travelMin,
        travelModeToNext: mode,
      }
      cursorMin = endMin + (next ? Math.max(10, travelMin) : 0)
    }
  }

  return {
    ...day,
    items,
    totalEstimatedCostUsd: items.reduce((s, it) => s + (it.estimatedCostUsd || 0), 0),
    totalDistanceKm: Math.round(items.reduce((s, it) => s + it.distanceToNextKm, 0) * 10) / 10,
    totalTravelTimeMin: items.reduce((s, it) => s + it.travelTimeToNextMin, 0),
  }
}

export interface AddGemScheduleResult {
  updatedItinerary: Itinerary
  chosenDayNumber: number
  alreadyPresent: boolean
  explanation: string
  conflictNotes: string[]
}

export function addHiddenGemToItinerary(
  itinerary: Itinerary,
  gem: HiddenGem,
): AddGemScheduleResult {
  const existingDay = itinerary.days.find((d) =>
    d.items.some((item) => item.placeId === gem.id),
  )
  if (existingDay) {
    return {
      updatedItinerary: itinerary,
      chosenDayNumber: existingDay.dayNumber,
      alreadyPresent: true,
      explanation: `${gem.name} is already scheduled on Day ${existingDay.dayNumber}.`,
      conflictNotes: [],
    }
  }

  // Match day belonging to the gem's city segment if multi-city, or nearest geographical day
  let runningDay = 0
  const dayCityMap = new Map<number, string>()
  for (const seg of itinerary.citySegments ?? []) {
    for (let k = 0; k < seg.daysAllocated; k++) {
      runningDay += 1
      dayCityMap.set(runningDay, seg.cityId)
    }
  }

  const scoredDays = itinerary.days.map((day) => {
    const segCityId = dayCityMap.get(day.dayNumber) ?? itinerary.city.id
    const sameCity = segCityId === gem.cityId ? 0 : 1
    const lastStop = day.items[day.items.length - 1]
    const refCoord = lastStop
      ? { lat: lastStop.latitude, lng: lastStop.longitude }
      : { lat: itinerary.selectedHotel.latitude, lng: itinerary.selectedHotel.longitude }
    const distFromDayKm = haversineDistanceKm(refCoord, {
      lat: gem.latitude,
      lng: gem.longitude,
    })
    const dayLoad = day.items.length
    const rainyPenalty = day.weatherCondition === 'rainy' && !gem.indoor ? 15 : 0
    return {
      day,
      rankScore: sameCity * 1000 + dayLoad * 8 + distFromDayKm + rainyPenalty,
      distFromDayKm,
    }
  })

  scoredDays.sort((a, b) => a.rankScore - b.rankScore)
  const target = scoredDays[0]
  const conflictNotes: string[] = []

  if (!target) {
    return {
      updatedItinerary: itinerary,
      chosenDayNumber: 1,
      alreadyPresent: false,
      explanation: 'No itinerary days available to schedule this stop.',
      conflictNotes: ['Create or select an itinerary first.'],
    }
  }

  const newItem: ItineraryItem = {
    id: `hg-${gem.id}-${Date.now()}`,
    placeId: gem.id,
    type: 'attraction',
    title: `${gem.name} (Hidden Gem)`,
    category: HIDDEN_GEM_CATEGORY_META[gem.category]?.label ?? 'Hidden Gem',
    startTime: '15:00',
    endTime: '16:30',
    durationMinutes: gem.estimatedVisitDurationMin,
    latitude: gem.latitude,
    longitude: gem.longitude,
    address: gem.address,
    neighborhood: gem.neighborhood,
    description: gem.description,
    estimatedCostUsd: gem.estimatedCostUsd ?? 0,
    distanceToNextKm: 0,
    travelTimeToNextMin: 15,
    travelModeToNext: 'metro',
    openingStatus: gem.bestTimeToVisit || 'Daylight hours (verify locally)',
    indoor: gem.indoor,
    aiReason: `Hidden Gem Added: ${gem.aiRecommendationReason}`,
    image: gem.image,
    source:
      gem.verificationStatus === 'wikipedia-geosearch' ? 'Live API' : 'Estimated baseline',
    tags: ['hidden-gem', ...gem.tags],
  }

  const targetDay = target.day
  if (targetDay.items.length >= 6) {
    conflictNotes.push(
      `Day ${targetDay.dayNumber} is busy; placed ${gem.name} in the closest proximity slot and extended transit buffers.`,
    )
  }
  if (target.distFromDayKm > 35) {
    conflictNotes.push(
      `Distance warning: ${gem.name} sits ~${Math.round(target.distFromDayKm)} km from Day ${targetDay.dayNumber} stops (~${estimateGemTransitMinutes(target.distFromDayKm)} min transit).`,
    )
  }

  // Insert chronologically at closest cluster index (avoid replacing lunch if possible, put mid-afternoon or morning)
  const clonedItems = [...targetDay.items]
  let insertIdx = clonedItems.length
  if (clonedItems.length > 0) {
    let bestIdx = clonedItems.length
    let minAddedKm = Infinity
    for (let i = 0; i <= clonedItems.length; i++) {
      const prev =
        i > 0
          ? { lat: clonedItems[i - 1].latitude, lng: clonedItems[i - 1].longitude }
          : { lat: itinerary.selectedHotel.latitude, lng: itinerary.selectedHotel.longitude }
      const d = haversineDistanceKm(prev, { lat: gem.latitude, lng: gem.longitude })
      if (d < minAddedKm) {
        minAddedKm = d
        bestIdx = i
      }
    }
    insertIdx = bestIdx
  }
  clonedItems.splice(insertIdx, 0, newItem)

  const newConflicts: ConflictResolution[] = [...itinerary.conflictsResolved]
  if (conflictNotes.length > 0) {
    newConflicts.unshift({
      id: `hg-conf-${Date.now()}`,
      severity: 'warning',
      type: 'distance',
      message: `Added Hidden Gem "${gem.name}" to Day ${targetDay.dayNumber}`,
      actionTaken: conflictNotes[0],
    })
  } else {
    newConflicts.unshift({
      id: `hg-ok-${Date.now()}`,
      severity: 'resolved',
      type: 'timing',
      message: `Scheduled Hidden Gem "${gem.name}" cleanly on Day ${targetDay.dayNumber}`,
      actionTaken: `Picked Day ${targetDay.dayNumber} (${Math.round(target.distFromDayKm * 10) / 10} km proximity) and recalculated route legs.`,
    })
  }

  const updatedDays = itinerary.days.map((d) =>
    d.dayNumber === targetDay.dayNumber
      ? recalculateDayMetrics(
          {
            ...d,
            items: clonedItems,
            aiNotes: [
              `Added Hidden Gem: ${gem.name} (~${Math.round(target.distFromDayKm * 10) / 10} km from anchor).`,
              ...d.aiNotes,
            ],
          },
          itinerary,
        )
      : d,
  )

  const updatedItinerary: Itinerary = {
    ...itinerary,
    updatedAt: new Date().toISOString(),
    days: updatedDays,
    conflictsResolved: newConflicts.slice(0, 14),
    totalEstimatedCostUsd:
      updatedDays.reduce((s, d) => s + d.totalEstimatedCostUsd, 0) +
      itinerary.selectedHotel.pricePerNightUsd * itinerary.days.length,
    totalDistanceKm:
      Math.round(updatedDays.reduce((s, d) => s + d.totalDistanceKm, 0) * 10) / 10,
    aiExplanations: [
      `Integrated Hidden Gem "${gem.name}" into Day ${targetDay.dayNumber} balancing cluster proximity (${Math.round(target.distFromDayKm)} km) and visit timing.`,
      ...itinerary.aiExplanations.slice(0, 5),
    ],
  }

  return {
    updatedItinerary,
    chosenDayNumber: targetDay.dayNumber,
    alreadyPresent: false,
    explanation: `Added ${gem.name} to Day ${targetDay.dayNumber} (${Math.round(target.distFromDayKm * 10) / 10} km from nearby stops) and recalculated transit legs.`,
    conflictNotes,
  }
}

export async function fetchLiveHiddenGems(params: {
  city: string
  country: string
  countryId: string
  cityId: string
  lat: number
  lng: number
}): Promise<{ gems: HiddenGem[]; liveApiUsed: boolean }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { gems: [], liveApiUsed: false }
  }
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4500)
    const qs = new URLSearchParams({
      city: params.city,
      country: params.country,
      countryId: params.countryId,
      cityId: params.cityId,
      lat: String(params.lat),
      lng: String(params.lng),
    })
    const res = await fetch(`/api/hidden-gems?${qs.toString()}`, { signal: controller.signal })
    clearTimeout(timer)
    if (!res.ok) return { gems: [], liveApiUsed: false }
    const data = (await res.json()) as { gems?: HiddenGem[]; liveApiUsed?: boolean }
    return {
      gems: Array.isArray(data.gems) ? data.gems : [],
      liveApiUsed: Boolean(data.liveApiUsed),
    }
  } catch {
    return { gems: [], liveApiUsed: false }
  }
}

export function getAllCuratedHiddenGems(): HiddenGem[] {
  return CURATED_HIDDEN_GEMS
}
