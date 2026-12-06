export type TravelStyle =
  | 'history'
  | 'art'
  | 'food'
  | 'shopping'
  | 'nature'
  | 'photography'
  | 'nightlife'
  | 'relaxation'
  | 'local'
  | 'family'
  | 'adventure'

export type BudgetLevel = 'budget' | 'moderate' | 'premium' | 'luxury'

export type TravelerType = 'solo' | 'couple' | 'family' | 'friends' | 'student' | 'business'

export type DietaryPreference =
  | 'none'
  | 'vegetarian'
  | 'vegan'
  | 'halal'
  | 'gluten-free'

export type TransportPreference = 'balanced' | 'walking' | 'transit' | 'taxi'

export type MobilityRequirement = 'standard' | 'low-walking' | 'step-free'

export type PriceLevel = 1 | 2 | 3 | 4

export type DataSourceTag =
  | 'Demo data'
  | 'Estimated baseline'
  | 'OpenStreetMap'
  | 'Cached API'
  | 'Live API'

export interface CurrencyInfo {
  code: string
  symbol: string
  name: string
}

export interface HomeLocation {
  city: string
  region?: string
  country: string
  countryCode?: string
  label: string
  latitude: number
  longitude: number
  currencyCode?: string
  currencySymbol?: string
  currencyName?: string
  confirmed?: boolean
  source: 'ip-geo' | 'browser-gps' | 'manual'
}

export interface Coordinates {
  lat: number
  lng: number
}

export interface PlaceBase {
  id: string
  cityId: string
  name: string
  category: string
  latitude: number
  longitude: number
  address: string
  neighborhood: string
  description: string
  estimatedVisitDuration: number // minutes
  priceLevel: PriceLevel
  estimatedCostUsd: number
  openingHours: string
  closedDays?: number[] // 0 = Sun, 1 = Mon, ... 6 = Sat
  tags: string[]
  styles: TravelStyle[]
  indoor: boolean
  accessibility: {
    wheelchairAccessible: boolean
    lowWalkingFriendly: boolean
  }
  source: DataSourceTag
  image: string
  website?: string
}

export interface Attraction extends PlaceBase {
  priority: number // 1-10 importance for condensed itineraries
  cluster: string // Geographic cluster e.g. 'Ancient Rome', 'Vatican', 'Historic Center'
  bestTimeOfDay: 'morning' | 'afternoon' | 'evening' | 'any'
  bookingRecommended?: boolean
}

export interface Restaurant extends PlaceBase {
  cuisine: string
  mealTypes: ('breakfast' | 'lunch' | 'dinner' | 'cafe' | 'street-food')[]
  dietaryOptions: DietaryPreference[]
  signatureDish: string
  rating?: number // Clearly marked Demo data
}

export interface Hotel extends PlaceBase {
  rating?: number
  pricePerNightUsd: number
  amenities: string[]
  stars: number
}

export interface TransportOption {
  id: string
  cityId: string
  scope: 'airport-to-hotel' | 'city-transit'
  mode: 'train' | 'metro' | 'bus' | 'taxi' | 'rideshare' | 'walking'
  name: string
  durationMinutes: number
  estimatedCostUsd: number
  frequency: string
  notes: string
  source: DataSourceTag
}

export type EssentialCategory =
  | 'pharmacy'
  | 'hospital'
  | 'atm'
  | 'grocery'
  | 'petrol'
  | 'convenience'
  | 'emergency'
  | 'sim'

export interface EssentialService {
  id: string
  cityId: string
  category: EssentialCategory
  name: string
  latitude: number
  longitude: number
  address: string
  openingHours: string
  phone?: string
  isEmergency?: boolean
  notes: string
  source: DataSourceTag
}

export interface CultureTimelineEvent {
  era: string
  period: string
  title: string
  summary: string
}

