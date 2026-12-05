import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Calendar, Compass, Globe, Loader2, MapPin, Search, Sparkles } from 'lucide-react'
import { EditorialImage } from '../components/EditorialImage'
import { Globe3D } from '../components/Globe3D'
import { AnimatedRouteGraph } from '../components/motion/FramerGraphMotion'
import {
  Kinetic3DText,
  Spatial3DCard,
  useLenisChoreography,
} from '../components/motion/LenisEffects'
import { useTrip } from '../context/TripContext'
import { CITIES, CITY_BY_ID, COUNTRIES, COUNTRY_BY_ID } from '../data/countries'
import {
  searchWorldwideCities,
  type WorldSearchCityResult,
} from '../services/liveTravelDataService'
import type { City } from '../types/trip'

const LENIS_ARCHITECTURE_CARDS = [
  {
    num: '01',
    title: 'ORBITAL SATELLITE GLOBE',
    desc: 'Multi-resolution ArcGIS World Imagery wrapped onto a live 3D globe with interactive GeoJSON borders.',
  },
  {
    num: '02',
    title: 'CURATED CITY DISCOVERY',
    desc: 'Inspect cities on a dark satellite map ranked by culture, safety, nature, and daily value.',
  },
  {
    num: '03',
    title: '9-STEP AI ARCHITECT',
    desc: 'Conversational step-by-step planner adapting budget, duration, group dynamics, pace, and origin airport.',
  },
  {
    num: '04',
    title: 'MULTI-CITY GEO ENGINE',
    desc: 'Nearest-neighbor route ordering eliminates backtracking across rail, flight, and walking hops.',
  },
  {
    num: '05',
    title: 'UNIFIED BOOKING & FX',
    desc: 'Search flights, reserve stays, convert live local currency rates, and issue PNR confirmation vouchers.',
  },
]

