import { useEffect, useMemo, useState } from 'react'
import { MapPin, Navigation, Sparkles, Star, Utensils } from 'lucide-react'
import { DualPrice } from '../components/DualPrice'
import { EditorialImage } from '../components/EditorialImage'
import { useTrip } from '../context/TripContext'
import { getDestinationDataset } from '../data'
import { haversineDistanceKm } from '../engine/geo'
import { buildExternalNavUrl } from '../services/config'
import { fetchLiveDestinationBundle } from '../services/liveTravelDataService'
import type { DietaryPreference, Restaurant } from '../types/trip'

type FilterKey =
  | 'all'
  | 'vegetarian'
  | 'vegan'
  | 'halal'
  | 'gluten-free'
  | 'budget'
  | 'moderate'
  | 'premium'

const FILTERS: Array<{ id: FilterKey; label: string }> = [
  { id: 'all', label: 'All Options' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'halal', label: 'Halal' },
  { id: 'gluten-free', label: 'Gluten-Free' },
  { id: 'budget', label: 'Budget' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'premium', label: 'Premium' },
]

export function FoodPage() {
  const { currentTrip } = useTrip()
  const dataset = getDestinationDataset(currentTrip.city.id)
  const initialDietary =
    currentTrip.preferences.dietary !== 'none'
      ? (currentTrip.preferences.dietary as FilterKey)
      : 'all'
  const [filter, setFilter] = useState<FilterKey>(initialDietary)
  const [liveRestaurants, setLiveRestaurants] = useState<Restaurant[]>([])

  useEffect(() => {
    let mounted = true
    fetchLiveDestinationBundle({
      cityId: currentTrip.city.id,
      cityName: currentTrip.city.name,
      countryName: currentTrip.city.countryName,
      lat: currentTrip.city.latitude,
      lng: currentTrip.city.longitude,
    }).then((bundle) => {
      if (mounted && bundle?.restaurants?.length) {
        setLiveRestaurants(bundle.restaurants)
      }
    })
    return () => {
      mounted = false
    }
  }, [currentTrip.city.id, currentTrip.city.name, currentTrip.city.countryName, currentTrip.city.latitude, currentTrip.city.longitude])

  const anchorItem =
    currentTrip.days[0]?.items.find((i) => i.type === 'attraction') ??
    currentTrip.days[0]?.items[0]

  const enriched = useMemo(() => {
    const anchor = anchorItem
      ? { lat: anchorItem.latitude, lng: anchorItem.longitude }
      : { lat: currentTrip.city.latitude, lng: currentTrip.city.longitude }

    const merged = [...liveRestaurants, ...dataset.restaurants]
    const seen = new Set<string>()
    const deduped = merged.filter((r) => {
      const k = r.name.toLowerCase()
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })

    return deduped
      .map((r) => ({
        restaurant: r,
        distKm: haversineDistanceKm(anchor, { lat: r.latitude, lng: r.longitude }),
      }))
      .filter(({ restaurant }) => {
        if (filter === 'all') return true
        if (
          filter === 'vegetarian' ||
          filter === 'vegan' ||
          filter === 'halal' ||
          filter === 'gluten-free'
        ) {
          return restaurant.dietaryOptions.includes(filter as DietaryPreference)
        }
        if (filter === 'budget') return restaurant.priceLevel === 1
        if (filter === 'moderate') return restaurant.priceLevel === 2
        if (filter === 'premium') return restaurant.priceLevel >= 3
        return true
      })
      .sort((a, b) => a.distKm - b.distKm)
  }, [liveRestaurants, dataset.restaurants, anchorItem, currentTrip.city.latitude, currentTrip.city.longitude, filter])

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 font-ui text-xs font-semibold uppercase tracking-[0.2em] text-[#38D9FF]">
          <Utensils className="h-4 w-4" />
          Route-Aware Dining • {currentTrip.city.name}
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F4F7FF] mt-1">
          Local Food, Cafés & Dietary-Matched Spots
        </h1>
      </div>

      {anchorItem && (
        <div className="rounded-2xl border border-[#A8B5A0]/60 bg-[#09142B]/85 p-4 flex items-start gap-3">
          <Sparkles className="h-5 w-5 text-[#38D9FF] shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-[#F4F7FF]">
            <strong>Route Alignment:</strong> Your Day 1 route passes{' '}
            <strong>{anchorItem.title}</strong> ({anchorItem.neighborhood}), so dining options
            below are ordered by proximity
            {liveRestaurants.length > 0
              ? ` (${liveRestaurants.length} live OpenStreetMap venues loaded alongside curated spots).`
              : '.'}
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold border transition ${
              filter === f.id
                ? 'bg-[#38D9FF] text-[#050B18] px-3 py-1.5 text-xs font-bold border-[#38D9FF]'
                : 'bg-[#09142B]/85 border-white/15 text-[#F4F7FF] hover:border-[#38D9FF]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {enriched.map(({ restaurant: r, distKm }) => (
          <article
            key={r.id}
            className="editorial-card rounded-2xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="relative h-44 overflow-hidden bg-[#D9CBB5]/30">
                <EditorialImage
                  src={r.image}
                  alt={r.name}
                  className="h-full w-full object-cover hover:scale-105 transition duration-500"
                />
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span className="rounded-full bg-[#09142B]/90 px-2.5 py-1 text-[10px] font-bold text-[#38D9FF]">
                    {r.priceLevel === 1 ? 'Budget' : r.priceLevel === 2 ? 'Moderate' : 'Premium'}
                  </span>
                  <span className="rounded-full bg-[#09142B]/85/90 px-2.5 py-1 text-[10px] font-medium text-[#F4F7FF]">
                    {r.source}
                  </span>
                </div>
                {r.rating && (
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#09142B]/90 px-2.5 py-1 text-xs font-bold text-[#F4F7FF]">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" /> {r.rating}
                  </span>
                )}
              </div>

              <div className="p-5 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#38D9FF]">
                  {r.cuisine} • {r.neighborhood}
                </p>
                <h2 className="font-serif text-xl font-semibold text-[#F4F7FF]">{r.name}</h2>
                <p className="text-xs text-[#94A3B8]">{r.description}</p>
                <p className="text-xs text-[#F4F7FF]">
                  <strong>Specialty:</strong> {r.signatureDish}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {r.dietaryOptions
                    .filter((d) => d !== 'none')
                    .map((d) => (
                      <span
                        key={d}
                        className="rounded-full bg-[#050B18]/80 border border-[#A8B5A0] px-2.5 py-0.5 text-[10px] font-medium capitalize text-[#38D9FF]"
                      >
                        {d}
                      </span>
                    ))}
                </div>
              </div>
            </div>

            <div className="px-5 pb-5 pt-3 flex items-center justify-between gap-2 border-t border-white/10">
              <div className="text-[11px] text-[#94A3B8]">
                <span className="inline-flex items-center gap-1 text-[#F4F7FF] font-semibold">
                  <MapPin className="h-3 w-3 text-[#38D9FF]" /> {distKm.toFixed(1)} km from route
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  <DualPrice
                    usd={r.estimatedCostUsd}
                    localCountry={currentTrip.city.countryName}
                    prefix="~"
                    suffix="/person"
                    className="text-[11px] font-semibold text-[#F4F7FF]"
                    subClassName="text-[10px] text-[#38D9FF]"
                  />
                  <span>• {r.openingHours}</span>
                </div>
              </div>
              <a
                href={buildExternalNavUrl(r.latitude, r.longitude, r.name)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-[#38D9FF] text-[#050B18] px-3 py-1.5 text-xs font-bold hover:brightness-110 shrink-0"
              >
                <Navigation className="h-3.5 w-3.5" /> Go
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
