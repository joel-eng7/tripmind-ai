import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import L from 'leaflet'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Compass,
  MapPin,
  Plus,
  Route,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react'
import { EditorialImage } from '../components/EditorialImage'
import { DualPrice } from '../components/DualPrice'
import {
  Kinetic3DText,
  Spatial3DCard,
  useLenisChoreography,
} from '../components/motion/LenisEffects'
import { AnimatedRouteGraph } from '../components/motion/FramerGraphMotion'
import { useTrip } from '../context/TripContext'
import {
  getCountryProfile,
  getDiscoveryCitiesForCountry,
  normalizeCountryKey,
  type DiscoveryCity,
} from '../data/worldCatalog'
import { loadWorldCountriesGeo, type CountryGeoFeature } from '../engine/countryGeo'

type RankMode = 'ai-fit' | 'culture' | 'nature' | 'popularity' | 'safety' | 'budget'

export function CountryDiscoveryPage() {
  const { countryId = 'japan' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const locState = location.state as
    | { countryName?: string; iso?: string; centroid?: { lat: number; lng: number } }
    | null

  const {
    selectedDestinations,
    toggleDestinationCity,
    removeDestinationCity,
    reorderDestinationCity,
    optimizeDestinationOrder,
  } = useTrip()

  const rootRef = useRef<HTMLDivElement | null>(null)
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const markersLayerRef = useRef<L.LayerGroup | null>(null)

  const [rankMode, setRankMode] = useState<RankMode>('ai-fit')
  const [countryGeo, setCountryGeo] = useState<CountryGeoFeature | null>(null)

  const countryDisplayName = locState?.countryName ?? countryId.replace(/-/g, ' ')
  const profile = useMemo(
    () =>
      getCountryProfile(countryDisplayName, {
        iso: locState?.iso,
        centroid: locState?.centroid,
      }),
    [countryDisplayName, locState],
  )

  useLenisChoreography(rootRef, [profile.id, rankMode])

  const rawCities = useMemo(
    () =>
      getDiscoveryCitiesForCountry(profile.name, {
        lat: profile.latitude,
        lng: profile.longitude,
      }),
    [profile],
  )

  // AI-ranked city list
  const rankedCities = useMemo(() => {
    const scoreOf = (c: DiscoveryCity) => {
      if (rankMode === 'culture') return c.cultureScore
      if (rankMode === 'nature') return c.natureScore
      if (rankMode === 'popularity') return c.popularityScore
      if (rankMode === 'safety') return c.safetyScore
      if (rankMode === 'budget') return -c.estimatedDailyBudgetUsd
      return Math.round(
        c.popularityScore * 0.35 +
          c.cultureScore * 0.3 +
          c.safetyScore * 0.2 +
          c.attractionCount * 0.45,
      )
    }
    return [...rawCities].sort((a, b) => scoreOf(b) - scoreOf(a))
  }, [rawCities, rankMode])

  useEffect(() => {
    let mounted = true
    loadWorldCountriesGeo().then((features) => {
      if (!mounted) return
      const key = normalizeCountryKey(profile.name)
      const match = features.find(
        (f) =>
          normalizeCountryKey(f.properties.name) === key ||
          f.properties.name.toLowerCase() === profile.name.toLowerCase() ||
          f.properties.iso === profile.code,
      )
      setCountryGeo(match ?? null)
    })
    return () => {
      mounted = false
    }
  }, [profile])

  // Initialize Leaflet Dark Satellite Map
  useEffect(() => {
    if (!mapContainerRef.current) return
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove()
      mapInstanceRef.current = null
    }

    const map = L.map(mapContainerRef.current, {
      center: [profile.latitude, profile.longitude],
      zoom: 5,
      zoomControl: false,
    })

    L.control.zoom({ position: 'topright' }).addTo(map)

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
        maxZoom: 18,
      },
    ).addTo(map)

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 18,
        opacity: 0.85,
      },
    ).addTo(map)

    const layer = L.layerGroup().addTo(map)
    mapInstanceRef.current = map
    markersLayerRef.current = layer

    return () => {
      map.remove()
      mapInstanceRef.current = null
      markersLayerRef.current = null
    }
  }, [profile.latitude, profile.longitude])

  // Render country GeoJSON highlight, city pins & selected route polyline
  useEffect(() => {
    const map = mapInstanceRef.current
    const layer = markersLayerRef.current
    if (!map || !layer) return

    layer.clearLayers()

    if (countryGeo && countryGeo.geometry.coordinates.length > 0) {
      const geoLayer = L.geoJSON(countryGeo as unknown as GeoJSON.Feature, {
        style: {
          color: '#38D9FF',
          weight: 2,
          opacity: 0.7,
          fillColor: '#3478FF',
          fillOpacity: 0.08,
        },
      }).addTo(layer)
      const bounds = geoLayer.getBounds()
      if (bounds.isValid() && rawCities.length <= 1) {
        map.fitBounds(bounds, { padding: [30, 30], maxZoom: 6 })
      }
    }

    const selectedInCountry = selectedDestinations.filter((s) =>
      rawCities.some((r) => r.id === s.id),
    )

    if (selectedInCountry.length > 1) {
      L.polyline(
        selectedInCountry.map((c): [number, number] => [c.latitude, c.longitude]),
        {
          color: '#38D9FF',
          weight: 3,
          dashArray: '6, 6',
          opacity: 0.9,
        },
      ).addTo(layer)
    }

    const pinBounds: [number, number][] = []
    for (const city of rankedCities) {
      const isSelected = selectedDestinations.some((s) => s.id === city.id)
      pinBounds.push([city.latitude, city.longitude])

      if (isSelected) {
        L.circleMarker([city.latitude, city.longitude], {
          radius: 19,
          color: '#38D9FF',
          weight: 1.5,
          opacity: 0.55,
          fillColor: '#38D9FF',
          fillOpacity: 0.22,
          interactive: false,
        }).addTo(layer)
      }

      const marker = L.circleMarker([city.latitude, city.longitude], {
        radius: isSelected ? 10 : 7.5,
        color: isSelected ? '#FFFFFF' : '#38D9FF',
        weight: isSelected ? 3 : 2,
        fillColor: isSelected ? '#ff98a2' : '#0B152B',
        fillOpacity: isSelected ? 0.98 : 0.88,
      })

      marker.bindTooltip(`${city.name} • ~$${city.estimatedDailyBudgetUsd}/day`, {
        direction: 'top',
        offset: [0, -8],
      })

      marker.on('click', () => {
        toggleDestinationCity(city)
      })

      marker.addTo(layer)
    }

    if (pinBounds.length > 1) {
      map.fitBounds(L.latLngBounds(pinBounds), { padding: [48, 48], maxZoom: 7 })
    } else if (pinBounds.length === 1) {
      map.setView(pinBounds[0], 6)
    }
  }, [rankedCities, selectedDestinations, countryGeo, rawCities, toggleDestinationCity])

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38D9FF] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to 3D Earth Globe
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="text-2xl float-3d-ambient">{profile.flag}</span>
            <h1 className="font-anton text-3xl sm:text-4xl font-bold text-white">
              <Kinetic3DText text={`${profile.name} City Discovery Map`} />
            </h1>
          </div>
          <p className="text-sm text-[#94A3B8] max-w-2xl">
            Click cities directly on the geographical map or discovery cards to build a multi-city
            journey. AI rankings highlight attractions, cultural depth, safety, and natural beauty.
          </p>
        </div>

        {/* Ranking Criteria Filter */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-[#0A142B] p-1.5">
          {(
            [
              { id: 'ai-fit', label: 'AI Fit' },
              { id: 'culture', label: 'Culture' },
              { id: 'nature', label: 'Nature' },
              { id: 'popularity', label: 'Popularity' },
              { id: 'safety', label: 'Safety' },
              { id: 'budget', label: 'Best Value' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRankMode(tab.id)}
              className={`relative rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                rankMode === tab.id ? 'text-[#050B18]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {rankMode === tab.id && (
                <motion.span
                  layoutId="discover-rank-pill"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  className="absolute inset-0 rounded-xl bg-[#38D9FF]"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Discovery Split: Map + Floating Selection Panel vs Curated City Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Geographic Map & Selected Destinations Drawer */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          <div className="relative rounded-2xl overflow-hidden border border-[#38D9FF]/25 bg-[#071022] shadow-2xl">
            <div
              ref={mapContainerRef}
              data-lenis-prevent
              className="h-[340px] sm:h-[400px] w-full z-0"
            />
            <div className="pointer-events-none absolute top-3 left-3 z-[400] rounded-full border border-white/15 bg-[#050B18]/85 px-3 py-1 text-[11px] font-medium text-[#E2E8F0] backdrop-blur-md">
              <span className="text-[#38D9FF] font-semibold">{rankedCities.length}</span> curated
              destinations • Click markers to toggle
            </div>
          </div>

          {/* Floating Selection Panel: "YOUR SELECTED DESTINATIONS" */}
          <section
            aria-label="Your Selected Destinations"
            className="rounded-2xl border border-[#38D9FF]/35 bg-[#081329]/95 backdrop-blur-xl p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#38D9FF]">
                  YOUR SELECTED DESTINATIONS
                </p>
                <p className="text-xs text-[#94A3B8]">
                  {selectedDestinations.length === 0
                    ? 'Select one or more cities to start planning'
                    : `${selectedDestinations.length} city stop(s) queued for route optimization`}
                </p>
              </div>
              {selectedDestinations.length > 1 && (
                <button
                  type="button"
                  onClick={optimizeDestinationOrder}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#9270FF]/40 bg-[#9270FF]/15 px-2.5 py-1 text-[11px] font-semibold text-[#D8CCFF] hover:bg-[#9270FF]/25 transition"
                >
                  <Route className="h-3.5 w-3.5" />
                  Optimize Order
                </button>
              )}
            </div>

            {selectedDestinations.length > 0 && (
              <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
                <AnimatePresence initial={false}>
                  {selectedDestinations.map((city, idx) => (
                    <motion.li
                      key={city.id}
                      layout
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -12, scale: 0.96 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0E1B36] px-3 py-2 text-xs"
                    >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#38D9FF]/20 font-mono text-[10px] font-bold text-[#38D9FF]">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{city.name}</p>
                        <p className="text-[10px] text-[#94A3B8]">
                          {city.countryName} •{' '}
                          <DualPrice
                            usd={city.estimatedDailyBudgetUsd}
                            localCountry={city.countryName}
                            prefix="~"
                            suffix="/day"
                          />
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => reorderDestinationCity(city.id, 'up')}
                        disabled={idx === 0}
                        aria-label={`Move ${city.name} up`}
                        className="rounded-md p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => reorderDestinationCity(city.id, 'down')}
                        disabled={idx === selectedDestinations.length - 1}
                        aria-label={`Move ${city.name} down`}
                        className="rounded-md p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDestinationCity(city.id)}
                        aria-label={`Remove ${city.name}`}
                        className="rounded-md p-1 text-rose-400 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.li>
                ))}
                </AnimatePresence>
              </ul>
            )}

            {selectedDestinations.length >= 2 && (
              <AnimatedRouteGraph
                title="QUEUED MULTI-CITY GRAPH"
                nodes={selectedDestinations.slice(0, 5).map((c, idx) => ({
                  id: c.id,
                  label: c.name,
                  sublabel: `Stop ${idx + 1}`,
                }))}
              />
            )}

            <button
              type="button"
              onClick={() => {
                if (selectedDestinations.length === 0 && rankedCities[0]) {
                  toggleDestinationCity(rankedCities[0])
                }
                navigate('/plan')
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38D9FF] to-[#3478FF] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#050B18] shadow-lg hover:brightness-110 transition"
            >
              <Sparkles className="h-4 w-4" />
              PLAN MY JOURNEY
              <ArrowRight className="h-4 w-4" />
            </button>
          </section>
        </div>

        {/* Right: Curated City Discovery Cards */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 stage-3d">
          {rankedCities.map((city, idx) => {
            const isSelected = selectedDestinations.some((s) => s.id === city.id)
            return (
              <div key={city.id} className="lenis-card-3d h-full">
                <Spatial3DCard
                  ambientFloat={isSelected}
                  intensity={7}
                  className={`h-full rounded-2xl overflow-hidden border transition flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#38D9FF] bg-[#0D1E3D]/95 shadow-[0_0_28px_rgba(56,217,255,0.22)]'
                      : 'border-white/12 bg-[#09142B]/85 hover:border-[#ff98a2]/55'
                  }`}
                >
                <div>
                  <div className="relative h-44 overflow-hidden">
                    <EditorialImage
                      src={city.image}
                      alt={`${city.name}, ${city.countryName}`}
                      className="lenis-img-parallax h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#09142B] via-transparent to-[#09142B]/35" />
                    <span className="depth-layer-2 absolute top-3 left-3 rounded-full border border-white/15 bg-[#050B18]/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#38D9FF] backdrop-blur-md">
                      #{idx + 1} AI Pick
                    </span>
                    <span className="depth-layer-2 absolute top-3 right-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#050B18]/80 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">
                      <Star className="h-3 w-3 text-amber-400 fill-amber-400" />
                      {city.estimatedRating.toFixed(1)}
                      <span className="text-[10px] text-[#94A3B8]">
                        ({(city.estimatedReviewsCount / 1000).toFixed(1)}k est.)
                      </span>
                    </span>
                    <div className="depth-layer-2 absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                          {city.region}
                        </p>
                        <h2 className="font-display text-xl font-bold text-white">{city.name}</h2>
                      </div>
                      <span className="rounded-lg bg-[#050B18]/85 border border-white/15 px-2 py-1 font-mono text-[11px] text-[#38D9FF]">
                        <DualPrice
                          usd={city.estimatedDailyBudgetUsd}
                          localCountry={city.countryName}
                          prefix="~"
                          suffix="/d"
                          subClassName="text-[9px] text-[#b0b0b0]"
                        />
                      </span>
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5 text-xs">
                    <p className="text-[#E2E8F0] leading-relaxed">{city.description}</p>

                    <div className="flex flex-wrap gap-1.5">
                      {city.famousAttractions.slice(0, 3).map((spot) => (
                        <span
                          key={spot}
                          className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-[#CBD5E1]"
                        >
                          <MapPin className="h-2.5 w-2.5 text-[#38D9FF]" />
                          {spot}
                        </span>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px]">
                      <div className="rounded-lg bg-[#050B18]/65 px-2 py-1.5 text-center border border-white/5">
                        <span className="text-[#94A3B8] block">Culture</span>
                        <span className="font-semibold text-white">{city.cultureScore}/100</span>
                      </div>
                      <div className="rounded-lg bg-[#050B18]/65 px-2 py-1.5 text-center border border-white/5">
                        <span className="text-[#94A3B8] block">Nature</span>
                        <span className="font-semibold text-white">{city.natureScore}/100</span>
                      </div>
                      <div className="rounded-lg bg-[#050B18]/65 px-2 py-1.5 text-center border border-white/5">
                        <span className="text-[#94A3B8] block">Safety</span>
                        <span className="font-semibold text-emerald-300 inline-flex items-center gap-0.5">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          {city.safetyScore}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#94A3B8]">
                      <strong className="text-[#CBD5E1]">Best time:</strong> {city.bestTimeToVisit}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleDestinationCity(city)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      isSelected
                        ? 'bg-[#38D9FF] text-[#050B18]'
                        : 'border border-[#38D9FF]/40 bg-[#38D9FF]/10 text-[#38D9FF] hover:bg-[#38D9FF]/20'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Selected in Journey
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        Select City
                      </>
                    )}
                  </button>
                  <Link
                    to={`/destination/${city.cityId}`}
                    className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#E2E8F0] hover:border-white/30"
                    title="View city guide"
                  >
                    <Compass className="h-4 w-4" />
                  </Link>
                </div>
                </Spatial3DCard>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
