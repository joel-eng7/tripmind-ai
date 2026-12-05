import { useEffect, useMemo, useState } from 'react'
import { Navigation, Phone, Search, ShieldAlert } from 'lucide-react'
import { SmartMap } from '../components/SmartMap'
import { useTrip } from '../context/TripContext'
import { getDestinationDataset } from '../data'
import { haversineDistanceKm } from '../engine/geo'
import { buildExternalNavUrl } from '../services/config'
import { fetchLiveDestinationBundle } from '../services/liveTravelDataService'
import type { EssentialCategory, EssentialService } from '../types/trip'

const CATEGORIES: Array<{ id: EssentialCategory | 'all'; label: string; emoji: string }> = [
  { id: 'all', label: 'All Services', emoji: '🧭' },
  { id: 'emergency', label: 'Emergency', emoji: '🚓' },
  { id: 'hospital', label: 'Hospitals', emoji: '🏥' },
  { id: 'pharmacy', label: 'Pharmacies', emoji: '💊' },
  { id: 'atm', label: 'ATMs', emoji: '🏧' },
  { id: 'grocery', label: 'Grocery', emoji: '🛒' },
  { id: 'convenience', label: 'Convenience', emoji: '🏪' },
  { id: 'petrol', label: 'Petrol', emoji: '⛽' },
  { id: 'sim', label: 'SIM / eSIM', emoji: '📱' },
]

