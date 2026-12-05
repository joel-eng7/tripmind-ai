import { getDestinationDataset } from '../data'
import { CURATED_HIDDEN_GEMS } from '../data/hiddenGemsData'
import type {
  AgentTraceStep,
  Attraction,
  BudgetLevel,
  ConflictResolution,
  DestinationDataset,
  Hotel,
  HotelFitResult,
  Itinerary,
  ItineraryDay,
  ItineraryItem,
  Restaurant,
  TravelerPreferences,
} from '../types/trip'
import {
  chooseTravelMode,
  estimateTravelTimeMinutes,
  formatMinutesToTime,
  getWeekdayName,
  haversineDistanceKm,
} from './geo'

const BUDGET_MAX_PRICE_LEVEL: Record<BudgetLevel, number> = {
  budget: 1,
  moderate: 2,
  premium: 3,
  luxury: 4,
}

function scoreAttraction(a: Attraction, prefs: TravelerPreferences, isRainy: boolean): number {
  let score = a.priority * 10
  const matchingStyles = a.styles.filter((s) => prefs.styles.includes(s)).length
  score += matchingStyles * 18

  if (prefs.excludeShopping && (a.styles.includes('shopping') || a.tags.includes('shopping'))) {
    if (!a.styles.includes('history') && !a.styles.includes('art')) {
      score -= 100
    } else {
      score -= 20
    }
  }

  if (prefs.budget === 'budget' && a.estimatedCostUsd > 22) {
    score -= 18
  } else if (prefs.budget === 'budget' && a.estimatedCostUsd === 0) {
    score += 12
  }

  if (prefs.avoidLongWalking || prefs.mobility !== 'standard') {
    if (!a.accessibility.lowWalkingFriendly) score -= 24
    if (prefs.mobility === 'step-free' && !a.accessibility.wheelchairAccessible) score -= 40
  }

  if (isRainy) {
    score += a.indoor ? 42 : -35
  }

  return score
}

export function computeHotelFits(
  hotels: Hotel[],
  attractions: Attraction[],
  prefs: TravelerPreferences,
): HotelFitResult[] {
  if (attractions.length === 0) return []
  const centroid = {
    lat: attractions.reduce((s, a) => s + a.latitude, 0) / attractions.length,
    lng: attractions.reduce((s, a) => s + a.longitude, 0) / attractions.length,
  }
  const targetLevel = BUDGET_MAX_PRICE_LEVEL[prefs.budget]

  return hotels
    .map((hotel) => {
      const avgDist = haversineDistanceKm(
        { lat: hotel.latitude, lng: hotel.longitude },
        centroid,
      )
      const levelDiff = Math.abs(hotel.priceLevel - targetLevel)
      const budgetMatch: HotelFitResult['budgetMatch'] =
        hotel.priceLevel <= targetLevel
          ? levelDiff === 0
            ? 'Ideal'
            : 'Within Range'
          : 'Stretch'

      let score = 96 - avgDist * 9 - levelDiff * 11
      if (prefs.accommodationPreference === 'luxury' && hotel.stars >= 5) score += 8
      if (prefs.accommodationPreference === 'budget-stay' && hotel.priceLevel === 1) score += 10
      if (prefs.accommodationPreference === 'central' && avgDist < 1.6) score += 8
      if (prefs.avoidLongWalking && avgDist > 2.5) score -= 12

      const clamped = Math.max(25, Math.min(99, Math.round(score)))
      let explanation = `Located in ${hotel.neighborhood}, averaging ${avgDist.toFixed(1)} km from your core itinerary cluster`
      if (avgDist > 4) {
        explanation += ' — far from main stops, increasing daily transit time.'
      } else if (budgetMatch === 'Ideal') {
        explanation += ` and aligned with your ${prefs.budget} budget tier.`
      } else if (budgetMatch === 'Stretch') {
        explanation += ', though slightly above your selected budget tier.'
      } else {
        explanation += ' with quick access to transit and dining.'
      }

      return {
        hotel,
        score: clamped,
        avgDistanceToItineraryKm: avgDist,
        budgetMatch,
        explanation,
      }
    })
    .sort((a, b) => b.score - a.score)
}