export interface CultureGuide {
  cityId: string
  headline: string
  yearsOfHistory: string
  language: string
  currency: string
  emergencyNumber: string
  transitBasics: string
  tippingEtiquette: string
  timeline: CultureTimelineEvent[]
  traditions: string[]
  etiquetteTips: string[]
  visitorAlerts: string[]
}

export interface City {
  id: string
  name: string
  countryId: string
  countryName: string
  region: string
  tagline: string
  overview: string
  latitude: number
  longitude: number
  recommendedDays: number[]
  popularStyles: TravelStyle[]
  bestExperiences: string[]
  heroImage: string
  currencySymbol: string
  timezone: string
  averageDailyBudgetUsd: Record<BudgetLevel, number>
  airportName: string
  airportCode: string
  weatherSummary: string
  isFlagshipDemo?: boolean
}

export interface Country {
  id: string
  name: string
  code: string
  flag: string
  continent: string
  latitude: number
  longitude: number
  overview: string
  bestDurations: string
  popularInterests: TravelStyle[]
  bestKnownExperiences: string[]
  cityIds: string[]
}

export interface DestinationDataset {
  city: City
  attractions: Attraction[]
  restaurants: Restaurant[]
  hotels: Hotel[]
  transportOptions: TransportOption[]
  essentials: EssentialService[]
  culture: CultureGuide
}

export interface TravelerPreferences {
  cityId: string
  cityIds?: string[]
  days: number
  totalBudgetUsd?: number
  styles: TravelStyle[]
  budget: BudgetLevel
  travelers: number
  travelerType: TravelerType
  accommodationPreference: 'boutique' | 'central' | 'budget-stay' | 'luxury'
  dietary: DietaryPreference
  mobility: MobilityRequirement
  preferredTransport: TransportPreference
  startingLocation?: string
  specialRequirements?: string
  arrivalDate: string // YYYY-MM-DD
  departureDate: string
  arrivalTime?: string // HH:MM
  selectedHotelId?: string
  rainyDays?: number[] // day numbers (1-indexed) simulated/detected as rainy
  noEarlyMornings?: boolean
  avoidLongWalking?: boolean
  excludeShopping?: boolean
  extraFoodFocus?: boolean
}

export interface ItineraryItem {
  id: string
  placeId: string
  type: 'attraction' | 'restaurant' | 'break' | 'hotel-base'
  title: string
  category: string
  startTime: string // HH:MM
  endTime: string // HH:MM
  durationMinutes: number
  latitude: number
  longitude: number
  address: string
  neighborhood: string
  description: string
  estimatedCostUsd: number
  distanceToNextKm: number
  travelTimeToNextMin: number
  travelModeToNext: 'walking' | 'metro' | 'taxi' | 'bus'
  openingStatus: string
  indoor: boolean
  aiReason: string
  image: string
  source: DataSourceTag
  tags: string[]
  website?: string
}

export interface ItineraryDay {
  dayNumber: number
  dateLabel: string
  dayOfWeek: number // 0 = Sun ... 6 = Sat
  weekdayName: string
  theme: string
  clusterSummary: string
  weatherCondition: 'sunny' | 'partly-cloudy' | 'rainy'
  items: ItineraryItem[]
  totalEstimatedCostUsd: number
  totalDistanceKm: number
  totalTravelTimeMin: number
  aiNotes: string[]
}

export interface ConflictResolution {
  id: string
  severity: 'resolved' | 'warning'
  type: 'closure' | 'weather' | 'distance' | 'timing' | 'budget' | 'hotel-proximity' | 'duration'
  message: string
  actionTaken: string
}

export interface AgentTraceStep {
  step:
    | 'Understand'
    | 'Retrieve'
    | 'Evaluate'
    | 'Plan'
    | 'Validate'
    | 'Optimize'
    | 'Connect'
    | 'Re-plan'
  summary: string
  detail: string
  durationMs: number
}

