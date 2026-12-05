import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  MapPin,
  SkipForward,
  Sparkles,
} from 'lucide-react'
import { useTrip } from '../context/TripContext'
import { DualPrice } from '../components/DualPrice'
import { CITY_BY_ID, CITIES } from '../data/countries'
import type {
  BudgetLevel,
  DietaryPreference,
  MobilityRequirement,
  TransportPreference,
  TravelerPreferences,
  TravelerType,
  TravelStyle,
} from '../types/trip'

const TOTAL_STEPS = 9

const INTEREST_OPTIONS: Array<{ id: string; label: string; style: TravelStyle }> = [
  { id: 'history', label: 'Historical places', style: 'history' },
  { id: 'beaches', label: 'Beaches & coast', style: 'relaxation' },
  { id: 'mountains', label: 'Mountains & scenery', style: 'nature' },
  { id: 'shopping', label: 'Shopping & markets', style: 'shopping' },
  { id: 'food', label: 'Culinary & street food', style: 'food' },
  { id: 'nightlife', label: 'Nightlife & evenings', style: 'nightlife' },
  { id: 'photography', label: 'Photography spots', style: 'photography' },
  { id: 'adventure', label: 'Adventure activities', style: 'adventure' },
]

const TRAVEL_STYLE_OPTIONS: Array<{
  id:
    | 'adventure'
    | 'luxury'
    | 'budget'
    | 'relaxation'
    | 'history'
    | 'nature'
    | 'food'
    | 'art'
    | 'photography'
    | 'local'
  label: string
  style: TravelStyle
}> = [
  { id: 'adventure', label: 'Adventure', style: 'adventure' },
  { id: 'luxury', label: 'Luxury', style: 'relaxation' },
  { id: 'budget', label: 'Budget Smart', style: 'local' },
  { id: 'relaxation', label: 'Relaxation & Wellness', style: 'relaxation' },
  { id: 'history', label: 'Cultural Exploration', style: 'history' },
  { id: 'nature', label: 'Nature & Wildlife', style: 'nature' },
  { id: 'food', label: 'Food & Culinary', style: 'food' },
  { id: 'art', label: 'Art & Architecture', style: 'art' },
  { id: 'photography', label: 'Photography & Views', style: 'photography' },
  { id: 'local', label: 'Local Neighborhoods', style: 'local' },
]

