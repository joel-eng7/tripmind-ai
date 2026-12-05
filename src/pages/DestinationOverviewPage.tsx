import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  CloudSun,
  Hotel,
  Landmark,
  Plane,
  Sparkles,
  Utensils,
} from 'lucide-react'
import { EditorialImage } from '../components/EditorialImage'
import { CinematicTransition } from '../components/motion/CinematicTransition'
import { SmartMap } from '../components/SmartMap'
import { useTrip } from '../context/TripContext'
import { DESTINATION_DATASETS, getDestinationDataset } from '../data'
import { COUNTRY_BY_ID } from '../data/countries'
import { getAllDiscoveryCities } from '../data/worldCatalog'
import { fetchWeatherSnapshot } from '../services/apiServices'
import {
  buildLiveCityModelFromSearch,
  fetchLiveDestinationBundle,
  type LiveDestinationBundle,
} from '../services/liveTravelDataService'

export function DestinationOverviewPage() {
  const { city: cityParam } = useParams()
  const [searchParams] = useSearchParams()
  const { setActiveCityId } = useTrip()

  const qCity = searchParams.get('city')
  const qCountry = searchParams.get('country')
  const qLat = Number(searchParams.get('lat'))
  const qLng = Number(searchParams.get('lng'))
  const knownCity =
    (cityParam && DESTINATION_DATASETS[cityParam]) ||
    (cityParam && getAllDiscoveryCities().some((d) => d.id === cityParam))

  const baseDataset = getDestinationDataset(cityParam ?? 'rome')
  const dynamicLiveCity =
    !knownCity && qCity && Number.isFinite(qLat) && Number.isFinite(qLng)
      ? buildLiveCityModelFromSearch({
          id: (cityParam ?? qCity).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          name: qCity,
          country: qCountry || 'World',
          countryCode: 'WD',
          latitude: qLat,
          longitude: qLng,
        })
      : null

  const city = dynamicLiveCity ?? baseDataset.city
  const attractions = dynamicLiveCity ? [] : baseDataset.attractions
  const restaurants = dynamicLiveCity ? [] : baseDataset.restaurants
  const hotels = dynamicLiveCity ? [] : baseDataset.hotels
  const country = COUNTRY_BY_ID[city.countryId]

  const isDynamicCity = Boolean(dynamicLiveCity)
  const [weather, setWeather] = useState<{ summary: string; source: string }>({
    summary: isDynamicCity ? 'Loading live Open-Meteo forecast…' : city.weatherSummary,
    source: isDynamicCity ? 'Open-Meteo Live' : 'Estimated baseline',
  })
  const [liveBundle, setLiveBundle] = useState<LiveDestinationBundle | null>(null)

  useEffect(() => {
    setActiveCityId(city.id)
    setLiveBundle(null)
    if (isDynamicCity) {
      setWeather({ summary: 'Loading live Open-Meteo forecast…', source: 'Open-Meteo Live' })
    } else {
      fetchWeatherSnapshot(city.id).then((w) => setWeather({ summary: w.summary, source: w.source }))
    }
    fetchLiveDestinationBundle({
      cityId: city.id,
      cityName: city.name,
      countryName: city.countryName,
      lat: city.latitude,
      lng: city.longitude,
    }).then((bundle) => {
      if (bundle) setLiveBundle(bundle)
    })
  }, [city.id, city.name, city.countryName, city.latitude, city.longitude, isDynamicCity, setActiveCityId])

  const displayAttractions =
    liveBundle?.attractions?.length
      ? [...liveBundle.attractions.slice(0, 5), ...attractions.slice(0, 3)]
      : attractions.slice(0, 6)
  const displayRestaurants =
    liveBundle?.restaurants?.length ? liveBundle.restaurants : restaurants
  const displayHotels =
    liveBundle?.hotels?.length ? liveBundle.hotels : hotels

  const heroImg = liveBundle?.wikiImage || city.heroImage

  return (
    <CinematicTransition className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8] hover:text-[#38D9FF]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Destination Explorer
      </Link>

      {/* Authentic Photography Hero + Real Geographic Map Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 relative overflow-hidden rounded-2xl bg-[#202522] min-h-[360px] shadow-md">
          <EditorialImage
            src={heroImg}
            alt={`${city.name}, ${city.countryName}`}
            loading="eager"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#202522]/85 via-[#202522]/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 space-y-3 text-white">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#09142B]/90 px-3 py-1 text-xs font-semibold text-[#F4F7FF]">
              <span>{country?.flag}</span>
              <span>
                {city.countryName} • {city.region}
              </span>
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight">
              {city.name}
            </h1>
            <p className="text-sm text-[#F7F5F0]/90 max-w-xl leading-relaxed">
              {liveBundle?.wikiExtract || city.overview}
            </p>
            <div className="pt-1">
              <Link
                to={`/plan?city=${city.id}`}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#38D9FF] text-[#050B18] px-3 py-1.5 text-xs font-bold shadow-lg hover:brightness-110 transition"
              >
                <Sparkles className="h-4 w-4" />
                Plan {city.name} with AI
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <SmartMap
            center={{ lat: city.latitude, lng: city.longitude }}
            hotels={displayHotels}
            restaurants={displayRestaurants.slice(0, 5)}
            defaultShowHotels
            defaultShowRestaurants
            heightClass="h-[340px] lg:h-[380px]"
          />
        </div>
      </div>

      {/* Key City Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="editorial-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-[#38D9FF] font-bold">
            <Plane className="h-4 w-4" /> Airport Gateway
          </div>
          <p className="mt-1.5 text-sm font-semibold text-[#F4F7FF]">
            {city.airportCode} — {city.airportName}
          </p>
        </div>
        <div className="editorial-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-[#38D9FF] font-bold">
            <Clock className="h-4 w-4" /> Ideal Duration & Timezone
          </div>
          <p className="mt-1.5 text-sm font-semibold text-[#F4F7FF]">
            {city.recommendedDays.join(' / ')} days • {city.timezone}
          </p>
        </div>
        <div className="editorial-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-[#38D9FF] font-bold">
            <CloudSun className="h-4 w-4" /> Climate (
            {liveBundle?.currentTempC != null || liveBundle?.forecast?.[0]
              ? 'Open-Meteo Live'
              : weather.source}
            )
          </div>
          <p className="mt-1.5 text-sm font-semibold text-[#F4F7FF]">
            {liveBundle?.currentTempC != null || liveBundle?.forecast?.[0]
              ? [
                  liveBundle?.currentTempC != null ? `Current ${liveBundle.currentTempC}°C` : null,
                  liveBundle?.forecast?.[0]
                    ? `Today ${liveBundle.forecast[0].maxC}°/${liveBundle.forecast[0].minC}°C`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' • ')
              : weather.summary}
          </p>
        </div>
        <div className="editorial-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-[#38D9FF] font-bold">
            <Landmark className="h-4 w-4" /> Destination Dataset
          </div>
          <p className="mt-1.5 text-sm font-semibold text-[#F4F7FF]">
            {displayAttractions.length} sights • {displayRestaurants.length} dining •{' '}
            {displayHotels.length} stays
          </p>
          {liveBundle?.live && (
            <p className="text-[10px] font-semibold text-emerald-300 mt-0.5">
              Live OpenStreetMap + Open-Meteo Connected
            </p>
          )}
        </div>
      </div>

      {/* Live 7-Day Open-Meteo Forecast Strip */}
      {liveBundle?.forecast && liveBundle.forecast.length > 0 && (
        <div className="editorial-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-serif text-lg font-semibold text-[#F4F7FF] flex items-center gap-2">
              <CloudSun className="h-5 w-5 text-[#38D9FF]" />
              Live 7-Day Forecast in {city.name}
            </h2>
            <span className="text-[11px] font-semibold text-emerald-300">
              Open-Meteo Live Forecast
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {liveBundle.forecast.map((f) => (
              <div
                key={f.date}
                className="rounded-xl border border-white/10 bg-[#050B18]/85 p-3 text-xs space-y-1"
              >
                <p className="font-mono text-[10px] text-[#94A3B8]">{f.date}</p>
                <p className="font-bold text-white text-sm">
                  {f.maxC}° / <span className="text-[#94A3B8]">{f.minC}°C</span>
                </p>
                <p
                  className={`text-[10px] font-semibold ${
                    f.isRainy ? 'text-amber-300' : 'text-[#38D9FF]'
                  }`}
                >
                  {f.isRainy ? `Rain ${f.rainProbability}%` : `Clear (${f.rainProbability}%)`}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Best Experiences & Daily Budget */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 editorial-panel rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#F4F7FF]">
            Signature Landmarks &amp; Live OpenStreetMap Picks in {city.name}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {displayAttractions.slice(0, 6).map((a) => (
              <div
                key={a.id}
                className="flex gap-3 rounded-xl border border-white/10 bg-[#050B18]/80 p-3"
              >
                <EditorialImage
                  src={a.image}
                  alt={a.name}
                  className="h-16 w-16 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-bold text-[#F4F7FF] truncate">{a.name}</p>
                    <span className="text-[9px] text-emerald-300 shrink-0">{a.source}</span>
                  </div>
                  <p className="text-[11px] font-medium text-[#38D9FF]">{a.cluster}</p>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 line-clamp-2">{a.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="editorial-panel rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#F4F7FF]">
            Estimated Daily Budget
          </h2>
          <p className="text-[11px] text-[#94A3B8]">
            Baseline per-person estimates (Demo data):
          </p>
          <div className="space-y-2.5 text-xs">
            {(['budget', 'moderate', 'premium', 'luxury'] as const).map((tier) => (
              <div
                key={tier}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-[#050B18]/80 px-3.5 py-2.5"
              >
                <span className="capitalize font-semibold text-[#F4F7FF]">{tier}</span>
                <span className="font-bold text-[#38D9FF]">
                  ~${city.averageDailyBudgetUsd[tier]} / day
                </span>
              </div>
            ))}
          </div>
          <div className="pt-2 grid grid-cols-2 gap-2">
            <Link
              to="/stay"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#09142B]/85 py-2.5 text-xs font-semibold text-[#F4F7FF] hover:border-[#38D9FF]"
            >
              <Hotel className="h-3.5 w-3.5 text-[#38D9FF]" /> Stays
            </Link>
            <Link
              to="/food"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#09142B]/85 py-2.5 text-xs font-semibold text-[#F4F7FF] hover:border-[#38D9FF]"
            >
              <Utensils className="h-3.5 w-3.5 text-[#38D9FF]" /> Dining
            </Link>
          </div>
        </div>
      </div>
    </CinematicTransition>
  )
}
