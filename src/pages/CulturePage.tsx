import { AlertCircle, BookOpen, Coins, Globe2, Landmark, ShieldCheck, Train } from 'lucide-react'
import { EditorialImage } from '../components/EditorialImage'
import { useTrip } from '../context/TripContext'
import { getDestinationDataset } from '../data'

export function CulturePage() {
  const { currentTrip } = useTrip()
  const dataset = getDestinationDataset(currentTrip.city.id)
  const { culture, city, attractions } = dataset

  const museums = attractions.filter(
    (a) =>
      a.category.toLowerCase().includes('museum') ||
      a.category.toLowerCase().includes('gallery') ||
      a.tags.includes('museum'),
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div>
        <div className="inline-flex items-center gap-2 font-ui text-xs font-semibold uppercase tracking-[0.2em] text-[#38D9FF]">
          <Landmark className="h-4 w-4" />
          Destination Knowledge & Etiquette
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F4F7FF] mt-1">
          {culture.headline}
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Concise cultural context, local transit essentials, and visitor rules for {city.name}.
        </p>
      </div>

      {/* Essentials Info Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="editorial-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#38D9FF] font-bold">
            <Globe2 className="h-4 w-4" /> Language
          </div>
          <p className="text-sm font-medium text-[#F4F7FF]">{culture.language}</p>
        </div>
        <div className="editorial-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#38D9FF] font-bold">
            <Coins className="h-4 w-4" /> Currency & Tipping
          </div>
          <p className="text-sm font-medium text-[#F4F7FF]">{culture.currency}</p>
          <p className="text-[11px] text-[#94A3B8]">{culture.tippingEtiquette}</p>
        </div>
        <div className="editorial-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#38D9FF] font-bold">
            <Train className="h-4 w-4" /> Local Transit Basics
          </div>
          <p className="text-xs text-[#F4F7FF] leading-relaxed">{culture.transitBasics}</p>
        </div>
        <div className="editorial-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-xs text-rose-300 font-bold">
            <ShieldCheck className="h-4 w-4" /> Emergency Number
          </div>
          <p className="text-base font-bold text-[#F4F7FF]">{culture.emergencyNumber}</p>
          <p className="text-[11px] text-[#94A3B8]">Timeline depth: {culture.yearsOfHistory}</p>
        </div>
      </div>

      {/* Historical Timeline Cards */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-[#38D9FF]" />
          <h2 className="font-serif text-2xl font-semibold text-[#F4F7FF]">Historical Timeline</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {culture.timeline.map((ev) => (
            <div key={ev.era} className="editorial-panel rounded-2xl p-4 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#38D9FF]">
                {ev.period}
              </span>
              <h3 className="font-serif text-base font-semibold text-[#F4F7FF]">{ev.era}</h3>
              <p className="text-xs font-semibold text-[#38D9FF]">{ev.title}</p>
              <p className="text-xs text-[#94A3B8] leading-relaxed">{ev.summary}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Traditions, Etiquette & Closure Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="editorial-card rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#F4F7FF]">Local Traditions</h3>
          <ul className="space-y-2 text-xs text-[#94A3B8]">
            {culture.traditions.map((t) => (
              <li key={t} className="flex items-start gap-2">
                <span className="text-[#38D9FF]">•</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="editorial-card rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#F4F7FF]">Cultural Etiquette</h3>
          <ul className="space-y-2 text-xs text-[#94A3B8]">
            {culture.etiquetteTips.map((t) => (
              <li key={t} className="flex items-start gap-2">
                <span className="text-[#38D9FF] font-bold">✓</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-amber-300 bg-amber-950/40/90 p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-amber-950 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-700" /> Important Visitor Alerts
          </h3>
          <ul className="space-y-2 text-xs text-amber-950">
            {culture.visitorAlerts.map((t) => (
              <li key={t} className="flex items-start gap-2">
                <span>•</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Key Landmarks & Museums */}
      {museums.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-semibold text-[#F4F7FF]">
            Featured Museums & Cultural Institutions
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {museums.map((m) => (
              <div key={m.id} className="editorial-card rounded-2xl p-4 flex gap-3">
                <EditorialImage
                  src={m.image}
                  alt={m.name}
                  className="h-16 w-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-[#F4F7FF] truncate">{m.name}</h4>
                  <p className="text-[11px] font-medium text-[#38D9FF]">{m.openingHours}</p>
                  <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2">{m.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
