import { getDestinationDataset } from '../data'
import { CITIES, CITY_BY_ID } from '../data/countries'
import {
  COUNTRY_DISCOVERY_PROFILES,
  discoveryCityToCity,
  getAllDiscoveryCities,
  getCountryProfile,
  getDiscoveryCitiesForCountry,
} from '../data/worldCatalog'
import {
  CURRENCY_CATALOG,
  convertUsdToCurrency,
  formatCurrencyAmount,
  formatDualPrice,
  getCurrencyByCode,
  getCurrencyForCountry,
} from '../services/currencyService'
import type {
  AgentTraceStep,
  BookingCartItem,
  City,
  Itinerary,
  ItineraryItem,
  TravelerPreferences,
} from '../types/trip'
import { searchFlightsBetween } from './bookingEngine'
import { CURATED_HIDDEN_GEMS } from '../data/hiddenGemsData'
import { HIDDEN_GEM_CATEGORY_META, rankHiddenGemsForTraveler } from './hiddenGemsEngine'
import {
  chooseTravelMode,
  estimateTravelTimeMinutes,
  haversineDistanceKm,
} from './geo'
import { buildOptimizedItinerary } from './itineraryPlanner'
import { buildMultiCityItinerary } from './multiCityPlanner'

export interface CompanionContext {
  homeLocationLabel?: string
  homeCoords?: { lat: number; lng: number }
  homeCurrencyCode?: string
  localCurrencyCode?: string
  fxRates?: Record<string, number>
  bookingCart?: BookingCartItem[]
  confirmedBookingsCount?: number
  recentMessages?: Array<{ role: 'user' | 'assistant'; content: string }>
}

export interface ReplanOutcome {
  itinerary: Itinerary
  replyMessage: string
  changesSummary: string[]
  needsLiveLookup?: boolean
  lookupTopic?: string
}

function clampDays(n: number): number {
  return Math.max(1, Math.min(30, n))
}

function formatPrice(
  usd: number,
  countryName: string,
  ctx?: CompanionContext,
): string {
  const localCode =
    ctx?.localCurrencyCode && ctx.localCurrencyCode !== 'USD'
      ? getCurrencyForCountry(countryName).code || ctx.localCurrencyCode
      : getCurrencyForCountry(countryName).code
  const homeCode = ctx?.homeCurrencyCode || 'USD'
  return formatDualPrice({
    usdAmount: usd,
    localCurrencyCode: localCode,
    homeCurrencyCode: homeCode,
    rates: ctx?.fxRates,
  }).inlineText
}

function resolveAllMentionedCities(text: string): City[] {
  const lower = text.toLowerCase()
  const found: City[] = []
  const seen = new Set<string>()

  // 1. Direct city catalog matches
  for (const city of CITIES) {
    if (new RegExp(`\\b${city.name.toLowerCase()}\\b`).test(lower)) {
      if (!seen.has(city.id)) {
        seen.add(city.id)
        found.push(city)
      }
    }
  }

  // 2. Discovery cities (Osaka, Hiroshima, Nara, Sapporo, Fukuoka, Jaipur, Goa, Zurich, etc.)
  for (const dc of getAllDiscoveryCities()) {
    if (seen.has(dc.cityId) || seen.has(dc.id)) continue
    if (new RegExp(`\\b${dc.name.toLowerCase()}\\b`).test(lower)) {
      const resolved = CITY_BY_ID[dc.cityId] ?? discoveryCityToCity(dc)
      if (!seen.has(resolved.id)) {
        seen.add(resolved.id)
        found.push(resolved)
      }
    }
  }

  // 3. Country-to-primary-city mapping when user mentions a country (Japan -> Tokyo, Italy -> Rome...)
  for (const profile of Object.values(COUNTRY_DISCOVERY_PROFILES)) {
    const aliases = [profile.name.toLowerCase(), profile.id.toLowerCase()]
    if (profile.id === 'uk') aliases.push('united kingdom', 'england', 'britain')
    if (profile.id === 'usa') aliases.push('united states', 'america')
    if (profile.id === 'uae') aliases.push('united arab emirates')

    if (aliases.some((a) => new RegExp(`\\b${a}\\b`).test(lower))) {
      const countryCities = getDiscoveryCitiesForCountry(profile.name)
      const top = countryCities[0]
      if (top) {
        const resolved = CITY_BY_ID[top.cityId] ?? discoveryCityToCity(top)
        if (!seen.has(resolved.id)) {
          seen.add(resolved.id)
          found.push(resolved)
        }
      }
    }
  }

  return found
}

function resolveCityFromConversation(
  prompt: string,
  current: Itinerary,
  ctx?: CompanionContext,
): { cities: City[]; explicitInPrompt: boolean } {
  const direct = resolveAllMentionedCities(prompt)
  if (direct.length > 0) {
    return { cities: direct, explicitInPrompt: true }
  }

  // Resolve pronoun references ("there", "that city", "what about food there?") from prior user queries first
  const refersBack = /\b(there|that place|that city|that country|same place|it)\b/i.test(prompt)
  if (refersBack && ctx?.recentMessages?.length) {
    const userFirst = [
      ...ctx.recentMessages.filter((m) => m.role === 'user').reverse(),
      ...ctx.recentMessages.filter((m) => m.role !== 'user').reverse(),
    ]
    for (const msg of userFirst) {
      const prev = resolveAllMentionedCities(msg.content)
      if (prev.length > 0) {
        return { cities: [prev[0]], explicitInPrompt: true }
      }
    }
  }

  return { cities: [current.city], explicitInPrompt: false }
}

function tryConvertCurrencyPrompt(prompt: string, ctx?: CompanionContext): string | null {
  const lower = prompt.toLowerCase()
  const match =
    lower.match(
      /(\d+(?:[.,]\d+)?)\s*(usd|inr|jpy|eur|gbp|aed|sgd|thb|chf|aud|cad|krw|cny|myr|idr|vnd|\$|₹|¥|€|£)\s*(?:to|in|into|->|=)\s*(usd|inr|jpy|eur|gbp|aed|sgd|thb|chf|aud|cad|krw|cny|myr|idr|vnd|\$|₹|¥|€|£)/i,
    ) ||
    lower.match(
      /(\$|₹|¥|€|£)\s*(\d+(?:[.,]\d+)?)\s*(?:to|in|into|->|=)\s*(usd|inr|jpy|eur|gbp|aed|sgd|thb|chf|aud|cad|krw|cny|myr|idr|vnd)/i,
    )
  if (!match) return null

  const symToCode: Record<string, string> = {
    $: 'USD',
    '₹': 'INR',
    '¥': 'JPY',
    '€': 'EUR',
    '£': 'GBP',
  }

  let amountStr = match[1]
  let fromRaw = match[2]
  let toRaw = match[3]
  if (symToCode[match[1]]) {
    fromRaw = match[1]
    amountStr = match[2]
  }

  const amount = Number(amountStr.replace(/,/g, ''))
  if (!Number.isFinite(amount) || amount <= 0) return null

  const fromCode = (symToCode[fromRaw] ?? fromRaw).toUpperCase()
  const toCode = (symToCode[toRaw] ?? toRaw).toUpperCase()
  const rates = ctx?.fxRates
  const fromRate = rates?.[fromCode] ?? (CURRENCY_CATALOG[fromCode] ? convertUsdToCurrency(1, fromCode) : 1)
  const usdVal = amount / Math.max(0.0001, fromRate)
  const converted = convertUsdToCurrency(usdVal, toCode, rates)

  const fromFormatted = formatCurrencyAmount(amount, getCurrencyByCode(fromCode))
  const toFormatted = formatCurrencyAmount(converted, getCurrencyByCode(toCode))
  return `FX Conversion: ${fromFormatted} (${fromCode}) ≈ ${toFormatted} (${toCode}).`
}