export interface HotelFitResult {
  hotel: Hotel
  score: number // 0-100
  avgDistanceToItineraryKm: number
  budgetMatch: 'Ideal' | 'Within Range' | 'Stretch'
  explanation: string
}

export interface BudgetBreakdown {
  flights: number
  accommodation: number
  transportation: number
  food: number
  attractions: number
  shopping: number
  emergency: number
  total: number
  perDay: number
  sourceTag: DataSourceTag
}

export interface CitySegment {
  cityId: string
  cityName: string
  countryName: string
  latitude: number
  longitude: number
  daysAllocated: number
  arrivalFrom: string
  transitMode: string
  estimatedTransitCostUsd: number
  estimatedTransitHours: number
}

export interface ChecklistItem {
  id: string
  label: string
  category: 'Booking' | 'Packing' | 'Transit' | 'Safety'
  done: boolean
}

export type FlightCabin = 'Economy' | 'Premium Economy' | 'Business'

export interface FlightOption {
  id: string
  carrier: string
  carrierCode: string
  flightNumber: string
  fromCity: string
  fromCode: string
  toCity: string
  toCode: string
  departureTime: string
  arrivalTime: string
  durationLabel: string
  stops: 0 | 1
  cabin: FlightCabin
  priceUsdPerTraveler: number
  baggageIncluded: string
  refundable: boolean
  sourceTag: DataSourceTag
}

export type BookingCategory = 'flight' | 'stay' | 'transport' | 'activity'

export interface BookingCartItem {
  id: string
  category: BookingCategory
  title: string
  subtitle: string
  dateOrSlot: string
  cityName: string
  quantity: number
  unitPriceUsd: number
  totalUsd: number
  selected: boolean
  sourceTag: DataSourceTag
  badge?: string
}

export interface ConfirmedVoucher {
  voucherCode: string
  pnr: string
  category: BookingCategory
  title: string
  subtitle: string
  dateOrSlot: string
  totalUsd: number
  status: string
  issuedAt: string
}

export interface BookingRecord {
  bookingRef: string
  tripId: string
  createdAt: string
  travelerName: string
  travelerEmail: string
  travelerPhone: string
  paymentMethod: 'stripe-checkout' | 'razorpay' | 'card-test' | 'upi-sandbox' | 'wallet-sandbox'
  subtotalUsd: number
  taxesAndFeesUsd: number
  discountUsd: number
  totalPaidUsd: number
  promoCode?: string
  status: string
  stripeSessionId?: string
  verifiedAt?: string
  vouchers: ConfirmedVoucher[]
  mode: 'api-verified' | 'local-sandbox'
}

export interface Itinerary {
  id: string
  createdAt: string
  updatedAt: string
  preferences: TravelerPreferences
  city: City
  selectedCities?: City[]
  citySegments?: CitySegment[]
  selectedHotel: Hotel
  hotelFits: HotelFitResult[]
  days: ItineraryDay[]
  conflictsResolved: ConflictResolution[]
  aiExplanations: string[]
  agentTrace: AgentTraceStep[]
  totalEstimatedCostUsd: number
  totalDistanceKm: number
  budgetBreakdown?: BudgetBreakdown
  checklist?: ChecklistItem[]
  mode: 'ai-agent' | 'demo-fallback'
  lastReplanPrompt?: string
}

export type HiddenGemCategory =
  | 'secret-beach'
  | 'hidden-waterfall'
  | 'mountain-village'
  | 'food-street'
  | 'quiet-viewpoint'
  | 'cultural-village'
  | 'historic-gem'
  | 'nature-trail'
  | 'local-experience'
  | 'photography-spot'

export type VerificationStatus =
  | 'verified-geo-baseline'
  | 'wikipedia-geosearch'
  | 'ai-estimated'

