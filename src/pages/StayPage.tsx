import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ExternalLink, Hotel, MapPin, Sparkles, Star } from 'lucide-react'
import { DualPrice } from '../components/DualPrice'
import { EditorialImage } from '../components/EditorialImage'
import { useTrip } from '../context/TripContext'
import { haversineDistanceKm } from '../engine/geo'
import { buildExternalNavUrl } from '../services/config'
import { fetchLiveDestinationBundle } from '../services/liveTravelDataService'
import type { HotelFitResult } from '../types/trip'

export function StayPage() {
  const { currentTrip, selectHotel } = useTrip()
  const [liveFits, setLiveFits] = useState<HotelFitResult[]>([])

  useEffect(() => {
    let mounted = true
    fetchLiveDestinationBundle({
      cityId: currentTrip.city.id,
      cityName: currentTrip.city.name,
      countryName: currentTrip.city.countryName,
      lat: currentTrip.city.latitude,
      lng: currentTrip.city.longitude,
    }).then((bundle) => {
      if (!mounted || !bundle?.hotels?.length) return
      const anchorStops = currentTrip.days[0]?.items ?? []
      const computed: HotelFitResult[] = bundle.hotels.map((hotel) => {
        const dists =
          anchorStops.length > 0
            ? anchorStops.map((s) =>
                haversineDistanceKm(
                  { lat: hotel.latitude, lng: hotel.longitude },
                  { lat: s.latitude, lng: s.longitude },
                ),
              )
            : [
                haversineDistanceKm(
                  { lat: hotel.latitude, lng: hotel.longitude },
                  { lat: currentTrip.city.latitude, lng: currentTrip.city.longitude },
                ),
              ]
        const avgKm = dists.reduce((a, b) => a + b, 0) / dists.length
        const score = Math.max(55, Math.min(98, Math.round(98 - avgKm * 6)))
        return {
          hotel,
          score,
          avgDistanceToItineraryKm: Math.round(avgKm * 10) / 10,
          budgetMatch: hotel.pricePerNightUsd <= 140 ? 'Within Range' : 'Stretch',
          explanation: `Live OpenStreetMap stay in ${hotel.neighborhood} averaging ${avgKm.toFixed(1)} km from Day 1 itinerary stops.`,
        }
      })
      setLiveFits(computed)
    })
    return () => {
      mounted = false
    }
  }, [currentTrip.city.id, currentTrip.city.name, currentTrip.city.countryName, currentTrip.city.latitude, currentTrip.city.longitude, currentTrip.days])

  const fits = [
    ...currentTrip.hotelFits,
    ...liveFits.filter(
      (lf) =>
        !currentTrip.hotelFits.some(
          (cf) => cf.hotel.name.toLowerCase() === lf.hotel.name.toLowerCase(),
        ),
    ),
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 font-ui text-xs font-semibold uppercase tracking-[0.2em] text-[#38D9FF]">
            <Hotel className="h-4 w-4" />
            Stay • Connected to Your {currentTrip.city.name} Route
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F4F7FF] mt-1">
            Stays Ranked by Itinerary Trip Fit
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Selecting a stay recalculates daily distances, transit times, and hotel proximity alerts.
            All seeded prices & ratings are clearly labeled as <strong className="text-[#F4F7FF]">Demo data</strong>.
          </p>
        </div>

        <Link
          to={`/itinerary/${currentTrip.id}`}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#09142B]/85 px-5 py-2.5 text-xs font-semibold text-[#F4F7FF] hover:border-[#38D9FF] shrink-0"
        >
          Back to My Journey
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {fits.map((fit) => {
          const { hotel } = fit
          const isSelected = hotel.id === currentTrip.selectedHotel.id
          return (
            <article
              key={hotel.id}
              className={`rounded-2xl overflow-hidden flex flex-col justify-between transition border ${
                isSelected
                  ? 'bg-[#09142B]/85 border-2 border-[#38D9FF] shadow-md'
                  : 'editorial-card'
              }`}
            >
              <div>
                <div className="relative h-48 overflow-hidden bg-[#D9CBB5]/30">
                  <EditorialImage
                    src={hotel.image}
                    alt={hotel.name}
                    className="h-full w-full object-cover hover:scale-105 transition duration-500"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="rounded-full bg-[#38D9FF] text-[#050B18] px-3 py-1.5 text-xs font-bold shadow">
                      Trip Fit: {fit.score}/100
                    </span>
                    <span className="rounded-full bg-[#09142B]/90 px-2.5 py-1 text-[10px] font-semibold text-[#F4F7FF]">
                      {hotel.source}
                    </span>
                  </div>
                  {isSelected && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#09142B]/85 px-3 py-1 text-[11px] font-bold text-[#38D9FF] shadow">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Selected Stay
                    </span>
                  )}
                </div>

                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#38D9FF] font-bold">
                        {hotel.category} • {hotel.neighborhood}
                      </p>
                      <h2 className="font-serif text-xl font-semibold text-[#F4F7FF] mt-0.5">
                        {hotel.name}
                      </h2>
                    </div>
                    {hotel.rating && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#050B18]/80 border border-white/10 px-2 py-1 text-xs font-bold text-[#F4F7FF] shrink-0">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        {hotel.rating}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#94A3B8] leading-relaxed">{hotel.description}</p>

                  <div className="rounded-xl border border-[#A8B5A0]/50 bg-[#050B18]/80 p-3 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#38D9FF] flex items-center gap-1">
                        <Sparkles className="h-3.5 w-3.5" /> Trip Fit Analysis
                      </span>
                      <span className="font-semibold text-[#F4F7FF]">{fit.budgetMatch} Budget</span>
                    </div>
                    <p className="text-xs text-[#F4F7FF]">{fit.explanation}</p>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#94A3B8] pt-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#38D9FF]" />
                      {fit.avgDistanceToItineraryKm.toFixed(1)} km to route center
                    </span>
                    <span className="font-bold text-[#F4F7FF] text-right">
                      <DualPrice
                        usd={hotel.pricePerNightUsd}
                        localCountry={currentTrip.city.countryName}
                        prefix="~"
                        suffix="/night"
                        className="font-bold text-[#F4F7FF]"
                        subClassName="text-[10px] font-normal text-[#38D9FF]"
                      />{' '}
                      <span className="text-[10px] font-normal text-[#94A3B8]">
                        ({hotel.source === 'OpenStreetMap' ? 'OSM Live' : 'Est.'})
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {hotel.amenities.map((am) => (
                      <span
                        key={am}
                        className="rounded-md bg-[#050B18]/80 border border-white/10 px-2 py-0.5 text-[10px] font-medium text-[#F4F7FF]"
                      >
                        {am}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-5 pt-0 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => selectHotel(hotel.id, hotel)}
                  disabled={isSelected}
                  className={`flex-1 rounded-full py-2.5 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-[#050B18]/80 border border-[#38D9FF]/30 text-[#38D9FF] cursor-default'
                      : 'bg-[#38D9FF] text-[#050B18] px-3 py-1.5 text-xs font-bold hover:brightness-110'
                  }`}
                >
                  {isSelected ? 'Active Route Anchor' : 'Set as My Hotel'}
                </button>
                <a
                  href={
                    hotel.website ??
                    buildExternalNavUrl(hotel.latitude, hotel.longitude, hotel.name)
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#09142B]/85 px-3.5 py-2.5 text-xs font-semibold text-[#F4F7FF] hover:border-[#38D9FF]"
                >
                  Details <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
