import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BedDouble,
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  CloudRain,
  CloudSun,
  Cpu,
  CreditCard,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  Footprints,
  Hotel,
  ListChecks,
  MapPin,
  MessageSquare,
  Navigation,
  Plane,
  RefreshCw,
  Route,
  Shuffle,
  Sparkles,
  Sun,
  Ticket,
  Train,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react'
import { EditorialImage } from '../components/EditorialImage'
import { DualPrice } from '../components/DualPrice'
import { OfflineDownloadModal } from '../components/OfflineDownloadModal'
import {
  Kinetic3DText,
  Spatial3DCard,
  useLenisChoreography,
} from '../components/motion/LenisEffects'
import {
  AnimatedRouteGraph,
  AnimatedSpringBar,
} from '../components/motion/FramerGraphMotion'
import { ReplanModal } from '../components/ReplanModal'
import { SmartMap } from '../components/SmartMap'
import { useTrip } from '../context/TripContext'
import { getDestinationDataset } from '../data'
import { buildExternalNavUrl } from '../services/config'
import { fetchLiveWeatherByCoords, type LiveWeatherReport } from '../services/weatherAndGeoService'
import type { ItineraryItem } from '../types/trip'

type DashboardTab = 'budget' | 'checklist' | 'saved' | 'transit'