function buildCityBriefing(city: City, daysHint: number, ctx?: CompanionContext): string {
  const ds = getDestinationDataset(city.id)
  const profile = getCountryProfile(city.countryName)
  const dailyEst = formatPrice(city.averageDailyBudgetUsd.moderate, city.countryName, ctx)
  const multiEst = formatPrice(
    city.averageDailyBudgetUsd.moderate * daysHint,
    city.countryName,
    ctx,
  )
  const topSights = ds.attractions
    .slice(0, 4)
    .map((a) => `${a.name} (${a.neighborhood})`)
    .join(', ')
  const topFood = ds.restaurants
    .slice(0, 2)
    .map((r) => `${r.name} — ${r.signatureDish}`)
    .join('; ')
  const topHotel = ds.hotels[0]
    ? `${ds.hotels[0].name} (~${formatPrice(ds.hotels[0].pricePerNightUsd, city.countryName, ctx)}/night)`
    : 'Central boutique hotel'

  return (
    `${profile.flag} ${city.name}, ${city.countryName} — ${city.tagline}\n\n` +
    `• Highlights: ${topSights}\n` +
    `• Signature Dining: ${topFood}\n` +
    `• Best Season & Weather: ${profile.bestTimeToVisit} (${city.weatherSummary})\n` +
    `• Recommended Stay: ${topHotel}\n` +
    `• Estimated Budget: ~${dailyEst}/day (~${multiEst} for ${daysHint} days)\n` +
    `• Local Notes: Language ${ds.culture.language} • Transit: ${ds.culture.transitBasics}\n\n` +
    `Say "Plan ${daysHint} days in ${city.name}" to generate a full timed itinerary for ${city.name}.`
  )
}

function compareTwoDestinations(c1: City, c2: City, ctx?: CompanionContext): string {
  const ds1 = getDestinationDataset(c1.id)
  const ds2 = getDestinationDataset(c2.id)
  const budget1 = formatPrice(c1.averageDailyBudgetUsd.moderate, c1.countryName, ctx)
  const budget2 = formatPrice(c2.averageDailyBudgetUsd.moderate, c2.countryName, ctx)

  const winnerValue =
    c1.averageDailyBudgetUsd.moderate <= c2.averageDailyBudgetUsd.moderate ? c1.name : c2.name
  const winnerFood =
    ds1.restaurants.length >= ds2.restaurants.length ? c1.name : c2.name

  return (
    `Comparison: ${c1.name} (${c1.countryName}) vs ${c2.name} (${c2.countryName})\n\n` +
    `• ${c1.name}: ~${budget1}/day • Top sights: ${ds1.attractions.slice(0, 3).map((a) => a.name).join(', ')} • Vibe: ${c1.popularStyles.slice(0, 3).join(', ')}\n` +
    `• ${c2.name}: ~${budget2}/day • Top sights: ${ds2.attractions.slice(0, 3).map((a) => a.name).join(', ')} • Vibe: ${c2.popularStyles.slice(0, 3).join(', ')}\n\n` +
    `Verdict:\n` +
    `• Best Daily Value: ${winnerValue}\n` +
    `• Iconic Food Trail: ${winnerFood} (${ds1.restaurants[0]?.signatureDish} vs ${ds2.restaurants[0]?.signatureDish})\n` +
    `• Tip: ${c1.countryName === c2.countryName ? `Both sit in ${c1.countryName} — you can easily combine both on one multi-city itinerary.` : `Pick ${c1.name} for ${c1.popularStyles[0]}, or ${c2.name} for ${c2.popularStyles[0]}.`}`
  )
}

function formatDaySummary(itinerary: Itinerary, dayNum: number, ctx?: CompanionContext): string {
  const day =
    itinerary.days.find((d) => d.dayNumber === dayNum) ??
    itinerary.days[dayNum - 1] ??
    itinerary.days[0]
  if (!day) return `No scheduled items found for Day ${dayNum}.`

  const lines = day.items.map(
    (item, idx) =>
      `${idx + 1}. ${item.startTime}–${item.endTime} • ${item.title} (${item.neighborhood || itinerary.city.name}) — ${
        item.estimatedCostUsd === 0
          ? 'Free'
          : formatPrice(item.estimatedCostUsd, itinerary.city.countryName, ctx)
      }`,
  )
  return (
    `Day ${day.dayNumber} (${day.theme}, ${day.weekdayName}):\n` +
    `${lines.join('\n')}\n` +
    `Estimated distance: ~${day.totalDistanceKm} km • Day est.: ${formatPrice(day.totalEstimatedCostUsd, itinerary.city.countryName, ctx)}`
  )
}

