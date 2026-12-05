import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight, MapPin, Route } from 'lucide-react'
import { EditorialImage } from '../EditorialImage'
import { ASSET_LIBRARY } from '../../data/assetLibrary'
import { CITY_BY_ID, COUNTRY_BY_ID } from '../../data/countries'
import { useTrip } from '../../context/TripContext'

gsap.registerPlugin(ScrollTrigger)

export interface EditorialFeature {
  cityId: string
  kicker: string
  description: string
  primaryPhoto: { url: string; alt: string }
  secondaryPhoto: { url: string; alt: string }
  routeStops: string[]
}

export const EDITORIAL_DESTINATIONS: EditorialFeature[] = [
  {
    cityId: 'rome',
    kicker: 'Italy • Ancient & Renaissance Core',
    description:
      'Explore the Colosseum, Roman Forum, Pantheon, and Trastevere along walkable neighborhood corridors—automatically avoiding Sunday Vatican and Monday gallery closures.',
    primaryPhoto: {
      url: ASSET_LIBRARY.romeColosseum.url,
      alt: ASSET_LIBRARY.romeColosseum.alt,
    },
    secondaryPhoto: {
      url: ASSET_LIBRARY.romePantheon.url,
      alt: ASSET_LIBRARY.romePantheon.alt,
    },
    routeStops: ['Colosseum', 'Roman Forum', 'Pantheon', 'Vatican City', 'Trastevere'],
  },
  {
    cityId: 'paris',
    kicker: 'France • Seine & Haussmann Axis',
    description:
      'Pair the Louvre, Tuileries, and Musée d’Orsay along the riverfront before ascending Montmartre at dusk, with boulangeries and bistros mapped directly along your walk.',
    primaryPhoto: {
      url: ASSET_LIBRARY.parisEiffel.url,
      alt: ASSET_LIBRARY.parisEiffel.alt,
    },
    secondaryPhoto: {
      url: ASSET_LIBRARY.parisLouvre.url,
      alt: ASSET_LIBRARY.parisLouvre.alt,
    },
    routeStops: ['Louvre Museum', 'Seine River', 'Eiffel Tower', 'Montmartre'],
  },
  {
    cityId: 'tokyo',
    kicker: 'Japan • Heritage Shrines & Ward Rail',
    description:
      'Group Asakusa temples and Tsukiji food lanes on one morning corridor, then link Meiji Jingu and Shibuya with zero wasted Yamanote Line transfers.',
    primaryPhoto: {
      url: ASSET_LIBRARY.tokyoShibuya.url,
      alt: ASSET_LIBRARY.tokyoShibuya.alt,
    },
    secondaryPhoto: {
      url: ASSET_LIBRARY.tokyoSensoji.url,
      alt: ASSET_LIBRARY.tokyoSensoji.alt,
    },
    routeStops: ['Senso-ji', 'Tsukiji Market', 'Shibuya', 'Shinjuku'],
  },
  {
    cityId: 'dubai',
    kicker: 'United Arab Emirates • Creek & Skyline',
    description:
      'Balance morning walks through Al Fahidi wind-tower lanes and spice souks with climate-controlled midday landmarks and evening Downtown waterfronts.',
    primaryPhoto: {
      url: ASSET_LIBRARY.dubaiSkyline.url,
      alt: ASSET_LIBRARY.dubaiSkyline.alt,
    },
    secondaryPhoto: {
      url: 'https://images.unsplash.com/photo-1546412414-e1885259563a?auto=format&fit=crop&w=1200&q=80',
      alt: 'Historic courtyard architecture in Dubai',
    },
    routeStops: ['Al Fahidi Creek', 'Museum of the Future', 'Downtown Dubai', 'Dubai Marina'],
  },
  {
    cityId: 'london',
    kicker: 'United Kingdom • Royal Parks & Thames',
    description:
      'Walk between Westminster, South Bank galleries, and Borough Market food stalls while keeping free national museums ready for rainy afternoons.',
    primaryPhoto: {
      url: ASSET_LIBRARY.londonLandmarks.url,
      alt: ASSET_LIBRARY.londonLandmarks.alt,
    },
    secondaryPhoto: {
      url: 'https://images.unsplash.com/photo-1529655683826-aba9b3e77383?auto=format&fit=crop&w=1200&q=80',
      alt: 'Westminster and Elizabeth Tower in London',
    },
    routeStops: ['Westminster', 'National Gallery', 'Borough Market', 'Tower of London'],
  },
]

