import type {
  BookingCartItem,
  City,
  FlightCabin,
  FlightOption,
  HomeLocation,
  Itinerary,
} from '../types/trip'
import { haversineDistanceKm } from './geo'

const AIRPORT_CODES: Record<string, string> = {
  Visakhapatnam: 'VTZ',
  Hyderabad: 'HYD',
  Bengaluru: 'BLR',
  Mumbai: 'BOM',
  'New Delhi': 'DEL',
  Delhi: 'DEL',
  Rome: 'FCO',
  Paris: 'CDG',
  Tokyo: 'HND',
  Kyoto: 'KIX',
  Osaka: 'KIX',
  Hiroshima: 'HIJ',
  Nara: 'ITM',
  Sapporo: 'CTS',
  Fukuoka: 'FUK',
  Dubai: 'DXB',
  London: 'LHR',
  'New York': 'JFK',
  Singapore: 'SIN',
  Bangkok: 'BKK',
  Florence: 'FLR',
  Milan: 'MXP',
  Venice: 'VCE',
  Naples: 'NAP',
  Nice: 'NCE',
}

const CARRIER_BY_REGION: Record<string, Array<{ carrier: string; code: string }>> = {
  Japan: [
    { carrier: 'All Nippon Airways (ANA)', code: 'NH' },
    { carrier: 'Japan Airlines', code: 'JL' },
    { carrier: 'Singapore Airlines', code: 'SQ' },
  ],
  Italy: [
    { carrier: 'ITA Airways', code: 'AZ' },
    { carrier: 'Lufthansa', code: 'LH' },
    { carrier: 'Emirates', code: 'EK' },
  ],
  France: [
    { carrier: 'Air France', code: 'AF' },
    { carrier: 'Qatar Airways', code: 'QR' },
    { carrier: 'British Airways', code: 'BA' },
  ],
  India: [
    { carrier: 'Air India', code: 'AI' },
    { carrier: 'IndiGo', code: '6E' },
    { carrier: 'Vistara / Air India', code: 'UK' },
  ],
  default: [
    { carrier: 'Emirates', code: 'EK' },
    { carrier: 'Singapore Airlines', code: 'SQ' },
    { carrier: 'Lufthansa', code: 'LH' },
  ],
}

export function resolveAirportCode(cityName: string, explicitCode?: string): string {
  if (AIRPORT_CODES[cityName]) return AIRPORT_CODES[cityName]
  if (explicitCode) return explicitCode
  return cityName.slice(0, 3).toUpperCase()
}

export function searchFlightsBetween(params: {
  fromCity: string
  fromCode?: string
  fromCoords?: { lat: number; lng: number }
  toCity: City
  cabin: FlightCabin
  maxStops?: 0 | 1 | 'any'
}): FlightOption[] {
  const fromCode = resolveAirportCode(params.fromCity, params.fromCode)
  const toCode = resolveAirportCode(params.toCity.name, params.toCity.airportCode)
  const distKm = params.fromCoords
    ? Math.max(
        350,
        haversineDistanceKm(params.fromCoords, {
          lat: params.toCity.latitude,
          lng: params.toCity.longitude,
        }),
      )
    : 3200

  const baseDurationHr = Math.max(1.2, distKm / 780 + 0.7)
  const baseFare =
    distKm < 700
      ? 95
      : distKm < 2200
        ? 210
        : distKm < 5500
          ? 440
          : 710

  const cabinMultiplier =
    params.cabin === 'Business' ? 2.45 : params.cabin === 'Premium Economy' ? 1.52 : 1

  const pool =
    CARRIER_BY_REGION[params.toCity.countryName] ?? CARRIER_BY_REGION.default

  const schedules = [
    { dep: '07:20', stops: 0 as const, factor: 1.12, refundable: true, bag: '25 kg checked + 7 kg cabin' },
    { dep: '13:45', stops: (distKm > 4200 ? 1 : 0) as 0 | 1, factor: 0.94, refundable: false, bag: '20 kg checked + 7 kg cabin' },
    { dep: '21:10', stops: 1 as const, factor: 0.86, refundable: false, bag: '20 kg checked + 7 kg cabin' },
  ]

  const options: FlightOption[] = schedules.map((sch, idx) => {
    const carrierInfo = pool[idx % pool.length]
    const totalHours = baseDurationHr + (sch.stops === 1 ? 1.85 : 0)
    const hrs = Math.floor(totalHours)
    const mins = Math.round((totalHours - hrs) * 60)
    const depParts = sch.dep.split(':').map(Number)
    const arrTotalMins = depParts[0] * 60 + depParts[1] + Math.round(totalHours * 60)
    const arrHr = Math.floor((arrTotalMins / 60) % 24)
    const arrMin = arrTotalMins % 60
    const nextDayTag = arrTotalMins >= 1440 ? ' +1d' : ''

    return {
      id: `flt-${fromCode}-${toCode}-${params.cabin.replace(/\s+/g, '')}-${idx}`,
      carrier: carrierInfo.carrier,
      carrierCode: carrierInfo.code,
      flightNumber: `${carrierInfo.code}-${204 + idx * 117}`,
      fromCity: params.fromCity,
      fromCode,
      toCity: params.toCity.name,
      toCode,
      departureTime: sch.dep,
      arrivalTime: `${String(arrHr).padStart(2, '0')}:${String(arrMin).padStart(2, '0')}${nextDayTag}`,
      durationLabel: `${hrs}h ${String(mins).padStart(2, '0')}m`,
      stops: sch.stops,
      cabin: params.cabin,
      priceUsdPerTraveler: Math.round(baseFare * cabinMultiplier * sch.factor),
      baggageIncluded: params.cabin === 'Business' ? '40 kg checked + Priority' : sch.bag,
      refundable: sch.refundable || params.cabin === 'Business',
      sourceTag: 'Estimated baseline',
    }
  })

  if (typeof params.maxStops === 'number') {
    const limit = params.maxStops
    const filtered = options.filter((o) => o.stops <= limit)
    return filtered.length > 0 ? filtered : options
  }
  return options
}