export function applyNaturalLanguageReplan(
  current: Itinerary,
  userPrompt: string,
  context?: CompanionContext,
): ReplanOutcome {
  const prompt = userPrompt.trim()
  const lower = prompt.toLowerCase()

  // Immediate Currency Conversion Calculation
  const fxAnswer = tryConvertCurrencyPrompt(prompt, context)
  if (fxAnswer) {
    return {
      itinerary: current,
      replyMessage: fxAnswer,
      changesSummary: [],
    }
  }

  const routeCities = current.selectedCities?.length ? current.selectedCities : [current.city]
  const routeNames = routeCities.map((c) => c.name).join(' → ')
  const { cities: mentionedCities, explicitInPrompt } = resolveCityFromConversation(
    prompt,
    current,
    context,
  )
  const targetCity = mentionedCities[0] ?? current.city
  const isExternalToActiveTrip =
    explicitInPrompt && !routeCities.some((rc) => rc.id === targetCity.id)

  // Check if user asks to PLAN / SWITCH to another destination explicitly
  const asksNewDestinationPlan =
    explicitInPrompt &&
    /\b(plan|create|build|make|generate|switch destination|go to)\b/.test(lower) &&
    (isExternalToActiveTrip || /\bplan\b/.test(lower))

  if (asksNewDestinationPlan && mentionedCities.length > 0) {
    const dayMatch = lower.match(/\b(\d+)\s*days?\b/)
    const requestedDays = dayMatch ? clampDays(Number(dayMatch[1])) : Math.max(3, mentionedCities.length * 2)
    const nextPrefs: TravelerPreferences = {
      ...current.preferences,
      cityId: mentionedCities[0].id,
      cityIds: mentionedCities.map((c) => c.id),
      days: requestedDays,
      selectedHotelId: undefined,
      rainyDays: [],
    }
    const built = buildMultiCityItinerary(nextPrefs, context?.homeCoords)
    built.lastReplanPrompt = prompt
    const names = (built.selectedCities ?? [built.city]).map((c) => c.name).join(' → ')
    const dayLines = built.days
      .slice(0, 4)
      .map(
        (d) =>
          `• Day ${d.dayNumber}: ${d.theme} (${d.items
            .filter((i) => i.type === 'attraction')
            .slice(0, 2)
            .map((i) => i.title)
            .join(', ')})`,
      )
      .join('\n')

    return {
      itinerary: built,
      changesSummary: [`Generated ${requestedDays}-day ${names} itinerary`],
      replyMessage:
        `Created your ${requestedDays}-day ${names} itinerary! Base stay: ${built.selectedHotel.name}.\n\n` +
        `${dayLines}\n\n` +
        `Estimated total: ${formatPrice(built.budgetBreakdown?.total ?? built.totalEstimatedCostUsd, built.city.countryName, context)}. Open "Dashboard" in the header to view full maps & daily stops.`,
    }
  }

  // Check Comparison Intent ("Compare Tokyo vs Kyoto", "Rome or Paris?")
  if (
    mentionedCities.length >= 2 &&
    /\b(vs|versus|compare|comparison|or|better|difference)\b/.test(lower)
  ) {
    return {
      itinerary: current,
      replyMessage: compareTwoDestinations(mentionedCities[0], mentionedCities[1], context),
      changesSummary: [],
    }
  }

  // ---------------- EXPLICIT ITINERARY MUTATION INTENTS ----------------
  const dataset = getDestinationDataset(current.city.id)
  const nextPrefs: TravelerPreferences = {
    ...current.preferences,
    cityIds: routeCities.map((c) => c.id),
    styles: [...current.preferences.styles],
    rainyDays: current.preferences.rainyDays ? [...current.preferences.rainyDays] : [],
  }
  const changes: string[] = []

  const hasActionVerb =
    /\b(change|switch|make|update|set|adjust|replan|modify|reduce|cut|lower|shorten|extend|add|remove|skip|avoid|need|want|prefer|adapt)\b/.test(
      lower,
    ) ||
    lower.includes('one less day') ||
    lower.includes('one more day') ||
    lower.includes('spend less') ||
    lower.includes('no shopping') ||
    lower.includes('no early') ||
    lower.includes('arrived late') ||
    lower.includes('delayed flight') ||
    lower.includes('raining')

  if (!isExternalToActiveTrip) {
    // 1. Duration changes
    const explicitDayMatch = lower.match(/\b(\d+)\s*days?\b/)
    const asksHowManyDays = /\b(how many|total|which)\s+days?\b/.test(lower)
    if (lower.includes('one less day') || lower.includes('shorter')) {
      nextPrefs.days = clampDays(current.days.length - 1)
      changes.push(
        `Condensed trip from ${current.days.length} to ${nextPrefs.days} day(s) across ${routeNames}.`,
      )
    } else if (lower.includes('one more day') || lower.includes('extend')) {
      nextPrefs.days = clampDays(current.days.length + 1)
      changes.push(`Expanded trip from ${current.days.length} to ${nextPrefs.days} day(s).`)
    } else if (
      explicitDayMatch &&
      !asksHowManyDays &&
      !/\bday\s*\d+\b/.test(lower) &&
      (hasActionVerb || lower.includes('only have') || lower.includes('make it'))
    ) {
      const requested = clampDays(Number(explicitDayMatch[1]))
      if (requested !== current.days.length) {
        nextPrefs.days = requested
        changes.push(
          `Adjusted trip to ${requested} day(s), keeping top-priority sights across ${routeNames}.`,
        )
      }
    }

    // 2. Rain adaptation
    if (
      lower.includes('raining') ||
      lower.includes('rainy') ||
      /\b(adapt|switch|change|make|move)\b.*\b(rain|storm|indoor)\b/.test(lower) ||
      (/\b(rain|storm)\b/.test(lower) && !lower.includes('will it rain'))
    ) {
      const targetDayMatch = lower.match(/day\s*(\d+)/)
      const targetDay = targetDayMatch
        ? Math.min(nextPrefs.days, Math.max(1, Number(targetDayMatch[1])))
        : nextPrefs.days >= 2
          ? 2
          : 1
      if (!nextPrefs.rainyDays?.includes(targetDay)) {
        nextPrefs.rainyDays = [...(nextPrefs.rainyDays ?? []), targetDay]
      }
      changes.push(
        `Adapted Day ${targetDay} for rain: prioritized indoor museums and sheltered venues.`,
      )
    }

    // 3. No early mornings
    if (
      lower.includes('no early') ||
      lower.includes('wake up late') ||
      lower.includes('sleep in') ||
      lower.includes('later tomorrow') ||
      lower.includes('late start')
    ) {
      nextPrefs.noEarlyMornings = true
      changes.push('Moved morning starts past 10:15 and rebalanced afternoon pacing.')
    }

    // 4. Late arrival
    if (
      lower.includes('arrived late') ||
      lower.includes('late arrival') ||
      lower.includes('delayed flight')
    ) {
      nextPrefs.arrivalTime = '14:00'
      changes.push('Adjusted Day 1 start to 14:00 and streamlined Day 1 around afternoon + dinner.')
    }

    // 5. Avoid long walking
    if (
      lower.includes('avoid long walk') ||
      lower.includes('less walking') ||
      lower.includes("don't want long travel") ||
      lower.includes('do not want long travel') ||
      (hasActionVerb && (lower.includes('walk') || lower.includes('tired')))
    ) {
      nextPrefs.avoidLongWalking = true
      if (nextPrefs.preferredTransport === 'walking') {
        nextPrefs.preferredTransport = 'transit'
      }
      changes.push('Tightened geographic clustering and prioritized metro/rail to cut walking.')
    }

    // 6. Budget tier switch
    if (
      lower.includes('spend less') ||
      lower.includes('cheaper') ||
      lower.includes('lower cost') ||
      lower.includes('cut cost') ||
      /\b(switch|change|make|set|reduce)\b.*\bbudget\b/.test(lower)
    ) {
      nextPrefs.budget = 'budget'
      changes.push(
        'Switched trip tier to Budget, prioritizing free landmarks and affordable local eateries.',
      )
    }

    // 7. Remove shopping
    if (
      lower.includes('remove shopping') ||
      lower.includes('no shopping') ||
      lower.includes('skip shopping')
    ) {
      nextPrefs.excludeShopping = true
      nextPrefs.styles = nextPrefs.styles.filter((s) => s !== 'shopping')
      changes.push('Removed shopping-focused stops and replaced them with cultural highlights.')
    }

    // 8. Add more food
    if (
      lower.includes('more food') ||
      lower.includes('add food') ||
      lower.includes('food experiences') ||
      lower.includes('street food')
    ) {
      nextPrefs.extraFoodFocus = true
      if (!nextPrefs.styles.includes('food')) {
        nextPrefs.styles.push('food')
      }
      changes.push('Added curated local street-food and tasting stops along your daily routes.')
    }

    // 9. Dietary changes
    if (lower.includes('vegetarian') && (hasActionVerb || lower.includes("i'm") || lower.includes('am'))) {
      nextPrefs.dietary = 'vegetarian'
      changes.push('Updated dining recommendations to prioritize vegetarian kitchens.')
    } else if (lower.includes('vegan') && (hasActionVerb || lower.includes("i'm") || lower.includes('am'))) {
      nextPrefs.dietary = 'vegan'
      changes.push('Updated dining recommendations to prioritize vegan kitchens.')
    } else if (lower.includes('halal') && (hasActionVerb || lower.includes('need'))) {
      nextPrefs.dietary = 'halal'
      changes.push('Updated dining recommendations to prioritize certified halal options.')
    } else if (lower.includes('gluten') && (hasActionVerb || lower.includes('need'))) {
      nextPrefs.dietary = 'gluten-free'
      changes.push('Updated dining recommendations to prioritize gluten-free kitchens.')
    }

    // 10. Explicit Hotel switch
    if (
      /\b(switch|change|move|pick|use|select)\b.*\b(hotel|stay)\b/.test(lower) &&
      !lower.includes('near my hotel')
    ) {
      const matchedHotel = dataset.hotels.find(
        (h) =>
          lower.includes(h.name.toLowerCase()) ||
          lower.includes(h.neighborhood.toLowerCase()) ||
          (lower.includes('eur') && h.id.includes('eur')) ||
          (lower.includes('trastevere') && h.id.includes('trastevere')) ||
          (lower.includes('pantheon') && h.id.includes('pantheon')),
      )
      if (matchedHotel) {
        nextPrefs.selectedHotelId = matchedHotel.id
        changes.push(
          `Switched base stay to ${matchedHotel.name} (${matchedHotel.neighborhood}) and recalculated route distances.`,
        )
      } else {
        const alt = dataset.hotels.find((h) => h.id !== current.selectedHotel.id)
        if (alt) {
          nextPrefs.selectedHotelId = alt.id
          changes.push(
            `Updated hotel base to ${alt.name} (${alt.neighborhood}) and recalculated daily transit times.`,
          )
        }
      }
    }
  }

  if (changes.length > 0) {
    const isMultiCity = routeCities.length > 1
    const rebuilt = isMultiCity
      ? buildMultiCityItinerary(nextPrefs, context?.homeCoords)
      : buildOptimizedItinerary(nextPrefs, dataset, {
          mode: current.mode,
          lastReplanPrompt: prompt,
        })

    if (!isMultiCity) {
      rebuilt.selectedCities = current.selectedCities
      rebuilt.citySegments = current.citySegments
      rebuilt.budgetBreakdown = current.budgetBreakdown
      rebuilt.checklist = current.checklist
    }
    rebuilt.lastReplanPrompt = prompt

    const replanTrace: AgentTraceStep = {
      step: 'Re-plan',
      summary: `Applied live adaptation: "${prompt}"`,
      detail: changes.join(' '),
      durationMs: 24,
    }

    rebuilt.agentTrace = [...rebuilt.agentTrace, replanTrace]
    rebuilt.aiExplanations = [...changes, ...rebuilt.aiExplanations.slice(0, 2)]

    return {
      itinerary: rebuilt,
      replyMessage:
        changes.length === 1
          ? `Done! ${changes[0]}`
          : `I've updated your ${routeNames} itinerary:\n• ${changes.join('\n• ')}`,
      changesSummary: changes,
    }
  }

  // ---------------- DESTINATION-AWARE WORLD Q&A ----------------
  const targetDs = getDestinationDataset(targetCity.id)
  const scopedCities = explicitInPrompt ? mentionedCities : routeCities
  const allDatasets = scopedCities.map((c) => ({
    city: c,
    data: getDestinationDataset(c.id),
  }))

  // A. Flight queries for mentioned or active city
  if (/\b(flight|flights|fly|airline|airfare)\b/.test(lower)) {
    const originCity = context?.homeLocationLabel?.split(',')[0]?.trim() || 'Visakhapatnam'
    const options = searchFlightsBetween({
      fromCity: originCity,
      fromCoords: context?.homeCoords,
      toCity: targetCity,
      cabin: 'Economy',
    })
    const list = options
      .map(
        (f) =>
          `• ${f.carrier} (${f.flightNumber}): ${f.fromCode} ${f.departureTime} → ${f.toCode} ${f.arrivalTime} (${f.durationLabel}, ${f.stops === 0 ? 'Non-stop' : '1 Stop'}) — ~${formatPrice(f.priceUsdPerTraveler, targetCity.countryName, context)}/pax`,
      )
      .join('\n')
    return {
      itinerary: current,
      replyMessage: `Flight options from ${originCity} to ${targetCity.name} (${targetCity.airportCode}):\n${list}\n\nOpen "Book & Pay" in the header to filter by cabin class or select a flight into your trip cart.`,
      changesSummary: [],
    }
  }

  // B. Visa, tipping, language, etiquette, emergency, currency culture questions
  if (/\b(visa|entry|passport|tip|tipping|etiquette|language|currency|emergency|scam|safe|safety|culture)\b/.test(lower)) {
    const c = targetDs.culture
    const cur = getCurrencyForCountry(targetCity.countryName)
    return {
      itinerary: current,
      replyMessage:
        `${targetCity.name}, ${targetCity.countryName} Essentials & Culture:\n` +
        `• Official Currency: ${cur.name} (${cur.code} ${cur.symbol}) • Spoken Language: ${c.language}\n` +
        `• Tipping & Etiquette: ${c.tippingEtiquette} • ${c.etiquetteTips[0] ?? 'Respect local customs.'}\n` +
        `• Transit Basics: ${c.transitBasics}\n` +
        `• Visa & Entry Tip: Ensure 6+ months passport validity and check official digital arrival/e-Visa portals prior to departure.\n` +
        `• Emergency Contact: ${c.emergencyNumber} • Watch out for: ${c.visitorAlerts[0] ?? 'Keep digital copies of reservations.'}`,
      changesSummary: [],
    }
  }

  // C. User specifically asked about a different city (not active Rome/route) -> give complete smart city briefing!
  if (
    isExternalToActiveTrip &&
    !/\b(restaurant|food|eat|hotel|stay|budget|weather|hidden|gem|gems|secret|peaceful|waterfall|waterfalls|crowded|uncrowded|quiet|unique|offbeat|beach|village|trail)\b/.test(
      lower,
    )
  ) {
    const daysHint = Number(lower.match(/\b(\d+)\s*days?\b/)?.[1]) || 4
    return {
      itinerary: current,
      replyMessage: buildCityBriefing(targetCity, clampDays(daysHint), context),
      changesSummary: [],
    }
  }

  // D. Specific Day question on active trip
  const explicitDayQuery = lower.match(/\bday\s*(\d+)\b/)
  if (explicitDayQuery && !isExternalToActiveTrip) {
    const dayNum = Math.min(current.days.length, Math.max(1, Number(explicitDayQuery[1])))
    return {
      itinerary: current,
      replyMessage: formatDaySummary(current, dayNum, context),
      changesSummary: [],
    }
  }
  if ((lower.includes('tomorrow') || /\bnext day\b/.test(lower)) && !isExternalToActiveTrip) {
    const dayNum = current.days.length >= 2 ? 2 : 1
    return {
      itinerary: current,
      replyMessage: formatDaySummary(current, dayNum, context),
      changesSummary: [],
    }
  }
  if (!isExternalToActiveTrip && /\b(today|day 1|schedule|itinerary|overview)\b/.test(lower)) {
    return {
      itinerary: current,
      replyMessage:
        `Active Journey: ${routeNames} (${current.days.length} days, staying at ${current.selectedHotel.name}).\n\n` +
        formatDaySummary(current, 1, context),
      changesSummary: [],
    }
  }

  // E. Restaurants / Dining Q&A (uses mentioned city or active itinerary!)
  if (/\b(restaurant|restaurants|food|eat|dinner|lunch|breakfast|cafe|dining|cuisine|coffee|sushi|ramen|pasta|vegetarian|vegan|halal)\b/.test(lower)) {
    const nearest = allDatasets
      .flatMap(({ city, data }) =>
        data.restaurants.map((r) => ({
          city,
          r,
          distKm:
            !isExternalToActiveTrip && city.id === current.city.id
              ? haversineDistanceKm(
                  { lat: current.selectedHotel.latitude, lng: current.selectedHotel.longitude },
                  { lat: r.latitude, lng: r.longitude },
                )
              : null,
        })),
      )
      .sort((a, b) => (a.distKm ?? 999) - (b.distKm ?? 999))
      .slice(0, 4)

    const list = nearest
      .map(
        (x) =>
          `• ${x.r.name} (${x.r.cuisine}, ${x.city.name}) — ${x.r.signatureDish}${
            x.distKm !== null ? ` • ${x.distKm.toFixed(1)} km from stay` : ` • ${x.r.neighborhood}`
          } • ~${formatPrice(x.r.estimatedCostUsd, x.city.countryName, context)}/pax`,
      )
      .join('\n')

    return {
      itinerary: current,
      replyMessage: explicitInPrompt
        ? `Top culinary recommendations in ${targetCity.name}:\n${list}`
        : `Top dining picks near ${current.selectedHotel.name} & your route:\n${list}`,
      changesSummary: [],
    }
  }

  // F. Budget Q&A (supports both destination budget estimate "budget for 5 days in Tokyo" and active trip breakdown!)
  if (/\b(budget|cost|price|spend|money|save|expensive|total)\b/.test(lower)) {
    const askedDays = Number(lower.match(/\b(\d+)\s*days?\b/)?.[1])
    if (isExternalToActiveTrip || askedDays) {
      const d = clampDays(askedDays || current.days.length)
      const estLow = targetCity.averageDailyBudgetUsd.budget * d
      const estMid = targetCity.averageDailyBudgetUsd.moderate * d
      const estLux = targetCity.averageDailyBudgetUsd.luxury * d
      return {
        itinerary: current,
        replyMessage:
          `Estimated ${d}-day Trip Cost for ${targetCity.name}, ${targetCity.countryName}:\n` +
          `• Budget Tier: ~${formatPrice(estLow, targetCity.countryName, context)}\n` +
          `• Balanced / Moderate: ~${formatPrice(estMid, targetCity.countryName, context)}\n` +
          `• Luxury Tier: ~${formatPrice(estLux, targetCity.countryName, context)}\n\n` +
          `(Excluding long-haul flights; say "Plan ${d} days in ${targetCity.name}" for full flight + hotel breakdown.)`,
        changesSummary: [],
      }
    }

    const bd = current.budgetBreakdown
    const totalUsd = bd?.total ?? current.totalEstimatedCostUsd
    const targetUsd = current.preferences.totalBudgetUsd ?? totalUsd
    const dailyUsd = Math.round(totalUsd / Math.max(1, current.days.length))
    const overTarget = targetUsd > 0 && totalUsd > targetUsd
    const diffUsd = Math.abs(totalUsd - targetUsd)

    const catLines = bd
      ? `\nBreakdown:\n• Flights: ${formatPrice(bd.flights, current.city.countryName, context)}\n• Stays: ${formatPrice(bd.accommodation, current.city.countryName, context)}\n• Food & Dining: ${formatPrice(bd.food, current.city.countryName, context)}\n• Attractions & Rail: ${formatPrice(bd.attractions + bd.transportation, current.city.countryName, context)}`
      : ''

    const tip = overTarget
      ? `\n\nYou're ~${formatPrice(diffUsd, current.city.countryName, context)} above your target (${formatPrice(targetUsd, current.city.countryName, context)}). Say "Switch to budget tier" or "Spend less" if you'd like me to replan lower-cost stays & free attractions.`
      : `\n\nYou're within your target budget of ${formatPrice(targetUsd, current.city.countryName, context)}.`

    return {
      itinerary: current,
      replyMessage: `Current ${routeNames} Trip Estimate (${current.days.length} days, ${current.preferences.travelers} traveler(s)):\n• Total: ${formatPrice(totalUsd, current.city.countryName, context)} (~${formatPrice(dailyUsd, current.city.countryName, context)}/day)${catLines}${tip}`,
      changesSummary: [],
    }
  }

  // G. Weather / Best Time to Visit Q&A
  if (/\b(weather|forecast|temperature|climate|sunny|hot|cold|indoor|best time|season|month|when to visit)\b/.test(lower)) {
    const profile = getCountryProfile(targetCity.countryName)
    const indoorSpots = allDatasets
      .flatMap(({ city, data }) =>
        data.attractions.filter((a) => a.indoor).map((a) => ({ city, a })),
      )
      .slice(0, 3)
    const outdoorSpots = allDatasets
      .flatMap(({ city, data }) =>
        data.attractions.filter((a) => !a.indoor).map((a) => ({ city, a })),
      )
      .slice(0, 2)

    return {
      itinerary: current,
      replyMessage:
        `${targetCity.name} (${targetCity.countryName}) Weather & Timing:\n` +
        `• Typical Conditions: ${targetCity.weatherSummary}\n` +
        `• Best Window: ${profile.bestTimeToVisit}\n` +
        `• Great Outdoor Stops: ${outdoorSpots.map((x) => `${x.a.name} (${x.city.name})`).join(', ')}\n` +
        `• Great Indoor Picks: ${indoorSpots.map((x) => `${x.a.name} (${x.city.name})`).join(', ')}` +
        (isExternalToActiveTrip
          ? ''
          : `\n\nSay "It's raining tomorrow" to automatically switch Day 2 strictly to indoor highlights.`),
      changesSummary: [],
    }
  }

  // H. Cheapest transit / Inter-city travel
  if (/\b(cheapest|reach|next city|train|rail|metro|airport|transit|bus|taxi|transport|how to get|shinkansen)\b/.test(lower)) {
    const segs = current.citySegments ?? []
    if (!isExternalToActiveTrip && segs.length > 1) {
      const legsText = segs
        .slice(1)
        .map(
          (s) =>
            `• ${s.arrivalFrom} → ${s.cityName}: ${s.transitMode} (~${s.estimatedTransitHours} hrs, ~${formatPrice(s.estimatedTransitCostUsd, current.city.countryName, context)}/pax)`,
        )
        .join('\n')
      return {
        itinerary: current,
        replyMessage: `Inter-city connections along your route:\n${legsText}\n\nCheck the Booking Center (Rail & Transfers tab) for advance non-flex passes at lowest cost.`,
        changesSummary: [],
      }
    }
    const cheapestOpt = [...targetDs.transportOptions].sort(
      (a, b) => a.estimatedCostUsd - b.estimatedCostUsd,
    )[0]
    return {
      itinerary: current,
      replyMessage: cheapestOpt
        ? `Best-value transit in ${targetCity.name}: ${cheapestOpt.name} (~${formatPrice(cheapestOpt.estimatedCostUsd, targetCity.countryName, context)}, ${cheapestOpt.durationMinutes} min). ${cheapestOpt.notes}`
        : `Public metro/rail day passes offer the lowest transit cost in ${targetCity.name}.`,
      changesSummary: [],
    }
  }

  // I. Hotels / Stays
  if (/\b(hotel|hotels|stay|stays|accommodation|where to stay|room)\b/.test(lower)) {
    if (isExternalToActiveTrip) {
      const topStays = targetDs.hotels
        .slice(0, 3)
        .map(
          (h) =>
            `• ${h.name} (${h.stars}★, ${h.neighborhood}) — ~${formatPrice(h.pricePerNightUsd, targetCity.countryName, context)}/night`,
        )
        .join('\n')
      return {
        itinerary: current,
        replyMessage: `Top-rated stays in ${targetCity.name}:\n${topStays}`,
        changesSummary: [],
      }
    }
    const h = current.selectedHotel
    return {
      itinerary: current,
      replyMessage:
        `Your active base stay is ${h.name} (${h.stars}★, ${h.neighborhood}) at ~${formatPrice(h.pricePerNightUsd, current.city.countryName, context)}/night.\n` +
        `Top amenities: ${h.amenities.slice(0, 4).join(', ')}.\n\n` +
        `Say "Switch hotel" or visit the Stay tab to compare Trip Fit scores for other neighborhoods.`,
      changesSummary: [],
    }
  }

  // J. Hidden Gems / Lesser-Known / Peaceful / Waterfalls / Less-Crowded Discovery
  if (
    /\b(hidden|gem|gems|secret|peaceful|waterfall|waterfalls|not crowded|uncrowded|less crowded|quiet|unique experience|under budget|under my budget|offbeat)\b/.test(
      lower,
    )
  ) {
    const mentionsExternalCity = isExternalToActiveTrip ? targetCity : null
    let candidates = CURATED_HIDDEN_GEMS

    if (mentionsExternalCity) {
      const cityMatched = candidates.filter(
        (g) =>
          g.cityId === mentionsExternalCity.id ||
          g.nearestCityName.toLowerCase() === mentionsExternalCity.name.toLowerCase() ||
          g.countryId === mentionsExternalCity.countryId ||
          g.countryName.toLowerCase() === mentionsExternalCity.countryName.toLowerCase(),
      )
      if (cityMatched.length > 0) candidates = cityMatched
    }

    if (/\bwaterfall|waterfalls|cascade\b/.test(lower)) {
      const wf = candidates.filter((g) => g.category === 'hidden-waterfall')
      if (wf.length > 0) candidates = wf
    } else if (/\bbeach|cove|island\b/.test(lower)) {
      const bc = candidates.filter(
        (g) => g.category === 'secret-beach' || g.category === 'cultural-village',
      )
      if (bc.length > 0) candidates = bc
    } else if (/\bvillage|mountain|hike|trail\b/.test(lower)) {
      const tr = candidates.filter(
        (g) =>
          g.category === 'mountain-village' ||
          g.category === 'cultural-village' ||
          g.category === 'nature-trail',
      )
      if (tr.length > 0) candidates = tr
    } else if (/\bfood|street|eat|snack\b/.test(lower)) {
      const fd = candidates.filter(
        (g) => g.category === 'food-street' || g.styles.includes('food'),
      )
      if (fd.length > 0) candidates = fd
    } else if (/\bbudget|cheap|free|under\b/.test(lower)) {
      const cap = current.preferences.budget === 'budget' ? 15 : 25
      const bg = candidates.filter(
        (g) => g.estimatedCostUsd === null || g.estimatedCostUsd <= cap,
      )
      if (bg.length > 0) candidates = bg
    }

    const anchor = mentionsExternalCity
      ? {
          lat: mentionsExternalCity.latitude,
          lng: mentionsExternalCity.longitude,
          cityId: mentionsExternalCity.id,
          countryId: mentionsExternalCity.countryId,
        }
      : undefined
    const ranked = rankHiddenGemsForTraveler(candidates, current, anchor).slice(0, 4)

    if (ranked.length > 0) {
      const list = ranked
        .map(({ gem, distanceKm, estimatedTransitMin }) => {
          const catLabel = HIDDEN_GEM_CATEGORY_META[gem.category]?.label || gem.category
          const costNote =
            gem.estimatedCostUsd === 0
              ? 'Free entry'
              : gem.estimatedCostUsd !== null
                ? `Est. ~${formatPrice(gem.estimatedCostUsd, gem.countryName, context)} (${gem.costIsEstimated ? 'Estimated baseline' : 'Verified'})`
                : 'Cost varies / unpriced'
          return `• ${gem.name} [${catLabel}] — ${gem.nearestCityName} (~${distanceKm.toFixed(1)} km / ~${estimatedTransitMin} min)\n  ${gem.aiRecommendationReason} • ${costNote}`
        })
        .join('\n')

      return {
        itinerary: current,
        replyMessage:
          `Hidden Gems${mentionsExternalCity ? ` in ${mentionsExternalCity.countryName} / near ${mentionsExternalCity.name}` : ` near ${routeNames}`}:\n` +
          `${list}\n\n` +
          `Note: Coordinates are WGS84 verified; visit durations & costs are labeled as estimated baselines where live operator feeds aren't active. Open the "Hidden Gems" page to inspect map markers or add any stop directly into your itinerary.`,
        changesSummary: [],
      }
    }
  }

  // J2. General Top Highlights / Must-See Attractions
  if (/\b(best place|attraction|attractions|highlight|must see|recommend|things to do)\b/.test(lower)) {
    const spots = allDatasets
      .flatMap(({ city, data }) =>
        data.attractions
          .filter((a) => a.priority <= 8 || a.tags.some((t) => t.toLowerCase().includes('local')))
          .slice(0, 3)
          .map((a) => ({ city, a })),
      )
      .slice(0, 4)
      .map((x) => `• ${x.a.name} (${x.city.name}, ${x.a.neighborhood}) — ${x.a.description}`)
      .join('\n')
    return {
      itinerary: current,
      replyMessage: `Curated highlights${isExternalToActiveTrip ? ` in ${targetCity.name}` : ` along ${routeNames}`}:\n${spots}`,
      changesSummary: [],
    }
  }

  // K. Packing Checklist
  if (/\b(pack|packing|checklist|luggage|bag|bring)\b/.test(lower)) {
    const items = current.checklist ?? []
    const remaining = items.filter((i) => !i.done).slice(0, 6)
    const list =
      remaining.length > 0
        ? remaining.map((i) => `• [${i.category}] ${i.label}`).join('\n')
        : 'All checklist items are marked complete!'
    return {
      itinerary: current,
      replyMessage: `Smart Packing & Prep for ${routeNames} (${current.days.length} days):\n${list}`,
      changesSummary: [],
    }
  }

  // L. Booking Cart
  if (/\b(book|booking|cart|checkout|ticket|tickets|pnr|voucher|vouchers|paid)\b/.test(lower)) {
    const cart = context?.bookingCart ?? []
    const selected = cart.filter((i) => i.selected)
    const cartTotal = selected.reduce((s, i) => s + i.totalUsd, 0)
    return {
      itinerary: current,
      replyMessage:
        selected.length > 0
          ? `Booking Cart has ${selected.length} active reservation(s) totaling ${formatPrice(cartTotal, current.city.countryName, context)} (${context?.confirmedBookingsCount ?? 0} confirmed trip pass(es) in your Travel Wallet). Open "Book & Pay" to customize flights, room tiers, or complete checkout.`
          : `You have ${context?.confirmedBookingsCount ?? 0} confirmed booking(s). Open "Book & Pay" to search flights and reserve stays or tickets for ${routeNames}.`,
      changesSummary: [],
    }
  }

  // M. Greeting / What can you do
  if (/^(hi|hello|hey|yo|good\s+(morning|afternoon|evening)|howdy|what can you do|help)\b/i.test(lower)) {
    return {
      itinerary: current,
      replyMessage:
        `Hi! I'm TripMind AI — your spatial travel architect.\n\n` +
        `Active Trip: ${routeNames} (${current.days.length} days, ${current.preferences.budget} tier${
          context?.homeLocationLabel ? `, from ${context.homeLocationLabel}` : ''
        }).\n\n` +
        `Try asking me anything:\n` +
        `• Global discovery: "Tell me about Bali" or "Compare Tokyo vs Kyoto"\n` +
        `• Instant planning: "Plan 5 days in Dubai" or "Flights to Singapore"\n` +
        `• Live adjustments: "It's raining tomorrow", "Avoid long walking"\n` +
        `• Currency & costs: "Convert 10000 JPY to INR", "How much is my trip?"`,
      changesSummary: [],
    }
  }

  // N. Local keyword search across attractions & restaurants
  const tokens = lower.split(/[^a-z0-9]+/).filter((w) => w.length >= 4)
  if (tokens.length > 0) {
    const matchedSpots = allDatasets.flatMap(({ city, data }) =>
      [...data.attractions, ...data.restaurants]
        .filter((entry) => {
          const blob = `${entry.name} ${entry.neighborhood} ${entry.description}`.toLowerCase()
          return tokens.some((tok) => blob.includes(tok))
        })
        .map((entry) => `• ${entry.name} (${city.name}, ${entry.neighborhood}) — ${entry.description}`),
    )
    if (matchedSpots.length > 0) {
      return {
        itinerary: current,
        replyMessage: `Matches for "${prompt}":\n${matchedSpots.slice(0, 4).join('\n')}`,
        changesSummary: [],
      }
    }
  }

  // O. Open-World Destination / Unknown Question -> signal /api/ai/replan to use Live LLM or Live Wikipedia + Open-Meteo + REST Countries!
  const cleanTopic = prompt
    .replace(/^(tell me about|what about|plan a trip to|visit|how is|weather in|best places in|things to do in|compare)\s+/i, '')
    .replace(/[?.!]+$/g, '')
    .trim()

  return {
    itinerary: current,
    needsLiveLookup: true,
    lookupTopic: cleanTopic || prompt,
    replyMessage:
      `Active Journey: ${routeNames} (${current.days.length} days, base stay: ${current.selectedHotel.name}).\n` +
      `Ask me about any destination worldwide (e.g., "Tell me about Tokyo", "Compare Paris vs Rome", "Plan 4 days in Dubai", "Convert 100 EUR to INR", or "It's raining tomorrow").`,
    changesSummary: [],
  }
}

