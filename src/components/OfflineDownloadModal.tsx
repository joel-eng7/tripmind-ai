import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  HardDrive,
  Loader2,
  Map,
  RefreshCw,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react'
import { useTrip } from '../context/TripContext'
import { getOfflineStorageSummary, listOfflineDocuments } from '../services/offlineDb'
import {
  DEFAULT_OFFLINE_SECTIONS,
  estimateBundleBytes,
  formatBytes,
} from '../services/offlineSyncService'
import type { OfflineSectionSelection } from '../types/trip'

interface OfflineDownloadModalProps {
  open: boolean
  onClose: () => void
}

const SECTION_ITEMS: Array<{ key: keyof OfflineSectionSelection; label: string; desc: string }> = [
  { key: 'itinerary', label: 'Complete Day-by-Day Itinerary', desc: 'Planned times, sequences, distances, and AI notes' },
  { key: 'destinationGuides', label: 'Destination Info & City Guides', desc: 'Cultural context, transit basics & attraction summaries' },
  { key: 'hiddenGems', label: 'Hidden Gems & Offbeat Picks', desc: 'Verified coordinates, seasonal fit & visit guidance' },
  { key: 'mapsAndRoutes', label: 'Travel Routes & Offline Map Region', desc: 'Full offline vector route map + policy-capped local OSM tiles' },
  { key: 'bookings', label: 'Hotel & Flight Bookings', desc: 'Confirmed vouchers, PNRs, and draft status timestamps' },
  { key: 'importantAddresses', label: 'Hotels, Attractions & Restaurants', desc: 'Addresses, coordinates, and neighborhood details' },
  { key: 'documents', label: 'Travel Documents & Attachments', desc: 'Confirmed tickets, vouchers & uploaded private PDFs' },
  { key: 'emergencyInfo', label: 'Emergency & Embassy Details', desc: 'Verified dispatch lines + saved personal ICE contacts' },
  { key: 'savedPlaces', label: 'Saved Activities & Favorites', desc: 'Your bookmarked hidden gems and starred spots' },
  { key: 'localPhrases', label: 'Essential Local Travel Phrases', desc: 'Pronunciation cards for transit, taxis, dining & medical help' },
]

