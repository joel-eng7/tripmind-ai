import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import {
  AlertTriangle,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { DualPrice } from '../components/DualPrice'
import { EditorialImage } from '../components/EditorialImage'
import {
  Kinetic3DText,
  Spatial3DCard,
  useLenisChoreography,
} from '../components/motion/LenisEffects'
import { useTrip } from '../context/TripContext'
import { CURATED_HIDDEN_GEMS } from '../data/hiddenGemsData'
import {
  HIDDEN_GEM_CATEGORY_META,
  fetchLiveHiddenGems,
  findNearbyHiddenGems,
  getSeasonFromDate,
  rankHiddenGemsForTraveler,
  type RankedHiddenGem,
} from '../engine/hiddenGemsEngine'
import { buildExternalNavUrl } from '../services/config'
import type { HiddenGem, HiddenGemCategory } from '../types/trip'

type ViewLayout = 'split' | 'list' | 'map'

export function HiddenGemsPage() {
  const {
    currentTrip,
    savedGemIds,
    liveDiscoveredGems,
    setLiveDiscoveredGems,
    toggleSaveHiddenGem,
    addHiddenGemToTrip,
    effectiveOfflineMode,
    setAssistantOpen,
  } = useTrip()

  const rootRef = useRef<HTMLDivElement | null>(null)
  const mapElRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)

  useLenisChoreography(rootRef, [currentTrip.id])

  const [categoryFilter, setCategoryFilter] = useState<HiddenGemCategory | 'all'>('all')
  const [countryFilter, setCountryFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [onlyWithinBudget, setOnlyWithinBudget] = useState(false)
  const [viewLayout, setViewLayout] = useState<ViewLayout>('split')
  const [detailGem, setDetailGem] = useState<RankedHiddenGem | null>(null)
  const [directionTargetGem, setDirectionTargetGem] = useState<HiddenGem | null>(null)
  const [nearbyPivotGem, setNearbyPivotGem] = useState<HiddenGem | null>(null)
  const [scheduleNotice, setScheduleNotice] = useState<{
    message: string
    dayNumber: number
    conflictNotes: string[]
  } | null>(null)
  const [fetchingLive, setFetchingLive] = useState(false)
  const [liveStatus, setLiveStatus] = useState<string | null>(null)

  const allGems = useMemo(() => {
    const map = new Map<string, HiddenGem>()
    CURATED_HIDDEN_GEMS.forEach((g) => map.set(g.id, g))
    liveDiscoveredGems.forEach((g) => map.set(g.id, g))
    return Array.from(map.values())
  }, [liveDiscoveredGems])

  const availableCountries = useMemo(() => {
    const set = new Set<string>()
    allGems.forEach((g) => set.add(g.countryName))
    return Array.from(set).sort()
  }, [allGems])

  const rankedGems = useMemo(() => {
    const anchor = nearbyPivotGem
      ? {
          lat: nearbyPivotGem.latitude,
          lng: nearbyPivotGem.longitude,
          cityId: nearbyPivotGem.cityId,
          countryId: nearbyPivotGem.countryId,
        }
      : undefined

    let items = rankHiddenGemsForTraveler(allGems, currentTrip, anchor)

    if (nearbyPivotGem) {
      items = items
        .filter((x) => x.gem.id !== nearbyPivotGem.id)
        .sort((a, b) => a.distanceKm - b.distanceKm)
    }

    if (categoryFilter !== 'all') {
      items = items.filter((x) => x.gem.category === categoryFilter)
    }

    if (countryFilter !== 'all') {
      items = items.filter((x) => x.gem.countryName === countryFilter)
    }

    if (onlyWithinBudget) {
      const cap =
        currentTrip.preferences.budget === 'budget'
          ? 15
          : currentTrip.preferences.budget === 'moderate'
            ? 35
            : 80
      items = items.filter(
        (x) => x.gem.estimatedCostUsd === null || x.gem.estimatedCostUsd <= cap,
      )
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      items = items.filter(({ gem }) => {
        const blob = `${gem.name} ${gem.nearestCityName} ${gem.countryName} ${gem.neighborhood} ${gem.description} ${gem.tags.join(' ')}`.toLowerCase()
        return blob.includes(q)
      })
    }

    return items
  }, [
    allGems,
    currentTrip,
    nearbyPivotGem,
    categoryFilter,
    countryFilter,
    onlyWithinBudget,
    searchQuery,
  ])

  async function handleDiscoverLiveNearCity() {
    if (effectiveOfflineMode || fetchingLive) return
    setFetchingLive(true)
    setLiveStatus(null)
    try {
      const res = await fetchLiveHiddenGems({
        city: currentTrip.city.name,
        country: currentTrip.city.countryName,
        countryId: currentTrip.city.countryId,
        cityId: currentTrip.city.id,
        lat: currentTrip.city.latitude,
        lng: currentTrip.city.longitude,
      })
      if (res.gems.length > 0) {
        setLiveDiscoveredGems((prev) => {
          const map = new Map(prev.map((g) => [g.id, g]))
          res.gems.forEach((g) => map.set(g.id, g))
          return Array.from(map.values())
        })
        setCountryFilter('all')
        setLiveStatus(
          `Discovered ${res.gems.length} Wikipedia GeoSearch place(s) near ${currentTrip.city.name} with verified WGS84 coordinates.`,
        )
      } else {
        setLiveStatus(
          `No additional GeoSearch results returned for ${currentTrip.city.name}; displaying curated baseline hidden gems.`,
        )
      }
    } finally {
      setFetchingLive(false)
    }
  }

  async function handleAddGem(gem: HiddenGem) {
    const result = await addHiddenGemToTrip(gem)
    setScheduleNotice({
      message: result.explanation,
      dayNumber: result.chosenDayNumber,
      conflictNotes: result.conflictNotes,
    })
  }

  function handleShowDirections(entry: RankedHiddenGem) {
    setDirectionTargetGem(entry.gem)
    if (viewLayout === 'list') setViewLayout('split')
  }

  function handleExploreNearby(gem: HiddenGem) {
    setNearbyPivotGem(gem)
    setCountryFilter('all')
    setCategoryFilter('all')
    setSearchQuery('')
  }

  // Interactive Discovery Leaflet Map
  useEffect(() => {
    if (viewLayout === 'list' || !mapElRef.current) return
    if (mapRef.current) return

    const map = L.map(mapElRef.current, {
      center: [currentTrip.city.latitude, currentTrip.city.longitude],
      zoom: 11,
      zoomControl: true,
    })

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map)

    const lg = L.layerGroup().addTo(map)
    mapRef.current = map
    layerRef.current = lg

    return () => {
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [viewLayout, currentTrip.city.latitude, currentTrip.city.longitude])

  useEffect(() => {
    const map = mapRef.current
    const lg = layerRef.current
    if (!map || !lg || viewLayout === 'list') return

    lg.clearLayers()
    const bounds: Array<[number, number]> = []

    // Hotel stay anchor marker
    const anchor = currentTrip.selectedHotel
    bounds.push([anchor.latitude, anchor.longitude])
    const hotelIcon = L.divIcon({
      className: 'gem-hotel-pin',
      html: `<div style="width:30px;height:30px;border-radius:999px;background:#6D28D9;border:2px solid #C4B5FD;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.45)">H</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    })
    L.marker([anchor.latitude, anchor.longitude], { icon: hotelIcon })
      .bindTooltip(`${anchor.name} (Your Stay)`, { direction: 'top' })
      .addTo(lg)

    // Direction route line if user clicked Show Directions
    if (directionTargetGem) {
      L.polyline(
        [
          [anchor.latitude, anchor.longitude],
          [directionTargetGem.latitude, directionTargetGem.longitude],
        ],
        {
          color: '#ff98a2',
          weight: 3.5,
          dashArray: '7, 7',
          opacity: 0.9,
        },
      ).addTo(lg)
    }

    // Category-specific Hidden Gem Markers
    rankedGems.forEach((ranked) => {
      const { gem } = ranked
      const meta = HIDDEN_GEM_CATEGORY_META[gem.category]
      bounds.push([gem.latitude, gem.longitude])
      const icon = L.divIcon({
        className: 'gem-custom-pin',
        html: `<div style="width:30px;height:30px;border-radius:999px;background:${meta.color};border:2px solid ${meta.borderColor};color:#fff;font-size:13px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,0.5)">${meta.badge}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      })
      const marker = L.marker([gem.latitude, gem.longitude], { icon })
      marker.bindTooltip(`${gem.name} • ${ranked.distanceKm.toFixed(1)} km`, { direction: 'top' })
      marker.on('click', () => {
        setDetailGem(ranked)
        setDirectionTargetGem(gem)
      })
      marker.addTo(lg)
    })

    if (directionTargetGem) {
      map.flyTo([directionTargetGem.latitude, directionTargetGem.longitude], 12, {
        duration: 0.8,
      })
    } else if (nearbyPivotGem) {
      map.flyTo([nearbyPivotGem.latitude, nearbyPivotGem.longitude], 10, { duration: 0.8 })
    } else if (bounds.length > 1) {
      const cityScoped = rankedGems.filter((r) => r.gem.cityId === currentTrip.city.id)
      const fitPoints =
        cityScoped.length > 0
          ? [
              [anchor.latitude, anchor.longitude] as [number, number],
              ...cityScoped.map((c) => [c.gem.latitude, c.gem.longitude] as [number, number]),
            ]
          : bounds.slice(0, 8)
      map.fitBounds(L.latLngBounds(fitPoints), { padding: [36, 36], maxZoom: 12 })
    }
  }, [
    rankedGems,
    viewLayout,
    currentTrip.selectedHotel,
    currentTrip.city.id,
    directionTargetGem,
    nearbyPivotGem,
  ])

  const tripSeason = getSeasonFromDate(
    currentTrip.preferences.arrivalDate,
    currentTrip.city.latitude,
  )

  return (
    <div ref={rootRef} className="mx-auto max-w-[1440px] px-4 py-7 sm:px-6 space-y-6">
      {/* Header */}
      <div className="space-glass rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-2 font-ui text-xs font-bold uppercase tracking-[0.22em] text-[#38D9FF]">
            <Sparkles className="h-4 w-4" />
            HIDDEN GEMS — Discover Places Beyond the Ordinary
          </div>
          <h1 className="font-anton text-3xl sm:text-5xl font-bold text-white leading-tight">
            <Kinetic3DText text="Lesser-Known Wonders Curated for Your Journey" />
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Personalized for your{' '}
            <strong className="text-white">{currentTrip.city.name}</strong> itinerary ({currentTrip.days.length}{' '}
            days • <span className="capitalize">{currentTrip.preferences.budget}</span> budget •{' '}
            {currentTrip.preferences.styles.join(', ')} • {tripSeason} season). Every coordinate is
            WGS84-verified; ratings &amp; prices are never fabricated.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={effectiveOfflineMode || fetchingLive}
            onClick={handleDiscoverLiveNearCity}
            className="inline-flex items-center gap-2 rounded-full border border-[#38D9FF]/45 bg-[#38D9FF]/12 px-4 py-2 text-xs font-bold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-[#050B18] disabled:opacity-45 transition"
          >
            {fetchingLive ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Compass className="h-3.5 w-3.5" />
            )}
            {effectiveOfflineMode
              ? 'Offline Mode (Curated Cache)'
              : `Scan Live GeoSearch Near ${currentTrip.city.name}`}
          </button>

          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#38D9FF] to-[#ff98a2] px-4 py-2 text-xs font-bold text-[#050B18] hover:brightness-110 transition"
          >
            <Sparkles className="h-3.5 w-3.5" /> Ask AI for Peaceful Gems
          </button>
        </div>
      </div>

      {/* Notifications */}
      {liveStatus && (
        <div className="rounded-xl border border-[#38D9FF]/35 bg-[#081A33] px-4 py-2.5 text-xs text-[#38D9FF] flex items-center justify-between gap-2">
          <span>{liveStatus}</span>
          <button type="button" onClick={() => setLiveStatus(null)} className="text-white/60 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {scheduleNotice && (
        <div className="rounded-2xl border border-emerald-400/40 bg-emerald-950/35 px-4 py-3.5 text-xs text-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="font-bold flex items-center gap-1.5 text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> {scheduleNotice.message}
            </p>
            {scheduleNotice.conflictNotes.map((n) => (
              <p key={n} className="text-[11px] text-amber-200 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {n}
              </p>
            ))}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={`/itinerary/${currentTrip.id}`}
              className="rounded-full bg-emerald-400 px-3.5 py-1.5 text-[11px] font-bold text-[#050B18] hover:brightness-110"
            >
              Inspect Day {scheduleNotice.dayNumber} in Dashboard →
            </Link>
            <button
              type="button"
              onClick={() => setScheduleNotice(null)}
              className="text-white/60 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Search, Filters & View Toggle */}
      <div className="rounded-2xl border border-white/10 bg-[#09142B]/85 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[210px]">
              <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search waterfalls, coves, trails, villages, Japan, Italy…"
                className="w-full rounded-xl border border-white/15 bg-[#050B18] pl-9 pr-3 py-2 text-xs text-white placeholder-[#64748B] focus:border-[#38D9FF] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by Country"
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="rounded-xl border border-white/15 bg-[#050B18] px-3 py-2 text-xs text-white focus:border-[#38D9FF] focus:outline-none"
            >
              <option value="all">All Countries ({allGems.length})</option>
              {availableCountries.map((country) => (
                <option key={country} value={country}>
                  {country}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#050B18] px-3 py-2 text-xs text-[#E2E8F0] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyWithinBudget}
                onChange={(e) => setOnlyWithinBudget(e.target.checked)}
                className="accent-[#38D9FF]"
              />
              Within my {currentTrip.preferences.budget} tier
            </label>

            {nearbyPivotGem && (
              <button
                type="button"
                onClick={() => setNearbyPivotGem(null)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#ff98a2]/20 border border-[#ff98a2]/45 px-3 py-1.5 text-xs font-semibold text-[#ff98a2]"
              >
                <MapPin className="h-3.5 w-3.5" />
                Near {nearbyPivotGem.name.slice(0, 22)}… <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="inline-flex rounded-xl border border-white/15 bg-[#050B18] p-1 gap-1 self-start lg:self-auto">
            {[
              { id: 'split', label: 'Split', icon: Compass },
              { id: 'list', label: 'List', icon: List },
              { id: 'map', label: 'Map', icon: MapIcon },
            ].map((tab) => {
              const Icon = tab.icon
              const active = viewLayout === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewLayout(tab.id as ViewLayout)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active ? 'bg-[#38D9FF] text-[#050B18]' : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Category Chips */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition ${
              categoryFilter === 'all'
                ? 'bg-[#38D9FF] border-[#38D9FF] text-[#050B18]'
                : 'bg-[#050B18] border-white/15 text-[#E2E8F0] hover:border-[#38D9FF]'
            }`}
          >
            All Categories
          </button>
          {(Object.keys(HIDDEN_GEM_CATEGORY_META) as HiddenGemCategory[]).map((cat) => {
            const meta = HIDDEN_GEM_CATEGORY_META[cat]
            const active = categoryFilter === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold border transition ${
                  active
                    ? 'bg-[#38D9FF] border-[#38D9FF] text-[#050B18]'
                    : 'bg-[#050B18] border-white/15 text-[#E2E8F0] hover:border-[#38D9FF]'
                }`}
              >
                <span>{meta.badge}</span>
                <span>{meta.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Main Split / List / Map Layout */}
      <div
        className={`grid gap-6 ${
          viewLayout === 'split' ? 'grid-cols-1 xl:grid-cols-12 items-start' : 'grid-cols-1'
        }`}
      >
        {viewLayout !== 'list' && (
          <div className={viewLayout === 'split' ? 'xl:col-span-5 xl:sticky xl:top-20' : ''}>
            <div className="rounded-2xl border border-white/15 bg-[#09142B]/90 overflow-hidden shadow-2xl">
              <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <MapPin className="h-4 w-4 text-[#38D9FF]" />
                  Interactive Hidden Gems Map ({rankedGems.length} spots)
                </div>
                {directionTargetGem && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#ff98a2] font-semibold">
                      Route → {directionTargetGem.name.slice(0, 20)}
                    </span>
                    {!effectiveOfflineMode && (
                      <a
                        href={buildExternalNavUrl(
                          directionTargetGem.latitude,
                          directionTargetGem.longitude,
                          directionTargetGem.name,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-[#38D9FF] px-2.5 py-0.5 text-[10px] font-bold text-[#050B18]"
                      >
                        Maps <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>

              {effectiveOfflineMode ? (
                <div className="p-6 text-center space-y-2 bg-[#050B18]">
                  <p className="text-xs font-semibold text-amber-200">
                    Offline Mode Active — Live map tiles require internet.
                  </p>
                  <Link
                    to="/offline"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#38D9FF] px-3.5 py-1.5 text-xs font-bold text-[#050B18]"
                  >
                    Open Offline Vector Route Map →
                  </Link>
                </div>
              ) : (
                <div
                  data-lenis-prevent
                  ref={mapElRef}
                  className={viewLayout === 'map' ? 'w-full h-[560px]' : 'w-full h-[480px]'}
                />
              )}

              <div className="px-4 py-2.5 bg-[#050B18] border-t border-white/10 flex flex-wrap gap-3 text-[10px] text-[#94A3B8]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#6D28D9]" /> Your Hotel Stay
                </span>
                <span className="inline-flex items-center gap-1">💧 Waterfall</span>
                <span className="inline-flex items-center gap-1">🏖️ Cove/Beach</span>
                <span className="inline-flex items-center gap-1">⛰️ Mountain Village</span>
                <span className="inline-flex items-center gap-1">🌿 Nature Trail</span>
                <span className="inline-flex items-center gap-1">🏛️ Historic Gem</span>
              </div>
            </div>
          </div>
        )}

        {viewLayout !== 'map' && (
          <div className={viewLayout === 'split' ? 'xl:col-span-7' : ''}>
            {rankedGems.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#09142B]/80 p-10 text-center space-y-2">
                <p className="text-sm font-semibold text-white">No hidden gems match your filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('all')
                    setCountryFilter('all')
                    setSearchQuery('')
                    setOnlyWithinBudget(false)
                    setNearbyPivotGem(null)
                  }}
                  className="rounded-full bg-[#38D9FF] px-4 py-1.5 text-xs font-bold text-[#050B18]"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 stage-3d">
                {rankedGems.map((ranked) => {
                  const { gem, score, distanceKm, estimatedTransitMin, matchReasons } = ranked
                  const meta = HIDDEN_GEM_CATEGORY_META[gem.category]
                  const isSaved = savedGemIds.includes(gem.id)
                  const isAdded = currentTrip.days.some((d) =>
                    d.items.some((it) => it.placeId === gem.id),
                  )

                  return (
                    <Spatial3DCard
                      key={gem.id}
                      className="rounded-2xl border border-white/12 bg-[#09142B]/90 overflow-hidden flex flex-col justify-between shadow-xl hover:border-[#38D9FF]/45 transition"
                    >
                      <div>
                        <div className="relative h-48 overflow-hidden">
                          <EditorialImage
                            src={gem.image}
                            alt={gem.name}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#050B18] via-transparent to-black/30" />
                          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white shadow"
                              style={{ backgroundColor: meta.color }}
                            >
                              {meta.badge} {meta.label}
                            </span>
                            <span className="rounded-full bg-black/70 border border-white/20 px-2.5 py-0.5 text-[10px] font-bold text-[#38D9FF]">
                              {score}% AI Match
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void toggleSaveHiddenGem(gem)}
                            aria-label={isSaved ? 'Remove from Favorites' : 'Save to Favorites'}
                            className={`absolute top-3 right-3 rounded-full p-2 border backdrop-blur-md transition ${
                              isSaved
                                ? 'bg-[#ff98a2] border-[#ff98a2] text-[#050B18]'
                                : 'bg-black/60 border-white/20 text-white hover:border-[#ff98a2]'
                            }`}
                          >
                            <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                          </button>
                          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] text-white font-medium">
                            <span>
                              {gem.nearestCityName}, {gem.countryName}
                            </span>
                            <span className="font-mono text-[#38D9FF]">
                              {distanceKm < 100
                                ? `${distanceKm.toFixed(1)} km (~${estimatedTransitMin}m)`
                                : `${Math.round(distanceKm)} km`}
                            </span>
                          </div>
                        </div>

                        <div className="p-4 space-y-2.5">
                          <h2 className="font-display text-lg font-bold text-white leading-snug">
                            {gem.name}
                          </h2>
                          <p className="text-xs text-[#CBD5E1] leading-relaxed line-clamp-2">
                            {gem.description}
                          </p>

                          <div className="rounded-xl border border-[#38D9FF]/20 bg-[#38D9FF]/6 p-2.5 text-[11px] text-[#E2E8F0]">
                            <p className="font-semibold text-[#38D9FF] mb-0.5">
                              Why TripMind AI Recommends It
                            </p>
                            <p className="leading-snug">{gem.aiRecommendationReason}</p>
                            {matchReasons.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {matchReasons.map((r) => (
                                  <span
                                    key={r}
                                    className="rounded-md bg-white/8 px-1.5 py-0.5 text-[10px] text-[#ff98a2]"
                                  >
                                    {r}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[11px] text-[#94A3B8] pt-1">
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 text-[#38D9FF] shrink-0" />
                              <span>Est. {gem.estimatedVisitDurationMin} min</span>
                            </div>
                            <div className="flex items-center justify-end font-semibold text-white">
                              {gem.estimatedCostUsd === 0 ? (
                                <span className="text-emerald-300">Free Entry (Verified)</span>
                              ) : gem.estimatedCostUsd !== null ? (
                                <DualPrice
                                  usd={gem.estimatedCostUsd}
                                  localCountry={gem.countryName}
                                  prefix={gem.costIsEstimated ? '~' : ''}
                                />
                              ) : (
                                <span className="text-[10px] text-[#94A3B8]">
                                  Cost varies (not sourced)
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[10px] text-[#94A3B8] border-t border-white/10 pt-2">
                            <span className="inline-flex items-center gap-1 text-emerald-300">
                              <ShieldCheck className="h-3 w-3" /> {gem.sourceLabel}
                            </span>
                            {gem.bestTimeToVisit && (
                              <span className="truncate max-w-[150px] text-amber-200">
                                {gem.bestTimeToVisit}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* 5 Required Actions */}
                      <div className="px-4 pb-4 pt-1 grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailGem(ranked)}
                          className="rounded-lg border border-white/15 bg-[#050B18] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-[#38D9FF] transition"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAddGem(gem)}
                          className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                            isAdded
                              ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-300'
                              : 'bg-[#38D9FF] text-[#050B18] hover:brightness-110'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" /> In My Trip
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" /> Add to My Trip
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShowDirections(ranked)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-[#E2E8F0] hover:border-[#ff98a2]"
                        >
                          <Navigation className="h-3 w-3 text-[#ff98a2]" /> Show Directions
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExploreNearby(gem)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-[#E2E8F0] hover:border-[#38D9FF]"
                        >
                          <Compass className="h-3 w-3 text-[#38D9FF]" /> Explore Nearby
                        </button>
                      </div>
                    </Spatial3DCard>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* View Details Modal */}
      {detailGem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div
            data-lenis-prevent
            className="w-full max-w-2xl rounded-2xl border border-[#38D9FF]/30 bg-[#071124] text-[#F4F7FF] overflow-hidden shadow-2xl my-auto max-h-[90vh] flex flex-col"
          >
            <div className="relative h-56 shrink-0">
              <EditorialImage
                src={detailGem.gem.image}
                alt={detailGem.gem.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071124] via-black/30 to-transparent" />
              <button
                type="button"
                onClick={() => setDetailGem(null)}
                className="absolute top-3 right-3 rounded-full bg-black/70 p-2 text-white hover:bg-black"
                aria-label="Close details"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="absolute bottom-3 left-5 right-5">
                <span className="rounded-full bg-[#38D9FF] px-2.5 py-0.5 text-[10px] font-bold text-[#050B18]">
                  {HIDDEN_GEM_CATEGORY_META[detailGem.gem.category].badge}{' '}
                  {HIDDEN_GEM_CATEGORY_META[detailGem.gem.category].label}
                </span>
                <h3 className="font-anton text-2xl font-bold text-white mt-1.5">
                  {detailGem.gem.name}
                </h3>
                <p className="text-xs text-[#CBD5E1]">
                  {detailGem.gem.neighborhood} • {detailGem.gem.nearestCityName},{' '}
                  {detailGem.gem.countryName}
                </p>
              </div>
            </div>

            <div className="overflow-y-auto p-5 space-y-4 text-xs">
              <p className="text-[#E2E8F0] leading-relaxed text-sm">{detailGem.gem.description}</p>

              <div className="rounded-xl border border-[#38D9FF]/25 bg-[#0B1936] p-3.5 space-y-1">
                <p className="font-bold text-[#38D9FF]">AI Recommendation Rationale</p>
                <p className="text-[#CBD5E1]">{detailGem.gem.aiRecommendationReason}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-[#050B18] p-3 space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                    Distance &amp; Est. Transit
                  </p>
                  <p className="font-bold text-white">
                    {detailGem.distanceKm.toFixed(1)} km (~{detailGem.estimatedTransitMin} min from{' '}
                    {currentTrip.selectedHotel.name})
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#050B18] p-3 space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                    Best Window &amp; Visit Time
                  </p>
                  <p className="font-semibold text-amber-200 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    {detailGem.gem.bestTimeToVisit || 'Year-round (verify daylight hours locally)'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#050B18] p-3.5 space-y-1.5">
                <p className="font-bold text-white">
                  Trust, Verification &amp; Honest Access Notes
                </p>
                <p className="text-emerald-300">
                  <strong>Source Status:</strong> {detailGem.gem.sourceLabel}
                </p>
                <p className="text-[#94A3B8]">
                  <strong>Coordinates (Verified):</strong> {detailGem.gem.latitude.toFixed(5)},{' '}
                  {detailGem.gem.longitude.toFixed(5)}
                </p>
                <p className="text-[#CBD5E1]">
                  <strong>Accessibility:</strong> {detailGem.gem.accessibilityNote}
                </p>
                <p className="text-amber-200">
                  <strong>Safety / Conditions Note:</strong> {detailGem.gem.safetyNote}
                </p>
                {detailGem.gem.sourcedRating ? (
                  <p className="text-[#E2E8F0]">
                    Rating: {detailGem.gem.sourcedRating} ({detailGem.gem.sourcedReviewCount} sourced reviews)
                  </p>
                ) : (
                  <p className="text-[11px] text-[#64748B]">
                    No fabricated review ratings displayed because live third-party review counts are
                    not queried here.
                  </p>
                )}
              </div>

              {/* Nearby Hidden Gems */}
              <div className="space-y-2">
                <p className="font-bold text-white">Nearest Other Hidden Gems</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {findNearbyHiddenGems(detailGem.gem, allGems, 4).map((near) => (
                    <div
                      key={near.gem.id}
                      className="rounded-lg border border-white/10 bg-[#0A152C] p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{near.gem.name}</p>
                        <p className="text-[10px] text-[#94A3B8]">
                          {near.distanceKm.toFixed(1)} km (~{near.transitMin} min)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleExploreNearby(detailGem.gem)
                          setDetailGem(null)
                        }}
                        className="text-[10px] font-bold text-[#38D9FF] shrink-0"
                      >
                        Explore
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 bg-[#050B18] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void toggleSaveHiddenGem(detailGem.gem)}
                className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:border-[#ff98a2]"
              >
                {savedGemIds.includes(detailGem.gem.id) ? 'Saved in Favorites' : 'Save to Favorites'}
              </button>
              <div className="flex items-center gap-2">
                {!effectiveOfflineMode && (
                  <a
                    href={buildExternalNavUrl(
                      detailGem.gem.latitude,
                      detailGem.gem.longitude,
                      detailGem.gem.name,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold text-[#E2E8F0] hover:border-[#38D9FF]"
                  >
                    <Navigation className="h-3.5 w-3.5" /> Show Directions
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void handleAddGem(detailGem.gem)
                    setDetailGem(null)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#38D9FF] px-4 py-2 text-xs font-bold text-[#050B18]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add to My Trip
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