export function ItineraryPage() {
  const {
    currentTrip,
    removeItem,
    moveItem,
    replaceItem,
    setAssistantOpen,
    savedAttractionIds,
    toggleSavedAttraction,
    toggleChecklistItem,
    bookingCart,
    confirmedBookings,
  } = useTrip()

  const rootRef = useRef<HTMLDivElement | null>(null)
  const [selectedDayNum, setSelectedDayNum] = useState<number>(1)
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null)
  const [detailItem, setDetailItem] = useState<ItineraryItem | null>(null)
  const [replanOpen, setReplanOpen] = useState(false)
  const [offlineModalOpen, setOfflineModalOpen] = useState(false)
  const [showAgentTrace, setShowAgentTrace] = useState(false)
  const [activeTab, setActiveTab] = useState<DashboardTab>('budget')
  const [liveWeather, setLiveWeather] = useState<LiveWeatherReport | null>(null)

  useEffect(() => {
    if (selectedDayNum > currentTrip.days.length) {
      queueMicrotask(() => setSelectedDayNum(1))
    }
  }, [currentTrip.days.length, selectedDayNum])

  useEffect(() => {
    let mounted = true
    fetchLiveWeatherByCoords(
      currentTrip.city.latitude,
      currentTrip.city.longitude,
      currentTrip.city.weatherSummary,
    ).then((report) => {
      if (mounted) setLiveWeather(report)
    })
    return () => {
      mounted = false
    }
  }, [currentTrip.city.latitude, currentTrip.city.longitude, currentTrip.city.weatherSummary])

  const activeDay =
    currentTrip.days.find((d) => d.dayNumber === selectedDayNum) ?? currentTrip.days[0]

  let accDays = 0
  let activeDayCityId = currentTrip.city.id
  for (const seg of currentTrip.citySegments ?? []) {
    accDays += seg.daysAllocated
    if (activeDay.dayNumber <= accDays) {
      activeDayCityId = seg.cityId
      break
    }
  }
  const dataset = getDestinationDataset(activeDayCityId)
  const activeDayHotel =
    activeDayCityId === currentTrip.city.id ? currentTrip.selectedHotel : dataset.hotels[0]
  const routeCities = currentTrip.selectedCities ?? [currentTrip.city]
  const budget = currentTrip.budgetBreakdown

  const allItineraryPlaces = currentTrip.days.flatMap((d) => d.items)
  const savedPlaces = allItineraryPlaces.filter((item) => savedAttractionIds.includes(item.placeId))

  useLenisChoreography(rootRef, [currentTrip.id])

  return (
    <div ref={rootRef} className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      {/* LIVE TRIP DASHBOARD TOP HEADER */}
      <div className="space-glass rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[#38D9FF]/20 border border-[#38D9FF]/45 px-3 py-0.5 font-semibold text-[#38D9FF]">
              {routeCities.map((c) => c.name).join(' → ')}
            </span>
            <span className="rounded-full bg-white/5 border border-white/10 px-2.5 py-0.5 text-[#E2E8F0] font-medium">
              {currentTrip.days.length} Days
            </span>
            <span className="rounded-full bg-white/5 border border-white/10 px-2.5 py-0.5 capitalize text-[#E2E8F0] font-medium">
              {currentTrip.preferences.budget} Budget
            </span>
            <span className="rounded-full bg-white/5 border border-white/10 px-2.5 py-0.5 text-[#E2E8F0] font-medium">
              {currentTrip.preferences.travelers} Traveler(s)
            </span>
            {currentTrip.lastReplanPrompt && (
              <span className="rounded-full bg-[#9270FF]/20 border border-[#9270FF]/45 px-2.5 py-0.5 text-[#D8CCFF] font-semibold">
                Adapted: “{currentTrip.lastReplanPrompt}”
              </span>
            )}
          </div>
          <h1 className="font-anton text-2xl sm:text-4xl font-bold text-white leading-tight">
            <Kinetic3DText
              text={`Live Trip Dashboard — ${routeCities.map((c) => c.name).join(' & ')}`}
            />
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Stay: <strong className="text-white">{currentTrip.selectedHotel.name}</strong> (
            {currentTrip.selectedHotel.neighborhood}) • Route:{' '}
            <strong className="text-[#38D9FF]">{currentTrip.totalDistanceKm} km</strong> • Est.
            total:{' '}
            <strong className="text-[#ff98a2]">
              <DualPrice
                usd={budget?.total ?? currentTrip.totalEstimatedCostUsd}
                localCountry={currentTrip.city.countryName}
              />
            </strong>{' '}
            <span>({budget?.sourceTag ?? 'Estimated baseline'})</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setReplanOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#38D9FF] to-[#3478FF] px-5 py-2.5 text-xs font-bold text-[#050B18] shadow-lg hover:brightness-110 transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Regenerate / Replan
          </button>
          <button
            type="button"
            onClick={() => setShowAgentTrace((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:border-[#38D9FF]"
          >
            <Cpu className="h-3.5 w-3.5 text-[#38D9FF]" />
            {showAgentTrace ? 'Hide Logic' : 'AI Trace'}
          </button>
          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#9270FF]/40 bg-[#9270FF]/15 px-4 py-2.5 text-xs font-semibold text-[#E9E4FF] hover:bg-[#9270FF]/25"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[#38D9FF]" />
            AI Companion
          </button>
          <Link
            to="/hidden-gems"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#ff98a2]/40 bg-[#ff98a2]/12 px-4 py-2.5 text-xs font-semibold text-[#ff98a2] hover:bg-[#ff98a2] hover:text-[#050B18] transition"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Hidden Gems
          </Link>
          <button
            type="button"
            onClick={() => setOfflineModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/12 px-4 py-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition"
          >
            <Download className="h-3.5 w-3.5" />
            Download for Offline Use
          </button>
          <Link
            to="/offline"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
          >
            <WifiOff className="h-3.5 w-3.5" />
            Offline Mode
          </Link>
          <Link
            to={`/trip/${currentTrip.id}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:border-[#38D9FF]"
          >
            Summary
          </Link>
        </div>
      </div>

      {/* Weather Intelligence + Conflict Notes + Inter-city Segments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 rounded-2xl border border-[#38D9FF]/25 bg-[#09142B]/85 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#38D9FF]/15 text-[#38D9FF]">
              <CloudSun className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Weather Intelligence ({currentTrip.city.name})
              </p>
              <p className="text-sm font-bold text-white">
                {liveWeather
                  ? `${liveWeather.tempC}°C • ${liveWeather.condition}`
                  : currentTrip.city.weatherSummary}
              </p>
              {liveWeather && (
                <p className="text-[11px] text-[#94A3B8]">
                  High {liveWeather.dailyHighC}° / Low {liveWeather.dailyLowC}° • Rain{' '}
                  {liveWeather.precipitationProb}%
                </p>
              )}
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
            {liveWeather?.source ?? 'Seasonal'}
          </span>
        </div>

        <div className="lg:col-span-8 rounded-2xl border border-white/12 bg-[#09142B]/85 p-4 flex flex-col justify-center space-y-1.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#38D9FF]">
            <Sparkles className="h-3.5 w-3.5" />
            AI Route Optimization Summary
          </div>
          <p className="text-[#CBD5E1]">{currentTrip.aiExplanations[0]}</p>
          {currentTrip.conflictsResolved.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {currentTrip.conflictsResolved.map((c, idx) => (
                <span
                  key={`${c.id}-${idx}`}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    c.severity === 'warning'
                      ? 'bg-amber-500/15 border border-amber-400/30 text-amber-200'
                      : 'bg-emerald-500/15 border border-emerald-400/30 text-emerald-200'
                  }`}
                >
                  {c.severity === 'warning' ? (
                    <AlertTriangle className="h-3 w-3" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3" />
                  )}
                  {c.message}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* UNIFIED TRAVEL BOOKING CENTER BANNER: "YOUR TRIP – READY TO BOOK" */}
      <section
        aria-label="Your Trip Ready to Book"
        className="rounded-2xl border border-[#ff4d8d]/35 bg-gradient-to-br from-[#230513] via-[#0e0208] to-[#000000] p-5 sm:p-6 shadow-2xl space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#ff98a2]">
              UNIFIED BOOKING & PAYMENT ECOSYSTEM
            </p>
            <h2 className="font-anton text-2xl sm:text-3xl uppercase tracking-wide text-white">
              YOUR TRIP – READY TO BOOK
            </h2>
            <p className="text-xs text-[#b0b0b0]">
              Flights, {currentTrip.days.length}-night stay, rail transfers & timed entry passes are
              pre-matched to your schedule.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {confirmedBookings.some((b) => b.tripId === currentTrip.id) && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirmed ({confirmedBookings.find((b) => b.tripId === currentTrip.id)?.bookingRef})
              </span>
            )}
            <Link
              to="/booking"
              className="inline-flex items-center gap-2 rounded-full bg-[#ff98a2] px-6 py-3 text-xs font-bold uppercase tracking-wider text-black shadow-lg hover:brightness-105 transition"
            >
              <CreditCard className="h-4 w-4" />
              Search Flights, Book & Pay
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs stage-3d">
          {(
            [
              { cat: 'flight', label: 'A. Flights', icon: Plane },
              { cat: 'stay', label: 'B. Stay', icon: BedDouble },
              { cat: 'transport', label: 'C. Rail & Express', icon: Train },
              { cat: 'activity', label: 'D. Timed Tickets', icon: Ticket },
            ] as const
          ).map(({ cat, label, icon: Icon }) => {
            const catItems = bookingCart.filter((i) => i.category === cat && i.selected)
            const catSum = Math.round(catItems.reduce((s, i) => s + i.totalUsd, 0))
            return (
              <Link
                key={cat}
                to="/booking"
                className="hover-3d-object rounded-xl border border-white/10 bg-black/60 p-3.5 hover:border-[#ff98a2]/70 transition flex items-center justify-between gap-2"
              >
                <div className="min-w-0 depth-layer-1">
                  <div className="flex items-center gap-1.5 text-[#ff98a2] font-semibold">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{label}</span>
                  </div>
                  <p className="text-[11px] text-[#b0b0b0] mt-1 truncate">
                    {catItems[0]?.title ?? 'Customizable'}
                  </p>
                </div>
                <DualPrice
                  usd={catSum}
                  localCountry={currentTrip.city.countryName}
                  stacked
                  className="depth-layer-2 font-anton text-lg text-white shrink-0"
                  subClassName="text-[10px] font-mono text-[#ff98a2] text-right"
                />
              </Link>
            )
          })}
        </div>
      </section>

      {/* LENIS DUAL-DIRECTION SCROLL-SCRUBBED ROUTE MARQUEE */}
      <div className="py-5 border-y border-[#ff4d8d]/20 overflow-hidden bg-gradient-to-r from-[#18030d]/85 via-[#070104]/90 to-[#000000]/95 rounded-2xl space-y-1.5 lenis-velocity-skew">
        <div className="lenis-marquee whitespace-nowrap will-change-transform flex items-center gap-8">
          <span className="font-anton text-2xl sm:text-4xl font-bold uppercase tracking-tight text-white/30">
            {routeCities.map((c) => c.name.toUpperCase()).join(' → ')} • {currentTrip.days.length} DAYS • TRIPMIND AI •
          </span>
          <span className="font-anton text-2xl sm:text-4xl font-bold uppercase tracking-tight text-[#ff98a2]">
            {routeCities.map((c) => c.name.toUpperCase()).join(' → ')} • EXPLORE THE WORLD •
          </span>
        </div>
        <div className="lenis-marquee-rev whitespace-nowrap will-change-transform flex items-center gap-8">
          <span className="font-panchang text-sm sm:text-lg font-semibold uppercase tracking-[0.2em] text-[#38D9FF]/80">
            SMART ROUTE OPTIMIZED • {currentTrip.totalDistanceKm} KM CORRIDOR • LIVE WEATHER &amp; FX SYNC •
          </span>
        </div>
      </div>

      {/* FRAMER MOTION BEZIER ROUTE TRAJECTORY GRAPH */}
      <AnimatedRouteGraph
        title={
          routeCities.length > 1
            ? 'MULTI-CITY TRAJECTORY GRAPH'
            : `${currentTrip.city.name.toUpperCase()} DAY ${activeDay.dayNumber} FLOW`
        }
        nodes={
          routeCities.length > 1
            ? routeCities.map((c, idx) => {
                const seg = currentTrip.citySegments?.[idx]
                return {
                  id: c.id,
                  label: c.name,
                  sublabel: seg ? `${seg.daysAllocated} Day(s)` : 'Stop',
                  meta: seg && idx > 0 ? `${seg.transitMode} • ~${seg.estimatedTransitHours}h` : 'Start',
                }
              })
            : activeDay.items.slice(0, 5).map((item, idx) => ({
                id: item.id,
                label: item.title.split(' ').slice(0, 2).join(' '),
                sublabel: item.startTime,
                meta: idx === 0 ? 'Start' : item.neighborhood.split(' ')[0],
              }))
        }
      />

      {/* Optional Agent Execution Trace */}
      {showAgentTrace && (
        <div className="space-glass rounded-2xl p-5 space-y-3">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#38D9FF]">
            Agentic Execution Pipeline
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {currentTrip.agentTrace.map((t, idx) => (
              <div
                key={`${t.step}-${idx}`}
                className="rounded-xl border border-white/10 bg-[#050B18]/80 p-3 text-xs space-y-1"
              >
                <span className="inline-block rounded-full bg-[#38D9FF]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#38D9FF]">
                  {idx + 1}. {t.step}
                </span>
                <p className="font-semibold text-white">{t.summary}</p>
                <p className="text-[#94A3B8] text-[11px]">{t.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Split Workspace: Left Schedule vs Right Interactive Map & Budget/Checklist Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: DAY SCHEDULE */}
        <div className="lg:col-span-7 space-y-4">
          {currentTrip.days.length > 7 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#071022] px-3.5 py-2 text-xs">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#38D9FF]">
                {currentTrip.days.length}-Day Schedule Jump
              </span>
              <div className="flex flex-wrap gap-1.5">
                {Array.from(
                  { length: Math.ceil(currentTrip.days.length / 7) },
                  (_, chunkIdx) => {
                    const start = chunkIdx * 7 + 1
                    const end = Math.min(currentTrip.days.length, (chunkIdx + 1) * 7)
                    const inChunk =
                      activeDay.dayNumber >= start && activeDay.dayNumber <= end
                    return (
                      <button
                        key={start}
                        type="button"
                        onClick={() => {
                          setSelectedDayNum(start)
                          setFocusedItemId(null)
                        }}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition ${
                          inChunk
                            ? 'bg-[#38D9FF] border-[#38D9FF] text-[#050B18]'
                            : 'bg-[#050B18] border-white/15 text-[#E2E8F0] hover:border-[#38D9FF]'
                        }`}
                      >
                        Days {start}–{end}
                      </button>
                    )
                  },
                )}
              </div>
            </div>
          )}

          <div data-lenis-prevent className="flex items-center gap-2 overflow-x-auto pb-2">
            {currentTrip.days.map((d) => {
              const active = d.dayNumber === activeDay.dayNumber
              return (
                  <button
                    key={d.dayNumber}
                    type="button"
                    onClick={() => {
                      setSelectedDayNum(d.dayNumber)
                      setFocusedItemId(null)
                    }}
                    className={`relative shrink-0 rounded-xl px-4 py-2.5 text-left transition border overflow-hidden ${
                      active
                        ? 'text-[#050B18] border-[#38D9FF] shadow-lg'
                        : 'bg-[#09142B] border-white/12 text-[#E2E8F0] hover:border-[#38D9FF]/50'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="itinerary-day-pill"
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        className="absolute inset-0 bg-[#38D9FF] -z-0"
                      />
                    )}
                    <div className="relative z-10">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
                        <span>Day {d.dayNumber}</span>
                        {d.weatherCondition === 'rainy' ? (
                          <CloudRain className="h-3.5 w-3.5 text-amber-600" />
                        ) : (
                          <Sun className="h-3.5 w-3.5 opacity-80" />
                        )}
                      </div>
                      <p className={`text-xs mt-0.5 ${active ? 'text-[#050B18]/85 font-medium' : 'text-[#94A3B8]'}`}>
                        {d.theme}
                      </p>
                    </div>
                  </button>
              )
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`day-${activeDay.dayNumber}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="space-glass rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Day {activeDay.dayNumber}: {activeDay.theme}
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    {activeDay.dateLabel} ({activeDay.weekdayName}) • {activeDay.clusterSummary}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1">
                    <Footprints className="h-3.5 w-3.5 text-[#38D9FF]" />
                    {activeDay.totalDistanceKm} km
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-white">
                    <DollarSign className="h-3.5 w-3.5 text-[#38D9FF]" />
                    <DualPrice
                      usd={activeDay.totalEstimatedCostUsd}
                      localCountry={dataset.city.countryName}
                      prefix="Est. "
                    />
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {activeDay.items.map((item, idx) => {
                  const isFocused = focusedItemId === item.id
                  const isSaved = savedAttractionIds.includes(item.placeId)
                  const timeSlot =
                    Number(item.startTime.split(':')[0]) < 12
                      ? 'Morning'
                      : Number(item.startTime.split(':')[0]) < 17
                        ? 'Afternoon'
                        : 'Evening'

                  return (
                    <div key={item.id} className="space-y-2">
                      <div
                        onClick={() => setFocusedItemId(item.id)}
                        className={`hover-3d-object lenis-card-3d rounded-2xl border p-4 transition cursor-pointer ${
                          isFocused
                            ? 'border-[#38D9FF] bg-[#0D1E3D]/95 shadow-lg'
                            : 'border-white/10 bg-[#0A152E]/85 hover:border-[#ff98a2]/50'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row gap-3.5">
                          <div className="sm:w-28 h-24 rounded-xl overflow-hidden shrink-0 border border-white/15 float-3d-ambient shadow-[0_14px_26px_rgba(0,0,0,0.65)]">
                            <EditorialImage
                              src={item.image}
                              alt={item.title}
                              className="h-full w-full object-cover hover:scale-110 transition duration-500"
                            />
                          </div>

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#38D9FF] text-[11px] font-bold text-[#050B18]">
                                  {idx + 1}
                                </span>
                                <span className="font-mono text-xs font-semibold text-[#38D9FF]">
                                  {item.startTime} – {item.endTime}
                                </span>
                                <span className="rounded-full bg-[#9270FF]/20 border border-[#9270FF]/35 px-2 py-0.5 text-[10px] font-semibold text-[#D8CCFF]">
                                  {timeSlot} • {item.category}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    toggleSavedAttraction(item.placeId)
                                  }}
                                  aria-label="Save attraction"
                                  className={`rounded-lg p-1.5 border transition ${
                                    isSaved
                                      ? 'border-[#38D9FF] bg-[#38D9FF]/20 text-[#38D9FF]'
                                      : 'border-white/10 bg-white/5 text-[#94A3B8] hover:text-white'
                                  }`}
                                >
                                  <Bookmark className="h-3.5 w-3.5" />
                                </button>
                                <span className="text-xs font-semibold text-white">
                                  {item.estimatedCostUsd === 0 ? (
                                    'Free'
                                  ) : (
                                    <DualPrice
                                      usd={item.estimatedCostUsd}
                                      localCountry={dataset.city.countryName}
                                      prefix="~"
                                    />
                                  )}
                                </span>
                              </div>
                            </div>

                            <h3 className="text-base font-bold text-white">{item.title}</h3>
                            <p className="text-xs text-[#CBD5E1] line-clamp-2">{item.description}</p>
                            <p className="text-[11px] text-[#38D9FF]">
                              <span className="font-semibold">AI Rationale:</span> {item.aiReason}
                            </p>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setDetailItem(item)
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-medium text-white hover:border-[#38D9FF]"
                                >
                                  <Eye className="h-3 w-3" /> Details
                                </button>
                                <a
                                  href={buildExternalNavUrl(item.latitude, item.longitude, item.title)}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#38D9FF]/15 border border-[#38D9FF]/35 px-2.5 py-1 font-medium text-[#38D9FF] hover:bg-[#38D9FF]/25"
                                >
                                  <Navigation className="h-3 w-3" /> Navigate
                                </a>
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    moveItem(activeDay.dayNumber, item.id, 'up')
                                  }}
                                  disabled={idx === 0}
                                  className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-[#CBD5E1] hover:text-white disabled:opacity-30"
                                  aria-label="Move stop earlier"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    moveItem(activeDay.dayNumber, item.id, 'down')
                                  }}
                                  disabled={idx === activeDay.items.length - 1}
                                  className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-[#CBD5E1] hover:text-white disabled:opacity-30"
                                  aria-label="Move stop later"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    replaceItem(activeDay.dayNumber, item.id)
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-[#CBD5E1] hover:border-[#38D9FF]"
                                >
                                  <Shuffle className="h-3 w-3" /> Swap
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    removeItem(activeDay.dayNumber, item.id)
                                  }}
                                  className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500/20"
                                  aria-label="Remove stop"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {idx < activeDay.items.length - 1 && (
                        <div className="flex items-center gap-2 pl-6 text-[11px] text-[#94A3B8]">
                          <span className="h-4 w-px bg-[#38D9FF]/40" />
                          <Clock className="h-3 w-3 text-[#38D9FF]" />
                          <span>
                            {item.travelTimeToNextMin} min {item.travelModeToNext} (
                            {item.distanceToNextKm} km) to next stop
                          </span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* RIGHT COLUMN: INTERACTIVE MAP + BUDGET / CHECKLIST / SAVED CONSOLE */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          <div data-lenis-prevent>
            <SmartMap
              center={{ lat: dataset.city.latitude, lng: dataset.city.longitude }}
              items={activeDay.items}
              selectedHotel={activeDayHotel}
              hotels={dataset.hotels}
              restaurants={dataset.restaurants}
              essentials={dataset.essentials}
              focusedItemId={focusedItemId}
              heightClass="h-[340px]"
            />
          </div>

          {/* Dashboard Operational Module Tabs */}
          <div className="space-glass rounded-2xl overflow-hidden">
            <div className="grid grid-cols-4 border-b border-white/10 bg-[#060F22] p-1.5 gap-1">
              {(
                [
                  { id: 'budget', label: 'Budget', icon: DollarSign },
                  { id: 'checklist', label: 'Checklist', icon: ListChecks },
                  { id: 'saved', label: `Saved (${savedPlaces.length})`, icon: Bookmark },
                  { id: 'transit', label: 'Transit & Stay', icon: Train },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-semibold transition ${
                      activeTab === tab.id ? 'text-[#050B18]' : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {activeTab === tab.id && (
                      <motion.span
                        layoutId="itinerary-module-tab"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-[#38D9FF]"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10 truncate">{tab.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="p-4 text-xs">
              {activeTab === 'budget' && budget && (
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                        7-Category Budget Tracker ({budget.sourceTag})
                      </p>
                      <p className="text-lg font-bold text-white mt-0.5">
                        <DualPrice
                          usd={budget.total}
                          localCountry={currentTrip.city.countryName}
                        />{' '}
                        <span className="text-xs font-normal text-[#94A3B8]">
                          (<DualPrice usd={budget.perDay} localCountry={currentTrip.city.countryName} suffix="/day" />)
                        </span>
                      </p>
                    </div>
                    {currentTrip.preferences.totalBudgetUsd && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          budget.total <= currentTrip.preferences.totalBudgetUsd
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                            : 'bg-amber-500/15 text-amber-200 border border-amber-400/30'
                        }`}
                      >
                        Target:{' '}
                        <DualPrice
                          usd={currentTrip.preferences.totalBudgetUsd}
                          localCountry={currentTrip.city.countryName}
                        />
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { label: 'Flights (Origin Est.)', val: budget.flights },
                      { label: 'Accommodation', val: budget.accommodation },
                      { label: 'Transportation', val: budget.transportation },
                      { label: 'Food & Dining', val: budget.food },
                      { label: 'Attractions & Tickets', val: budget.attractions },
                      { label: 'Shopping Allowance', val: budget.shopping },
                      { label: 'Emergency Reserve (8%)', val: budget.emergency },
                    ].map((row) => {
                      const pct = budget.total > 0 ? Math.round((row.val / budget.total) * 100) : 10
                      return (
                        <div
                          key={row.label}
                          className="rounded-xl border border-white/10 bg-[#050B18]/70 px-3 py-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#94A3B8] truncate">{row.label}</span>
                            <DualPrice
                              usd={row.val}
                              localCountry={currentTrip.city.countryName}
                              stacked
                              className="font-mono font-semibold text-white text-right"
                              subClassName="text-[10px] font-mono text-[#ff98a2] text-right"
                            />
                          </div>
                          <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                            <AnimatedSpringBar pct={pct} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'checklist' && (
                <div className="space-y-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                    Interactive Journey Preparation
                  </p>
                  <ul className="space-y-2">
                    {(currentTrip.checklist ?? []).map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => toggleChecklistItem(item.id)}
                          className={`w-full flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                            item.done
                              ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200 line-through'
                              : 'border-white/10 bg-[#050B18]/70 text-[#E2E8F0] hover:border-[#38D9FF]/40'
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              item.done
                                ? 'bg-emerald-400 border-emerald-400 text-[#050B18]'
                                : 'border-white/30'
                            }`}
                          >
                            {item.done && <Check className="h-3 w-3" />}
                          </span>
                          <span className="flex-1">{item.label}</span>
                          <span className="font-mono text-[10px] text-[#94A3B8]">{item.category}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeTab === 'saved' && (
                <div className="space-y-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                    Saved Attractions & Highlights
                  </p>
                  {savedPlaces.length === 0 ? (
                    <p className="text-[#94A3B8] py-3">
                      Click the bookmark icon on any stop in your itinerary to pin your favorite
                      attractions here.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {savedPlaces.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-[#050B18]/70 px-3 py-2"
                        >
                          <div>
                            <p className="font-semibold text-white">{p.title}</p>
                            <p className="text-[11px] text-[#94A3B8]">
                              {p.category} • {p.neighborhood}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleSavedAttraction(p.placeId)}
                            className="text-rose-400 hover:underline text-[11px]"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'transit' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-white/10 bg-[#050B18]/70 p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase text-[#38D9FF]">Active Stay Base</p>
                      <p className="font-bold text-white mt-0.5">{currentTrip.selectedHotel.name}</p>
                      <p className="text-[#94A3B8]">
                        {currentTrip.selectedHotel.neighborhood} •{' '}
                        <DualPrice
                          usd={currentTrip.selectedHotel.pricePerNightUsd}
                          localCountry={currentTrip.city.countryName}
                          prefix="Est. ~"
                          suffix="/night"
                        />
                      </p>
                    </div>
                    <Link
                      to="/stay"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-white hover:border-[#38D9FF]"
                    >
                      <Hotel className="h-3.5 w-3.5 text-[#38D9FF]" />
                      Switch
                    </Link>
                  </div>

                  {currentTrip.citySegments && currentTrip.citySegments.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                        Route Segments
                      </p>
                      {currentTrip.citySegments.map((seg) => (
                        <div
                          key={seg.cityId}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-[#050B18]/70 px-3 py-2"
                        >
                          <div>
                            <p className="font-semibold text-white">
                              {seg.arrivalFrom} → {seg.cityName}
                            </p>
                            <p className="text-[11px] text-[#94A3B8]">
                              {seg.transitMode} • {seg.daysAllocated} day(s) allocated
                            </p>
                          </div>
                          <span className="font-mono text-[#38D9FF] text-right">
                            {seg.estimatedTransitCostUsd > 0 ? (
                              <DualPrice
                                usd={seg.estimatedTransitCostUsd}
                                localCountry={currentTrip.city.countryName}
                                prefix="~"
                                className="font-mono text-[#38D9FF]"
                                subClassName="text-[10px] text-[#94A3B8]"
                              />
                            ) : (
                              'Origin'
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Link
                      to="/transport"
                      className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2 text-center font-semibold text-white hover:border-[#38D9FF]"
                    >
                      Transport Hub
                    </Link>
                    <Link
                      to="/essentials"
                      className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2 text-center font-semibold text-white hover:border-[#38D9FF]"
                    >
                      Nearby Essentials
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* LENIS SIGNATURE EXPANDING LIGHT-MODE ARCHITECTURAL SUMMARY (#EFEFEF) */}
      <section className="lenis-invert-box bg-[#efefef] text-[#000000] py-12 sm:py-20 px-5 sm:px-10 will-change-transform shadow-2xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#000000]/60">
              LIVE ARCHITECTURE // TRIP OVERVIEW
            </p>
            <h2 className="font-anton text-3xl sm:text-4xl lg:text-[2.5rem] xl:text-5xl font-extrabold uppercase leading-[1.06] text-[#000000]">
              <Kinetic3DText text="JOURNEY" /> <br />
              <Kinetic3DText text="BLUEPRINT" /> <br />
              <span className="font-editorial italic font-normal text-[#e05263] inline-block mt-1">
                Metrics
              </span>
            </h2>
            <p className="text-sm text-[#000000]/75 leading-relaxed max-w-sm">
              Zero-backtracking nearest-neighbor sequencing across {routeCities.length} city corridor(s)
              with instant booking sync.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 rounded-full bg-[#000000] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#efefef] hover:bg-[#ff98a2] hover:text-[#000000] transition"
              >
                GO TO UNIFIED CHECKOUT <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 rounded-full border border-[#000000]/25 px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#000000] hover:border-[#000000] transition"
              >
                EXPLORE MORE
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {[
              {
                num: '01',
                title: 'OPTIMIZED GEOGRAPHIC CORRIDOR',
                detail: `${routeCities.map((c) => c.name).join(' → ')} spanning ${currentTrip.totalDistanceKm} km total intra-trip route distance.`,
              },
              {
                num: '02',
                title: 'PRIMARY BASE CAMP',
                detail: `${currentTrip.selectedHotel.name} (${currentTrip.selectedHotel.neighborhood}) scored highest for proximity to your scheduled stops.`,
              },
              {
                num: '03',
                title: 'DAY-BY-DAY PACING ENGINE',
                detail: `${currentTrip.days.length} full days structured around opening hours, lunch corridors, and ${currentTrip.preferences.preferredTransport ?? 'balanced'} transit.`,
              },
              {
                num: '04',
                title: 'TOTAL DUAL-CURRENCY ESTIMATE',
                detail: `Full budget projection calibrated for ${currentTrip.preferences.travelers} traveler(s), including flights, stay, meals, and buffer.`,
              },
            ].map((card, idx) => {
              const cascadeCls = ['sm:ml-0', 'sm:ml-3', 'sm:ml-6', 'sm:ml-9'][idx] ?? ''
              return (
                <div key={card.num} className={`${cascadeCls} lenis-card-3d`}>
                  <Spatial3DCard
                    ambientFloat={idx % 2 === 1}
                    intensity={6}
                    className="rounded-2xl border border-[#000000]/15 bg-white/90 p-5 sm:p-6 shadow-sm hover:border-[#ff98a2] transition flex flex-col sm:flex-row sm:items-center gap-4"
                  >
                    <span className="depth-layer-2 font-anton text-4xl sm:text-5xl font-extrabold text-[#ff98a2] leading-none shrink-0">
                      {card.num}
                    </span>
                    <div className="space-y-1 flex-1 depth-layer-1">
                      <h3 className="font-panchang text-sm sm:text-base font-bold uppercase text-[#000000]">
                        {card.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#000000]/75 leading-relaxed">
                        {card.detail}
                      </p>
                    </div>
                    {card.num === '04' && (
                      <DualPrice
                        usd={budget?.total ?? currentTrip.totalEstimatedCostUsd}
                        localCountry={currentTrip.city.countryName}
                        stacked
                        className="depth-layer-2 font-anton text-2xl text-[#000000] shrink-0"
                        subClassName="text-[11px] font-mono text-[#000000]/65"
                      />
                    )}
                  </Spatial3DCard>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Place Detail Modal */}
      <AnimatePresence>
        {detailItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setDetailItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-[#38D9FF]/30 bg-[#09142B] text-white shadow-2xl overflow-hidden"
            >
              <div className="relative h-48">
                <EditorialImage
                  src={detailItem.image}
                  alt={detailItem.title}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="absolute top-3 right-3 rounded-full bg-black/70 p-1.5 text-white hover:bg-black"
                  aria-label="Close detail"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-[#38D9FF]">
                  <span className="font-bold uppercase tracking-wider">{detailItem.category}</span>
                  <span className="font-mono">{detailItem.openingStatus}</span>
                </div>
                <h3 className="font-display text-2xl font-bold">{detailItem.title}</h3>
                <p className="text-sm text-[#CBD5E1]">{detailItem.description}</p>
                <div className="rounded-xl border border-white/10 bg-[#050B18] p-3 text-xs space-y-1">
                  <p className="text-[#94A3B8]">
                    <MapPin className="inline h-3.5 w-3.5 text-[#38D9FF] mr-1" />
                    {detailItem.address}
                  </p>
                  <p className="text-[#CBD5E1]">
                    <Route className="inline h-3.5 w-3.5 text-[#38D9FF] mr-1" />
                    Est. budget: ${detailItem.estimatedCostUsd} • {detailItem.durationMinutes} min
                  </p>
                </div>
                <div className="flex gap-2 pt-1">
                  <a
                    href={buildExternalNavUrl(
                      detailItem.latitude,
                      detailItem.longitude,
                      detailItem.title,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#38D9FF] py-2.5 text-xs font-bold text-[#050B18]"
                  >
                    Open in Maps <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ReplanModal open={replanOpen} onClose={() => setReplanOpen(false)} />
      <OfflineDownloadModal
        open={offlineModalOpen}
        onClose={() => setOfflineModalOpen(false)}
      />
    </div>
  )
}