export function OfflineDownloadModal({ open, onClose }: OfflineDownloadModalProps) {
  const {
    currentTrip,
    downloadTripForOffline,
    activeOfflineBundle,
    effectiveOfflineMode,
  } = useTrip()

  const [sections, setSections] = useState<OfflineSectionSelection>(DEFAULT_OFFLINE_SECTIONS)
  const [docsCount, setDocsCount] = useState(0)
  const [quotaBytes, setQuotaBytes] = useState<number | null>(null)
  const [usedBytes, setUsedBytes] = useState(0)
  const [downloading, setDownloading] = useState(false)
  const [progressPct, setProgressPct] = useState(0)
  const [progressStage, setProgressStage] = useState('')
  const [completedAt, setCompletedAt] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setErrorMsg(null)
    setCompletedAt(null)
    Promise.all([listOfflineDocuments(currentTrip.id), getOfflineStorageSummary()]).then(
      ([docs, summary]) => {
        setDocsCount(docs.length)
        setQuotaBytes(summary.quotaBytes)
        setUsedBytes(summary.usedBytes)
      },
    )
  }, [open, currentTrip.id])

  if (!open) return null

  const estimatedBytes = estimateBundleBytes(currentTrip, sections, docsCount)
  const anySelected = Object.values(sections).some(Boolean)

  function toggleSection(key: keyof OfflineSectionSelection) {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  async function handleStartDownload() {
    if (!anySelected || downloading) return
    setDownloading(true)
    setErrorMsg(null)
    setCompletedAt(null)
    setProgressPct(5)
    setProgressStage('Initializing IndexedDB offline archive…')

    try {
      const bundle = await downloadTripForOffline(sections, (pct, stage) => {
        setProgressPct(pct)
        setProgressStage(stage)
      })
      setCompletedAt(bundle.downloadedAt)
      const summary = await getOfflineStorageSummary()
      setUsedBytes(summary.usedBytes)
    } catch {
      setErrorMsg(
        'Download was interrupted before completing cleanly. Check device storage permissions and retry.',
      )
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Download Trip for Offline Use"
    >
      <div
        data-lenis-prevent
        className="w-full max-w-2xl rounded-2xl border border-[#38D9FF]/30 bg-[#071124] text-[#F4F7FF] shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#0B1936] to-[#19091A] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#38D9FF]/15 border border-[#38D9FF]/35 p-2 text-[#38D9FF]">
              <Download className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                Download Trip for Offline Use
              </h2>
              <p className="text-[11px] text-[#94A3B8]">
                {currentTrip.city.name} ({currentTrip.days.length} Days) • Stored in local IndexedDB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="Close offline download modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {effectiveOfflineMode && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>
                Offline Mode is currently active — JSON trip & local guides will archive cleanly,
                while live external map tiles skip until reconnected.
              </span>
            </div>
          )}

          {/* Storage & Estimate Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-white/10 bg-[#0B1833] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Estimated Download</p>
              <p className="text-sm font-bold text-[#38D9FF] mt-0.5">{formatBytes(estimatedBytes)}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0B1833] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#94A3B8] flex items-center gap-1">
                <HardDrive className="h-3 w-3" /> Device Storage
              </p>
              <p className="text-sm font-bold text-white mt-0.5">
                {quotaBytes !== null
                  ? `${formatBytes(Math.max(0, quotaBytes - usedBytes))} free`
                  : `${formatBytes(usedBytes)} used`}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0B1833] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Last Synchronized</p>
              <p className="text-xs font-semibold text-emerald-300 mt-1">
                {activeOfflineBundle?.lastSyncedAt
                  ? new Date(activeOfflineBundle.lastSyncedAt).toLocaleString()
                  : 'Not yet downloaded'}
              </p>
            </div>
          </div>

          {/* Selectable Sections */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-[#E2E8F0]">
                Select Sections to Cache Offline
              </p>
              <button
                type="button"
                onClick={() => setSections(DEFAULT_OFFLINE_SECTIONS)}
                className="text-[11px] font-semibold text-[#38D9FF] hover:underline"
              >
                Select All
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SECTION_ITEMS.map((item) => {
                const checked = sections[item.key]
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition ${
                      checked
                        ? 'border-[#38D9FF]/45 bg-[#38D9FF]/8'
                        : 'border-white/10 bg-[#0A152C]/70 hover:border-white/25'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSection(item.key)}
                      className="mt-0.5 accent-[#38D9FF]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white leading-tight">{item.label}</p>
                      <p className="text-[10px] text-[#94A3B8] mt-0.5 leading-snug">{item.desc}</p>
                    </div>
                  </label>
                )
              })}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0A162D] px-3.5 py-2.5 text-[11px] text-[#94A3B8] flex items-start gap-2">
            <Map className="h-4 w-4 text-[#38D9FF] shrink-0 mt-0.5" />
            <span>
              <strong>Offline Map Compliance:</strong> Caches a compact local bounding box (~18 OpenStreetMap
              tiles around your stays/stops) plus full offline coordinate vectors in IndexedDB —
              never bulk-scraping map servers.
            </span>
          </div>

          {/* Progress & Feedback */}
          {(downloading || progressPct > 0) && !errorMsg && (
            <div className="rounded-xl border border-[#38D9FF]/30 bg-[#0A1B38] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#38D9FF] flex items-center gap-1.5">
                  {downloading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                  {progressStage || 'Completed'}
                </span>
                <span className="font-mono text-white font-bold">{progressPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#38D9FF] to-emerald-400 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-400/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {errorMsg}
              </span>
              <button
                type="button"
                onClick={handleStartDownload}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-semibold hover:bg-rose-500/35"
              >
                <RefreshCw className="h-3 w-3" /> Retry
              </button>
            </div>
          )}

          {completedAt && (
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-medium">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                Trip downloaded cleanly at {new Date(completedAt).toLocaleTimeString()}! Works without
                internet.
              </span>
              <Link
                to="/offline"
                onClick={onClose}
                className="rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-bold text-[#050B18] hover:brightness-110"
              >
                Open My Offline Trip →
              </Link>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 bg-[#081022] px-5 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-[#E2E8F0] hover:bg-white/5"
          >
            Close
          </button>
          <button
            type="button"
            disabled={!anySelected || downloading}
            onClick={handleStartDownload}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#38D9FF] to-[#ff98a2] px-5 py-2.5 text-xs font-bold text-[#050B18] shadow-lg hover:brightness-110 disabled:opacity-50 transition"
          >
            {downloading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Archiving Offline Package…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Download Selected ({formatBytes(estimatedBytes)})
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