export function PlanTripPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { homeLocation, selectedDestinations, createTrip, isPlanning } = useTrip()

  const queryCity = searchParams.get('city')
  const queryDays = Number(searchParams.get('days'))

  const targetCities = useMemo(() => {
    if (selectedDestinations.length > 0) {
      return selectedDestinations.map((d) => ({
        id: d.id,
        name: d.name,
        countryName: d.countryName,
        budgetPerDay: d.estimatedDailyBudgetUsd,
      }))
    }
    if (queryCity && CITY_BY_ID[queryCity]) {
      const c = CITY_BY_ID[queryCity]
      return [
        {
          id: c.id,
          name: c.name,
          countryName: c.countryName,
          budgetPerDay: c.averageDailyBudgetUsd.moderate,
        },
      ]
    }
    const fallback = CITY_BY_ID['tokyo'] ?? CITIES[0]
    return [
      {
        id: fallback.id,
        name: fallback.name,
        countryName: fallback.countryName,
        budgetPerDay: fallback.averageDailyBudgetUsd.moderate,
      },
    ]
  }, [selectedDestinations, queryCity])

  const [step, setStep] = useState(1)
  const [totalBudgetUsd, setTotalBudgetUsd] = useState(2800)
  const [days, setDays] = useState(
    queryDays >= 1 && queryDays <= 30
      ? queryDays
      : Math.max(4, Math.min(14, targetCities.length * 3)),
  )
  const [travelerType, setTravelerType] = useState<TravelerType>('couple')
  const [travelers, setTravelers] = useState(2)
  const [selectedStyleIds, setSelectedStyleIds] = useState<
    Array<(typeof TRAVEL_STYLE_OPTIONS)[number]['id']>
  >(['history', 'food'])
  const [interests, setInterests] = useState<TravelStyle[]>(['history', 'food', 'photography'])
  const [accommodationPreference, setAccommodationPreference] =
    useState<TravelerPreferences['accommodationPreference']>('central')
  const [preferredTransport, setPreferredTransport] = useState<TransportPreference>('balanced')
  const [startingLocation, setStartingLocation] = useState(homeLocation.label)
  const [dietary, setDietary] = useState<DietaryPreference>('none')
  const [mobility, setMobility] = useState<MobilityRequirement>('standard')
  const [specialRequirements, setSpecialRequirements] = useState('')

  const derivedBudgetTier: BudgetLevel = useMemo(() => {
    const perDay = totalBudgetUsd / Math.max(1, days)
    if (perDay < 130) return 'budget'
    if (perDay < 260) return 'moderate'
    if (perDay < 460) return 'premium'
    return 'luxury'
  }, [totalBudgetUsd, days])

  function toggleTravelStyleOption(id: (typeof TRAVEL_STYLE_OPTIONS)[number]['id']) {
    setSelectedStyleIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id],
    )
  }

  function toggleInterest(style: TravelStyle) {
    setInterests((prev) =>
      prev.includes(style)
        ? prev.length > 1
          ? prev.filter((s) => s !== style)
          : prev
        : [...prev, style],
    )
  }

  async function handleGenerateJourney() {
    const mappedPrimaryStyles = selectedStyleIds
      .map((id) => TRAVEL_STYLE_OPTIONS.find((opt) => opt.id === id)?.style)
      .filter(Boolean) as TravelStyle[]
    const mergedStyles = Array.from(new Set<TravelStyle>([...mappedPrimaryStyles, ...interests]))
    const hasLuxury = selectedStyleIds.includes('luxury')
    const hasBudget = selectedStyleIds.includes('budget')
    const resolvedBudget: BudgetLevel =
      hasLuxury && !hasBudget
        ? 'luxury'
        : hasBudget && !hasLuxury
          ? 'budget'
          : derivedBudgetTier

    const arr = new Date('2026-12-06T00:00:00')
    arr.setDate(arr.getDate() + Math.max(1, days))
    const depIso = arr.toISOString().slice(0, 10)

    const prefs: TravelerPreferences = {
      cityId: targetCities[0].id,
      cityIds: targetCities.map((c) => c.id),
      days: Math.max(1, Math.min(30, days)),
      totalBudgetUsd,
      styles: mergedStyles,
      budget: resolvedBudget,
      travelers,
      travelerType,
      accommodationPreference,
      dietary,
      mobility,
      preferredTransport,
      startingLocation: startingLocation.trim() || homeLocation.label,
      specialRequirements: specialRequirements.trim() || undefined,
      arrivalDate: '2026-12-06',
      departureDate: depIso,
    }
    const created = await createTrip(prefs)
    navigate(`/itinerary/${created.id}`)
  }

  const progressPct = Math.round((step / TOTAL_STEPS) * 100)

  const questionMeta = [
    {
      title: 'What is your total travel budget?',
      subtitle: 'Helps TripMind AI calibrate flights, stays, attractions, and dining tiers.',
      optional: false,
    },
    {
      title: 'How many days are available?',
      subtitle: `We’ll balance daily pacing across ${targetCities.map((c) => c.name).join(', ')}.`,
      optional: false,
    },
    {
      title: 'Who are you travelling with?',
      subtitle: 'Adapts group pacing, room tiers, and dining styles automatically.',
      optional: false,
    },
    {
      title: 'What is your preferred travel style?',
      subtitle: 'Select one or multiple styles to blend your itinerary rhythm.',
      optional: false,
    },
    {
      title: 'What interests you most?',
      subtitle: 'Select all experiences you want prioritized along daily routes.',
      optional: false,
    },
    {
      title: 'What is your preferred accommodation?',
      subtitle: 'Used to score hotels by route proximity and comfort tier.',
      optional: true,
    },
    {
      title: 'What is your transportation preference?',
      subtitle: 'Controls walking tolerance vs metro, rail, or private transfers.',
      optional: true,
    },
    {
      title: 'What is your starting location?',
      subtitle: 'Used to optimize arrival city order and baseline flight estimates.',
      optional: false,
    },
    {
      title: 'Any special requirements?',
      subtitle: 'Add dietary needs, accessibility preferences, or pacing notes.',
      optional: true,
    },
  ][step - 1]

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 pb-24 sm:px-6 space-y-6">
      {/* Top Selected Route Recap */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0A152C]/85 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#38D9FF]">
            Route Queue
          </span>
          {targetCities.map((c, idx) => (
            <span
              key={c.id}
              className="inline-flex items-center gap-1 rounded-full border border-[#38D9FF]/30 bg-[#38D9FF]/10 px-2.5 py-0.5 text-white font-medium"
            >
              <MapPin className="h-3 w-3 text-[#38D9FF]" />
              {idx + 1}. {c.name}
            </span>
          ))}
        </div>
        <Link
          to={`/discover/${targetCities[0]?.countryName?.toLowerCase() || 'japan'}`}
          className="text-[#38D9FF] hover:underline font-medium"
        >
          Edit Cities
        </Link>
      </div>

      {/* Dynamic Conversational Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-[#38D9FF]">
            AI CONSULTATION • STEP {step} OF {TOTAL_STEPS}
          </span>
          <span className="text-[#94A3B8]">{progressPct}% complete</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#38D9FF] to-[#9270FF] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Conversational AI Assistant Question Card */}
      <div className="rounded-3xl border border-[#38D9FF]/25 bg-[#09142B]/90 backdrop-blur-xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#38D9FF]/25 to-[#9270FF]/25 border border-[#38D9FF]/40 text-[#38D9FF]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#94A3B8]">
              TripMind AI Travel Architect
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
              {questionMeta.title}
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">{questionMeta.subtitle}</p>
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-4 pt-2"
          >
            {step === 1 && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-white/10 bg-[#050B18] p-5 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-[#94A3B8]">Estimated Total Budget</span>
                    <DualPrice
                      usd={totalBudgetUsd}
                      localCountry={targetCities[0]?.countryName}
                      className="font-display text-2xl sm:text-3xl font-bold text-[#ff98a2]"
                      subClassName="text-xs text-[#b0b0b0] font-normal"
                    />
                  </div>
                  <input
                    type="range"
                    min={600}
                    max={15000}
                    step={200}
                    value={totalBudgetUsd}
                    onChange={(e) => setTotalBudgetUsd(Number(e.target.value))}
                    className="w-full accent-[#38D9FF]"
                  />
                  <div className="flex justify-between items-center gap-2 text-[11px] text-[#64748B]">
                    <span>
                      <DualPrice
                        usd={600}
                        localCountry={targetCities[0]?.countryName}
                        className="text-[#94A3B8]"
                        subClassName="text-[10px] text-[#64748B]"
                      />{' '}
                      (Backpack)
                    </span>
                    <span>Tier: {derivedBudgetTier.toUpperCase()}</span>
                    <span>
                      <DualPrice
                        usd={15000}
                        localCountry={targetCities[0]?.countryName}
                        suffix="+"
                        className="text-[#94A3B8]"
                        subClassName="text-[10px] text-[#64748B]"
                      />{' '}
                      (Luxury)
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[1200, 2800, 5000, 9500].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTotalBudgetUsd(preset)}
                      className={`rounded-xl border py-2.5 px-2 text-xs font-semibold transition ${
                        totalBudgetUsd === preset
                          ? 'border-[#38D9FF] bg-[#38D9FF]/15 text-[#38D9FF]'
                          : 'border-white/10 bg-white/5 text-[#CBD5E1] hover:border-white/25'
                      }`}
                    >
                      <DualPrice
                        usd={preset}
                        localCountry={targetCities[0]?.countryName}
                        stacked
                        className="font-semibold"
                        subClassName="text-[10px] font-normal opacity-80"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 gap-2">
                  {[2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 18, 21, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDays(d)}
                      className={`rounded-xl border py-2.5 text-xs sm:text-sm font-semibold transition ${
                        days === d
                          ? 'border-[#38D9FF] bg-[#38D9FF] text-[#050B18] shadow-md'
                          : 'border-white/12 bg-[#050B18] text-white hover:border-[#38D9FF]/50'
                      }`}
                    >
                      {d} Days
                    </button>
                  ))}
                </div>

                {/* Custom Duration Input for 1–30 Days */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#050B18] px-4 py-3 text-xs">
                  <span className="text-[#CBD5E1] font-medium">
                    Custom trip duration (supports 1 to 30 days)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDays((d) => Math.max(1, d - 1))}
                      aria-label="Decrease days"
                      className="h-8 w-8 rounded-lg border border-white/15 bg-white/5 font-bold text-white hover:border-[#38D9FF]"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      aria-label="Custom number of days"
                      min={1}
                      max={30}
                      value={days}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        if (Number.isFinite(v)) {
                          setDays(Math.max(1, Math.min(30, Math.round(v))))
                        }
                      }}
                      className="w-16 rounded-lg border border-[#38D9FF]/40 bg-[#09142B] py-1.5 text-center font-mono text-sm font-bold text-[#38D9FF] focus:outline-none focus:border-[#38D9FF]"
                    />
                    <button
                      type="button"
                      onClick={() => setDays((d) => Math.min(30, d + 1))}
                      aria-label="Increase days"
                      className="h-8 w-8 rounded-lg border border-white/15 bg-white/5 font-bold text-white hover:border-[#38D9FF]"
                    >
                      +
                    </button>
                  </div>
                </div>

                <p className="text-xs text-[#94A3B8]">
                  Selected: <strong className="text-[#38D9FF]">{days} Days</strong> • Recommended
                  pace: ~{Math.max(1, Math.floor(days / targetCities.length))}–
                  {Math.max(2, Math.ceil(days / targetCities.length))} days per selected city.
                </p>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {(
                    [
                      { id: 'solo', label: 'Solo', defaultCount: 1 },
                      { id: 'couple', label: 'Couple', defaultCount: 2 },
                      { id: 'family', label: 'Family', defaultCount: 4 },
                      { id: 'friends', label: 'Friends', defaultCount: 3 },
                      { id: 'business', label: 'Business', defaultCount: 1 },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setTravelerType(opt.id)
                        setTravelers(opt.defaultCount)
                      }}
                      className={`rounded-xl border py-3 px-3 text-xs font-semibold transition ${
                        travelerType === opt.id
                          ? 'border-[#38D9FF] bg-[#38D9FF]/20 text-[#38D9FF]'
                          : 'border-white/12 bg-[#050B18] text-white hover:border-white/30'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#050B18] px-4 py-3 text-xs">
                  <span className="text-[#CBD5E1]">Total travelers</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setTravelers((n) => Math.max(1, n - 1))}
                      className="h-7 w-7 rounded-lg border border-white/15 bg-white/5 font-bold"
                    >
                      -
                    </button>
                    <span className="font-mono text-sm font-bold text-[#38D9FF]">{travelers}</span>
                    <button
                      type="button"
                      onClick={() => setTravelers((n) => Math.min(10, n + 1))}
                      className="h-7 w-7 rounded-lg border border-white/15 bg-white/5 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span>Choose one or multiple styles</span>
                  <span className="font-mono font-semibold text-[#38D9FF]">
                    {selectedStyleIds.length} Selected
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {TRAVEL_STYLE_OPTIONS.map((s) => {
                    const selected = selectedStyleIds.includes(s.id)
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleTravelStyleOption(s.id)}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3.5 text-left text-xs font-semibold transition ${
                          selected
                            ? 'border-[#38D9FF] bg-[#38D9FF]/20 text-[#38D9FF] shadow-sm'
                            : 'border-white/12 bg-[#050B18] text-[#E2E8F0] hover:border-white/30'
                        }`}
                      >
                        <span>{s.label}</span>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="grid grid-cols-2 gap-2.5">
                {INTEREST_OPTIONS.map((item) => {
                  const selected = interests.includes(item.style)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleInterest(item.style)}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-xs font-semibold transition ${
                        selected
                          ? 'border-[#38D9FF] bg-[#38D9FF]/15 text-[#38D9FF]'
                          : 'border-white/12 bg-[#050B18] text-[#CBD5E1] hover:border-white/30'
                      }`}
                    >
                      <span>{item.label}</span>
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </button>
                  )
                })}
              </div>
            )}

            {step === 6 && (
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { id: 'boutique', label: 'Boutique Design Stay', desc: 'Character neighborhoods & local cafes' },
                    { id: 'central', label: 'Central City Hotel', desc: 'Minimal transit to core landmarks' },
                    { id: 'luxury', label: 'Luxury Resort / 5-Star', desc: 'Full-service concierge & views' },
                    { id: 'budget-stay', label: 'Smart Budget / Hostel', desc: 'Clean transit-linked value stays' },
                  ] as const
                ).map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setAccommodationPreference(acc.id)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      accommodationPreference === acc.id
                        ? 'border-[#38D9FF] bg-[#38D9FF]/15 text-white'
                        : 'border-white/12 bg-[#050B18] text-[#CBD5E1] hover:border-white/30'
                    }`}
                  >
                    <p className="text-xs font-bold">{acc.label}</p>
                    <p className="text-[11px] text-[#94A3B8] mt-1">{acc.desc}</p>
                  </button>
                ))}
              </div>
            )}

            {step === 7 && (
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { id: 'balanced', label: 'Balanced Walk + Rail', desc: 'Walk inside clusters, rail between hubs' },
                    { id: 'transit', label: 'High-Speed Rail & Metro', desc: 'Fastest urban & inter-city trains' },
                    { id: 'walking', label: 'Walking-Focused', desc: 'Scenic neighborhood strolls prioritized' },
                    { id: 'taxi', label: 'Private Car & Rideshare', desc: 'Door-to-door comfort & luggage ease' },
                  ] as const
                ).map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => setPreferredTransport(tr.id)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      preferredTransport === tr.id
                        ? 'border-[#38D9FF] bg-[#38D9FF]/15 text-white'
                        : 'border-white/12 bg-[#050B18] text-[#CBD5E1] hover:border-white/30'
                    }`}
                  >
                    <p className="text-xs font-bold">{tr.label}</p>
                    <p className="text-[11px] text-[#94A3B8] mt-1">{tr.desc}</p>
                  </button>
                ))}
              </div>
            )}

            {step === 8 && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={startingLocation}
                  onChange={(e) => setStartingLocation(e.target.value)}
                  placeholder="e.g., Visakhapatnam, India"
                  className="w-full rounded-xl border border-white/15 bg-[#050B18] px-4 py-3 text-sm text-white focus:border-[#38D9FF] focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  {[
                    homeLocation.label,
                    'Visakhapatnam, India',
                    'Hyderabad, India',
                    'Mumbai, India',
                    'London, UK',
                    'New York, USA',
                  ]
                    .filter((v, i, arr) => arr.indexOf(v) === i)
                    .map((origin) => (
                      <button
                        key={origin}
                        type="button"
                        onClick={() => setStartingLocation(origin)}
                        className={`rounded-full border px-3 py-1 text-xs transition ${
                          startingLocation === origin
                            ? 'border-[#38D9FF] bg-[#38D9FF]/15 text-[#38D9FF]'
                            : 'border-white/12 bg-white/5 text-[#CBD5E1]'
                        }`}
                      >
                        {origin}
                      </button>
                    ))}
                </div>
              </div>
            )}

            {step === 9 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#94A3B8] mb-1.5">
                      Dietary Preference
                    </label>
                    <select
                      value={dietary}
                      onChange={(e) => setDietary(e.target.value as DietaryPreference)}
                      className="w-full rounded-xl border border-white/15 bg-[#050B18] px-3 py-2.5 text-xs text-white focus:border-[#38D9FF] focus:outline-none"
                    >
                      <option value="none">No restrictions</option>
                      <option value="vegetarian">Vegetarian</option>
                      <option value="vegan">Vegan</option>
                      <option value="halal">Halal</option>
                      <option value="gluten-free">Gluten-Free</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#94A3B8] mb-1.5">
                      Mobility & Pacing
                    </label>
                    <select
                      value={mobility}
                      onChange={(e) => setMobility(e.target.value as MobilityRequirement)}
                      className="w-full rounded-xl border border-white/15 bg-[#050B18] px-3 py-2.5 text-xs text-white focus:border-[#38D9FF] focus:outline-none"
                    >
                      <option value="standard">Standard daily walking</option>
                      <option value="low-walking">Low-walking relaxed pacing</option>
                      <option value="step-free">Step-free / wheelchair friendly</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#94A3B8] mb-1.5">
                    Additional Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={specialRequirements}
                    onChange={(e) => setSpecialRequirements(e.target.value)}
                    placeholder="e.g., Travelling with elderly parents, prefer boutique coffee stops, avoid early mornings..."
                    className="w-full rounded-xl border border-white/15 bg-[#050B18] px-3.5 py-2.5 text-xs text-white placeholder:text-[#64748B] focus:border-[#38D9FF] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Bottom Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || isPlanning}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#E2E8F0] hover:bg-white/10 disabled:opacity-30 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          <div className="flex items-center gap-2.5">
            {questionMeta.optional && step < TOTAL_STEPS && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-medium text-[#94A3B8] hover:text-white transition"
              >
                <SkipForward className="h-3.5 w-3.5" />
                Skip
              </button>
            )}

            {step < TOTAL_STEPS ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#38D9FF] to-[#3478FF] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#050B18] shadow-lg hover:brightness-110 transition"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isPlanning}
                onClick={handleGenerateJourney}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#38D9FF] via-[#3478FF] to-[#9270FF] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg hover:brightness-110 disabled:opacity-50 transition"
              >
                <Compass className="h-4 w-4" />
                {isPlanning ? 'Architecting Your Journey…' : 'Generate Complete Trip Plan'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
