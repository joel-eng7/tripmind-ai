import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookmarkCheck,
  Check,
  Download,
  Hotel,
  Map,
  Route,
  Share2,
  Train,
  Utensils,
  WifiOff,
} from 'lucide-react'
import { OfflineDownloadModal } from '../components/OfflineDownloadModal'
import { SmartMap } from '../components/SmartMap'
import { useTrip } from '../context/TripContext'

export function TripSummaryPage() {
  const { currentTrip, saveCurrentTrip } = useTrip()
  const [savedToast, setSavedToast] = useState(false)
  const [sharedToast, setSharedToast] = useState(false)
  const [showFullMap, setShowFullMap] = useState(false)
  const [offlineModalOpen, setOfflineModalOpen] = useState(false)

  const allItems = currentTrip.days.flatMap((d) => d.items)
  const attractionsCount = allItems.filter((i) => i.type === 'attraction').length
  const restaurantsCount = allItems.filter((i) => i.type === 'restaurant').length
  const transportModes = Array.from(new Set(allItems.map((i) => i.travelModeToNext)))

  function handleSave() {
    saveCurrentTrip()
    setSavedToast(true)
    setTimeout(() => setSavedToast(false), 2200)
  }

  async function handleShare() {
    const text = `TripMind AI Plan: ${currentTrip.city.name} (${currentTrip.preferences.days} days, ${currentTrip.preferences.budget} budget) — ${attractionsCount} sights, ${restaurantsCount} food stops, staying at ${currentTrip.selectedHotel.name}.`
    try {
      await navigator.clipboard.writeText(`${text}\n${window.location.href}`)
    } catch {
      // clipboard fallback ignored
    }
    setSharedToast(true)
    setTimeout(() => setSharedToast(false), 2200)
  }

  function handleExport() {
    const lines = [
      `TRIPMIND AI — ${currentTrip.city.name.toUpperCase()} JOURNEY SUMMARY`,
      `Duration: ${currentTrip.preferences.days} days | Travelers: ${currentTrip.preferences.travelers} | Budget: ${currentTrip.preferences.budget}`,
      `Stay: ${currentTrip.selectedHotel.name} (${currentTrip.selectedHotel.neighborhood})`,
      `Estimated Cost (Demo data): $${currentTrip.totalEstimatedCostUsd} | Total Distance: ${currentTrip.totalDistanceKm} km`,
      '',
      ...currentTrip.days.flatMap((day) => [
        `=== DAY ${day.dayNumber}: ${day.theme} (${day.weekdayName}, ${day.dateLabel}) ===`,
        ...day.items.map(
          (item) =>
            `  ${item.startTime} - ${item.endTime} | ${item.title} (${item.category}) @ ${item.neighborhood}`,
        ),
        '',
      ]),
    ].join('\n')

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tripmind-${currentTrip.city.id}-${currentTrip.preferences.days}days.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
      <div className="editorial-panel rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="font-ui text-xs font-semibold uppercase tracking-[0.2em] text-[#38D9FF]">
            Complete Trip Summary Dashboard
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F4F7FF]">
            {currentTrip.city.name}, {currentTrip.city.countryName}
          </h1>
          <p className="text-sm text-[#94A3B8]">
            {currentTrip.preferences.days} days • {currentTrip.preferences.travelers} traveler(s) •{' '}
            <span className="capitalize">{currentTrip.preferences.budget}</span> budget • Interests:{' '}
            <span className="capitalize font-semibold text-[#38D9FF]">
              {currentTrip.preferences.styles.join(' + ')}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#38D9FF] text-[#050B18] px-3 py-1.5 text-xs font-bold hover:brightness-110 transition"
          >
            {savedToast ? <Check className="h-4 w-4" /> : <BookmarkCheck className="h-4 w-4" />}
            {savedToast ? 'Saved!' : 'Save Trip'}
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#09142B]/85 px-4 py-2.5 text-xs font-semibold text-[#F4F7FF] hover:border-[#38D9FF]"
          >
            {sharedToast ? <Check className="h-4 w-4 text-[#38D9FF]" /> : <Share2 className="h-4 w-4" />}
            {sharedToast ? 'Copied Link!' : 'Share Trip'}
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#09142B]/85 px-4 py-2.5 text-xs font-semibold text-[#F4F7FF] hover:border-[#38D9FF]"
          >
            <Download className="h-4 w-4 text-[#38D9FF]" /> Export Itinerary
          </button>
          <button
            type="button"
            onClick={() => setOfflineModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3.5 py-2 text-xs font-bold text-[#050B18] hover:brightness-110 transition"
          >
            <Download className="h-4 w-4" /> Download Trip for Offline Use
          </button>
          <Link
            to="/offline"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
          >
            <WifiOff className="h-4 w-4" /> Offline Mode
          </Link>
          <button
            type="button"
            onClick={() => setShowFullMap((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#38D9FF]/30 bg-[#050B18]/80 px-4 py-2.5 text-xs font-semibold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-[#050B18] transition"
          >
            <Map className="h-4 w-4" /> {showFullMap ? 'Hide Map' : 'Open Map'}
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="editorial-card rounded-2xl p-4">
          <p className="text-[11px] text-[#94A3B8] flex items-center gap-1">
            <Route className="h-3.5 w-3.5 text-[#38D9FF]" /> Attractions
          </p>
          <p className="text-2xl font-extrabold text-[#F4F7FF] mt-1">{attractionsCount}</p>
        </div>
        <div className="editorial-card rounded-2xl p-4">
          <p className="text-[11px] text-[#94A3B8] flex items-center gap-1">
            <Utensils className="h-3.5 w-3.5 text-[#38D9FF]" /> Restaurants
          </p>
          <p className="text-2xl font-extrabold text-[#F4F7FF] mt-1">{restaurantsCount}</p>
        </div>
        <div className="editorial-card rounded-2xl p-4">
          <p className="text-[11px] text-[#94A3B8]">Est. Distance</p>
          <p className="text-2xl font-extrabold text-[#38D9FF] mt-1">
            {currentTrip.totalDistanceKm} km
          </p>
        </div>
        <div className="editorial-card rounded-2xl p-4">
          <p className="text-[11px] text-[#94A3B8]">Est. Cost (Demo)</p>
          <p className="text-2xl font-extrabold text-[#38D9FF] mt-1">
            ${currentTrip.totalEstimatedCostUsd}
          </p>
        </div>
        <div className="editorial-card rounded-2xl p-4">
          <p className="text-[11px] text-[#94A3B8] flex items-center gap-1">
            <Hotel className="h-3.5 w-3.5 text-[#38D9FF]" /> Hotel Area
          </p>
          <p className="text-sm font-bold text-[#F4F7FF] mt-1.5 truncate">
            {currentTrip.selectedHotel.neighborhood}
          </p>
        </div>
        <div className="editorial-card rounded-2xl p-4">
          <p className="text-[11px] text-[#94A3B8] flex items-center gap-1">
            <Train className="h-3.5 w-3.5 text-[#38D9FF]" /> Transport
          </p>
          <p className="text-sm font-bold text-[#F4F7FF] mt-1.5 capitalize">
            {transportModes.join(', ')}
          </p>
        </div>
      </div>

      {showFullMap && (
        <SmartMap
          center={{ lat: currentTrip.city.latitude, lng: currentTrip.city.longitude }}
          items={allItems}
          selectedHotel={currentTrip.selectedHotel}
          heightClass="h-[460px]"
        />
      )}

      {/* Day-by-Day Snapshot */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {currentTrip.days.map((day) => (
          <div key={day.dayNumber} className="editorial-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[#38D9FF]">
                  DAY {day.dayNumber} • {day.weekdayName}
                </p>
                <h2 className="font-serif text-xl font-semibold text-[#F4F7FF]">{day.theme}</h2>
              </div>
              <Link
                to={`/itinerary/${currentTrip.id}`}
                className="text-xs font-semibold text-[#38D9FF] hover:underline"
              >
                Edit Day →
              </Link>
            </div>
            <ul className="space-y-1.5 text-xs text-[#F4F7FF]">
              {day.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    <strong className="text-[#38D9FF] mr-2">{item.startTime}</strong>
                    {item.title}
                  </span>
                  <span className="text-[10px] text-[#94A3B8] shrink-0">{item.neighborhood}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <OfflineDownloadModal
        open={offlineModalOpen}
        onClose={() => setOfflineModalOpen(false)}
      />
    </div>
  )
}