function recalculateDayMetrics(items: ItineraryItem[], itinerary: Itinerary) {
  let totalDistanceKm = 0
  let totalTravelTimeMin = 0
  for (let i = 0; i < items.length; i++) {
    if (i < items.length - 1) {
      const dist = haversineDistanceKm(
        { lat: items[i].latitude, lng: items[i].longitude },
        { lat: items[i + 1].latitude, lng: items[i + 1].longitude },
      )
      const mode = chooseTravelMode(
        dist,
        itinerary.preferences.preferredTransport,
        itinerary.preferences.avoidLongWalking,
      )
      const timeMin = estimateTravelTimeMinutes(dist, mode)
      items[i] = {
        ...items[i],
        distanceToNextKm: dist,
        travelTimeToNextMin: timeMin,
        travelModeToNext: mode,
      }
      totalDistanceKm += dist
      totalTravelTimeMin += timeMin
    } else {
      items[i] = {
        ...items[i],
        distanceToNextKm: 0,
        travelTimeToNextMin: 0,
      }
    }
  }
  const totalEstimatedCostUsd =
    items.reduce((s, x) => s + x.estimatedCostUsd, 0) +
    itinerary.selectedHotel.pricePerNightUsd
  return {
    items,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    totalTravelTimeMin,
    totalEstimatedCostUsd: Math.round(totalEstimatedCostUsd),
  }
}

