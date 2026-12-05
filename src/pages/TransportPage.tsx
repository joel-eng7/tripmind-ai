import { Bus, Car, Footprints, Plane, Train } from 'lucide-react'
import { DualPrice } from '../components/DualPrice'
import { useTrip } from '../context/TripContext'
import { getDestinationDataset } from '../data'
import { estimateTravelTimeMinutes, haversineDistanceKm } from '../engine/geo'

export function TransportPage() {
  const { currentTrip } = useTrip()
  const dataset = getDestinationDataset(currentTrip.city.id)
  const airportOptions = dataset.transportOptions.filter((t) => t.scope === 'airport-to-hotel')
  const cityOptions = dataset.transportOptions.filter((t) => t.scope === 'city-transit')

  const plannedStops = currentTrip.days
    .flatMap((d) => d.items)
    .filter((item) => item.type === 'attraction')
    .slice(0, 8)

  const iconForMode = (mode: string) => {
    switch (mode) {
      case 'train':
      case 'metro':
        return <Train className="h-4 w-4 text-[#38D9FF]" />
      case 'bus':
        return <Bus className="h-4 w-4 text-[#38D9FF]" />
      case 'walking':
        return <Footprints className="h-4 w-4 text-[#38D9FF]" />
      default:
        return <Car className="h-4 w-4 text-[#38D9FF]" />
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div>
        <div className="inline-flex items-center gap-2 font-ui text-xs font-semibold uppercase tracking-[0.2em] text-[#38D9FF]">
          <Train className="h-4 w-4" />
          Transport Guide • {currentTrip.city.name}
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F4F7FF] mt-1">
          Airport Transfers & Hotel-to-Attraction Transit
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Calculated from your active stay (<strong className="text-[#F4F7FF]">{currentTrip.selectedHotel.name}</strong>).
          Schedules and fares are clearly labeled estimates (<strong className="text-[#F4F7FF]">Demo data</strong>).
        </p>
      </div>

      {/* Airport -> Hotel */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Plane className="h-5 w-5 text-[#38D9FF]" />
          <h2 className="font-serif text-2xl font-semibold text-[#F4F7FF]">
            Airport ({currentTrip.city.airportCode}) → {currentTrip.selectedHotel.name}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {airportOptions.map((opt) => (
            <div key={opt.id} className="editorial-card rounded-2xl p-5 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#050B18]/80 border border-white/10 px-2.5 py-1 text-[11px] font-semibold capitalize text-[#38D9FF]">
                    {iconForMode(opt.mode)} {opt.mode}
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">{opt.source}</span>
                </div>
                <h3 className="text-sm font-bold text-[#F4F7FF]">{opt.name}</h3>
                <p className="text-xs text-[#94A3B8] leading-relaxed">{opt.notes}</p>
              </div>
              <div className="border-t border-white/10 pt-3 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#38D9FF] font-bold">~{opt.durationMinutes} min</span>
                <span className="text-[#94A3B8]">{opt.frequency}</span>
                <DualPrice
                  usd={opt.estimatedCostUsd}
                  localCountry={currentTrip.city.countryName}
                  prefix="~"
                  stacked
                  className="font-bold text-[#F4F7FF] text-right"
                  subClassName="text-[10px] font-normal text-[#38D9FF]"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Hotel -> Attractions Matrix */}
      <section className="editorial-panel rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#F4F7FF]">
            Hotel → Planned Attractions Transit Matrix
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Geographical distance and estimated travel times from {currentTrip.selectedHotel.neighborhood}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#94A3B8] uppercase tracking-wider text-[10px]">
                <th className="py-3 pr-4">Planned Stop</th>
                <th className="py-3 px-4">Distance</th>
                <th className="py-3 px-4">Walking</th>
                <th className="py-3 px-4">Public Transit</th>
                <th className="py-3 pl-4">Taxi / Rideshare</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202522]/8">
              {plannedStops.map((stop) => {
                const dist = haversineDistanceKm(
                  {
                    lat: currentTrip.selectedHotel.latitude,
                    lng: currentTrip.selectedHotel.longitude,
                  },
                  { lat: stop.latitude, lng: stop.longitude },
                )
                const walkMin = estimateTravelTimeMinutes(dist, 'walking')
                const metroMin = estimateTravelTimeMinutes(dist, 'metro')
                const taxiMin = estimateTravelTimeMinutes(dist, 'taxi')
                return (
                  <tr key={stop.id} className="hover:bg-[#050B18]/80/70">
                    <td className="py-3 pr-4">
                      <p className="font-bold text-[#F4F7FF]">{stop.title}</p>
                      <p className="text-[11px] text-[#94A3B8]">{stop.neighborhood}</p>
                    </td>
                    <td className="py-3 px-4 text-[#38D9FF] font-bold">{dist.toFixed(1)} km</td>
                    <td className="py-3 px-4 text-[#F4F7FF]">{walkMin} min</td>
                    <td className="py-3 px-4 text-[#38D9FF] font-medium">
                      ~{metroMin} min (
                      <DualPrice
                        usd={2}
                        localCountry={currentTrip.city.countryName}
                        prefix="~"
                        className="text-[#38D9FF]"
                        subClassName="text-[10px] text-[#94A3B8]"
                      />
                      )
                    </td>
                    <td className="py-3 pl-4 text-[#94A3B8]">
                      ~{taxiMin} min (
                      <DualPrice
                        usd={Math.max(8, Math.round(6 + dist * 2.5))}
                        localCountry={currentTrip.city.countryName}
                        prefix="~"
                        className="text-[#F4F7FF]"
                        subClassName="text-[10px] text-[#38D9FF]"
                      />
                      )
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold text-[#F4F7FF]">City Transit & Passes</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {cityOptions.map((opt) => (
            <div key={opt.id} className="editorial-card rounded-2xl p-4 space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F4F7FF]">
                {iconForMode(opt.mode)} {opt.name}
              </span>
              <p className="text-xs text-[#94A3B8]">{opt.notes}</p>
              <p className="text-[11px] font-medium text-[#38D9FF]">
                Typical hop: ~{opt.durationMinutes} min • {opt.frequency} ({opt.source})
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
