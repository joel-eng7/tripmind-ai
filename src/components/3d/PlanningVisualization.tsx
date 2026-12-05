import { Suspense, useEffect, useState } from 'react'
import { CheckCircle2, Globe2, Loader2 } from 'lucide-react'
import { getDestinationDataset } from '../../data'
import { CITIES, CITY_BY_ID } from '../../data/countries'
import { InteractiveEarth } from './InteractiveEarth'

interface PlanningVisualizationProps {
  cityId: string
  cityName: string
  visible: boolean
}

export function PlanningVisualization({
  cityId,
  cityName,
  visible,
}: PlanningVisualizationProps) {
  const [completedIndex, setCompletedIndex] = useState(0)
  const city = CITY_BY_ID[cityId] ?? CITIES[0]
  const dataset = getDestinationDataset(city.id)

  const stages = [
    {
      label: 'Understanding traveler preferences.',
      detail: `Target city: ${city.name}, ${city.countryName}`,
    },
    {
      label: 'Retrieving destination information.',
      detail: `${dataset.attractions.length} sights, ${dataset.restaurants.length} restaurants, ${dataset.hotels.length} stays`,
    },
    {
      label: 'Evaluating geographical locations.',
      detail: `Coordinates ${city.latitude.toFixed(2)}°N, ${city.longitude.toFixed(2)}°E`,
    },
    {
      label: 'Grouping nearby attractions.',
      detail: 'Clustering stops to minimize cross-city transit',
    },
    {
      label: 'Evaluating opening-hour information.',
      detail: 'Checking museum closure days & daily pacing',
    },
    {
      label: 'Optimizing transportation.',
      detail: 'Computing walking, rail & taxi transfer times',
    },
    {
      label: 'Building the itinerary.',
      detail: 'Connecting Stay, Food & Essentials into one plan',
    },
  ]

  useEffect(() => {
    if (!visible) return
    const timer = setInterval(() => {
      setCompletedIndex((prev) => (prev < stages.length - 1 ? prev + 1 : prev))
    }, 220)
    return () => {
      clearInterval(timer)
      setCompletedIndex(0)
    }
  }, [visible, stages.length])

  if (!visible) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202522]/65 backdrop-blur-sm p-4"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-4xl rounded-2xl bg-white border border-[#202522]/15 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-5 relative bg-[#102622] min-h-[260px] flex items-center justify-center">
          <Suspense fallback={null}>
            <InteractiveEarth
              cities={CITIES}
              selectedCityId={city.id}
              enableZoom={false}
              heightClass="h-[280px] md:h-[420px]"
            />
          </Suspense>
          <div className="pointer-events-none absolute top-4 left-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-medium text-[#183A35] shadow-sm">
            {city.latitude.toFixed(2)}°N, {city.longitude.toFixed(2)}°E
          </div>
        </div>

        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4 bg-[#F7F5F0]">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#183A35]">
              <Globe2 className="h-3.5 w-3.5 animate-spin" />
              <span>TripMind Planning Engine</span>
            </div>
            <h3 className="font-serif text-3xl font-semibold text-[#202522] mt-1">
              Preparing {cityName}
            </h3>
          </div>

          <div className="space-y-2">
            {stages.map((stage, idx) => {
              const done = idx < completedIndex
              const active = idx === completedIndex
              return (
                <div
                  key={stage.label}
                  className={`flex items-start gap-3 rounded-xl px-3.5 py-2.5 text-xs transition border ${
                    done
                      ? 'bg-white border-[#183A35]/25 text-[#183A35]'
                      : active
                        ? 'bg-white border-[#183A35] text-[#202522] shadow-xs'
                        : 'bg-white/50 border-[#202522]/8 text-[#555E58]'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-[#183A35] shrink-0 mt-0.5" />
                  ) : active ? (
                    <Loader2 className="h-4 w-4 text-[#183A35] animate-spin shrink-0 mt-0.5" />
                  ) : (
                    <span className="h-4 w-4 rounded-full border border-[#A8B5A0] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-semibold">{stage.label}</p>
                    {(done || active) && (
                      <p className="text-[11px] text-[#555E58] mt-0.5">{stage.detail}</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