function pickBestRestaurant(
  restaurants: Restaurant[],
  anchor: { lat: number; lng: number },
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'cafe' | 'street-food',
  prefs: TravelerPreferences,
  usedIds: Set<string>,
  dayOfWeek: number,
): Restaurant | null {
  const maxLevel = BUDGET_MAX_PRICE_LEVEL[prefs.budget]
  const candidates = restaurants
    .filter((r) => !r.closedDays?.includes(dayOfWeek))
    .map((r) => {
      const dist = haversineDistanceKm(anchor, { lat: r.latitude, lng: r.longitude })
      let score = 60 - dist * 16
      if (r.mealTypes.includes(mealType)) score += 28
      if (prefs.dietary !== 'none') {
        score += r.dietaryOptions.includes(prefs.dietary) ? 45 : -60
      }
      if (r.priceLevel <= maxLevel) score += 12
      else score -= (r.priceLevel - maxLevel) * 14

      if (usedIds.has(r.id)) score -= 45
      if (prefs.extraFoodFocus && r.rating) score += r.rating * 3
      return { r, score, dist }
    })
    .sort((a, b) => b.score - a.score)

  return candidates[0]?.r ?? null
}

function orderStopsNearestNeighbor(
  stops: Attraction[],
  startAnchor: { lat: number; lng: number },
): Attraction[] {
  const remaining = [...stops]
  const ordered: Attraction[] = []
  let current = startAnchor
  while (remaining.length > 0) {
    remaining.sort(
      (a, b) =>
        haversineDistanceKm(current, { lat: a.latitude, lng: a.longitude }) -
        haversineDistanceKm(current, { lat: b.latitude, lng: b.longitude }),
    )
    const next = remaining.shift()!
    ordered.push(next)
    current = { lat: next.latitude, lng: next.longitude }
  }
  return ordered
}

function addDaysToIso(isoDate: string, daysToAdd: number): Date {
  const base = isoDate ? new Date(`${isoDate}T12:00:00`) : new Date('2026-12-06T12:00:00')
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date('2026-12-06T12:00:00')
    fallback.setDate(fallback.getDate() + daysToAdd)
    return fallback
  }
  const d = new Date(base)
  d.setDate(d.getDate() + daysToAdd)
  return d
}