export function ExplorePage() {
  const navigate = useNavigate()
  const { setActiveCityId } = useTrip()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [selectedCountryId, setSelectedCountryId] = useState<string>('italy')
  const [selectedCityId, setSelectedCityId] = useState<string>('rome')
  const [worldQuery, setWorldQuery] = useState('')
  const [worldResults, setWorldResults] = useState<WorldSearchCityResult[]>([])
  const [searchingWorld, setSearchingWorld] = useState(false)

  useLenisChoreography(rootRef, [selectedCountryId])

  async function handleWorldSearch(e: React.FormEvent) {
    e.preventDefault()
    if (!worldQuery.trim() || searchingWorld) return
    setSearchingWorld(true)
    try {
      const hits = await searchWorldwideCities(worldQuery)
      setWorldResults(hits)
    } finally {
      setSearchingWorld(false)
    }
  }

  const country = COUNTRY_BY_ID[selectedCountryId] ?? COUNTRIES[0]
  const countryCities = country.cityIds.map((id) => CITY_BY_ID[id]).filter(Boolean)
  const selectedCity = CITY_BY_ID[selectedCityId] ?? countryCities[0]

  function handleSelectCountry(countryId: string) {
    setSelectedCountryId(countryId)
    const c = COUNTRY_BY_ID[countryId]
    if (c && c.cityIds.length > 0) {
      setSelectedCityId(c.cityIds[0])
      setActiveCityId(c.cityIds[0])
    }
  }

  function handleGlobeCity(city: City) {
    setSelectedCountryId(city.countryId)
    setSelectedCityId(city.id)
    setActiveCityId(city.id)
  }

  return (
    <div ref={rootRef} className="overflow-x-clip">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 font-ui text-xs font-semibold uppercase tracking-[0.2em] text-[#38D9FF]">
            <Globe className="h-4 w-4" />
            Interactive Destination Explorer
          </div>
          <h1 className="font-anton text-3xl sm:text-5xl font-bold text-[#F4F7FF] mt-1 leading-tight">
            <Kinetic3DText text="Select a Country & Destination" />
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1.5">
            <span className="font-editorial italic text-base text-[#ff98a2] mr-1.5">
              Kinetic Spatial Explorer —
            </span>
            Rotate the satellite Earth or choose a country below to explore cities, travel
            durations, and signature experiences.
          </p>
        </div>

        <Link
          to={`/plan?city=${selectedCity.id}`}
          className="inline-flex items-center gap-2 rounded-full bg-[#38D9FF] text-[#050B18] px-3 py-1.5 text-xs font-bold hover:brightness-110 transition shrink-0"
        >
          <Sparkles className="h-4 w-4" />
          Plan Trip to {selectedCity.name}
        </Link>
      </div>

      {/* Live Worldwide City Search Bar (Open-Meteo Geocoding + OSM) */}
      <div className="relative z-20 rounded-2xl border border-[#38D9FF]/25 bg-[#09142B]/85 p-4 space-y-3">
        <form onSubmit={handleWorldSearch} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={worldQuery}
              onChange={(e) => setWorldQuery(e.target.value)}
              placeholder="Search ANY city worldwide (e.g., Reykjavik, Zurich, Bali, Seoul, Lisbon)…"
              className="w-full rounded-xl border border-white/15 bg-[#050B18] pl-10 pr-4 py-2.5 text-xs text-white placeholder-[#64748B] focus:border-[#38D9FF] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searchingWorld || worldQuery.trim().length < 2}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#38D9FF] px-5 py-2.5 text-xs font-bold text-[#050B18] hover:brightness-110 disabled:opacity-50 shrink-0"
          >
            {searchingWorld ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching World…
              </>
            ) : (
              <>
                <Globe className="h-3.5 w-3.5" /> Search Live Cities
              </>
            )}
          </button>
        </form>

        {worldResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
            {worldResults.map((hit) => (
              <div
                key={hit.id}
                className="rounded-xl border border-white/12 bg-[#050B18] p-3 flex flex-col justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-white">{hit.name}</p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {hit.admin1 ? `${hit.admin1}, ` : ''}
                    {hit.country}
                  </p>
                  <p className="text-[10px] font-mono text-[#38D9FF] mt-0.5">
                    {hit.latitude.toFixed(2)}, {hit.longitude.toFixed(2)}
                  </p>
                </div>
                <Link
                  to={`/destination/${encodeURIComponent(hit.name)}?city=${encodeURIComponent(hit.name)}&country=${encodeURIComponent(hit.country)}&lat=${hit.latitude}&lng=${hit.longitude}`}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#ff98a2]/15 border border-[#ff98a2]/40 px-2.5 py-1.5 text-[11px] font-bold text-[#ff98a2] hover:bg-[#ff98a2] hover:text-[#050B18] transition"
                >
                  Open Live Guide <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Country Selector Pills */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Countries">
        {COUNTRIES.map((c) => {
          const active = c.id === country.id
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => handleSelectCountry(c.id)}
              className={`relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition border ${
                active
                  ? 'border-[#38D9FF] text-[#050B18] font-bold'
                  : 'bg-[#09142B]/85 border-white/15 text-[#F4F7FF] hover:border-[#38D9FF]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="explore-country-pill"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="absolute inset-0 rounded-full bg-[#38D9FF]"
                />
              )}
              <span className="relative z-10">{c.flag}</span>
              <span className="relative z-10">{c.name}</span>
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div data-lenis-prevent className="lg:col-span-6 rounded-2xl bg-[#09142B]/85 border border-white/10 p-3 shadow-sm">
          <Globe3D
            cities={CITIES}
            selectedCityId={selectedCity.id}
            onSelectCity={handleGlobeCity}
            enableZoom={false}
            compact
          />
        </div>

        <div className="lg:col-span-6 space-y-5">
          <Spatial3DCard className="editorial-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-ui text-xs font-semibold uppercase tracking-wider text-[#38D9FF]">
                  {country.continent}
                </p>
                <h2 className="font-serif text-3xl font-semibold text-[#F4F7FF] flex items-center gap-2 mt-0.5">
                  <span>{country.flag}</span>
                  <span>{country.name}</span>
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#050B18]/80 px-3 py-1 text-xs font-medium text-[#F4F7FF]">
                <Calendar className="h-3.5 w-3.5 text-[#38D9FF]" />
                {country.bestDurations}
              </span>
            </div>

            <p className="text-sm text-[#94A3B8] leading-relaxed">{country.overview}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F4F7FF] mb-2">
                  Best-Known Experiences
                </p>
                <ul className="space-y-1.5 text-xs text-[#94A3B8]">
                  {country.bestKnownExperiences.map((exp) => (
                    <li key={exp} className="flex items-start gap-2">
                      <span className="text-[#38D9FF]">•</span>
                      <span>{exp}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F4F7FF] mb-2">
                  Popular Travel Interests
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {country.popularInterests.map((interest) => (
                    <span
                      key={interest}
                      className="rounded-full border border-[#A8B5A0] bg-[#050B18]/80 px-2.5 py-1 text-[11px] font-medium capitalize text-[#38D9FF]"
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </Spatial3DCard>

          <AnimatedRouteGraph
            title={`${country.name.toUpperCase()} CURATED CLUSTER`}
            nodes={countryCities.map((c, idx) => ({
              id: c.id,
              label: c.name,
              sublabel: idx === 0 ? 'Gateway Hub' : `Node ${idx + 1}`,
              meta: c.airportCode,
            }))}
          />

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              Major Cities & Regions in {country.name}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {countryCities.map((city) => {
                const isSelected = city.id === selectedCity.id
                return (
                  <div
                    key={city.id}
                    onClick={() => {
                      setSelectedCityId(city.id)
                      setActiveCityId(city.id)
                    }}
                    className={`rounded-2xl p-4 cursor-pointer transition border ${
                      isSelected
                        ? 'bg-[#09142B]/85 border-[#38D9FF] shadow-md'
                        : 'editorial-card'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-[#38D9FF]" />
                        <h4 className="font-serif text-lg font-semibold text-[#F4F7FF]">
                          {city.name}
                        </h4>
                      </div>
                      {city.isFlagshipDemo && (
                        <span className="rounded-full bg-[#38D9FF]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#38D9FF]">
                          Featured Demo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2">{city.tagline}</p>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveCityId(city.id)
                          navigate(`/destination/${city.id}`)
                        }}
                        className="rounded-full border border-white/15 bg-[#050B18]/80 px-3 py-1.5 text-[11px] font-semibold text-[#F4F7FF] hover:border-[#38D9FF]"
                      >
                        City Overview
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveCityId(city.id)
                          navigate(`/plan?city=${city.id}`)
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-[#38D9FF] text-[#050B18] px-3 py-1.5 text-xs font-bold hover:brightness-110"
                      >
                        Plan Trip <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* All Seeded Destinations */}
      <div className="pt-6 border-t border-white/10">
        <div className="flex items-center gap-2 mb-4">
          <Compass className="h-4 w-4 text-[#38D9FF]" />
          <h3 className="text-sm font-bold text-[#F4F7FF]">
            All 14 Seeded Destinations Ready for Planning
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-3 stage-3d">
          {CITIES.map((c) => (
            <Link
              key={c.id}
              to={`/destination/${c.id}`}
              onClick={() => setActiveCityId(c.id)}
              className="group hover-3d-object lenis-card-3d rounded-2xl overflow-hidden border border-white/10 bg-[#09142B]/85 hover:border-[#ff98a2] transition shadow-xs"
            >
              <div className="relative h-24 overflow-hidden bg-[#D9CBB5]/30">
                <EditorialImage
                  src={c.heroImage}
                  alt={c.name}
                  className="lenis-img-parallax h-full w-full object-cover group-hover:scale-110 transition duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050812]/90 via-transparent to-transparent" />
                <div className="absolute bottom-2 left-2.5 right-2 text-white depth-layer-2">
                  <p className="text-xs font-bold truncate">{c.name}</p>
                  <p className="text-[10px] text-[#38D9FF] truncate">{c.countryName}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
      </div>

      {/* LENIS SCROLL-DRIVEN HORIZONTAL SHOWCASE TRACK */}
      <section
        aria-label="Destinations horizontal scroll track"
        className="lenis-h-section relative h-[180vh] sm:h-[200vh] border-t border-[#ff4d8d]/20 bg-gradient-to-b from-[#1a040e]/90 via-[#090105]/95 to-[#000000] mt-8"
      >
        <div className="sticky top-16 h-[calc(100dvh-4rem)] flex flex-col justify-center overflow-hidden">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#ff98a2]">
                01 // GLOBAL SHOWCASE
              </p>
              <h2 className="font-anton text-5xl sm:text-7xl uppercase text-white leading-none mt-1">
                DESTINATIONS IN MOTION
              </h2>
            </div>
            <Link
              to="/discover/japan"
              className="inline-flex items-center gap-2 rounded-full border border-[#ff98a2]/50 bg-[#ff98a2]/10 px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#ff98a2] hover:bg-[#ff98a2] hover:text-black transition"
            >
              Open City Discovery Map <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="lenis-h-track flex gap-6 px-6 sm:px-12 will-change-transform stage-3d">
            {CITIES.slice(0, 8).map((city, idx) => (
              <Link
                key={city.id}
                to={`/destination/${city.id}`}
                onClick={() => setActiveCityId(city.id)}
                className="lenis-h-card shrink-0 w-[285px] sm:w-[350px]"
              >
                <Spatial3DCard
                  ambientFloat={idx % 2 === 0}
                  className="group rounded-2xl border border-white/15 bg-[#080a0f]/95 overflow-hidden hover:border-[#ff98a2] transition"
                >
                  <div className="relative h-52 overflow-hidden">
                    <EditorialImage
                      src={city.heroImage}
                      alt={`${city.name}, ${city.countryName}`}
                      className="lenis-img-parallax h-full w-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080a0f] via-transparent to-transparent" />
                    <span className="depth-layer-3 absolute top-3 left-3 font-anton text-3xl text-[#ff98a2] drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]">
                      0{idx + 1}
                    </span>
                  </div>
                  <div className="p-5 space-y-2 depth-layer-2">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-[#b0b0b0]">
                      {city.countryName}
                    </p>
                    <h3 className="font-panchang text-xl font-bold uppercase text-white group-hover:text-[#ff98a2] transition">
                      {city.name}
                    </h3>
                    <p className="text-xs text-[#b0b0b0] line-clamp-2">{city.tagline}</p>
                  </div>
                </Spatial3DCard>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* LENIS DUAL-DIRECTION SYNE / GROTESK MARQUEE */}
      <section className="py-12 sm:py-16 border-y border-[#ff4d8d]/20 overflow-hidden bg-gradient-to-r from-[#0d0207] via-[#1c0410] to-[#000000] space-y-3 lenis-velocity-skew">
        <div className="lenis-marquee whitespace-nowrap will-change-transform flex items-center gap-10">
          <span className="font-anton text-4xl sm:text-7xl font-extrabold uppercase text-white/25 tracking-tight">
            ENTER TRIPMIND • EXPLORE THE WORLD • SPATIAL AI DISCOVERY •
          </span>
          <span className="font-anton text-4xl sm:text-7xl font-extrabold uppercase text-[#ff98a2] tracking-tight">
            ENTER TRIPMIND • EXPLORE THE WORLD •
          </span>
        </div>
        <div className="lenis-marquee-rev whitespace-nowrap will-change-transform flex items-center gap-10">
          <span className="font-panchang text-3xl sm:text-5xl font-bold uppercase text-[#38D9FF]/80 tracking-tight">
            LET AI PLAN THE JOURNEY • MULTI-CITY ROUTES • DUAL CURRENCY •
          </span>
          <span className="font-panchang text-3xl sm:text-5xl font-bold uppercase text-[#efefef]/30 tracking-tight">
            CURATED CITIES • 3D DISCOVERY •
          </span>
        </div>
      </section>

      {/* LENIS EXPANDING LIGHT-MODE INVERSION SHOWCASE (#EFEFEF) */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-20 pt-10 stage-3d">
        <div className="lenis-invert-box bg-[#efefef] text-[#000000] py-12 sm:py-24 px-5 sm:px-10 will-change-transform shadow-2xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-4 sm:space-y-5">
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#000000]/60">
                02 // SYSTEM CAPABILITIES
              </p>
              <h2 className="font-anton text-3xl sm:text-4xl lg:text-[2.5rem] xl:text-5xl font-extrabold uppercase leading-[1.06] text-[#000000]">
                <Kinetic3DText text="TRIPMIND" /> <br />
                <Kinetic3DText text="BRINGS THE" /> <br />
                <span className="font-editorial italic font-normal text-[#e05263] inline-block mt-1">
                  Future
                </span>
              </h2>
              <p className="text-sm sm:text-base text-[#000000]/75 leading-relaxed max-w-md">
                From raw orbital photography down to daily dining corridors and unified booking — every
                layer is engineered for real-world clarity.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to="/plan"
                  className="hover-3d-object inline-flex items-center gap-2 rounded-full bg-[#000000] px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-[#efefef] hover:bg-[#ff98a2] hover:text-[#000000] transition"
                >
                  LAUNCH AI PLANNER <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4 sm:space-y-6">
              {LENIS_ARCHITECTURE_CARDS.map((card, idx) => {
                const cascadeCls = ['sm:ml-0', 'sm:ml-3', 'sm:ml-6', 'sm:ml-9', 'sm:ml-12'][idx] ?? ''
                return (
                  <div key={card.num} className={`${cascadeCls} lenis-card-3d`}>
                    <Spatial3DCard
                      ambientFloat={idx % 2 === 1}
                      intensity={6}
                      className="rounded-2xl border border-[#000000]/15 bg-white/90 backdrop-blur-md p-5 sm:p-8 shadow-sm hover:border-[#ff98a2] transition flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-5"
                    >
                      <span className="depth-layer-2 font-anton text-5xl sm:text-6xl font-extrabold text-[#ff98a2] leading-none shrink-0">
                        {card.num}
                      </span>
                      <div className="space-y-2 depth-layer-1">
                        <h3 className="font-panchang text-lg sm:text-xl font-bold uppercase text-[#000000]">
                          {card.title}
                        </h3>
                        <p className="text-sm text-[#000000]/70 leading-relaxed">{card.desc}</p>
                      </div>
                    </Spatial3DCard>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