export function ScrollScene() {
  const sectionRef = useRef<HTMLDivElement | null>(null)
  const [activeIdx, setActiveIdx] = useState(0)
  const { activeCityId, setActiveCityId } = useTrip()

  useEffect(() => {
    const matched = EDITORIAL_DESTINATIONS.findIndex((d) => d.cityId === activeCityId)
    if (matched !== -1) {
      queueMicrotask(() => setActiveIdx(matched))
    }
  }, [activeCityId])

  const active = EDITORIAL_DESTINATIONS[activeIdx]
  const city = CITY_BY_ID[active.cityId]
  const country = COUNTRY_BY_ID[city.countryId]

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced || !sectionRef.current) return

    const ctx = gsap.context(() => {
      gsap.from('.editorial-reveal', {
        y: 22,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 80%',
          once: true,
        },
      })
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  return (
    <section
      ref={sectionRef}
      id="editorial-destinations"
      className="py-16 sm:py-24 px-4 sm:px-6 bg-[#F7F5F0]"
    >
      <div className="mx-auto max-w-7xl space-y-10">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 editorial-reveal">
          <div className="max-w-2xl space-y-2">
            <p className="font-ui text-xs font-semibold uppercase tracking-[0.2em] text-[#183A35]">
              Curated Destination Intelligence
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#202522] leading-tight">
              Real places, grouped by how cities actually move.
            </h2>
          </div>

          {/* City Filter Tabs */}
          <div className="flex flex-wrap gap-2">
            {EDITORIAL_DESTINATIONS.map((item, idx) => (
              <button
                key={item.cityId}
                type="button"
                onClick={() => {
                  setActiveIdx(idx)
                  setActiveCityId(item.cityId)
                }}
                className={`rounded-full px-4 py-2 font-ui text-xs font-semibold transition border ${
                  idx === activeIdx
                    ? 'bg-[#183A35] text-white border-[#183A35]'
                    : 'bg-white text-[#202522] border-[#202522]/15 hover:border-[#183A35]'
                }`}
              >
                {CITY_BY_ID[item.cityId].name}
              </button>
            ))}
          </div>
        </div>

        {/* Authentic Photography + Route Storytelling Spread */}
        <AnimatePresence mode="wait">
          <motion.div
            key={city.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch editorial-reveal"
          >
          {/* Primary Landscape Photo */}
          <div className="lg:col-span-7 relative rounded-2xl overflow-hidden bg-[#D9CBB5]/30 min-h-[340px] sm:min-h-[430px] shadow-md">
            <EditorialImage
              src={active.primaryPhoto.url}
              alt={active.primaryPhoto.alt}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#202522]/75 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-white">
              <div>
                <p className="font-ui text-[11px] uppercase tracking-[0.2em] text-[#D9CBB5]">
                  {country?.flag} {active.kicker}
                </p>
                <h3 className="font-serif text-3xl sm:text-4xl font-semibold mt-0.5">
                  {city.name}
                </h3>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-[#202522]">
                <MapPin className="h-3 w-3 text-[#183A35]" />
                {city.latitude.toFixed(2)}°N, {city.longitude.toFixed(2)}°E
              </span>
            </div>
          </div>

          {/* Right Editorial Card + Secondary Photo */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-5">
            <div className="rounded-2xl overflow-hidden bg-[#D9CBB5]/30 h-48 sm:h-52 shadow-sm">
              <EditorialImage
                src={active.secondaryPhoto.url}
                alt={active.secondaryPhoto.alt}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="rounded-2xl bg-white border border-[#202522]/10 p-6 flex-1 flex flex-col justify-between space-y-5 shadow-sm">
              <div className="space-y-3">
                <p className="text-sm text-[#555E58] leading-relaxed">{active.description}</p>
                <div>
                  <p className="font-ui text-[11px] font-semibold uppercase tracking-wider text-[#183A35] flex items-center gap-1.5 mb-2">
                    <Route className="h-3.5 w-3.5" />
                    Connected Neighborhood Sequence
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {active.routeStops.map((stop, i) => (
                      <span key={stop} className="inline-flex items-center gap-1.5">
                        <span className="rounded-md bg-[#F7F5F0] border border-[#202522]/10 px-2.5 py-1 font-medium text-[#202522]">
                          {stop}
                        </span>
                        {i < active.routeStops.length - 1 && (
                          <span className="text-[#A8B5A0]">→</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#202522]/10">
                <Link
                  to={`/plan?city=${city.id}`}
                  onClick={() => setActiveCityId(city.id)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#183A35] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#112A26] transition"
                >
                  Plan {city.name} Trip <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to={`/destination/${city.id}`}
                  onClick={() => setActiveCityId(city.id)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#202522]/20 px-4 py-2.5 text-xs font-semibold text-[#202522] hover:border-[#183A35] transition"
                >
                  Destination Guide
                </Link>
              </div>
            </div>
          </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}