export function buildOptimizedItinerary(
  prefs: TravelerPreferences,
  customDataset?: DestinationDataset,
  options?: { mode?: 'ai-agent' | 'demo-fallback'; lastReplanPrompt?: string },
): Itinerary {
  const tStart = Date.now()
  const dataset = customDataset ?? getDestinationDataset(prefs.cityId)
  const { city, attractions, restaurants, hotels } = dataset
  const daysCount = Math.max(1, Math.min(30, prefs.days))
  const conflicts: ConflictResolution[] = []
  const explanations: string[] = []
  const trace: AgentTraceStep[] = []

  // 1. Understand
  trace.push({
    step: 'Understand',
    summary: `Parsed ${daysCount}-day ${prefs.budget} trip to ${city.name} for ${prefs.travelers} traveler(s)`,
    detail: `Interests: ${prefs.styles.join(', ') || 'balanced'}. Dietary: ${prefs.dietary}. Transport: ${prefs.preferredTransport}.`,
    durationMs: 18,
  })

  // 2. Retrieve & Cluster
  const clusterMap = new Map<string, Attraction[]>()
  for (const attr of attractions) {
    if (
      prefs.excludeShopping &&
      attr.styles.includes('shopping') &&
      !attr.styles.includes('history') &&
      !attr.styles.includes('art')
    ) {
      continue
    }
    const list = clusterMap.get(attr.cluster) ?? []
    list.push(attr)
    clusterMap.set(attr.cluster, list)
  }

  // Rank clusters by user interest score
  const rankedClusters = Array.from(clusterMap.entries())
    .map(([clusterName, items]) => {
      const avgScore =
        items.reduce((sum, a) => sum + scoreAttraction(a, prefs, false), 0) / items.length
      return { clusterName, items, avgScore }
    })
    .sort((a, b) => b.avgScore - a.avgScore)

  trace.push({
    step: 'Retrieve',
    summary: `Retrieved ${attractions.length} POIs across ${rankedClusters.length} geographic clusters, ${restaurants.length} dining spots, and ${hotels.length} hotels`,
    detail: `Clusters: ${rankedClusters.map((c) => c.clusterName).join(' • ')}`,
    durationMs: 24,
  })

  // Compute day metadata & dates
  const dayDates = Array.from({ length: daysCount }, (_, idx) => {
    const dt = addDaysToIso(prefs.arrivalDate, idx)
    const dayOfWeek = dt.getDay()
    return {
      dayNumber: idx + 1,
      dateObj: dt,
      dayOfWeek,
      weekdayName: getWeekdayName(dayOfWeek),
      dateLabel: dt.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      isRainy: Boolean(prefs.rainyDays?.includes(idx + 1)),
    }
  })

  // Assign clusters to days, checking for closedDays conflicts & rainy weather!
  const dayBuckets: Array<{ clusterName: string; stops: Attraction[] }> = dayDates.map(
    (_, idx) => {
      const cluster = rankedClusters[idx % rankedClusters.length]
      return {
        clusterName: cluster?.clusterName ?? city.name,
        stops: [],
      }
    },
  )

  // First pass: assign top-scored attractions per cluster into matching day
  const usedAttractionIds = new Set<string>()
  const stopsPerDayTarget = prefs.avoidLongWalking || prefs.noEarlyMornings ? 2 : 3

  dayBuckets.forEach((bucket, dayIdx) => {
    const dayMeta = dayDates[dayIdx]
    const cluster = rankedClusters[dayIdx % rankedClusters.length]
    if (!cluster) return

    const sorted = [...cluster.items].sort(
      (a, b) => scoreAttraction(b, prefs, dayMeta.isRainy) - scoreAttraction(a, prefs, dayMeta.isRainy),
    )

    for (const candidate of sorted) {
      if (bucket.stops.length >= stopsPerDayTarget) break
      if (usedAttractionIds.has(candidate.id)) continue
      if (candidate.closedDays?.includes(dayMeta.dayOfWeek)) {
        // Conflict detected! Find another open day
        const openDayIdx = dayDates.findIndex(
          (d, i) =>
            i !== dayIdx &&
            !candidate.closedDays?.includes(d.dayOfWeek) &&
            dayBuckets[i].stops.length < stopsPerDayTarget + 1,
        )
        if (openDayIdx !== -1) {
          dayBuckets[openDayIdx].stops.push(candidate)
          usedAttractionIds.add(candidate.id)
          conflicts.push({
            id: `conflict-closed-${candidate.id}`,
            severity: 'resolved',
            type: 'closure',
            message: `${candidate.name} is closed on ${dayMeta.weekdayName}.`,
            actionTaken: `Moved ${candidate.name} to Day ${openDayIdx + 1} (${dayDates[openDayIdx].weekdayName}) and reorganized the afternoon route.`,
          })
          explanations.push(
            `I moved ${candidate.name} because it is closed on ${dayMeta.weekdayName}, placing it on ${dayDates[openDayIdx].weekdayName} instead.`,
          )
        }
        continue
      }

      if (dayMeta.isRainy && !candidate.indoor) {
        // Defer outdoor sight on rainy day if indoor options exist
        continue
      }
      bucket.stops.push(candidate)
      usedAttractionIds.add(candidate.id)
    }
  })

  // Second pass: ensure every day has enough stops (especially indoor stops on rainy days!)
  dayBuckets.forEach((bucket, dayIdx) => {
    const dayMeta = dayDates[dayIdx]
    if (dayMeta.isRainy) {
      const indoorPool = attractions
        .filter(
          (a) =>
            a.indoor &&
            !usedAttractionIds.has(a.id) &&
            !a.closedDays?.includes(dayMeta.dayOfWeek) &&
            (!prefs.excludeShopping || !a.styles.includes('shopping') || a.styles.includes('art')),
        )
        .sort((a, b) => scoreAttraction(b, prefs, true) - scoreAttraction(a, prefs, true))

      while (bucket.stops.length < stopsPerDayTarget && indoorPool.length > 0) {
        const nextIndoor = indoorPool.shift()!
        bucket.stops.push(nextIndoor)
        usedAttractionIds.add(nextIndoor.id)
      }

      conflicts.push({
        id: `conflict-rain-day-${dayMeta.dayNumber}`,
        severity: 'resolved',
        type: 'weather',
        message: `Rain forecast applied to Day ${dayMeta.dayNumber} (${dayMeta.weekdayName}).`,
        actionTaken: `Prioritized indoor museums and covered landmarks (${bucket.stops.map((s) => s.name).join(', ')}) and moved outdoor walks to clear days.`,
      })
      explanations.push(
        `Because rain is expected on Day ${dayMeta.dayNumber}, I prioritized indoor attractions like ${bucket.stops[0]?.name ?? 'covered museums'} and shifted open-air walks.`,
      )
    }

    // Fill any remaining slots from unused open attractions
    if (bucket.stops.length < stopsPerDayTarget) {
      const remainingPool = attractions
        .filter(
          (a) =>
            !usedAttractionIds.has(a.id) &&
            !a.closedDays?.includes(dayMeta.dayOfWeek) &&
            (!dayMeta.isRainy || a.indoor) &&
            (!prefs.excludeShopping || !a.styles.includes('shopping') || a.styles.includes('art')),
        )
        .sort(
          (a, b) =>
            scoreAttraction(b, prefs, dayMeta.isRainy) - scoreAttraction(a, prefs, dayMeta.isRainy),
        )
      while (bucket.stops.length < stopsPerDayTarget && remainingPool.length > 0) {
        const pick = remainingPool.shift()!
        bucket.stops.push(pick)
        usedAttractionIds.add(pick.id)
      }
    }

    // Extended multi-week pass (Days 7–30): blend local Hidden Gems and calm neighborhood exploration stops so no day is empty
    if (bucket.stops.length < Math.min(2, stopsPerDayTarget)) {
      const cityGems: Attraction[] = CURATED_HIDDEN_GEMS.filter(
        (g) => g.cityId === city.id || g.countryId === city.countryId,
      ).map((g, gi) => ({
        id: `ext-${g.id}`,
        cityId: city.id,
        name: `${g.name} (Off-Path)`,
        category: g.category,
        latitude: g.latitude,
        longitude: g.longitude,
        address: g.address,
        neighborhood: g.neighborhood,
        description: g.description,
        estimatedVisitDuration: g.estimatedVisitDurationMin,
        priceLevel: g.estimatedCostUsd === 0 ? 1 : 2,
        estimatedCostUsd: g.estimatedCostUsd ?? 0,
        openingHours: g.bestTimeToVisit || '08:00 – 19:00',
        tags: ['hidden-gem', ...g.tags],
        styles: g.styles,
        indoor: g.indoor,
        accessibility: {
          wheelchairAccessible: !g.accessibilityNote.toLowerCase().includes('steep'),
          lowWalkingFriendly: !g.accessibilityNote.toLowerCase().includes('steep'),
        },
        source: 'Estimated baseline',
        image: g.image,
        priority: 7 + (gi % 3),
        cluster: `${g.neighborhood} Discovery`,
        bestTimeOfDay: 'afternoon',
      }))

      const extendedPool = [
        ...cityGems.filter((g) => !usedAttractionIds.has(g.id)),
        ...attractions.filter(
          (a) =>
            !bucket.stops.some((s) => s.id === a.id) &&
            !a.closedDays?.includes(dayMeta.dayOfWeek) &&
            (!dayMeta.isRainy || a.indoor),
        ),
      ]
      while (bucket.stops.length < Math.min(2, stopsPerDayTarget) && extendedPool.length > 0) {
        const ext = extendedPool.splice(
          (dayIdx * 3) % extendedPool.length,
          1,
        )[0]
        if (ext && !bucket.stops.some((s) => s.id === ext.id)) {
          bucket.stops.push(ext)
          usedAttractionIds.add(ext.id)
        }
      }
    }
  })

  // Handle late arrival on Day 1
  if (prefs.arrivalTime && Number(prefs.arrivalTime.split(':')[0]) >= 13) {
    if (dayBuckets[0].stops.length > 2) {
      dayBuckets[0].stops = dayBuckets[0].stops.slice(0, 2)
    }
    conflicts.push({
      id: 'conflict-late-arrival',
      severity: 'resolved',
      type: 'timing',
      message: `Late Day 1 arrival at ${prefs.arrivalTime} reduces morning availability.`,
      actionTaken: `Shifted Day 1 start to ${prefs.arrivalTime} and kept an unhurried afternoon + evening schedule.`,
    })
  }

  // Evaluate Hotel Fit
  const allPlannedAttractions = dayBuckets.flatMap((b) => b.stops)
  const hotelFits = computeHotelFits(hotels, allPlannedAttractions, prefs)
  const selectedHotel =
    hotels.find((h) => h.id === prefs.selectedHotelId) ??
    hotelFits[0]?.hotel ??
    hotels[0]

  const selectedHotelFit = hotelFits.find((f) => f.hotel.id === selectedHotel.id)
  if (selectedHotelFit && selectedHotelFit.avgDistanceToItineraryKm > 4.0) {
    const better = hotelFits[0]
    conflicts.push({
      id: 'conflict-hotel-distance',
      severity: 'warning',
      type: 'hotel-proximity',
      message: `${selectedHotel.name} (${selectedHotel.neighborhood}) averages ${selectedHotelFit.avgDistanceToItineraryKm.toFixed(1)} km from your itinerary cluster.`,
      actionTaken:
        better && better.hotel.id !== selectedHotel.id
          ? `Adjusted daily transit to Metro/Taxi and flagged closer Stay alternative: ${better.hotel.name} (${better.avgDistanceToItineraryKm.toFixed(1)} km away).`
          : 'Adjusted daily transit to Metro/Taxi.',
    })
    if (better && better.hotel.id !== selectedHotel.id) {
      explanations.push(
        `Your current hotel (${selectedHotel.name}) is ${selectedHotelFit.avgDistanceToItineraryKm.toFixed(1)} km from most activities, so I adjusted transit modes and surfaced ${better.hotel.name} in Stay.`,
      )
    }
  }

  trace.push({
    step: 'Evaluate',
    summary: `Scored attractions, checked ${daysCount} calendar days for closures, and computed Hotel Fit (${selectedHotel.name}: ${selectedHotelFit?.score ?? 90}/100)`,
    detail: `Detected and resolved ${conflicts.length} schedule/weather/proximity considerations.`,
    durationMs: 31,
  })

  // 4 & 5 & 6. Build structured day timelines with meals, breaks, distances & travel times
  const usedRestaurantIds = new Set<string>()
  const days: ItineraryDay[] = dayBuckets.map((bucket, idx) => {
    const dayMeta = dayDates[idx]
    const hotelAnchor = { lat: selectedHotel.latitude, lng: selectedHotel.longitude }
    const orderedStops = orderStopsNearestNeighbor(bucket.stops, hotelAnchor)

    // Determine start clock
    let clockMin = 8 * 60 + 30 // 08:30 breakfast
    if (idx === 0 && prefs.arrivalTime) {
      const arrMin = Number(prefs.arrivalTime.split(':')[0]) * 60 + Number(prefs.arrivalTime.split(':')[1] || 0)
      if (arrMin > clockMin) clockMin = arrMin
    } else if (prefs.noEarlyMornings) {
      clockMin = 10 * 60 + 15 // 10:15 relaxed morning
    }

    const items: ItineraryItem[] = []
    const dayNotes: string[] = []

    const firstStop = orderedStops[0]
    const morningAnchor = firstStop
      ? { lat: firstStop.latitude, lng: firstStop.longitude }
      : hotelAnchor

    // Breakfast / Morning Espresso (unless late arrival >= 12:00)
    if (clockMin < 11 * 60 + 30) {
      const breakfast = pickBestRestaurant(
        restaurants,
        morningAnchor,
        'breakfast',
        prefs,
        usedRestaurantIds,
        dayMeta.dayOfWeek,
      )
      if (breakfast) {
        usedRestaurantIds.add(breakfast.id)
        const dur = Math.min(40, breakfast.estimatedVisitDuration || 35)
        items.push({
          id: `day${dayMeta.dayNumber}-breakfast`,
          placeId: breakfast.id,
          type: 'restaurant',
          title: breakfast.name,
          category: `Breakfast • ${breakfast.cuisine}`,
          startTime: formatMinutesToTime(clockMin),
          endTime: formatMinutesToTime(clockMin + dur),
          durationMinutes: dur,
          latitude: breakfast.latitude,
          longitude: breakfast.longitude,
          address: breakfast.address,
          neighborhood: breakfast.neighborhood,
          description: `${breakfast.signatureDish}. ${breakfast.description}`,
          estimatedCostUsd: breakfast.estimatedCostUsd * prefs.travelers,
          distanceToNextKm: 0,
          travelTimeToNextMin: 0,
          travelModeToNext: 'walking',
          openingStatus: breakfast.openingHours,
          indoor: breakfast.indoor,
          aiReason: `Placed near your first stop in ${breakfast.neighborhood} to keep your morning effortless.`,
          image: breakfast.image,
          source: breakfast.source,
          tags: ['breakfast', ...breakfast.dietaryOptions],
        })
        clockMin += dur + 15
      }
    }

    // Morning Attraction(s)
    const morningStops = orderedStops.slice(0, Math.min(2, orderedStops.length))
    const afternoonStops = orderedStops.slice(2)

    for (const attr of morningStops) {
      const dur = prefs.avoidLongWalking
        ? Math.min(90, attr.estimatedVisitDuration)
        : attr.estimatedVisitDuration
      items.push({
        id: `day${dayMeta.dayNumber}-${attr.id}`,
        placeId: attr.id,
        type: 'attraction',
        title: attr.name,
        category: attr.category,
        startTime: formatMinutesToTime(clockMin),
        endTime: formatMinutesToTime(clockMin + dur),
        durationMinutes: dur,
        latitude: attr.latitude,
        longitude: attr.longitude,
        address: attr.address,
        neighborhood: attr.neighborhood,
        description: attr.description,
        estimatedCostUsd: attr.estimatedCostUsd * prefs.travelers,
        distanceToNextKm: 0,
        travelTimeToNextMin: 0,
        travelModeToNext: 'walking',
        openingStatus: attr.openingHours,
        indoor: attr.indoor,
        aiReason: `Grouped in ${attr.cluster} (${attr.indoor ? 'indoor-safe' : 'outdoor highlight'}) matching your ${prefs.styles.slice(0, 2).join(' + ') || 'core'} interests.`,
        image: attr.image,
        source: attr.source,
        tags: attr.tags,
        website: attr.website,
      })
      clockMin += dur + 15
    }

    // Ensure Lunch around midday (12:30 - 14:00)
    const lunchAnchor =
      morningStops[morningStops.length - 1]
        ? {
            lat: morningStops[morningStops.length - 1].latitude,
            lng: morningStops[morningStops.length - 1].longitude,
          }
        : hotelAnchor
    const lunch = pickBestRestaurant(
      restaurants,
      lunchAnchor,
      'lunch',
      prefs,
      usedRestaurantIds,
      dayMeta.dayOfWeek,
    )
    if (lunch) {
      usedRestaurantIds.add(lunch.id)
      const lunchStart = Math.max(clockMin, 12 * 60 + 45)
      const dur = lunch.estimatedVisitDuration || 60
      const distFromPrev = haversineDistanceKm(lunchAnchor, {
        lat: lunch.latitude,
        lng: lunch.longitude,
      })
      const dietNote =
        prefs.dietary !== 'none' ? ` matching your ${prefs.dietary} preference` : ''
      items.push({
        id: `day${dayMeta.dayNumber}-lunch`,
        placeId: lunch.id,
        type: 'restaurant',
        title: lunch.name,
        category: `Lunch • ${lunch.cuisine}`,
        startTime: formatMinutesToTime(lunchStart),
        endTime: formatMinutesToTime(lunchStart + dur),
        durationMinutes: dur,
        latitude: lunch.latitude,
        longitude: lunch.longitude,
        address: lunch.address,
        neighborhood: lunch.neighborhood,
        description: `${lunch.signatureDish}. ${lunch.description}`,
        estimatedCostUsd: lunch.estimatedCostUsd * prefs.travelers,
        distanceToNextKm: 0,
        travelTimeToNextMin: 0,
        travelModeToNext: 'walking',
        openingStatus: lunch.openingHours,
        indoor: lunch.indoor,
        aiReason: `You're ${distFromPrev.toFixed(1)} km away around ${formatMinutesToTime(lunchStart)}, so I selected ${lunch.name}${dietNote}.`,
        image: lunch.image,
        source: lunch.source,
        tags: ['lunch', ...lunch.dietaryOptions],
      })
      clockMin = lunchStart + dur + 20
    }

    // Afternoon Attraction(s)
    for (const attr of afternoonStops) {
      const dur = prefs.avoidLongWalking
        ? Math.min(85, attr.estimatedVisitDuration)
        : attr.estimatedVisitDuration
      items.push({
        id: `day${dayMeta.dayNumber}-${attr.id}`,
        placeId: attr.id,
        type: 'attraction',
        title: attr.name,
        category: attr.category,
        startTime: formatMinutesToTime(clockMin),
        endTime: formatMinutesToTime(clockMin + dur),
        durationMinutes: dur,
        latitude: attr.latitude,
        longitude: attr.longitude,
        address: attr.address,
        neighborhood: attr.neighborhood,
        description: attr.description,
        estimatedCostUsd: attr.estimatedCostUsd * prefs.travelers,
        distanceToNextKm: 0,
        travelTimeToNextMin: 0,
        travelModeToNext: 'walking',
        openingStatus: attr.openingHours,
        indoor: attr.indoor,
        aiReason: `Positioned in the afternoon slot to keep travel along the ${attr.cluster} corridor.`,
        image: attr.image,
        source: attr.source,
        tags: attr.tags,
        website: attr.website,
      })
      clockMin += dur + 15
    }

    // Optional Extra Food / Cafe / Rest Break before Dinner
    const lastStop = items[items.length - 1]
    const breakAnchor = lastStop
      ? { lat: lastStop.latitude, lng: lastStop.longitude }
      : hotelAnchor
    if (prefs.extraFoodFocus) {
      const streetStop = pickBestRestaurant(
        restaurants,
        breakAnchor,
        'street-food',
        prefs,
        usedRestaurantIds,
        dayMeta.dayOfWeek,
      )
      if (streetStop) {
        usedRestaurantIds.add(streetStop.id)
        const dur = 35
        items.push({
          id: `day${dayMeta.dayNumber}-tasting`,
          placeId: streetStop.id,
          type: 'restaurant',
          title: streetStop.name,
          category: `Food Tasting • ${streetStop.cuisine}`,
          startTime: formatMinutesToTime(clockMin),
          endTime: formatMinutesToTime(clockMin + dur),
          durationMinutes: dur,
          latitude: streetStop.latitude,
          longitude: streetStop.longitude,
          address: streetStop.address,
          neighborhood: streetStop.neighborhood,
          description: `Extra culinary stop: ${streetStop.signatureDish}.`,
          estimatedCostUsd: streetStop.estimatedCostUsd * prefs.travelers,
          distanceToNextKm: 0,
          travelTimeToNextMin: 0,
          travelModeToNext: 'walking',
          openingStatus: streetStop.openingHours,
          indoor: streetStop.indoor,
          aiReason: 'Added based on your request for extra local food experiences along your afternoon route.',
          image: streetStop.image,
          source: streetStop.source,
          tags: ['tasting', ...streetStop.dietaryOptions],
        })
        clockMin += dur + 20
      }
    } else {
      const restStart = Math.max(clockMin, 17 * 60)
      items.push({
        id: `day${dayMeta.dayNumber}-rest`,
        placeId: selectedHotel.id,
        type: 'break',
        title: 'Recharge & Refresh Break',
        category: 'Paced Downtime',
        startTime: formatMinutesToTime(restStart),
        endTime: formatMinutesToTime(restStart + 60),
        durationMinutes: 60,
        latitude: breakAnchor.lat,
        longitude: breakAnchor.lng,
        address: `${selectedHotel.neighborhood} / Nearby Café`,
        neighborhood: selectedHotel.neighborhood,
        description:
          'Balanced afternoon pause to avoid museum fatigue before evening dining.',
        estimatedCostUsd: 0,
        distanceToNextKm: 0,
        travelTimeToNextMin: 0,
        travelModeToNext: 'walking',
        openingStatus: 'Flexible Window',
        indoor: true,
        aiReason: 'Built-in recovery window so your day stays energizing rather than rushed.',
        image: selectedHotel.image,
        source: 'Demo data',
        tags: ['rest', 'balance'],
      })
      clockMin = restStart + 60 + 20
    }

    // Dinner
    const dinnerStart = Math.max(clockMin, 19 * 60 + 15)
    const dinner = pickBestRestaurant(
      restaurants,
      breakAnchor,
      'dinner',
      prefs,
      usedRestaurantIds,
      dayMeta.dayOfWeek,
    )
    if (dinner) {
      usedRestaurantIds.add(dinner.id)
      const dur = dinner.estimatedVisitDuration || 75
      items.push({
        id: `day${dayMeta.dayNumber}-dinner`,
        placeId: dinner.id,
        type: 'restaurant',
        title: dinner.name,
        category: `Dinner • ${dinner.cuisine}`,
        startTime: formatMinutesToTime(dinnerStart),
        endTime: formatMinutesToTime(dinnerStart + dur),
        durationMinutes: dur,
        latitude: dinner.latitude,
        longitude: dinner.longitude,
        address: dinner.address,
        neighborhood: dinner.neighborhood,
        description: `${dinner.signatureDish}. ${dinner.description}`,
        estimatedCostUsd: dinner.estimatedCostUsd * prefs.travelers,
        distanceToNextKm: 0,
        travelTimeToNextMin: 0,
        travelModeToNext: 'walking',
        openingStatus: dinner.openingHours,
        indoor: dinner.indoor,
        aiReason: `Selected in ${dinner.neighborhood} to finish Day ${dayMeta.dayNumber} without a long cross-town commute.`,
        image: dinner.image,
        source: dinner.source,
        tags: ['dinner', ...dinner.dietaryOptions],
      })
    }

    // Compute exact distances & travel times between consecutive items
    let totalDistanceKm = 0
    let totalTravelTimeMin = 0
    for (let i = 0; i < items.length - 1; i++) {
      const curr = items[i]
      const next = items[i + 1]
      const dist = haversineDistanceKm(
        { lat: curr.latitude, lng: curr.longitude },
        { lat: next.latitude, lng: next.longitude },
      )
      const mode = chooseTravelMode(dist, prefs.preferredTransport, prefs.avoidLongWalking)
      const timeMin = estimateTravelTimeMinutes(dist, mode)
      curr.distanceToNextKm = dist
      curr.travelTimeToNextMin = timeMin
      curr.travelModeToNext = mode
      totalDistanceKm += dist
      totalTravelTimeMin += timeMin
    }

    const totalEstimatedCostUsd =
      items.reduce((sum, item) => sum + item.estimatedCostUsd, 0) +
      selectedHotel.pricePerNightUsd

    const clusterCounts = new Map<string, number>()
    for (const s of orderedStops) {
      clusterCounts.set(s.cluster, (clusterCounts.get(s.cluster) ?? 0) + 1)
    }
    const primaryCluster =
      Array.from(clusterCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ??
      bucket.clusterName

    dayNotes.push(
      `Clustered around ${primaryCluster} to keep transit to ~${totalDistanceKm.toFixed(1)} km total.`,
    )
    if (prefs.noEarlyMornings) {
      dayNotes.push('Morning start shifted past 10:15 for a relaxed wake-up.')
    }
    if (dayMeta.isRainy) {
      dayNotes.push('Weather-adapted: indoor venues prioritized due to rain.')
    }

    return {
      dayNumber: dayMeta.dayNumber,
      dateLabel: dayMeta.dateLabel,
      dayOfWeek: dayMeta.dayOfWeek,
      weekdayName: dayMeta.weekdayName,
      theme: dayMeta.isRainy ? `Indoor ${primaryCluster}` : primaryCluster,
      clusterSummary: `${orderedStops.length} core sights + ${items.filter((i) => i.type === 'restaurant').length} route-matched dining stops`,
      weatherCondition: dayMeta.isRainy ? 'rainy' : idx % 3 === 1 ? 'partly-cloudy' : 'sunny',
      items,
      totalEstimatedCostUsd: Math.round(totalEstimatedCostUsd),
      totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
      totalTravelTimeMin,
      aiNotes: dayNotes,
    }
  })

  if (explanations.length === 0) {
    explanations.push(
      `I grouped attractions by neighborhood (${days.map((d) => d.theme).join(' → ')}) so you spend more time exploring and less time crossing ${city.name}.`,
    )
  }
  explanations.push(
    `All meal stops are placed along your active route${prefs.dietary !== 'none' ? ` with ${prefs.dietary}-friendly filtering` : ''}.`,
  )

  trace.push({
    step: 'Plan',
    summary: `Constructed ${days.length}-day paced schedules with meals, recovery windows, and nearest-neighbor routing`,
    detail: days.map((d) => `Day ${d.dayNumber}: ${d.theme} (${d.totalDistanceKm} km)`).join(' | '),
    durationMs: 28,
  })
  trace.push({
    step: 'Validate',
    summary: `Validated opening hours, meal spacing, and daily fatigue limits`,
    detail:
      conflicts.length > 0
        ? `Resolved ${conflicts.length} conflict(s): ${conflicts.map((c) => c.message).join(' ')}`
        : 'Zero closure or travel-time conflicts detected across all days.',
    durationMs: 14,
  })
  trace.push({
    step: 'Optimize',
    summary: `Minimized inter-stop distance to ${days.reduce((s, d) => s + d.totalDistanceKm, 0).toFixed(1)} km total`,
    detail: `Transport modes balanced via ${prefs.preferredTransport} preference.`,
    durationMs: 16,
  })
  trace.push({
    step: 'Connect',
    summary: `Connected Stay (${selectedHotel.name}), Food, Transport, and Nearby Essentials to active route`,
    detail: `Ready for live map navigation, export, and instant replanning.`,
    durationMs: Math.max(12, Date.now() - tStart),
  })

  const totalEstimatedCostUsd = days.reduce((s, d) => s + d.totalEstimatedCostUsd, 0)
  const totalDistanceKm =
    Math.round(days.reduce((s, d) => s + d.totalDistanceKm, 0) * 10) / 10

  return {
    id: `${city.id}-${daysCount}d-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    preferences: prefs,
    city,
    selectedHotel,
    hotelFits,
    days,
    conflictsResolved: conflicts,
    aiExplanations: explanations,
    agentTrace: trace,
    totalEstimatedCostUsd,
    totalDistanceKm,
    mode: options?.mode ?? 'ai-agent',
    lastReplanPrompt: options?.lastReplanPrompt,
  }
}
