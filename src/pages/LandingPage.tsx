import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  CloudSun,
  Compass,
  LocateFixed,
  Lock,
  Sparkles,
  Star,
} from 'lucide-react'
import { Globe3D } from '../components/Globe3D'
import { EditorialImage } from '../components/EditorialImage'
import { DualPrice } from '../components/DualPrice'
import { useTrip } from '../context/TripContext'
import { CITIES } from '../data/countries'
import {
  getAllFeaturedCountries,
  getCountryProfile,
  normalizeCountryKey,
} from '../data/worldCatalog'
import { loadWorldCountriesGeo, type CountryGeoFeature } from '../engine/countryGeo'
import { fetchLiveWeatherByCoords, type LiveWeatherReport } from '../services/weatherAndGeoService'
import type { City } from '../types/trip'

export function LandingPage() {
  const navigate = useNavigate()
  const { homeLocation, homeStatus, detectHomeLocation, setActiveCityId, user, requestAuthAccess } = useTrip()

  const [countriesGeo, setCountriesGeo] = useState<CountryGeoFeature[]>([])
  const [focusedCountry, setFocusedCountry] = useState<CountryGeoFeature | null>(null)
  const [selectedCountryName, setSelectedCountryName] = useState<string | null>(null)
  const [selectedCityId, setSelectedCityId] = useState<string>('tokyo')
  const [focusResetNonce, setFocusResetNonce] = useState(0)
  const [weather, setWeather] = useState<LiveWeatherReport | null>(null)

  const featuredCountries = useMemo(() => getAllFeaturedCountries(), [])

  useEffect(() => {
    let mounted = true
    loadWorldCountriesGeo().then((features) => {
      if (mounted) setCountriesGeo(features)
    })
    return () => {
      mounted = false
    }
  }, [])

  const activeProfile = useMemo(() => {
    if (!selectedCountryName) return null
    return getCountryProfile(selectedCountryName, {
      iso: focusedCountry?.properties.iso,
      centroid: focusedCountry?.centroid,
    })
  }, [selectedCountryName, focusedCountry])

  useEffect(() => {
    if (!activeProfile) {
      setWeather(null)
      return
    }
    let mounted = true
    fetchLiveWeatherByCoords(
      activeProfile.latitude,
      activeProfile.longitude,
      activeProfile.tagline,
    ).then((report) => {
      if (mounted) setWeather(report)
    })
    return () => {
      mounted = false
    }
  }, [activeProfile])

  function focusCountryByName(name: string) {
    const lower = name.trim().toLowerCase()
    const geoMatch = countriesGeo.find((f) => {
      const n = f.properties.name.toLowerCase()
      return (
        n === lower ||
        normalizeCountryKey(n) === normalizeCountryKey(lower) ||
        n.includes(lower)
      )
    })
    if (geoMatch) {
      setFocusedCountry(geoMatch)
      setSelectedCountryName(geoMatch.properties.name)
    } else {
      const profile = getCountryProfile(name)
      setFocusedCountry({
        type: 'Feature',
        properties: { name: profile.name, iso: profile.code },
        geometry: { type: 'Polygon', coordinates: [] },
        centroid: { lat: profile.latitude, lng: profile.longitude },
        rings: [],
      })
      setSelectedCountryName(profile.name)
    }
  }

  function handleCountryClickOnGlobe(country: CountryGeoFeature) {
    setFocusedCountry(country)
    setSelectedCountryName(country.properties.name)
  }

  function handleCityClickOnGlobe(city: City) {
    setSelectedCityId(city.id)
    setActiveCityId(city.id)
    focusCountryByName(city.countryName)
  }

  function handleBackToGlobe() {
    setFocusedCountry(null)
    setSelectedCountryName(null)
    setFocusResetNonce((n) => n + 1)
  }

  return (
    <div className="bg-gradient-to-b from-[#17030c] via-[#070104] to-[#000000] text-[#efefef] overflow-hidden">
      {/* FULL-VIEWPORT IMMERSIVE 3D EARTH GLOBE */}
      <section
        aria-label="Interactive 3D Earth Globe"
        className="relative h-[calc(100dvh-4rem-3.25rem)] md:h-[calc(100dvh-4rem)] min-h-[520px] w-full overflow-hidden bg-[radial-gradient(ellipse_at_center,#1b040f_0%,#070104_58%,#000000_100%)]"
      >
        <div className="absolute inset-0 z-0">
          <Globe3D
            cities={CITIES}
            homeLocation={homeLocation}
            selectedCityId={selectedCityId}
            focusedCountry={focusedCountry}
            focusResetNonce={focusResetNonce}
            onSelectCity={handleCityClickOnGlobe}
            onSelectCountry={handleCountryClickOnGlobe}
            enableZoom={true}
            heightClass="h-full w-full"
            className="h-full w-full"
          />
        </div>

        {/* Spatial Overlay HUD */}
        <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-between p-3 sm:p-6">
          <div
            className={`flex flex-1 flex-col lg:flex-row lg:items-start ${
              activeProfile ? 'justify-end lg:justify-between' : 'justify-start lg:justify-between'
            } gap-3 sm:gap-4 min-h-0`}
          >
            {/* Top-Left Title, Home Marker Label & Instruction (auto-collapses on phones when a country drawer is open) */}
            <div
              className={`${
                activeProfile ? 'hidden lg:block' : 'block'
              } pointer-events-auto max-w-[calc(100%-3.25rem)] sm:max-w-md space-y-2 sm:space-y-3`}
            >
              {/* Glowing Home Origin Indicator */}
              <div className="inline-flex flex-wrap items-center gap-1.5 sm:gap-2 rounded-full border border-emerald-400/25 bg-[#030916]/85 px-3 py-1 sm:px-3.5 sm:py-1.5 text-[11px] sm:text-xs backdrop-blur-md shadow-lg">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_10px_#34D399]" />
                <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                  YOUR HOME LOCATION
                </span>
                <span className="text-white/35">•</span>
                <span className="text-[#efefef] font-medium truncate max-w-[140px] sm:max-w-none">
                  {homeLocation.label}
                </span>
                <button
                  type="button"
                  onClick={detectHomeLocation}
                  disabled={homeStatus === 'detecting'}
                  className="ml-0.5 inline-flex items-center gap-1 rounded-full bg-[#38D9FF]/15 border border-[#38D9FF]/40 px-2 py-0.5 text-[10px] font-semibold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-[#02050d] transition"
                >
                  <LocateFixed className="h-3 w-3" />
                  {homeStatus === 'detecting' ? 'Detecting…' : 'Detect GPS'}
                </button>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 14, rotateX: 8 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-1.5 sm:space-y-2 rounded-2xl bg-[#02050d]/60 backdrop-blur-sm p-3 sm:p-4 border border-white/10"
              >
                <h1 className="font-anton text-2xl sm:text-5xl uppercase tracking-tight text-white leading-[0.96] drop-shadow-md">
                  THE WORLD IS WAITING FOR YOU.
                </h1>
                <p className="text-xs sm:text-base text-[#cbd5e1] leading-snug">
                  Explore the globe. Discover your next destination.
                </p>
                <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-[#ff98a2]/35 bg-[#ff98a2]/10 px-2.5 py-1 text-[10px] sm:text-[11px] font-medium text-[#ff98a2]">
                  <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                  <span>Zoom in and select the country you want to explore.</span>
                </div>
              </motion.div>
            </div>

            {/* Stage 2: Country Exploration Card (Bottom Sheet on Mobile keeping Globe visible above, Right Overlay on Desktop) */}
            <AnimatePresence mode="wait">
              {activeProfile && (
                <motion.aside
                  key={activeProfile.id}
                  initial={{ opacity: 0, y: 20, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 20, scale: 0.98 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  data-lenis-prevent
                  className="pointer-events-auto lg:mr-14 mb-6 lg:mb-0 w-full max-w-md max-h-[54dvh] sm:max-h-[65dvh] lg:max-h-none overflow-y-auto rounded-2xl border border-[#ff4d8d]/40 bg-gradient-to-b from-[#1a040e]/95 via-[#090105]/96 to-[#000000]/96 backdrop-blur-xl shadow-2xl"
                >
                  <div className="relative h-24 sm:h-36 lg:h-44">
                    <EditorialImage
                      src={activeProfile.heroImage}
                      alt={activeProfile.name}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0207] via-[#0d0207]/35 to-transparent" />
                    <button
                      type="button"
                      onClick={handleBackToGlobe}
                      className="absolute top-2.5 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md hover:border-[#38D9FF] transition"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 text-[#38D9FF]" />
                      Back to Globe
                    </button>
                    <div className="absolute top-2.5 right-3 flex items-center gap-1 rounded-full border border-white/15 bg-black/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                      <Star className="h-3 w-3 text-[#ff98a2] fill-[#ff98a2]" />
                      <span>{activeProfile.estimatedRating.toFixed(1)}</span>
                      <span className="text-[10px] text-[#b0b0b0]">(Est.)</span>
                    </div>
                    <div className="absolute bottom-2 left-3.5 right-3.5">
                      <p className="font-mono text-[9px] sm:text-[10px] uppercase tracking-widest text-[#38D9FF]">
                        {activeProfile.continent}
                      </p>
                      <h2 className="font-anton text-2xl sm:text-3xl uppercase text-white flex items-center gap-2 tracking-wide">
                        <span>{activeProfile.flag}</span>
                        <span>{activeProfile.name}</span>
                      </h2>
                    </div>
                  </div>

                  <div className="p-3 sm:p-4 space-y-2 sm:space-y-3 text-xs">
                    <p className="font-panchang text-[11px] sm:text-xs font-semibold text-[#ff98a2]">
                      “{activeProfile.tagline}”
                    </p>
                    <p className="text-[#efefef]/85 leading-relaxed line-clamp-2 sm:line-clamp-none">
                      {activeProfile.overview}
                    </p>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                        <p className="font-mono text-[10px] uppercase text-[#94A3B8]">
                          Best Time to Visit
                        </p>
                        <p className="mt-0.5 font-medium text-white line-clamp-2">
                          {activeProfile.bestTimeToVisit}
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                        <p className="font-mono text-[10px] uppercase text-[#94A3B8]">
                          Est. Daily Cost
                        </p>
                        <p className="mt-0.5 font-semibold text-[#38D9FF]">
                          <DualPrice
                            usd={activeProfile.estimatedDailyBudgetUsd}
                            localCountry={activeProfile.name}
                            prefix="~"
                            suffix="/day"
                          />
                        </p>
                      </div>
                    </div>

                    {weather && (
                      <div className="flex items-center justify-between rounded-xl border border-[#38D9FF]/25 bg-[#081224]/85 px-3 py-2">
                        <div className="flex items-center gap-2">
                          <CloudSun className="h-4 w-4 text-[#38D9FF]" />
                          <div>
                            <span className="font-semibold text-white">
                              {weather.tempC}°C • {weather.condition}
                            </span>
                            <span className="ml-2 text-[10px] text-[#b0b0b0]">
                              H:{weather.dailyHighC}° L:{weather.dailyLowC}°
                            </span>
                          </div>
                        </div>
                        <span className="font-mono text-[9px] uppercase tracking-wider text-emerald-300">
                          {weather.source}
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const targetPath = `/discover/${encodeURIComponent(activeProfile.id)}`
                        const targetState = {
                          countryName: activeProfile.name,
                          iso: activeProfile.code,
                          centroid: {
                            lat: activeProfile.latitude,
                            lng: activeProfile.longitude,
                          },
                        }
                        if (!user) {
                          requestAuthAccess(
                            `Sign in or create a free account to search & explore cities in ${activeProfile.name}.`,
                            { path: targetPath, state: targetState },
                          )
                          return
                        }
                        navigate(targetPath, { state: targetState })
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#38D9FF] to-[#3478FF] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#02050d] shadow-lg hover:brightness-110 transition"
                    >
                      {user ? <Compass className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      {user ? 'EXPLORE CITIES' : 'SIGN IN TO EXPLORE CITIES'}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </motion.aside>
              )}
            </AnimatePresence>
          </div>

          {/* Subtle Minimal Country Focus Pills (auto-hidden on small mobile when bottom sheet is open) */}
          <div
            className={`pointer-events-none pb-8 sm:pb-8 justify-start ${
              activeProfile ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="pointer-events-auto inline-flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full border border-white/10 bg-[#030916]/75 px-3 py-1.5 backdrop-blur-md">
              {featuredCountries.map((c) => {
                const isSelected = activeProfile?.id === c.id
                const shortLabel =
                  c.id === 'uae' ? 'UAE' : c.id === 'uk' ? 'UK' : c.id === 'usa' ? 'USA' : c.name
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => focusCountryByName(c.name)}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      isSelected
                        ? 'bg-[#38D9FF] text-[#02050d] font-bold'
                        : 'text-[#cbd5e1] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>{c.flag}</span>
                    <span>{shortLabel}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
