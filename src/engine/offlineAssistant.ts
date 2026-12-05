import { haversineDistanceKm } from './geo'
import type { OfflineTripBundle } from '../types/trip'

export interface OfflineAssistantAnswer {
  reply: string
  usedOfflineBundle: boolean
  requiresInternet: boolean
}

const LIVE_INTERNET_ONLY_PATTERNS =
  /\b(weather right now|live weather|forecast today|flight prices|book flight|search flights|convert \d|live rate|told me about|tell me about (?!my|this)|compare .* vs .*)\b/i

export function answerOfflineAssistantQuestion(
  prompt: string,
  bundle: OfflineTripBundle | null,
): OfflineAssistantAnswer {
  const clean = prompt.trim()
  const lower = clean.toLowerCase()

  if (!bundle) {
    return {
      usedOfflineBundle: false,
      requiresInternet: true,
      reply:
        'Offline Mode Active — No trip has been downloaded for offline access on this device yet.\n\nGo to your Trip Dashboard or TripMind Offline Manager while online and click "Download Trip for Offline Use" first.',
    }
  }

  const trip = bundle.trip
  const hotel = trip.selectedHotel
  const days = trip.days || []

  // Check if user asks something strictly requiring live internet
  if (
    LIVE_INTERNET_ONLY_PATTERNS.test(lower) &&
    !/\b(hotel|next|activity|activities|tomorrow|hidden gem|saved|booking|voucher|emergency|address|day\s*\d+)\b/i.test(
      lower,
    )
  ) {
    return {
      usedOfflineBundle: true,
      requiresInternet: true,
      reply:
        `Offline Mode Active (Cached Trip: ${bundle.title} • Synced ${new Date(bundle.lastSyncedAt).toLocaleString()}).\n\n` +
        `This question ("${clean}") requires a live internet connection for real-time cloud AI, live exchange rates, flight inventory, or up-to-the-minute weather.\n\n` +
        `Offline questions I can answer immediately from your downloaded trip:\n` +
        `• "Where is my hotel?" / "What is the address of my hotel?"\n` +
        `• "What is my next destination / activity?"\n` +
        `• "What activities are planned tomorrow?"\n` +
        `• "Show my saved hidden gems" / "Emergency numbers" / "My bookings"`,
    }
  }

  // 1. Hotel & Address questions
  if (/\b(hotel|stay|accommodation|address|check[- ]?in|sleep)\b/.test(lower)) {
    return {
      usedOfflineBundle: true,
      requiresInternet: false,
      reply:
        `[Offline Trip Record] Your Selected Stay:\n` +
        `• Name: ${hotel.name} (${hotel.stars}★)\n` +
        `• Address: ${bundle.emergencyProfile.hotelAddress || hotel.address}\n` +
        `• Neighborhood: ${hotel.neighborhood}\n` +
        `• Coordinates: ${hotel.latitude.toFixed(4)}, ${hotel.longitude.toFixed(4)}\n` +
        `• Last verified offline: ${new Date(bundle.lastVerifiedAt).toLocaleString()}`,
    }
  }

  // 2. Saved Hidden Gems & Places
  if (/\b(hidden gem|hidden gems|gem|gems|saved|favorite|favorites|places)\b/.test(lower)) {
    const savedGems = bundle.savedPlaces.filter((p) => p.kind === 'hidden-gem')
    const list =
      savedGems.length > 0
        ? savedGems
        : bundle.hiddenGems.slice(0, 5).map((g) => ({
            id: g.id,
            name: g.name,
            address: g.address,
            cityName: g.nearestCityName,
            latitude: g.latitude,
            longitude: g.longitude,
            notes: g.aiRecommendationReason,
          }))

    if (list.length === 0) {
      return {
        usedOfflineBundle: true,
        requiresInternet: false,
        reply: `You currently have no saved hidden gems in your downloaded bundle "${bundle.title}".`,
      }
    }

    const formatted = list
      .slice(0, 6)
      .map((item) => {
        const km = haversineDistanceKm(
          { lat: hotel.latitude, lng: hotel.longitude },
          { lat: item.latitude, lng: item.longitude },
        )
        return `• ${item.name} (${item.cityName}) — ${km.toFixed(1)} km from hotel\n  Address: ${item.address}`
      })
      .join('\n')

    return {
      usedOfflineBundle: true,
      requiresInternet: false,
      reply: `[Offline Saved Hidden Gems • ${bundle.title}]\n${formatted}`,
    }
  }

  // 3. Tomorrow / Next Day / Specific Day activities
  const dayMatch = lower.match(/\bday\s*(\d+)\b/)
  if (/\b(tomorrow|next day)\b/.test(lower) || dayMatch) {
    const targetDayNum = dayMatch
      ? Math.max(1, Math.min(days.length, Number(dayMatch[1])))
      : Math.min(2, days.length)
    const day = days.find((d) => d.dayNumber === targetDayNum) ?? days[0]
    if (!day) {
      return {
        usedOfflineBundle: true,
        requiresInternet: false,
        reply: 'No downloaded itinerary days found in this offline trip bundle.',
      }
    }
    const itemsText = day.items
      .map((it) => `• ${it.startTime}–${it.endTime}: ${it.title} (${it.address})`)
      .join('\n')
    const userNote = bundle.userNotesByDay?.[day.dayNumber]
    return {
      usedOfflineBundle: true,
      requiresInternet: false,
      reply:
        `[Offline Itinerary — Day ${day.dayNumber}: ${day.theme} (${day.weekdayName})]\n` +
        `${itemsText}` +
        (userNote ? `\n\nYour Offline Note: ${userNote}` : ''),
    }
  }

  // 4. Next destination / Next activity
  if (/\b(next destination|next stop|next activity|what['’]?s next|today)\b/.test(lower)) {
    const firstDay = days[0]
    const firstStop = firstDay?.items[0]
    const secondCity = (trip.selectedCities ?? [trip.city])[1]
    if (lower.includes('destination') && secondCity) {
      return {
        usedOfflineBundle: true,
        requiresInternet: false,
        reply:
          `[Offline Route Overview] Your trip covers ${bundle.routeSummary}.\n` +
          `Next inter-city destination after ${trip.city.name}: ${secondCity.name}, ${secondCity.countryName} (coordinates ${secondCity.latitude.toFixed(3)}, ${secondCity.longitude.toFixed(3)}).`,
      }
    }
    if (firstStop) {
      const km = haversineDistanceKm(
        { lat: hotel.latitude, lng: hotel.longitude },
        { lat: firstStop.latitude, lng: firstStop.longitude },
      )
      return {
        usedOfflineBundle: true,
        requiresInternet: false,
        reply:
          `[Offline Next Planned Activity — Day 1]\n` +
          `• ${firstStop.title} at ${firstStop.startTime}–${firstStop.endTime}\n` +
          `• Address: ${firstStop.address}\n` +
          `• Distance from hotel: ${km.toFixed(1)} km (${firstStop.travelModeToNext})\n` +
          `• Notes: ${firstStop.aiReason}`,
      }
    }
  }

  // 5. Bookings / Vouchers / Documents
  if (/\b(booking|bookings|voucher|pnr|ticket|confirmation|flight)\b/.test(lower)) {
    if (bundle.bookingRecords.length > 0) {
      const latest = bundle.bookingRecords[0]
      const list = latest.vouchers
        .map((v) => `• ${v.title} — PNR ${v.pnr} | Status: ${v.status}`)
        .join('\n')
      return {
        usedOfflineBundle: true,
        requiresInternet: false,
        reply:
          `[Offline Booking Confirmations • Verified ${new Date(bundle.lastVerifiedAt).toLocaleString()}]\n` +
          `Ref: ${latest.bookingRef} (${latest.status})\n${list}`,
      }
    }
    const pendingCount = bundle.pendingCartItems.filter((i) => i.selected).length
    return {
      usedOfflineBundle: true,
      requiresInternet: false,
      reply:
        `[Offline Booking Status] No confirmed bookings are attached to this downloaded bundle yet` +
        (pendingCount > 0
          ? ` (${pendingCount} draft unconfirmed item(s) remain in your cart and are NOT marked confirmed).`
          : '.'),
    }
  }

  // 6. Emergency / Embassy / Local Phrases
  if (/\b(emergency|police|ambulance|hospital|embassy|sos|phrase|language)\b/.test(lower)) {
    const ep = bundle.emergencyProfile
    return {
      usedOfflineBundle: true,
      requiresInternet: false,
      reply:
        `[Offline Emergency Info — ${ep.countryName}]\n` +
        `• Verified Emergency Dispatch: ${ep.verifiedEmergencyNumber} (${ep.verifiedNumberSource})\n` +
        `• Embassy Guidance: ${ep.embassyGuidance}\n` +
        `• Hotel Base: ${ep.hotelName}, ${ep.hotelAddress}\n` +
        (ep.userContacts.length > 0
          ? `• Your Saved ICE Contacts: ${ep.userContacts.map((c) => `${c.name} (${c.phone})`).join(', ')}`
          : `• Tip: Save personal emergency contacts & insurance details inside My Offline Trip → Emergency.`),
    }
  }

  // Default honest offline summary
  return {
    usedOfflineBundle: true,
    requiresInternet: false,
    reply:
      `[Offline Assistant • Local Data Only — Live cloud AI unavailable without internet]\n` +
      `Downloaded Trip: ${bundle.title} (${bundle.routeSummary})\n` +
      `• Days cached: ${days.length} | Stay: ${hotel.name}\n` +
      `• Saved places: ${bundle.savedPlaces.length} | Hidden gems: ${bundle.hiddenGems.length}\n` +
      `• Last synchronized: ${new Date(bundle.lastSyncedAt).toLocaleString()}\n\n` +
      `Ask me offline: "Where is my hotel?", "What activities are planned tomorrow?", "What is my next activity?", "Show my saved hidden gems", or "Emergency numbers".`,
  }
}