export function EssentialsPage() {
  const { currentTrip } = useTrip()
  const dataset = getDestinationDataset(currentTrip.city.id)
  const [category, setCategory] = useState<EssentialCategory | 'all'>('all')
  const [query, setQuery] = useState('')
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [liveEssentials, setLiveEssentials] = useState<EssentialService[]>([])

  useEffect(() => {
    let mounted = true
    fetchLiveDestinationBundle({
      cityId: currentTrip.city.id,
      cityName: currentTrip.city.name,
      countryName: currentTrip.city.countryName,
      lat: currentTrip.city.latitude,
      lng: currentTrip.city.longitude,
    }).then((bundle) => {
      if (mounted && bundle?.essentials?.length) {
        setLiveEssentials(bundle.essentials)
      }
    })
    return () => {
      mounted = false
    }
  }, [currentTrip.city.id, currentTrip.city.name, currentTrip.city.countryName, currentTrip.city.latitude, currentTrip.city.longitude])

  const mergedEssentials = useMemo(() => {
    const combined = [...liveEssentials, ...dataset.essentials]
    const seen = new Set<string>()
    return combined.filter((e) => {
      const k = e.name.toLowerCase()
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
  }, [liveEssentials, dataset.essentials])

  const emergencyItems = mergedEssentials.filter((e) => e.isEmergency)

  const filtered = useMemo(() => {
    const hotelAnchor = {
      lat: currentTrip.selectedHotel.latitude,
      lng: currentTrip.selectedHotel.longitude,
    }
    return mergedEssentials
      .filter((e) => (category === 'all' ? true : e.category === category))
      .filter((e) => {
        if (!query.trim()) return true
        const q = query.toLowerCase()
        return (
          e.name.toLowerCase().includes(q) ||
          e.address.toLowerCase().includes(q) ||
          e.notes.toLowerCase().includes(q)
        )
      })
      .map((e) => ({
        service: e,
        distKm: haversineDistanceKm(hotelAnchor, { lat: e.latitude, lng: e.longitude }),
      }))
      .sort((a, b) => a.distKm - b.distKm)
  }, [mergedEssentials, category, query, currentTrip.selectedHotel])

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 font-ui text-xs font-semibold uppercase tracking-[0.2em] text-rose-300">
          <ShieldAlert className="h-4 w-4" />
          Everyday Essentials & Safety • {currentTrip.city.name}
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F4F7FF] mt-1">
          Nearby Essentials & Emergency Services
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Distances calculated from your stay ({currentTrip.selectedHotel.name}). Seeded entries
          are labeled as Demo data.
        </p>
      </div>

      {/* Dedicated Emergency Services Banner */}
      <section
        aria-label="Emergency Services"
        className="rounded-2xl border-2 border-rose-300 bg-rose-950/40/90 p-5 space-y-3"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-rose-200 font-bold text-sm uppercase tracking-wider">
            <ShieldAlert className="h-5 w-5 text-rose-700" />
            Emergency Services (Immediate Dispatch & Hospitals)
          </div>
          <span className="rounded-full bg-rose-700 px-3 py-0.5 text-xs font-semibold text-white">
            Emergency Line: {dataset.culture.emergencyNumber}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {emergencyItems.map((em) => (
            <div
              key={em.id}
              className="rounded-xl border border-rose-400/30 bg-[#09142B]/85 p-4 flex flex-col justify-between gap-2"
            >
              <div>
                <p className="text-[11px] font-bold text-rose-300 uppercase">{em.category}</p>
                <h2 className="text-sm font-bold text-[#F4F7FF] mt-0.5">{em.name}</h2>
                <p className="text-[11px] text-[#94A3B8] mt-1">{em.notes}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-rose-100 text-xs">
                {em.phone ? (
                  <span className="inline-flex items-center gap-1 font-bold text-rose-200">
                    <Phone className="h-3.5 w-3.5" /> {em.phone}
                  </span>
                ) : (
                  <span className="text-[#94A3B8]">{em.openingHours}</span>
                )}
                <a
                  href={buildExternalNavUrl(em.latitude, em.longitude, em.name)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#38D9FF] font-bold hover:underline"
                >
                  Navigate
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Search & Category Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
                category === c.id
                  ? 'bg-[#38D9FF] text-[#050B18] px-3 py-1.5 text-xs font-bold border-[#38D9FF]'
                  : 'bg-[#09142B]/85 border-white/15 text-[#F4F7FF] hover:border-[#38D9FF]'
              }`}
            >
              <span>{c.emoji}</span>
              <span>{c.label}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pharmacy, ATM, SIM..."
            className="w-full rounded-xl border border-white/15 bg-[#09142B]/85 pl-9 pr-3 py-2 text-xs text-[#F4F7FF] placeholder:text-[#94A3B8] focus:border-[#38D9FF] focus:outline-none"
          />
        </div>
      </div>

      {/* Split List + Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-3">
          {filtered.map(({ service: e, distKm }) => (
            <div
              key={e.id}
              onClick={() => setFocusedId(`ess-${e.id}`)}
              className={`rounded-2xl p-4 cursor-pointer transition border ${
                e.isEmergency
                  ? 'border-rose-400/30 bg-rose-950/40/60 hover:border-rose-400'
                  : 'editorial-card'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        e.isEmergency
                          ? 'bg-rose-700 text-white'
                          : 'bg-[#050B18]/80 border border-white/10 text-[#38D9FF]'
                      }`}
                    >
                      {e.category}
                    </span>
                    <span className="text-[11px] text-[#38D9FF] font-bold">
                      {distKm.toFixed(1)} km from stay
                    </span>
                    <span className="text-[10px] text-[#94A3B8]">{e.source}</span>
                  </div>
                  <h3 className="text-sm font-bold text-[#F4F7FF] mt-1">{e.name}</h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">{e.address}</p>
                  <p className="text-[11px] font-medium text-[#38D9FF] mt-1">{e.openingHours}</p>
                  <p className="text-xs text-[#F4F7FF] mt-1">{e.notes}</p>
                </div>

                <a
                  href={buildExternalNavUrl(e.latitude, e.longitude, e.name)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(ev) => ev.stopPropagation()}
                  className="inline-flex items-center gap-1 rounded-full bg-[#38D9FF] text-[#050B18] px-3 py-1.5 text-xs font-bold hover:brightness-110 shrink-0"
                >
                  <Navigation className="h-3.5 w-3.5" /> Go
                </a>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-6 lg:sticky lg:top-20">
          <SmartMap
            center={{ lat: currentTrip.city.latitude, lng: currentTrip.city.longitude }}
            selectedHotel={currentTrip.selectedHotel}
            essentials={filtered.map((f) => f.service)}
            focusedItemId={focusedId}
            defaultShowEssentials
            defaultShowHotels
            heightClass="h-[500px]"
          />
        </div>
      </div>
    </div>
  )
}