export function removeItineraryItem(
  itinerary: Itinerary,
  dayNumber: number,
  itemId: string,
): Itinerary {
  const days = itinerary.days.map((d) => {
    if (d.dayNumber !== dayNumber) return d
    const filtered = d.items.filter((i) => i.id !== itemId)
    return {
      ...d,
      ...recalculateDayMetrics(filtered, itinerary),
    }
  })
  return {
    ...itinerary,
    updatedAt: new Date().toISOString(),
    days,
    totalEstimatedCostUsd: days.reduce((s, d) => s + d.totalEstimatedCostUsd, 0),
    totalDistanceKm: Math.round(days.reduce((s, d) => s + d.totalDistanceKm, 0) * 10) / 10,
  }
}

export function moveItineraryItem(
  itinerary: Itinerary,
  dayNumber: number,
  itemId: string,
  direction: 'up' | 'down',
): Itinerary {
  const days = itinerary.days.map((d) => {
    if (d.dayNumber !== dayNumber) return d
    const idx = d.items.findIndex((i) => i.id === itemId)
    if (idx === -1) return d
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= d.items.length) return d
    const copy = [...d.items]
    const [moved] = copy.splice(idx, 1)
    copy.splice(swapIdx, 0, moved)
    const timePairs = d.items.map((x) => ({ startTime: x.startTime, endTime: x.endTime }))
    const retimed = copy.map((item, i) => ({
      ...item,
      startTime: timePairs[i].startTime,
      endTime: timePairs[i].endTime,
    }))
    return {
      ...d,
      ...recalculateDayMetrics(retimed, itinerary),
    }
  })
  return {
    ...itinerary,
    updatedAt: new Date().toISOString(),
    days,
    totalDistanceKm: Math.round(days.reduce((s, d) => s + d.totalDistanceKm, 0) * 10) / 10,
  }
}