export interface HiddenGem {
  id: string
  name: string
  countryId: string
  countryName: string
  cityId: string
  nearestCityName: string
  category: HiddenGemCategory
  latitude: number
  longitude: number
  address: string
  neighborhood: string
  description: string
  aiRecommendationReason: string
  image: string
  estimatedVisitDurationMin: number
  estimatedCostUsd: number | null // null when unknown / unpriced
  costIsEstimated: boolean
  bestTimeToVisit?: string
  suitableSeasons: string[]
  styles: TravelStyle[]
  indoor: boolean
  accessibilityNote: string
  safetyNote: string
  sourcedRating?: number
  sourcedReviewCount?: number
  verificationStatus: VerificationStatus
  sourceLabel: string
  tags: string[]
}

export interface LocalPhrase {
  phrase: string
  pronunciation: string
  meaning: string
  context: string
}

export interface OfflineSectionSelection {
  itinerary: boolean
  destinationGuides: boolean
  hiddenGems: boolean
  mapsAndRoutes: boolean
  bookings: boolean
  importantAddresses: boolean
  documents: boolean
  emergencyInfo: boolean
  savedPlaces: boolean
  localPhrases: boolean
}

export interface OfflineDocument {
  id: string
  tripId: string
  title: string
  category: 'ticket' | 'hotel-voucher' | 'passport-id' | 'visa-insurance' | 'custom-note' | 'other'
  fileName: string
  mimeType: string
  sizeBytes: number
  dataUrl: string
  uploadedAt: string
  source: 'booking-voucher' | 'user-upload'
}

export interface OfflineEmergencyContact {
  id: string
  name: string
  relation: string
  phone: string
  notes?: string
}

export interface OfflineEmergencyProfile {
  tripId: string
  countryName: string
  verifiedEmergencyNumber: string
  verifiedNumberSource: string
  embassyGuidance: string
  hotelName: string
  hotelAddress: string
  hotelPhone?: string
  userMedicalNotes: string
  userInsurancePolicy: string
  userContacts: OfflineEmergencyContact[]
  updatedAt: string
}

export interface OfflineMapCacheMeta {
  tripId: string
  centerLat: number
  centerLng: number
  cachedTileCount: number
  zoomLevels: number[]
  bounds: { south: number; west: number; north: number; east: number }
  vectorStopsCount: number
  tileProviderLabel: string
  cachedAt: string
  byteSize: number
}

export interface OfflineTripBundle {
  tripId: string
  title: string
  routeSummary: string
  trip: Itinerary
  hiddenGems: HiddenGem[]
  savedPlaces: Array<{
    id: string
    name: string
    kind: 'attraction' | 'restaurant' | 'hotel' | 'hidden-gem' | 'essential'
    cityName: string
    address: string
    latitude: number
    longitude: number
    notes?: string
  }>
  cityGuides: Array<{
    cityId: string
    cityName: string
    countryName: string
    overview: string
    culture: CultureGuide
    essentials: EssentialService[]
    restaurants: Restaurant[]
    hotels: Hotel[]
    attractions: Attraction[]
  }>
  bookingRecords: BookingRecord[]
  pendingCartItems: BookingCartItem[]
  localPhrases: {
    language: string
    phrases: LocalPhrase[]
  }
  emergencyProfile: OfflineEmergencyProfile
  mapCacheMeta: OfflineMapCacheMeta | null
  userNotesByDay: Record<number, string>
  downloadedSections: OfflineSectionSelection
  downloadedAt: string
  lastSyncedAt: string
  lastVerifiedAt: string
  byteSize: number
  version: number
}

export type SyncMutationType =
  | 'day-note'
  | 'toggle-checklist'
  | 'toggle-saved-place'
  | 'add-hidden-gem'
  | 'save-emergency-profile'
  | 'add-document'

export interface SyncMutation {
  id: string
  tripId: string
  type: SyncMutationType
  payload: Record<string, unknown>
  createdAt: string
  status: 'pending' | 'synced' | 'conflict-merged' | 'failed'
  detail: string
}

