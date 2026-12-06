import React, { createContext, useContext, useEffect, useState } from 'react'
import { buildMultiCityItinerary, optimizeCityRouteOrder, discoveryCityToCityFallback } from './tripContextHelpers'
import { buildTripBookingCart } from '../engine/bookingEngine'
import {
  moveItineraryItem,
  removeItineraryItem,
  replaceItineraryItem,
  switchSelectedHotel,
} from '../engine/replanEngine'
import {
  generateTripPlan,
  replanTripWithAi,
  submitBookingCheckout,
  type CheckoutPayload,
  type CheckoutResponse,
} from '../services/apiServices'
import {
  deleteCloudTripApi,
  fetchAuthMe,
  fetchCloudBookingsApi,
  fetchCloudTripsAndState,
  loginAccountApi,
  logoutAccountApi,
  pushCloudTripsAndState,
  registerAccountApi,
  type AuthUser,
} from '../services/cloudAuthService'
import {
  detectApproximateIpLocation,
  detectBrowserHomeLocation,
  PRESET_HOME_LOCATIONS,
} from '../services/weatherAndGeoService'
import {
  BASELINE_USD_RATES,
  fetchLiveExchangeRates,
  getCurrencyByCode,
  getCurrencyForCountry,
  type FxRatesState,
} from '../services/currencyService'
import { CITY_BY_ID } from '../data/countries'
import type { DiscoveryCity } from '../data/worldCatalog'
import {
  addHiddenGemToItinerary,
  type AddGemScheduleResult,
} from '../engine/hiddenGemsEngine'
import { answerOfflineAssistantQuestion } from '../engine/offlineAssistant'
import {
  clearTripMapTiles,
  deleteOfflineTripBundle,
  getOfflineTripBundle,
  listOfflineTripBundles,
  listSyncQueue,
  saveOfflineTripBundle,
} from '../services/offlineDb'
import {
  prepareAndDownloadTripBundle,
  queueOfflineChange,
  reconcileAndSyncOfflineData,
} from '../services/offlineSyncService'
import type {
  BookingCartItem,
  BookingRecord,
  FlightOption,
  HiddenGem,
  HomeLocation,
  Hotel,
  Itinerary,
  OfflineEmergencyProfile,
  OfflineSectionSelection,
  OfflineTripBundle,
  SyncMutation,
  TravelerPreferences,
} from '../types/trip'

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  changesSummary?: string[]
}

export const DEFAULT_ROME_PREFERENCES: TravelerPreferences = {
  cityId: 'rome',
  cityIds: ['rome'],
  days: 4,
  totalBudgetUsd: 1800,
  styles: ['history', 'food', 'art', 'photography'],
  budget: 'moderate',
  travelers: 2,
  travelerType: 'couple',
  accommodationPreference: 'central',
  dietary: 'none',
  mobility: 'standard',
  preferredTransport: 'balanced',
  startingLocation: 'Visakhapatnam, India',
  arrivalDate: '2026-12-06',
  departureDate: '2026-12-10',
}

interface TripContextValue {
  activeCityId: string
  setActiveCityId: (cityId: string) => void
  homeLocation: HomeLocation
  currentLocation: HomeLocation
  homeCurrencyCode: string
  activeLocalCurrencyCode: string
  localCurrencyOverride: string | null
  fxRates: FxRatesState
  welcomeBannerVisible: boolean
  confirmHomeLocation: () => void
  dismissWelcomeBanner: () => void
  setHomeCurrencyOverride: (code: string) => void
  setLocalCurrencyOverride: (code: string | null) => void
  setSimulatedCurrentLocation: (loc: HomeLocation) => void
  homeStatus: 'default' | 'detecting' | 'detected' | 'manual'
  detectHomeLocation: () => Promise<void>
  setManualHomeLocation: (loc: HomeLocation) => void
  selectedDestinations: DiscoveryCity[]
  toggleDestinationCity: (city: DiscoveryCity) => void
  removeDestinationCity: (cityId: string) => void
  reorderDestinationCity: (cityId: string, dir: 'up' | 'down') => void
  optimizeDestinationOrder: () => void
  clearDestinations: () => void
  savedAttractionIds: string[]
  toggleSavedAttraction: (placeId: string) => void
  toggleChecklistItem: (itemId: string) => void
  bookingCart: BookingCartItem[]
  confirmedBookings: BookingRecord[]
  toggleBookingCartItem: (itemId: string) => void
  selectFlightIntoCart: (flight: FlightOption, legLabel?: string) => void
  selectStayIntoCart: (hotel: Hotel, roomTier: string, priceMultiplier: number) => void
  addCustomCartItem: (item: BookingCartItem) => void
  refreshBookingCartFromTrip: () => void
  checkoutBookings: (
    details: Omit<CheckoutPayload, 'tripId' | 'items'>,
  ) => Promise<{ pending?: boolean; checkoutUrl?: string; record?: BookingRecord }>
  recordConfirmedBooking: (record: BookingRecord) => void
  // Cloud Accounts & Neon Postgres Sync
  user: AuthUser | null
  authLoading: boolean
  authModalOpen: boolean
  setAuthModalOpen: (open: boolean) => void
  authPromptReason: string | null
  pendingRedirect: { path: string; state?: unknown } | null
  requestAuthAccess: (reason: string, redirect?: { path: string; state?: unknown }) => void
  consumePendingRedirect: () => { path: string; state?: unknown } | null
  cloudTrips: Itinerary[]
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error'
  cloudLastSyncedAt: string | null
  loginAccount: (email: string, password: string) => Promise<void>
  registerAccount: (name: string, email: string, password: string) => Promise<void>
  logoutAccount: () => Promise<void>
  syncNowToCloud: () => Promise<void>
  loadCloudTrip: (trip: Itinerary) => void
  deleteCloudTrip: (tripId: string) => Promise<void>
  currentTrip: Itinerary
  savedTrips: Itinerary[]
  isPlanning: boolean
  planError: string | null
  assistantOpen: boolean
  setAssistantOpen: (open: boolean) => void
  messages: AssistantMessage[]
  clearMessages: () => void
  createTrip: (prefs: TravelerPreferences) => Promise<Itinerary>
  replanTrip: (prompt: string) => Promise<string>
  removeItem: (dayNumber: number, itemId: string) => void
  moveItem: (dayNumber: number, itemId: string, dir: 'up' | 'down') => void
  replaceItem: (dayNumber: number, itemId: string) => void
  selectHotel: (hotelId: string, liveHotel?: Hotel) => void
  saveCurrentTrip: () => void
  resetDemoTrip: () => void
  // Hidden Gems Discovery
  savedGemIds: string[]
  liveDiscoveredGems: HiddenGem[]
  setLiveDiscoveredGems: React.Dispatch<React.SetStateAction<HiddenGem[]>>
  toggleSaveHiddenGem: (gem: HiddenGem) => Promise<void>
  addHiddenGemToTrip: (gem: HiddenGem) => Promise<AddGemScheduleResult>
  // Offline Travel Mode & Synchronization
  isBrowserOnline: boolean
  manualOfflineMode: boolean
  effectiveOfflineMode: boolean
  setManualOfflineMode: (val: boolean) => void
  offlineTrips: OfflineTripBundle[]
  activeOfflineBundle: OfflineTripBundle | null
  syncQueue: SyncMutation[]
  pendingSyncCount: number
  isSyncing: boolean
  lastSyncedAt: string | null
  syncStatusMessage: string | null
  reloadOfflineState: () => Promise<void>
  downloadTripForOffline: (
    sections: OfflineSectionSelection,
    onProgress?: (pct: number, stage: string) => void,
  ) => Promise<OfflineTripBundle>
  removeOfflineTrip: (tripId: string) => Promise<void>
  clearOfflineMaps: (tripId?: string) => Promise<void>
  saveOfflineDayNote: (tripId: string, dayNumber: number, note: string) => Promise<void>
  saveOfflineEmergencyProfile: (profile: OfflineEmergencyProfile) => Promise<void>
  syncNow: () => Promise<void>
}