export function replaceItineraryItem(
  itinerary: Itinerary,
  dayNumber: number,
  itemId: string,
): Itinerary {
  const dataset = getDestinationDataset(itinerary.city.id)
  const usedIds = new Set(itinerary.days.flatMap((d) => d.items.map((i) => i.placeId)))

  const days = itinerary.days.map((d) => {
    if (d.dayNumber !== dayNumber) return d
    const idx = d.items.findIndex((i) => i.id === itemId)
    if (idx === -1) return d
    const target = d.items[idx]
    const copy = [...d.items]

    if (target.type === 'attraction') {
      const replacement =
        dataset.attractions.find(
          (a) =>
            !usedIds.has(a.id) &&
            !a.closedDays?.includes(d.dayOfWeek) &&
            (d.weatherCondition !== 'rainy' || a.indoor),
        ) ?? dataset.attractions.find((a) => a.id !== target.placeId)
      if (replacement) {
        copy[idx] = {
          ...target,
          id: `day${d.dayNumber}-${replacement.id}-${Date.now().toString(36)}`,
          placeId: replacement.id,
          title: replacement.name,
          category: replacement.category,
          latitude: replacement.latitude,
          longitude: replacement.longitude,
          address: replacement.address,
          neighborhood: replacement.neighborhood,
          description: replacement.description,
          estimatedCostUsd: replacement.estimatedCostUsd * itinerary.preferences.travelers,
          openingStatus: replacement.openingHours,
          indoor: replacement.indoor,
          aiReason: `Replaced previous stop with ${replacement.name} (open on ${d.weekdayName}).`,
          image: replacement.image,
          tags: replacement.tags,
        }
      }
    } else if (target.type === 'restaurant') {
      const replacement =
        dataset.restaurants.find(
          (r) =>
            !usedIds.has(r.id) &&
            (itinerary.preferences.dietary === 'none' ||
              r.dietaryOptions.includes(itinerary.preferences.dietary)),
        ) ?? dataset.restaurants.find((r) => r.id !== target.placeId)
      if (replacement) {
        copy[idx] = {
          ...target,
          id: `day${d.dayNumber}-${replacement.id}-${Date.now().toString(36)}`,
          placeId: replacement.id,
          title: replacement.name,
          category: `Dining • ${replacement.cuisine}`,
          latitude: replacement.latitude,
          longitude: replacement.longitude,
          address: replacement.address,
          neighborhood: replacement.neighborhood,
          description: `${replacement.signatureDish}. ${replacement.description}`,
          estimatedCostUsd: replacement.estimatedCostUsd * itinerary.preferences.travelers,
          openingStatus: replacement.openingHours,
          aiReason: `Swapped dining stop to ${replacement.name} near your route.`,
          image: replacement.image,
          tags: replacement.dietaryOptions,
        }
      }
    }

    return {
      ...d,
      ...recalculateDayMetrics(copy, itinerary),
    }
  })

  return {
    ...itinerary,
    updatedAt: new Date().toISOString(),
    days,
    totalEstimatedCostUsd: days.reduce((s, d) => s + d.totalEstimatedCostUsd, 0),
    totalDistanceKm: Math.round(days.reduce((s, d) => s + d.totalDistanceKm, 0) * 10) / 10,
  }
}

export function switchSelectedHotel(
  itinerary: Itinerary,
  hotelId: string,
  liveHotel?: import('../types/trip').Hotel,
): Itinerary {
  const nextPrefs: TravelerPreferences = {
    ...itinerary.preferences,
    selectedHotelId: hotelId,
  }
  const baseDs = getDestinationDataset(itinerary.city.id)
  const customDs =
    liveHotel && !baseDs.hotels.some((h) => h.id === hotelId)
      ? { ...baseDs, hotels: [liveHotel, ...baseDs.hotels] }
      : undefined

  return buildOptimizedItinerary(nextPrefs, customDs, {
    mode: itinerary.mode,
    lastReplanPrompt: `Switched Stay to ${liveHotel?.name ?? hotelId}`,
  })
}
