import { describe, expect, it } from 'vitest'
import { DEFAULT_ROME_PREFERENCES } from '../../context/TripContext'
import { getDestinationDataset } from '../../data'
import { buildOptimizedItinerary } from '../itineraryPlanner'
import { buildMultiCityItinerary } from '../multiCityPlanner'
import { buildTripBookingCart, searchFlightsBetween } from '../bookingEngine'
import { applyNaturalLanguageReplan, switchSelectedHotel } from '../replanEngine'
import {
  convertUsdToCurrency,
  formatDualPrice,
  getCurrencyForCountry,
} from '../../services/currencyService'

const REQUIRED_CITIES = [
  'rome',
  'paris',
  'tokyo',
  'dubai',
  'london',
  'new-york',
  'singapore',
  'bangkok',
  'delhi',
  'mumbai',
]

describe('TripMind AI Agentic Planner & Replan Engine', () => {
  it('builds structured 4-day Rome flagship demo with conflict resolution & hotel fits', () => {
    const itinerary = buildOptimizedItinerary(DEFAULT_ROME_PREFERENCES)

    expect(itinerary.city.id).toBe('rome')
    expect(itinerary.days).toHaveLength(4)
    expect(itinerary.hotelFits.length).toBeGreaterThanOrEqual(5)
    expect(itinerary.agentTrace.length).toBeGreaterThanOrEqual(6)

    // Verify Sunday Vatican & Monday Borghese closure conflicts were handled
    for (const day of itinerary.days) {
      expect(day.items.length).toBeGreaterThanOrEqual(4)
      if (day.dayOfWeek === 0) {
        expect(day.items.some((i) => i.placeId === 'rome-vatican-museums')).toBe(false)
      }
      if (day.dayOfWeek === 1) {
        expect(day.items.some((i) => i.placeId === 'rome-borghese')).toBe(false)
      }
    }
  })

  it('supports all 10 required global demo cities with >= 10 attractions each', () => {
    for (const cityId of REQUIRED_CITIES) {
      const dataset = getDestinationDataset(cityId)
      expect(dataset.attractions.length).toBeGreaterThanOrEqual(10)
      const plan = buildOptimizedItinerary({
        ...DEFAULT_ROME_PREFERENCES,
        cityId,
        days: 3,
      })
      expect(plan.days).toHaveLength(3)
      expect(plan.totalDistanceKm).toBeGreaterThan(0)
    }
  })

  it('replans to 2 days and reduces walking when prompted', () => {
    const initial = buildOptimizedItinerary(DEFAULT_ROME_PREFERENCES)
    const outcome = applyNaturalLanguageReplan(
      initial,
      "I only have 2 days now and I don't want long travel.",
    )
    expect(outcome.itinerary.days).toHaveLength(2)
    expect(outcome.itinerary.preferences.avoidLongWalking).toBe(true)
    expect(outcome.changesSummary.length).toBeGreaterThanOrEqual(2)
  })

  it('adapts Day 2 for rain by prioritizing indoor museums', () => {
    const initial = buildOptimizedItinerary(DEFAULT_ROME_PREFERENCES)
    const outcome = applyNaturalLanguageReplan(initial, "It's raining tomorrow.")
    const day2 = outcome.itinerary.days[1]
    expect(day2.weatherCondition).toBe('rainy')
    const day2Attractions = day2.items.filter((i) => i.type === 'attraction')
    expect(day2Attractions.length).toBeGreaterThan(0)
    expect(day2Attractions.every((a) => a.indoor)).toBe(true)
  })

  it('flags distant EUR hotel proximity warning and recalculates routes', () => {
    const initial = buildOptimizedItinerary(DEFAULT_ROME_PREFERENCES)
    const updated = switchSelectedHotel(initial, 'rome-hotel-eur-far')
    expect(updated.selectedHotel.id).toBe('rome-hotel-eur-far')
    expect(
      updated.conflictsResolved.some((c) => c.type === 'hotel-proximity'),
    ).toBe(true)
  })

  it('optimizes multi-city route order, allocates days, computes 7-category budget & checklist', () => {
    const plan = buildMultiCityItinerary(
      {
        ...DEFAULT_ROME_PREFERENCES,
        cityId: 'tokyo',
        cityIds: ['tokyo', 'kyoto', 'osaka'],
        days: 6,
        totalBudgetUsd: 3200,
        startingLocation: 'Visakhapatnam, India',
      },
      { lat: 17.6868, lng: 83.2185 },
    )
    expect(plan.days).toHaveLength(6)
    expect(plan.selectedCities?.length).toBe(3)
    expect(plan.citySegments?.length).toBe(3)
    expect(plan.budgetBreakdown?.total).toBeGreaterThan(0)
    expect(plan.budgetBreakdown?.flights).toBeGreaterThan(0)
    expect(plan.budgetBreakdown?.emergency).toBeGreaterThan(0)
    expect((plan.checklist ?? []).length).toBeGreaterThanOrEqual(5)
    // Ensure Kyoto & Osaka use their own authentic attractions (never falling back to Rome)
    const allTitles = plan.days.flatMap((d) => d.items.map((i) => i.title)).join(' | ')
    expect(allTitles).not.toContain('Colosseum')
    expect(allTitles).toContain('Dotonbori Canal')
    expect(allTitles).toContain('Fushimi Inari Taisha')
  })

  it('searches flights between destinations and builds unified 4-category booking cart', () => {
    const plan = buildMultiCityItinerary(
      {
        ...DEFAULT_ROME_PREFERENCES,
        cityId: 'tokyo',
        cityIds: ['tokyo', 'kyoto'],
        days: 4,
      },
      { lat: 17.6868, lng: 83.2185 },
    )
    const flights = searchFlightsBetween({
      fromCity: 'Visakhapatnam',
      fromCoords: { lat: 17.6868, lng: 83.2185 },
      toCity: plan.city,
      cabin: 'Economy',
    })
    expect(flights.length).toBe(3)
    expect(flights[0].fromCode).toBe('VTZ')
    expect(['KIX', 'HND']).toContain(flights[0].toCode)

    const cart = buildTripBookingCart(plan, {
      city: 'Visakhapatnam',
      country: 'India',
      label: 'Visakhapatnam, India',
      latitude: 17.6868,
      longitude: 83.2185,
      source: 'manual',
    })
    expect(cart.some((i) => i.category === 'flight')).toBe(true)
    expect(cart.some((i) => i.category === 'stay')).toBe(true)
    expect(cart.some((i) => i.category === 'transport')).toBe(true)
    expect(cart.some((i) => i.category === 'activity')).toBe(true)
  })

  it('maps home and destination countries to official currencies and formats dual FX cleanly', () => {
    const indiaCurrency = getCurrencyForCountry('India')
    expect(indiaCurrency.code).toBe('INR')
    expect(indiaCurrency.symbol).toBe('₹')
    expect(indiaCurrency.name).toBe('Indian Rupee')

    expect(getCurrencyForCountry('Japan').code).toBe('JPY')
    expect(getCurrencyForCountry('JP').symbol).toBe('¥')
    expect(getCurrencyForCountry('France').code).toBe('EUR')
    expect(getCurrencyForCountry('United Kingdom').code).toBe('GBP')

    const customRates = { USD: 1, INR: 84, JPY: 150, EUR: 0.92 }
    expect(convertUsdToCurrency(100, 'JPY', customRates)).toBe(15000)

    const japanTripDual = formatDualPrice({
      usdAmount: 100,
      localCurrencyCode: 'JPY',
      homeCurrencyCode: 'INR',
      rates: customRates,
    })
    expect(japanTripDual.sameCurrency).toBe(false)
    expect(japanTripDual.localFormatted).toBe('¥15,000')
    expect(japanTripDual.homeFormatted).toBe('₹8,400')
    expect(japanTripDual.inlineText).toBe('¥15,000 (≈ ₹8,400)')

    // Returning home restores single home currency without redundant equivalent
    const returnedHomeDual = formatDualPrice({
      usdAmount: 1000,
      localCurrencyCode: 'INR',
      homeCurrencyCode: 'INR',
      rates: customRates,
    })
    expect(returnedHomeDual.sameCurrency).toBe(true)
    expect(returnedHomeDual.localFormatted).toBe('₹84,000')
    expect(returnedHomeDual.inlineText).toBe('₹84,000')
  })

  it('answers budget, food, day schedule, and casual Q&A accurately without overwriting multi-city itineraries', () => {
    const multi = buildMultiCityItinerary(
      {
        ...DEFAULT_ROME_PREFERENCES,
        cityId: 'tokyo',
        cityIds: ['tokyo', 'kyoto', 'osaka'],
        days: 6,
        totalBudgetUsd: 3200,
        startingLocation: 'Visakhapatnam, India',
      },
      { lat: 17.6868, lng: 83.2185 },
    )
    const companionCtx = {
      homeLocationLabel: 'Visakhapatnam, India',
      homeCoords: { lat: 17.6868, lng: 83.2185 },
      homeCurrencyCode: 'INR',
      localCurrencyCode: 'JPY',
      fxRates: { USD: 1, INR: 84, JPY: 150 },
    }

    const budgetQ = applyNaturalLanguageReplan(
      multi,
      'Help me stay within my budget.',
      companionCtx,
    )
    expect(budgetQ.changesSummary).toHaveLength(0)
    expect(budgetQ.itinerary).toBe(multi)
    expect(budgetQ.replyMessage).toContain('¥')
    expect(budgetQ.replyMessage).toContain('₹')
    expect(budgetQ.replyMessage).toContain('Target budget'.replace('Target budget', 'target'))

    const helloQ = applyNaturalLanguageReplan(multi, 'Hello, what can you do?', companionCtx)
    expect(helloQ.changesSummary).toHaveLength(0)
    expect(helloQ.itinerary).toBe(multi)
    expect(helloQ.replyMessage).toContain('Visakhapatnam, India')
    expect(helloQ.replyMessage).toContain('Kyoto')

    const day5Q = applyNaturalLanguageReplan(multi, 'What is on Day 5?', companionCtx)
    expect(day5Q.changesSummary).toHaveLength(0)
    expect(day5Q.replyMessage).toContain('Day 5')

    // Explicit multi-city duration replan preserves all selected cities instead of wiping to 1 city
    const shortenOutcome = applyNaturalLanguageReplan(
      multi,
      'Change trip to 4 days',
      companionCtx,
    )
    expect(shortenOutcome.changesSummary.length).toBeGreaterThanOrEqual(1)
    expect(shortenOutcome.itinerary.days).toHaveLength(4)
    expect(shortenOutcome.itinerary.selectedCities?.length).toBe(3)
  })

  it('handles FX math, city comparisons, flight lookups, multi-turn pronouns, and new destination planning', () => {
    const romeTrip = buildOptimizedItinerary(DEFAULT_ROME_PREFERENCES)
    const ctx = {
      homeLocationLabel: 'Visakhapatnam, India',
      homeCoords: { lat: 17.6868, lng: 83.2185 },
      homeCurrencyCode: 'INR',
      localCurrencyCode: 'EUR',
      fxRates: { USD: 1, INR: 84, JPY: 150, EUR: 0.92, AED: 3.67, SGD: 1.34 },
      recentMessages: [{ role: 'user' as const, content: 'Tell me about Tokyo' }],
    }

    const fxOut = applyNaturalLanguageReplan(romeTrip, 'Convert 15000 JPY to INR', ctx)
    expect(fxOut.changesSummary).toHaveLength(0)
    expect(fxOut.replyMessage).toContain('¥15,000')
    expect(fxOut.replyMessage).toContain('₹8,400')

    const cmpOut = applyNaturalLanguageReplan(romeTrip, 'Compare Tokyo vs Kyoto', ctx)
    expect(cmpOut.changesSummary).toHaveLength(0)
    expect(cmpOut.replyMessage).toContain('Tokyo')
    expect(cmpOut.replyMessage).toContain('Kyoto')

    // Multi-turn pronoun resolves "there" -> Tokyo from recentMessages even on multi-city Osaka->Kyoto->Tokyo trip
    const multiJapan = buildMultiCityItinerary(
      { ...DEFAULT_ROME_PREFERENCES, cityId: 'osaka', cityIds: ['osaka', 'kyoto', 'tokyo'], days: 6 },
      { lat: 17.6868, lng: 83.2185 },
    )
    const followUp = applyNaturalLanguageReplan(multiJapan, 'What about food there?', ctx)
    expect(followUp.changesSummary).toHaveLength(0)
    expect(followUp.replyMessage).toContain('Tokyo')
    expect(followUp.replyMessage).not.toContain('Grand Hotel Palatino')
    expect(followUp.replyMessage).not.toContain('Kansai Heritage')

    const flightQ = applyNaturalLanguageReplan(romeTrip, 'Flights to Dubai', ctx)
    expect(flightQ.changesSummary).toHaveLength(0)
    expect(flightQ.replyMessage).toContain('VTZ')
    expect(flightQ.replyMessage).toContain('DXB')

    const newPlan = applyNaturalLanguageReplan(romeTrip, 'Plan 4 days in Dubai', ctx)
    expect(newPlan.itinerary.city.id).toBe('dubai')
    expect(newPlan.itinerary.days).toHaveLength(4)
    expect(newPlan.changesSummary.length).toBeGreaterThanOrEqual(1)
  })

  it('discovers hidden gems near active cities, schedules into itinerary without conflicts, and answers offline queries honestly', async () => {
    const { CURATED_HIDDEN_GEMS } = await import('../../data/hiddenGemsData')
    const { addHiddenGemToItinerary, rankHiddenGemsForTraveler } = await import(
      '../hiddenGemsEngine'
    )
    const { answerOfflineAssistantQuestion } = await import('../offlineAssistant')

    const tokyoTrip = buildOptimizedItinerary({
      ...DEFAULT_ROME_PREFERENCES,
      cityId: 'tokyo',
      days: 3,
    })

    const ranked = rankHiddenGemsForTraveler(CURATED_HIDDEN_GEMS, tokyoTrip)
    expect(ranked[0].gem.nearestCityName).toBe('Tokyo')
    expect(ranked[0].distanceKm).toBeGreaterThan(0)

    const waterfallAns = applyNaturalLanguageReplan(
      tokyoTrip,
      'Show me hidden waterfalls in Japan',
    )
    expect(waterfallAns.changesSummary).toHaveLength(0)
    expect(waterfallAns.replyMessage).toMatch(/Todoroki Valley|Hossawa Falls|Minoo Waterfall/)

    // Also works when active trip is Rome (external country/city query)
    const romeTripForGemTest = buildOptimizedItinerary(DEFAULT_ROME_PREFERENCES)
    const externalWaterfallAns = applyNaturalLanguageReplan(
      romeTripForGemTest,
      'Show me hidden waterfalls in Japan',
    )
    expect(externalWaterfallAns.changesSummary).toHaveLength(0)
    expect(externalWaterfallAns.replyMessage).toMatch(/Todoroki Valley|Hossawa Falls|Minoo Waterfall/)

    const todoroki = CURATED_HIDDEN_GEMS.find((g) => g.id === 'gem-todoroki-valley')!
    const scheduled = addHiddenGemToItinerary(tokyoTrip, todoroki)
    expect(scheduled.alreadyPresent).toBe(false)
    expect(
      scheduled.updatedItinerary.days[scheduled.chosenDayNumber - 1].items.some(
        (i) => i.placeId === todoroki.id,
      ),
    ).toBe(true)

    const duplicate = addHiddenGemToItinerary(scheduled.updatedItinerary, todoroki)
    expect(duplicate.alreadyPresent).toBe(true)

    const mockBundle = {
      tripId: scheduled.updatedItinerary.id,
      title: 'Tokyo (3 Days)',
      routeSummary: 'Tokyo',
      trip: scheduled.updatedItinerary,
      hiddenGems: [todoroki],
      savedPlaces: [
        {
          id: todoroki.id,
          name: todoroki.name,
          kind: 'hidden-gem' as const,
          cityName: 'Tokyo',
          address: todoroki.address,
          latitude: todoroki.latitude,
          longitude: todoroki.longitude,
        },
      ],
      cityGuides: [],
      bookingRecords: [],
      pendingCartItems: [],
      localPhrases: { language: 'Japanese', phrases: [] },
      emergencyProfile: {
        tripId: scheduled.updatedItinerary.id,
        countryName: 'Japan',
        verifiedEmergencyNumber: '110 (Police), 119 (Fire / Ambulance)',
        verifiedNumberSource: 'Verified FDMA Japan',
        embassyGuidance: 'Minato-ku Tokyo',
        hotelName: scheduled.updatedItinerary.selectedHotel.name,
        hotelAddress: scheduled.updatedItinerary.selectedHotel.address,
        userMedicalNotes: '',
        userInsurancePolicy: '',
        userContacts: [],
        updatedAt: new Date().toISOString(),
      },
      mapCacheMeta: null,
      userNotesByDay: { 2: 'Meet at Hachiko exit 09:00' },
      downloadedSections: {
        itinerary: true,
        destinationGuides: true,
        hiddenGems: true,
        mapsAndRoutes: true,
        bookings: true,
        importantAddresses: true,
        documents: true,
        emergencyInfo: true,
        savedPlaces: true,
        localPhrases: true,
      },
      downloadedAt: new Date().toISOString(),
      lastSyncedAt: new Date().toISOString(),
      lastVerifiedAt: new Date().toISOString(),
      byteSize: 42000,
      version: 1,
    }

    const hotelAns = answerOfflineAssistantQuestion('Where is my hotel?', mockBundle)
    expect(hotelAns.requiresInternet).toBe(false)
    expect(hotelAns.reply).toContain(scheduled.updatedItinerary.selectedHotel.address)

    const tomorrowAns = answerOfflineAssistantQuestion(
      'What activities are planned tomorrow?',
      mockBundle,
    )
    expect(tomorrowAns.reply).toContain('Meet at Hachiko exit 09:00')

    const liveWeatherAns = answerOfflineAssistantQuestion(
      'What is the weather right now?',
      mockBundle,
    )
    expect(liveWeatherAns.requiresInternet).toBe(true)
    expect(liveWeatherAns.reply).toContain('requires a live internet connection')
  })

  it('builds 14-day and 18-day single-city itineraries without clamping to 7 days', () => {
    const trip14 = buildOptimizedItinerary({
      ...DEFAULT_ROME_PREFERENCES,
      cityId: 'rome',
      days: 14,
      styles: ['relaxation', 'adventure', 'history', 'food'],
    })
    expect(trip14.days).toHaveLength(14)
    expect(trip14.days[13].dayNumber).toBe(14)
    expect(trip14.days.every((d) => d.items.length >= 3)).toBe(true)

    const multi18 = buildMultiCityItinerary({
      ...DEFAULT_ROME_PREFERENCES,
      cityId: 'rome',
      cityIds: ['rome'],
      days: 18,
    })
    expect(multi18.days).toHaveLength(18)
    expect(multi18.days[17].dayNumber).toBe(18)
  })
})