const STORAGE_KEY = 'tripmind_saved_trips_v2'
const ACTIVE_KEY = 'tripmind_active_trip_v2'
const HOME_KEY = 'tripmind_home_profile_v2'
const CURR_LOC_KEY = 'tripmind_current_location_v1'
const HOME_CURR_OVR_KEY = 'tripmind_home_currency_v2'
const LOCAL_CURR_OVR_KEY = 'tripmind_local_currency_override_v1'
const DESTS_KEY = 'tripmind_selected_dests_v1'
const SAVED_PLACES_KEY = 'tripmind_saved_places_v1'
const SAVED_GEMS_KEY = 'tripmind_saved_hidden_gems_v1'
const MANUAL_OFFLINE_KEY = 'tripmind_manual_offline_mode_v1'
const BOOKINGS_KEY = 'tripmind_confirmed_bookings_v1'

const TripContext = createContext<TripContextValue | null>(null)

function createInitialRomeDemo(): Itinerary {
  const origin = PRESET_HOME_LOCATIONS[0]
  return buildMultiCityItinerary(DEFAULT_ROME_PREFERENCES, {
    lat: origin.latitude,
    lng: origin.longitude,
  })
}

export function TripProvider({ children }: { children: React.ReactNode }) {
  const [homeLocation, setHomeLocation] = useState<HomeLocation>(() => {
    try {
      const raw = localStorage.getItem(HOME_KEY)
      if (raw) return JSON.parse(raw) as HomeLocation
    } catch {
      // ignore
    }
    return PRESET_HOME_LOCATIONS[0]
  })
  const [currentLocation, setCurrentLocation] = useState<HomeLocation>(() => {
    try {
      const raw = localStorage.getItem(CURR_LOC_KEY)
      if (raw) return JSON.parse(raw) as HomeLocation
    } catch {
      // ignore
    }
    return homeLocation
  })
  const [homeCurrencyCode, setHomeCurrencyCode] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(HOME_CURR_OVR_KEY)
      if (saved) return saved
    } catch {
      // ignore
    }
    return homeLocation.currencyCode || getCurrencyForCountry(homeLocation.country).code
  })
  const [localCurrencyOverride, setLocalCurrencyOverrideState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LOCAL_CURR_OVR_KEY)
    } catch {
      return null
    }
  })
  const [welcomeBannerVisible, setWelcomeBannerVisible] = useState<boolean>(false)
  const [fxRates, setFxRates] = useState<FxRatesState>({
    rates: BASELINE_USD_RATES,
    source: 'Estimated FX baseline',
    updatedAt: 'Baseline',
  })
  const [homeStatus, setHomeStatus] = useState<'default' | 'detecting' | 'detected' | 'manual'>(
    () => (homeLocation.source === 'browser-gps' || homeLocation.source === 'ip-geo' ? 'detected' : 'default'),
  )

  const [selectedDestinations, setSelectedDestinations] = useState<DiscoveryCity[]>(() => {
    try {
      const raw = localStorage.getItem(DESTS_KEY)
      if (raw) return JSON.parse(raw) as DiscoveryCity[]
    } catch {
      // ignore
    }
    return []
  })

  const [savedAttractionIds, setSavedAttractionIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_PLACES_KEY)
      if (raw) return JSON.parse(raw) as string[]
    } catch {
      // ignore
    }
    return []
  })

  const [savedGemIds, setSavedGemIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_GEMS_KEY)
      if (raw) return JSON.parse(raw) as string[]
    } catch {
      // ignore
    }
    return []
  })
  const [liveDiscoveredGems, setLiveDiscoveredGems] = useState<HiddenGem[]>([])

  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [manualOfflineMode, setManualOfflineModeState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MANUAL_OFFLINE_KEY) === 'true'
    } catch {
      return false
    }
  })
  const effectiveOfflineMode = !isBrowserOnline || manualOfflineMode

  const [offlineTrips, setOfflineTrips] = useState<OfflineTripBundle[]>([])
  const [syncQueue, setSyncQueue] = useState<SyncMutation[]>([])
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(null)

  const [currentTrip, setCurrentTrip] = useState<Itinerary>(() => {
    try {
      const raw = localStorage.getItem(ACTIVE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Itinerary
        if (parsed?.city?.id && Array.isArray(parsed?.days)) {
          return parsed
        }
      }
    } catch {
      // ignore storage errors
    }
    return createInitialRomeDemo()
  })

  const [activeCityId, setActiveCityId] = useState<string>(currentTrip.city.id)
  const [savedTrips, setSavedTrips] = useState<Itinerary[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) return JSON.parse(raw) as Itinerary[]
    } catch {
      // ignore
    }
    return [currentTrip]
  })

  const [bookingCart, setBookingCart] = useState<BookingCartItem[]>(() =>
    buildTripBookingCart(currentTrip, homeLocation),
  )

  const [confirmedBookings, setConfirmedBookings] = useState<BookingRecord[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKINGS_KEY)
      if (raw) return JSON.parse(raw) as BookingRecord[]
    } catch {
      // ignore
    }
    return []
  })

  const [isPlanning, setIsPlanning] = useState(false)
  const [planError, setPlanError] = useState<string | null>(null)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authLoading, setAuthLoading] = useState<boolean>(true)
  const [authModalOpen, setAuthModalOpenState] = useState<boolean>(false)
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null)
  const [pendingRedirect, setPendingRedirect] = useState<{ path: string; state?: unknown } | null>(null)

  function setAuthModalOpen(open: boolean) {
    setAuthModalOpenState(open)
    if (!open) {
      setAuthPromptReason(null)
    }
  }

  function requestAuthAccess(reason: string, redirect?: { path: string; state?: unknown }) {
    setAuthPromptReason(reason)
    setPendingRedirect(redirect ?? null)
    setAuthModalOpenState(true)
  }

  function consumePendingRedirect() {
    const target = pendingRedirect
    setPendingRedirect(null)
    setAuthPromptReason(null)
    return target
  }
  const [cloudTrips, setCloudTrips] = useState<Itinerary[]>([])
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle')
  const [cloudLastSyncedAt, setCloudLastSyncedAt] = useState<string | null>(null)
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content:
        'Hi! I’m TripMind AI. Ask me about tomorrow’s schedule, restaurants near your hotel, cheapest transit between cities, weather adjustments, or staying within your budget.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ])

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_KEY, JSON.stringify(currentTrip))
    } catch {
      // ignore
    }
  }, [currentTrip])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedTrips))
    } catch {
      // ignore
    }
  }, [savedTrips])

  useEffect(() => {
    try {
      localStorage.setItem(HOME_KEY, JSON.stringify(homeLocation))
    } catch {
      // ignore
    }
  }, [homeLocation])

  useEffect(() => {
    try {
      localStorage.setItem(DESTS_KEY, JSON.stringify(selectedDestinations))
    } catch {
      // ignore
    }
  }, [selectedDestinations])

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_PLACES_KEY, JSON.stringify(savedAttractionIds))
    } catch {
      // ignore
    }
  }, [savedAttractionIds])

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_GEMS_KEY, JSON.stringify(savedGemIds))
    } catch {
      // ignore
    }
  }, [savedGemIds])

  useEffect(() => {
    try {
      localStorage.setItem(MANUAL_OFFLINE_KEY, String(manualOfflineMode))
    } catch {
      // ignore
    }
  }, [manualOfflineMode])

  async function reloadOfflineState() {
    const [bundles, queue] = await Promise.all([listOfflineTripBundles(), listSyncQueue()])
    setOfflineTrips(bundles)
    setSyncQueue(queue)
  }

  useEffect(() => {
    void reloadOfflineState()
  }, [])

  // Real browser connectivity detection + auto-synchronization on reconnection
  useEffect(() => {
    function handleOnline() {
      setIsBrowserOnline(true)
      void (async () => {
        setIsSyncing(true)
        const result = await reconcileAndSyncOfflineData(currentTrip)
        setSyncStatusMessage(result.message)
        await reloadOfflineState()
        setIsSyncing(false)
      })()
    }
    function handleOffline() {
      setIsBrowserOnline(false)
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [currentTrip])

  useEffect(() => {
    try {
      localStorage.setItem(BOOKINGS_KEY, JSON.stringify(confirmedBookings))
    } catch {
      // ignore
    }
  }, [confirmedBookings])

  // Sync booking cart when switching to a brand new trip ID
  useEffect(() => {
    setBookingCart(buildTripBookingCart(currentTrip, homeLocation))
  }, [currentTrip.id, homeLocation])

  async function hydrateFromCloudForUser() {
    try {
      const [cloudState, cloudBookings] = await Promise.all([
        fetchCloudTripsAndState(),
        fetchCloudBookingsApi(),
      ])
      if (cloudState.trips?.length) {
        setCloudTrips(cloudState.trips)
        setSavedTrips((prev) => {
          const map = new Map<string, Itinerary>()
          for (const t of [...cloudState.trips, ...prev]) {
            if (t?.id && !map.has(t.id)) map.set(t.id, t)
          }
          return Array.from(map.values()).slice(0, 20)
        })
      } else {
        await pushCloudTripsAndState({
          trips: [currentTrip],
          savedGemIds,
          savedAttractionIds,
          homeLocation,
        })
        setCloudTrips([currentTrip])
      }
      if (cloudState.savedGemIds?.length) {
        setSavedGemIds((prev) => Array.from(new Set([...prev, ...cloudState.savedGemIds])))
      }
      if (cloudState.savedAttractionIds?.length) {
        setSavedAttractionIds((prev) =>
          Array.from(new Set([...prev, ...cloudState.savedAttractionIds])),
        )
      }
      if (cloudBookings.length) {
        setConfirmedBookings((prev) => {
          const map = new Map<string, BookingRecord>()
          for (const b of [...cloudBookings, ...prev]) {
            if (b?.bookingRef && !map.has(b.bookingRef)) map.set(b.bookingRef, b)
          }
          return Array.from(map.values()).slice(0, 20)
        })
      }
      setCloudLastSyncedAt(cloudState.syncedAt || new Date().toISOString())
      setCloudSyncStatus('synced')
    } catch {
      setCloudSyncStatus('error')
    }
  }

  // Check authenticated session on startup
  useEffect(() => {
    let active = true
    fetchAuthMe()
      .then((res) => {
        if (!active) return
        if (res.authenticated && res.user) {
          setUser(res.user)
          void hydrateFromCloudForUser()
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Auto-sync signed-in user's trips and saved items to Neon Postgres
  useEffect(() => {
    if (!user || effectiveOfflineMode) return
    const timer = setTimeout(() => {
      setCloudSyncStatus('syncing')
      pushCloudTripsAndState({
        trip: currentTrip,
        savedGemIds,
        savedAttractionIds,
        homeLocation,
      })
        .then((res) => {
          setCloudLastSyncedAt(res.syncedAt || new Date().toISOString())
          setCloudSyncStatus('synced')
          setCloudTrips((prev) => {
            const next = prev.filter((t) => t.id !== currentTrip.id)
            return [currentTrip, ...next].slice(0, 20)
          })
        })
        .catch(() => setCloudSyncStatus('error'))
    }, 900)
    return () => clearTimeout(timer)
  }, [user, effectiveOfflineMode, currentTrip, savedGemIds, savedAttractionIds, homeLocation])

  async function loginAccount(email: string, password: string) {
    const res = await loginAccountApi({ email, password })
    setUser(res.user)
    await hydrateFromCloudForUser()
  }

  async function registerAccount(name: string, email: string, password: string) {
    const res = await registerAccountApi({
      name,
      email,
      password,
      homeCity: homeLocation.city,
      homeCountry: homeLocation.country,
      homeCurrency: homeCurrencyCode,
    })
    setUser(res.user)
    await pushCloudTripsAndState({
      trips: savedTrips.length ? savedTrips : [currentTrip],
      savedGemIds,
      savedAttractionIds,
      homeLocation,
    })
    await hydrateFromCloudForUser()
  }

  async function logoutAccount() {
    await logoutAccountApi()
    setUser(null)
    setCloudTrips([])
    setCloudSyncStatus('idle')
  }

  async function syncNowToCloud() {
    if (!user) return
    setCloudSyncStatus('syncing')
    try {
      const res = await pushCloudTripsAndState({
        trips: Array.from(
          new Map([currentTrip, ...savedTrips].map((t) => [t.id, t])).values(),
        ).slice(0, 15),
        savedGemIds,
        savedAttractionIds,
        homeLocation,
      })
      setCloudLastSyncedAt(res.syncedAt || new Date().toISOString())
      setCloudSyncStatus('synced')
      const fresh = await fetchCloudTripsAndState()
      if (fresh.trips) setCloudTrips(fresh.trips)
    } catch {
      setCloudSyncStatus('error')
    }
  }

  function loadCloudTrip(trip: Itinerary) {
    setCurrentTrip(trip)
    setActiveCityId(trip.city.id)
    setSavedTrips((prev) => [trip, ...prev.filter((t) => t.id !== trip.id)].slice(0, 20))
  }

  async function deleteCloudTrip(tripId: string) {
    setCloudTrips((prev) => prev.filter((t) => t.id !== tripId))
    if (user) {
      await deleteCloudTripApi(tripId).catch(() => {})
    }
  }

  // Fetch live exchange rates & detect approximate IP location once per session
  useEffect(() => {
    let active = true
    fetchLiveExchangeRates().then((rates) => {
      if (active) setFxRates(rates)
    })

    const hasSavedHome = Boolean(localStorage.getItem(HOME_KEY))
    detectApproximateIpLocation().then((ipLoc) => {
      if (!active || !ipLoc) return
      // Always update current location telemetry from current network signal
      setCurrentLocation(ipLoc)
      try {
        localStorage.setItem(CURR_LOC_KEY, JSON.stringify(ipLoc))
      } catch {
        // ignore
      }
      // Only auto-configure home profile if user hasn't already confirmed a permanent home country
      if (!hasSavedHome) {
        setHomeLocation(ipLoc)
        const currCode = ipLoc.currencyCode || getCurrencyForCountry(ipLoc.country).code
        setHomeCurrencyCode(currCode)
        setHomeStatus('detected')
        setWelcomeBannerVisible(true)
      }
    })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(HOME_CURR_OVR_KEY, homeCurrencyCode)
    } catch {
      // ignore
    }
  }, [homeCurrencyCode])

  useEffect(() => {
    try {
      if (localCurrencyOverride) {
        localStorage.setItem(LOCAL_CURR_OVR_KEY, localCurrencyOverride)
      } else {
        localStorage.removeItem(LOCAL_CURR_OVR_KEY)
      }
    } catch {
      // ignore
    }
  }, [localCurrencyOverride])

  const activeLocalCurrencyCode =
    localCurrencyOverride ||
    (currentLocation.country.toLowerCase() !== homeLocation.country.toLowerCase()
      ? currentLocation.currencyCode || getCurrencyForCountry(currentLocation.country).code
      : getCurrencyForCountry(
          CITY_BY_ID[activeCityId]?.countryName || currentTrip.city.countryName,
        ).code)

  function confirmHomeLocation() {
    setHomeLocation((prev) => ({ ...prev, confirmed: true }))
    setWelcomeBannerVisible(false)
  }

  function dismissWelcomeBanner() {
    setWelcomeBannerVisible(false)
  }

  function setHomeCurrencyOverride(code: string) {
    setHomeCurrencyCode(getCurrencyByCode(code).code)
  }

  function setLocalCurrencyOverride(code: string | null) {
    setLocalCurrencyOverrideState(code ? getCurrencyByCode(code).code : null)
  }

  function setSimulatedCurrentLocation(loc: HomeLocation) {
    setCurrentLocation(loc)
    try {
      localStorage.setItem(CURR_LOC_KEY, JSON.stringify(loc))
    } catch {
      // ignore
    }
  }

  async function detectHomeLocation() {
    setHomeStatus('detecting')
    try {
      const detected = await detectBrowserHomeLocation()
      const confirmedLoc = { ...detected, confirmed: true }
      setHomeLocation(confirmedLoc)
      setCurrentLocation(confirmedLoc)
      setHomeCurrencyCode(
        confirmedLoc.currencyCode || getCurrencyForCountry(confirmedLoc.country).code,
      )
      setHomeStatus('detected')
      setWelcomeBannerVisible(false)
    } catch {
      setHomeStatus('manual')
    }
  }

  function setManualHomeLocation(loc: HomeLocation) {
    const confirmedLoc = { ...loc, confirmed: true }
    setHomeLocation(confirmedLoc)
    setHomeCurrencyCode(
      confirmedLoc.currencyCode || getCurrencyForCountry(confirmedLoc.country).code,
    )
    setHomeStatus('manual')
    setWelcomeBannerVisible(false)
  }

  function toggleDestinationCity(city: DiscoveryCity) {
    setSelectedDestinations((prev) => {
      const exists = prev.some((c) => c.id === city.id)
      if (exists) return prev.filter((c) => c.id !== city.id)
      return [...prev, city]
    })
  }

  function removeDestinationCity(cityId: string) {
    setSelectedDestinations((prev) => prev.filter((c) => c.id !== cityId))
  }

  function reorderDestinationCity(cityId: string, dir: 'up' | 'down') {
    setSelectedDestinations((prev) => {
      const idx = prev.findIndex((c) => c.id === cityId)
      if (idx === -1) return prev
      const targetIdx = dir === 'up' ? idx - 1 : idx + 1
      if (targetIdx < 0 || targetIdx >= prev.length) return prev
      const next = [...prev]
      const [moved] = next.splice(idx, 1)
      next.splice(targetIdx, 0, moved)
      return next
    })
  }

  function optimizeDestinationOrder() {
    setSelectedDestinations((prev) => {
      if (prev.length <= 1) return prev
      const asCities = prev.map(discoveryCityToCityFallback)
      const ordered = optimizeCityRouteOrder(asCities, {
        lat: homeLocation.latitude,
        lng: homeLocation.longitude,
      })
      return ordered
        .map((c) => prev.find((p) => p.id === c.id)!)
        .filter(Boolean)
    })
  }

  function clearDestinations() {
    setSelectedDestinations([])
  }

  function toggleSavedAttraction(placeId: string) {
    setSavedAttractionIds((prev) =>
      prev.includes(placeId) ? prev.filter((id) => id !== placeId) : [...prev, placeId],
    )
  }

  function toggleChecklistItem(itemId: string) {
    setCurrentTrip((prev) => ({
      ...prev,
      checklist: (prev.checklist ?? []).map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item,
      ),
    }))
  }

  async function createTrip(prefs: TravelerPreferences): Promise<Itinerary> {
    setIsPlanning(true)
    setPlanError(null)
    const homeCoords = { lat: homeLocation.latitude, lng: homeLocation.longitude }
    try {
      const isMulti = (prefs.cityIds?.length ?? 0) > 1
      if (isMulti) {
        const multi = buildMultiCityItinerary(
          { ...prefs, startingLocation: prefs.startingLocation || homeLocation.label },
          homeCoords,
        )
        setCurrentTrip(multi)
        setActiveCityId(multi.city.id)
        setMessages((prev) => [
          ...prev,
          {
            id: `plan-${Date.now()}`,
            role: 'assistant',
            content: `Built your ${multi.days.length}-day multi-city route (${(multi.selectedCities ?? [multi.city]).map((c) => c.name).join(' → ')}) from ${prefs.startingLocation || homeLocation.label}.`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ])
        return multi
      }

      const result = await generateTripPlan(prefs, homeCoords)
      setCurrentTrip(result.data)
      setActiveCityId(prefs.cityId)
      setMessages((prev) => [
        ...prev,
        {
          id: `plan-${Date.now()}`,
          role: 'assistant',
          content: `Built your ${result.data.preferences.days}-day ${result.data.city.name} OS plan around ${result.data.selectedHotel.name}. ${result.data.aiExplanations[0] ?? ''}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
      return result.data
    } catch {
      const fallback = buildMultiCityItinerary(prefs, homeCoords)
      setCurrentTrip(fallback)
      setPlanError('AI planning encountered an issue. Loaded structured route baseline.')
      return fallback
    } finally {
      setIsPlanning(false)
    }
  }

  async function replanTrip(prompt: string): Promise<string> {
    const cleanPrompt = prompt.trim()
    if (!cleanPrompt) return ''

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: cleanPrompt,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages((prev) => [...prev, userMsg])

    if (effectiveOfflineMode) {
      const targetBundle =
        offlineTrips.find((b) => b.tripId === currentTrip.id) ?? offlineTrips[0] ?? null
      const offlineAns = answerOfflineAssistantQuestion(cleanPrompt, targetBundle)
      const aiMsg: AssistantMessage = {
        id: `a-off-${Date.now() + 1}`,
        role: 'assistant',
        content: offlineAns.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
      setMessages((prev) => [...prev, aiMsg])
      return offlineAns.reply
    }

    const res = await replanTripWithAi(currentTrip, cleanPrompt, {
      homeLocationLabel: homeLocation.label,
      homeCoords: { lat: homeLocation.latitude, lng: homeLocation.longitude },
      homeCurrencyCode,
      localCurrencyCode: activeLocalCurrencyCode,
      fxRates: fxRates.rates,
      bookingCart,
      confirmedBookingsCount: confirmedBookings.length,
      recentMessages: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
    })
    if (res.data.changesSummary.length > 0) {
      setCurrentTrip(res.data.itinerary)
      setActiveCityId(res.data.itinerary.city.id)
    }

    const aiMsg: AssistantMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      content: res.data.replyMessage,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      changesSummary: res.data.changesSummary,
    }
    setMessages((prev) => [...prev, aiMsg])
    return res.data.replyMessage
  }

  function clearMessages() {
    setMessages([
      {
        id: `reset-${Date.now()}`,
        role: 'assistant',
        content: `Started a fresh chat! Active route: ${(currentTrip.selectedCities ?? [currentTrip.city]).map((c) => c.name).join(' → ')} (${currentTrip.days.length} days). Ask me about any destination worldwide, compare cities, convert currencies, or customize your itinerary.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ])
  }

  function removeItem(dayNumber: number, itemId: string) {
    setCurrentTrip((prev) => removeItineraryItem(prev, dayNumber, itemId))
  }

  function moveItem(dayNumber: number, itemId: string, dir: 'up' | 'down') {
    setCurrentTrip((prev) => moveItineraryItem(prev, dayNumber, itemId, dir))
  }

  function replaceItem(dayNumber: number, itemId: string) {
    setCurrentTrip((prev) => replaceItineraryItem(prev, dayNumber, itemId))
  }

  function selectHotel(hotelId: string, liveHotel?: Hotel) {
    setCurrentTrip((prev) => {
      const updated = switchSelectedHotel(prev, hotelId, liveHotel)
      setMessages((msgs) => [
        ...msgs,
        {
          id: `hotel-${Date.now()}`,
          role: 'assistant',
          content: `Updated your stay to ${updated.selectedHotel.name} (${updated.selectedHotel.neighborhood}) and recalculated daily routes & Hotel Fit.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
      return updated
    })
  }

  function saveCurrentTrip() {
    setSavedTrips((prev) => {
      const exists = prev.some((t) => t.id === currentTrip.id)
      if (exists) {
        return prev.map((t) => (t.id === currentTrip.id ? currentTrip : t))
      }
      return [currentTrip, ...prev].slice(0, 10)
    })
  }

  function resetDemoTrip() {
    const demo = createInitialRomeDemo()
    setCurrentTrip(demo)
    setActiveCityId('rome')
  }

  function toggleBookingCartItem(itemId: string) {
    setBookingCart((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, selected: !item.selected } : item)),
    )
  }

  function selectFlightIntoCart(flight: FlightOption, legLabel?: string) {
    const travelers = Math.max(1, currentTrip.preferences.travelers || 1)
    const entry: BookingCartItem = {
      id: `bk-flight-${flight.fromCode}-${flight.toCode}`,
      category: 'flight',
      title: `${flight.fromCode} → ${flight.toCode} • ${flight.carrier} (${flight.flightNumber})`,
      subtitle: `${flight.cabin} • ${flight.departureTime} → ${flight.arrivalTime} (${flight.durationLabel}) • ${flight.baggageIncluded}`,
      dateOrSlot: legLabel || currentTrip.preferences.arrivalDate || 'Scheduled Leg',
      cityName: `${flight.fromCity} to ${flight.toCity}`,
      quantity: travelers,
      unitPriceUsd: flight.priceUsdPerTraveler,
      totalUsd: flight.priceUsdPerTraveler * travelers,
      selected: true,
      sourceTag: flight.sourceTag,
      badge: flight.stops === 0 ? 'Non-stop' : '1 Stop',
    }
    setBookingCart((prev) => {
      const routePrefix = `${flight.fromCode} → ${flight.toCode}`
      const sameRouteIdx = prev.findIndex(
        (i) =>
          i.id === entry.id ||
          (i.category === 'flight' && i.title.startsWith(routePrefix)),
      )
      if (sameRouteIdx !== -1) {
        const next = [...prev]
        next[sameRouteIdx] = entry
        return next
      }
      return [entry, ...prev]
    })
  }

  function selectStayIntoCart(hotel: Hotel, roomTier: string, priceMultiplier: number) {
    const nights = Math.max(1, currentTrip.days.length)
    const nightly = Math.round(hotel.pricePerNightUsd * priceMultiplier)
    const entry: BookingCartItem = {
      id: `bk-stay-${currentTrip.city.id}`,
      category: 'stay',
      title: `${hotel.name} — ${roomTier} (${nights} Nights)`,
      subtitle: `${hotel.neighborhood} • Free Cancellation Eligible`,
      dateOrSlot: `${nights} nights (${currentTrip.preferences.arrivalDate})`,
      cityName: currentTrip.city.name,
      quantity: nights,
      unitPriceUsd: nightly,
      totalUsd: nightly * nights,
      selected: true,
      sourceTag: 'Estimated baseline',
      badge: `${hotel.stars}★ ${roomTier}`,
    }
    setBookingCart((prev) => {
      const idx = prev.findIndex((i) => i.category === 'stay')
      if (idx !== -1) {
        const next = [...prev]
        next[idx] = entry
        return next
      }
      return [entry, ...prev]
    })
  }

  function addCustomCartItem(item: BookingCartItem) {
    setBookingCart((prev) => {
      const idx = prev.findIndex((i) => i.id === item.id)
      if (idx !== -1) {
        const next = [...prev]
        next[idx] = item
        return next
      }
      return [...prev, item]
    })
  }

  function refreshBookingCartFromTrip() {
    setBookingCart(buildTripBookingCart(currentTrip, homeLocation))
  }

  function recordConfirmedBooking(record: BookingRecord) {
    setConfirmedBookings((prev) => {
      const next = prev.filter((b) => b.bookingRef !== record.bookingRef)
      return [record, ...next].slice(0, 20)
    })
    // Mark related stay/rail preparation checklist items done automatically
    setCurrentTrip((prev) => ({
      ...prev,
      checklist: (prev.checklist ?? []).map((chk) =>
        chk.id === 'chk-stay' || chk.id === 'chk-rail' ? { ...chk, done: true } : chk,
      ),
    }))
  }

  async function checkoutBookings(
    details: Omit<CheckoutPayload, 'tripId' | 'items'>,
  ): Promise<{ pending?: boolean; checkoutUrl?: string; record?: BookingRecord }> {
    const res = await submitBookingCheckout({
      ...details,
      tripId: currentTrip.id,
      items: bookingCart,
    })

    if ('checkoutUrl' in res && res.checkoutUrl) {
      return {
        pending: true,
        checkoutUrl: res.checkoutUrl,
        record: (res as CheckoutResponse).record,
      }
    }

    const record = res as BookingRecord
    recordConfirmedBooking(record)
    return { pending: false, record }
  }

  async function toggleSaveHiddenGem(gem: HiddenGem) {
    const exists = savedGemIds.includes(gem.id)
    setSavedGemIds((prev) =>
      exists ? prev.filter((id) => id !== gem.id) : [...prev, gem.id],
    )
    if (!savedAttractionIds.includes(gem.id) && !exists) {
      setSavedAttractionIds((prev) => [...prev, gem.id])
    } else if (exists && savedAttractionIds.includes(gem.id)) {
      setSavedAttractionIds((prev) => prev.filter((id) => id !== gem.id))
    }

    await queueOfflineChange(
      currentTrip.id,
      'toggle-saved-place',
      `${exists ? 'Removed' : 'Saved'} Hidden Gem: ${gem.name}`,
      { gemId: gem.id, saved: !exists },
    )
    const activeOff = await getOfflineTripBundle(currentTrip.id)
    if (activeOff) {
      const nextPlaces = exists
        ? activeOff.savedPlaces.filter((p) => p.id !== gem.id)
        : [
            ...activeOff.savedPlaces.filter((p) => p.id !== gem.id),
            {
              id: gem.id,
              name: gem.name,
              kind: 'hidden-gem' as const,
              cityName: gem.nearestCityName,
              address: gem.address,
              latitude: gem.latitude,
              longitude: gem.longitude,
              notes: gem.aiRecommendationReason,
            },
          ]
      await saveOfflineTripBundle({
        ...activeOff,
        savedPlaces: nextPlaces,
        hiddenGems: activeOff.hiddenGems.some((g) => g.id === gem.id)
          ? activeOff.hiddenGems
          : [gem, ...activeOff.hiddenGems],
      })
    }
    await reloadOfflineState()
  }

  async function addHiddenGemToTrip(gem: HiddenGem): Promise<AddGemScheduleResult> {
    const res = addHiddenGemToItinerary(currentTrip, gem)
    if (!res.alreadyPresent) {
      setCurrentTrip(res.updatedItinerary)
      setMessages((prev) => [
        ...prev,
        {
          id: `gem-add-${Date.now()}`,
          role: 'assistant',
          content: res.explanation,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          changesSummary: [res.explanation, ...res.conflictNotes],
        },
      ])
      await queueOfflineChange(
        currentTrip.id,
        'add-hidden-gem',
        `Scheduled Hidden Gem: ${gem.name} (Day ${res.chosenDayNumber})`,
        { gemId: gem.id, dayNumber: res.chosenDayNumber },
      )
      const activeOff = await getOfflineTripBundle(currentTrip.id)
      if (activeOff) {
        await saveOfflineTripBundle({
          ...activeOff,
          trip: res.updatedItinerary,
        })
      }
      await reloadOfflineState()
    }
    return res
  }

  function setManualOfflineMode(val: boolean) {
    setManualOfflineModeState(val)
    if (!val && isBrowserOnline) {
      void syncNow()
    }
  }

  async function downloadTripForOffline(
    sections: OfflineSectionSelection,
    onProgress?: (pct: number, stage: string) => void,
  ): Promise<OfflineTripBundle> {
    const bundle = await prepareAndDownloadTripBundle({
      trip: currentTrip,
      sections,
      savedPlaceIds: Array.from(new Set([...savedAttractionIds, ...savedGemIds])),
      liveDiscoveredGems,
      bookingCart,
      confirmedBookings,
      onProgress,
    })
    await reloadOfflineState()
    setSyncStatusMessage(`Downloaded "${bundle.title}" cleanly for offline travel.`)
    return bundle
  }

  async function removeOfflineTrip(tripId: string) {
    await deleteOfflineTripBundle(tripId)
    await reloadOfflineState()
  }

  async function clearOfflineMaps(tripId?: string) {
    await clearTripMapTiles(tripId)
    if (tripId) {
      const b = await getOfflineTripBundle(tripId)
      if (b) {
        await saveOfflineTripBundle({
          ...b,
          mapCacheMeta: b.mapCacheMeta
            ? {
                ...b.mapCacheMeta,
                cachedTileCount: 0,
                byteSize: 0,
                tileProviderLabel:
                  'Offline Coordinate & Vector Route Map (Cached OSM tiles cleared)',
              }
            : null,
        })
      }
    } else {
      for (const b of offlineTrips) {
        if (b.mapCacheMeta) {
          await saveOfflineTripBundle({
            ...b,
            mapCacheMeta: {
              ...b.mapCacheMeta,
              cachedTileCount: 0,
              byteSize: 0,
              tileProviderLabel:
                'Offline Coordinate & Vector Route Map (Cached OSM tiles cleared)',
            },
          })
        }
      }
    }
    await reloadOfflineState()
  }

  async function saveOfflineDayNote(tripId: string, dayNumber: number, note: string) {
    const bundle = await getOfflineTripBundle(tripId)
    if (bundle) {
      await saveOfflineTripBundle({
        ...bundle,
        userNotesByDay: {
          ...bundle.userNotesByDay,
          [dayNumber]: note,
        },
      })
    }
    await queueOfflineChange(
      tripId,
      'day-note',
      `Updated Day ${dayNumber} personal travel note`,
      { dayNumber, note },
    )
    await reloadOfflineState()
  }

  async function saveOfflineEmergencyProfile(profile: OfflineEmergencyProfile) {
    const bundle = await getOfflineTripBundle(profile.tripId)
    if (bundle) {
      await saveOfflineTripBundle({
        ...bundle,
        emergencyProfile: {
          ...profile,
          updatedAt: new Date().toISOString(),
        },
      })
    }
    await queueOfflineChange(
      profile.tripId,
      'save-emergency-profile',
      'Updated personal emergency contacts & medical notes',
      { tripId: profile.tripId },
    )
    await reloadOfflineState()
  }

  async function syncNow() {
    setIsSyncing(true)
    try {
      const result = await reconcileAndSyncOfflineData(currentTrip)
      setSyncStatusMessage(result.message)
      await reloadOfflineState()
    } finally {
      setIsSyncing(false)
    }
  }

  const activeOfflineBundle =
    offlineTrips.find((b) => b.tripId === currentTrip.id) ?? offlineTrips[0] ?? null
  const pendingSyncCount = syncQueue.filter(
    (m) => m.status === 'pending' || m.status === 'failed',
  ).length
  const lastSyncedAt = activeOfflineBundle?.lastSyncedAt ?? null

  return (
    <TripContext.Provider
      value={{
        activeCityId,
        setActiveCityId,
        homeLocation,
        currentLocation,
        homeCurrencyCode,
        activeLocalCurrencyCode,
        localCurrencyOverride,
        fxRates,
        welcomeBannerVisible,
        confirmHomeLocation,
        dismissWelcomeBanner,
        setHomeCurrencyOverride,
        setLocalCurrencyOverride,
        setSimulatedCurrentLocation,
        homeStatus,
        detectHomeLocation,
        setManualHomeLocation,
        selectedDestinations,
        toggleDestinationCity,
        removeDestinationCity,
        reorderDestinationCity,
        optimizeDestinationOrder,
        clearDestinations,
        savedAttractionIds,
        toggleSavedAttraction,
        toggleChecklistItem,
        bookingCart,
        confirmedBookings,
        toggleBookingCartItem,
        selectFlightIntoCart,
        selectStayIntoCart,
        addCustomCartItem,
        refreshBookingCartFromTrip,
        checkoutBookings,
        recordConfirmedBooking,
        user,
        authLoading,
        authModalOpen,
        setAuthModalOpen,
        authPromptReason,
        pendingRedirect,
        requestAuthAccess,
        consumePendingRedirect,
        cloudTrips,
        cloudSyncStatus,
        cloudLastSyncedAt,
        loginAccount,
        registerAccount,
        logoutAccount,
        syncNowToCloud,
        loadCloudTrip,
        deleteCloudTrip,
        currentTrip,
        savedTrips,
        isPlanning,
        planError,
        assistantOpen,
        setAssistantOpen,
        messages,
        clearMessages,
        createTrip,
        replanTrip,
        removeItem,
        moveItem,
        replaceItem,
        selectHotel,
        saveCurrentTrip,
        resetDemoTrip,
        savedGemIds,
        liveDiscoveredGems,
        setLiveDiscoveredGems,
        toggleSaveHiddenGem,
        addHiddenGemToTrip,
        isBrowserOnline,
        manualOfflineMode,
        effectiveOfflineMode,
        setManualOfflineMode,
        offlineTrips,
        activeOfflineBundle,
        syncQueue,
        pendingSyncCount,
        isSyncing,
        lastSyncedAt,
        syncStatusMessage,
        reloadOfflineState,
        downloadTripForOffline,
        removeOfflineTrip,
        clearOfflineMaps,
        saveOfflineDayNote,
        saveOfflineEmergencyProfile,
        syncNow,
      }}
    >
      {children}
    </TripContext.Provider>
  )
}

export function useTrip() {
  const ctx = useContext(TripContext)
  if (!ctx) throw new Error('useTrip must be used within TripProvider')
  return ctx
}