export function buildTripBookingCart(
  itinerary: Itinerary,
  homeLocation: HomeLocation,
): BookingCartItem[] {
  const travelers = Math.max(1, itinerary.preferences.travelers || 1)
  const routeCities = itinerary.selectedCities?.length
    ? itinerary.selectedCities
    : [itinerary.city]
  const firstCity = routeCities[0]
  const cabin: FlightCabin =
    itinerary.preferences.budget === 'luxury'
      ? 'Business'
      : itinerary.preferences.budget === 'premium'
        ? 'Premium Economy'
        : 'Economy'

  const inboundFlights = searchFlightsBetween({
    fromCity: homeLocation.city,
    fromCoords: { lat: homeLocation.latitude, lng: homeLocation.longitude },
    toCity: firstCity,
    cabin,
  })
  const bestInbound = inboundFlights[0]

  const items: BookingCartItem[] = [
    {
      id: `bk-flight-outbound-${bestInbound.id}`,
      category: 'flight',
      title: `${bestInbound.fromCode} → ${bestInbound.toCode} • ${bestInbound.carrier} (${bestInbound.flightNumber})`,
      subtitle: `${cabin} • ${bestInbound.departureTime} → ${bestInbound.arrivalTime} (${bestInbound.durationLabel}) • ${bestInbound.baggageIncluded}`,
      dateOrSlot: itinerary.preferences.arrivalDate || 'Departure Day',
      cityName: `${bestInbound.fromCity} to ${bestInbound.toCity}`,
      quantity: travelers,
      unitPriceUsd: bestInbound.priceUsdPerTraveler,
      totalUsd: bestInbound.priceUsdPerTraveler * travelers,
      selected: true,
      sourceTag: 'Estimated baseline',
      badge: bestInbound.stops === 0 ? 'Non-stop' : '1 Stop',
    },
    {
      id: `bk-stay-${itinerary.selectedHotel.id}`,
      category: 'stay',
      title: `${itinerary.selectedHotel.name} (${itinerary.days.length} Nights)`,
      subtitle: `${itinerary.selectedHotel.neighborhood} • Standard/Central Room • Free Cancellation Eligible`,
      dateOrSlot: `${itinerary.days.length} nights (${itinerary.preferences.arrivalDate})`,
      cityName: itinerary.city.name,
      quantity: itinerary.days.length,
      unitPriceUsd: itinerary.selectedHotel.pricePerNightUsd,
      totalUsd: itinerary.selectedHotel.pricePerNightUsd * itinerary.days.length,
      selected: true,
      sourceTag: 'Estimated baseline',
      badge: `${itinerary.selectedHotel.stars}★ Stay`,
    },
  ]

  // Airport express transfer + multi-city rail passes
  items.push({
    id: `bk-transport-airport-${firstCity.id}`,
    category: 'transport',
    title: `Airport Express Transfer (${resolveAirportCode(firstCity.name, firstCity.airportCode)} ↔ Center)`,
    subtitle: `High-frequency express rail into ${firstCity.name} central station`,
    dateOrSlot: itinerary.preferences.arrivalDate || 'Arrival Day',
    cityName: firstCity.name,
    quantity: travelers,
    unitPriceUsd: 16,
    totalUsd: 16 * travelers,
    selected: true,
    sourceTag: 'Estimated baseline',
    badge: 'Express Rail',
  })

  if (itinerary.citySegments && itinerary.citySegments.length > 1) {
    itinerary.citySegments.slice(1).forEach((seg, idx) => {
      const unit = Math.max(24, seg.estimatedTransitCostUsd)
      items.push({
        id: `bk-transport-seg-${seg.cityId}-${idx}`,
        category: 'transport',
        title: `${seg.arrivalFrom} → ${seg.cityName} (${seg.transitMode})`,
        subtitle: `Reserved seat pass • Approx ${seg.estimatedTransitHours} hrs inter-city leg`,
        dateOrSlot: `Segment ${idx + 2}`,
        cityName: seg.cityName,
        quantity: travelers,
        unitPriceUsd: unit,
        totalUsd: unit * travelers,
        selected: true,
        sourceTag: 'Estimated baseline',
        badge: 'Multi-City Leg',
      })
    })
  }

  // Paid timed attraction passes from active itinerary
  const seenAttr = new Set<string>()
  for (const day of itinerary.days) {
    for (const stop of day.items) {
      if (stop.type === 'attraction' && stop.estimatedCostUsd > 0 && !seenAttr.has(stop.placeId)) {
        seenAttr.add(stop.placeId)
        items.push({
          id: `bk-ticket-${stop.placeId}`,
          category: 'activity',
          title: `${stop.title} — Timed Entry Pass`,
          subtitle: `Scheduled Day ${day.dayNumber} • ${stop.startTime}–${stop.endTime} • ${stop.neighborhood}`,
          dateOrSlot: `Day ${day.dayNumber} (${stop.startTime})`,
          cityName: stop.neighborhood,
          quantity: travelers,
          unitPriceUsd: stop.estimatedCostUsd,
          totalUsd: stop.estimatedCostUsd * travelers,
          selected: seenAttr.size <= 4,
          sourceTag: stop.source,
          badge: 'Timed Ticket',
        })
      }
      if (seenAttr.size >= 6) break
    }
  }

  return items
}
