import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Bookmark,
  Calendar,
  CreditCard,
  Download,
  FileText,
  HardDrive,
  Hotel,
  Languages,
  Lock,
  Map as MapIcon,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { OfflineDownloadModal } from '../components/OfflineDownloadModal'
import { OfflineRouteMap } from '../components/OfflineRouteMap'
import { useTrip } from '../context/TripContext'
import { answerOfflineAssistantQuestion } from '../engine/offlineAssistant'
import {
  deleteOfflineDocument,
  getOfflineStorageSummary,
  listOfflineDocuments,
  saveOfflineDocument,
} from '../services/offlineDb'
import { formatBytes, queueOfflineChange } from '../services/offlineSyncService'
import type { OfflineDocument, OfflineEmergencyContact } from '../types/trip'

type OfflineTab =
  | 'itinerary'
  | 'places'
  | 'maps'
  | 'bookings'
  | 'documents'
  | 'emergency'
  | 'assistant'
  | 'storage'

export function OfflineTravelPage() {
  const {
    currentTrip,
    isBrowserOnline,
    manualOfflineMode,
    effectiveOfflineMode,
    setManualOfflineMode,
    offlineTrips,
    activeOfflineBundle,
    syncQueue,
    pendingSyncCount,
    isSyncing,
    syncStatusMessage,
    removeOfflineTrip,
    clearOfflineMaps,
    saveOfflineDayNote,
    saveOfflineEmergencyProfile,
    syncNow,
    reloadOfflineState,
  } = useTrip()

  const [selectedTripId, setSelectedTripId] = useState<string>(
    activeOfflineBundle?.tripId ?? currentTrip.id,
  )
  const [activeTab, setActiveTab] = useState<OfflineTab>('itinerary')
  const [downloadModalOpen, setDownloadModalOpen] = useState(false)
  const [selectedDayNum, setSelectedDayNum] = useState(1)
  const [dayNoteDraft, setDayNoteDraft] = useState('')
  const [noteSavedToast, setNoteSavedToast] = useState(false)

  // Documents & Privacy Lock
  const [documents, setDocuments] = useState<OfflineDocument[]>([])
  const [docsLocked, setDocsLocked] = useState(false)

  // Emergency editable contacts & notes
  const [newContactName, setNewContactName] = useState('')
  const [newContactRelation, setNewContactRelation] = useState('')
  const [newContactPhone, setNewContactPhone] = useState('')
  const [medicalNotesDraft, setMedicalNotesDraft] = useState('')
  const [insuranceDraft, setInsuranceDraft] = useState('')
  const [emergencySavedToast, setEmergencySavedToast] = useState(false)

  // Offline AI Assistant
  const [assistantInput, setAssistantInput] = useState('')
  const [assistantHistory, setAssistantHistory] = useState<
    Array<{ role: 'user' | 'assistant'; content: string }>
  >([
    {
      role: 'assistant',
      content:
        'Offline Travel Assistant ready. I read directly from your downloaded IndexedDB trip archive — ask about your hotel address, tomorrow’s schedule, saved hidden gems, bookings, or emergency numbers.',
    },
  ])

  // Storage Summary
  const [storageSummary, setStorageSummary] = useState<{
    supported: boolean
    usedBytes: number
    quotaBytes: number | null
    tripsBytes: number
    docsBytes: number
    tilesBytes: number
    tripCount: number
    docCount: number
    tileCount: number
  } | null>(null)

  const selectedBundle =
    offlineTrips.find((b) => b.tripId === selectedTripId) ?? offlineTrips[0] ?? null

  useEffect(() => {
    if (selectedBundle && selectedBundle.tripId !== selectedTripId) {
      setSelectedTripId(selectedBundle.tripId)
    }
  }, [selectedBundle, selectedTripId])

  useEffect(() => {
    if (selectedBundle) {
      setDayNoteDraft(selectedBundle.userNotesByDay?.[selectedDayNum] ?? '')
      setMedicalNotesDraft(selectedBundle.emergencyProfile.userMedicalNotes ?? '')
      setInsuranceDraft(selectedBundle.emergencyProfile.userInsurancePolicy ?? '')
    }
  }, [selectedBundle, selectedDayNum])

  async function refreshDocsAndStorage() {
    const [docs, summary] = await Promise.all([
      listOfflineDocuments(selectedBundle?.tripId),
      getOfflineStorageSummary(),
    ])
    setDocuments(docs)
    setStorageSummary(summary)
  }

  useEffect(() => {
    void refreshDocsAndStorage()
  }, [selectedBundle?.tripId, offlineTrips.length])

  async function handleSaveNote() {
    if (!selectedBundle) return
    await saveOfflineDayNote(selectedBundle.tripId, selectedDayNum, dayNoteDraft)
    setNoteSavedToast(true)
    setTimeout(() => setNoteSavedToast(false), 2000)
  }

  async function handleUploadDocument(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !selectedBundle) return
    const reader = new FileReader()
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : ''
      const doc: OfflineDocument = {
        id: `doc-${Date.now()}`,
        tripId: selectedBundle.tripId,
        title: file.name.replace(/\.[^.]+$/, ''),
        category: file.type.includes('pdf') ? 'visa-insurance' : 'custom-note',
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl,
        uploadedAt: new Date().toISOString(),
        source: 'user-upload',
      }
      await saveOfflineDocument(doc)
      await queueOfflineChange(
        selectedBundle.tripId,
        'add-document',
        `Saved travel document: ${file.name}`,
        { docId: doc.id },
      )
      await reloadOfflineState()
      await refreshDocsAndStorage()
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  async function handleDeleteDoc(docId: string) {
    await deleteOfflineDocument(docId)
    await refreshDocsAndStorage()
  }

  async function handleAddEmergencyContact() {
    if (!selectedBundle || !newContactName.trim() || !newContactPhone.trim()) return
    const contact: OfflineEmergencyContact = {
      id: `ice-${Date.now()}`,
      name: newContactName.trim(),
      relation: newContactRelation.trim() || 'Emergency Contact',
      phone: newContactPhone.trim(),
    }
    await saveOfflineEmergencyProfile({
      ...selectedBundle.emergencyProfile,
      userMedicalNotes: medicalNotesDraft,
      userInsurancePolicy: insuranceDraft,
      userContacts: [...selectedBundle.emergencyProfile.userContacts, contact],
    })
    setNewContactName('')
    setNewContactRelation('')
    setNewContactPhone('')
    setEmergencySavedToast(true)
    setTimeout(() => setEmergencySavedToast(false), 2000)
  }

  async function handleSaveEmergencyNotes() {
    if (!selectedBundle) return
    await saveOfflineEmergencyProfile({
      ...selectedBundle.emergencyProfile,
      userMedicalNotes: medicalNotesDraft,
      userInsurancePolicy: insuranceDraft,
    })
    setEmergencySavedToast(true)
    setTimeout(() => setEmergencySavedToast(false), 2000)
  }

  function handleAskOfflineAssistant(q?: string) {
    const prompt = (q ?? assistantInput).trim()
    if (!prompt) return
    setAssistantInput('')
    const ans = answerOfflineAssistantQuestion(prompt, selectedBundle)
    setAssistantHistory((prev) => [
      ...prev,
      { role: 'user', content: prompt },
      { role: 'assistant', content: ans.reply },
    ])
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-7 sm:px-6 space-y-6">
      {/* Header Banner */}
      <div className="space-glass rounded-2xl p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 font-ui text-xs font-bold uppercase tracking-[0.22em] text-[#38D9FF]">
            {effectiveOfflineMode ? (
              <WifiOff className="h-4 w-4 text-amber-400" />
            ) : (
              <Wifi className="h-4 w-4 text-emerald-400" />
            )}
            TRIPMIND OFFLINE — Your Journey Never Stops
          </div>
          <h1 className="font-anton text-3xl sm:text-4xl font-bold text-white">
            MY OFFLINE TRIP COMPANION
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8]">
            Status:{' '}
            <strong className={effectiveOfflineMode ? 'text-amber-300' : 'text-emerald-300'}>
              {!isBrowserOnline
                ? 'Device Offline (Automatic)'
                : manualOfflineMode
                  ? 'Offline Mode Active (Manual Travel Switch)'
                  : 'Online Mode — Live Updates Active'}
            </strong>{' '}
            • IndexedDB trips archived: <strong className="text-white">{offlineTrips.length}</strong>{' '}
            • Pending sync edits:{' '}
            <strong className="text-[#ff98a2]">{pendingSyncCount}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Online / Offline Mode Activation Switch */}
          <button
            type="button"
            onClick={() => setManualOfflineMode(!manualOfflineMode)}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition ${
              effectiveOfflineMode
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
            }`}
          >
            {effectiveOfflineMode ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4" />}
            {manualOfflineMode ? 'Switch to Online Mode' : 'Activate Offline Mode'}
          </button>

          <button
            type="button"
            onClick={() => setDownloadModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#38D9FF] to-[#ff98a2] px-5 py-2.5 text-xs font-extrabold text-[#050B18] shadow-lg hover:brightness-110 transition"
          >
            <Download className="h-4 w-4" />
            DOWNLOAD TRIP FOR OFFLINE USE
          </button>

          <button
            type="button"
            disabled={effectiveOfflineMode || isSyncing}
            onClick={() => void syncNow()}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#09142B] px-4 py-2 text-xs font-semibold text-white hover:border-[#38D9FF] disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin text-[#38D9FF]' : ''}`} />
            {isSyncing ? 'Syncing…' : `Sync Now (${pendingSyncCount})`}
          </button>
        </div>
      </div>

      {/* Sync / Outdated Warning Bar */}
      {(syncStatusMessage || effectiveOfflineMode) && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-950/25 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              {effectiveOfflineMode
                ? `Offline Mode Active — Live weather, live currency FX, and real-time flight pricing may be outdated since ${
                    selectedBundle
                      ? new Date(selectedBundle.lastSyncedAt).toLocaleString()
                      : 'last online connection'
                  }. All edits & notes save safely to IndexedDB.`
                : syncStatusMessage}
            </span>
          </div>
          {selectedBundle && (
            <span className="font-mono text-[11px] text-emerald-300">
              Last Synced: {new Date(selectedBundle.lastSyncedAt).toLocaleString()}
            </span>
          )}
        </div>
      )}

      {/* Empty State Prompt if No Trip Downloaded */}
      {!selectedBundle ? (
        <div className="rounded-2xl border border-white/12 bg-[#09142B]/90 p-10 text-center space-y-4">
          <HardDrive className="h-10 w-10 text-[#38D9FF] mx-auto" />
          <h2 className="font-anton text-2xl text-white">No Trip Downloaded for Offline Use Yet</h2>
          <p className="text-xs sm:text-sm text-[#94A3B8] max-w-xl mx-auto">
            Download your active <strong>{currentTrip.city.name}</strong> itinerary, hidden gems,
            local map region, bookings, documents, and emergency card to IndexedDB so they remain
            accessible anywhere — even without signal or airplane mode enabled.
          </p>
          <button
            type="button"
            onClick={() => setDownloadModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#38D9FF] px-6 py-3 text-xs font-bold text-[#050B18] hover:brightness-110 transition"
          >
            <Download className="h-4 w-4" />
            DOWNLOAD TRIP FOR OFFLINE USE
          </button>
        </div>
      ) : (
        <>
          {/* Downloaded Trip Switcher & Navigation Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {offlineTrips.length > 1 && (
              <select
                aria-label="Select Downloaded Offline Trip"
                value={selectedBundle.tripId}
                onChange={(e) => setSelectedTripId(e.target.value)}
                className="rounded-xl border border-white/15 bg-[#09142B] px-3 py-2 text-xs font-semibold text-white"
              >
                {offlineTrips.map((b) => (
                  <option key={b.tripId} value={b.tripId}>
                    {b.title} ({b.routeSummary})
                  </option>
                ))}
              </select>
            )}

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'itinerary', label: 'A. My Itinerary', icon: Calendar },
                { id: 'places', label: 'B. My Places', icon: Bookmark },
                { id: 'maps', label: 'C. My Maps', icon: MapIcon },
                { id: 'bookings', label: 'D. My Bookings', icon: CreditCard },
                { id: 'documents', label: 'E. Documents', icon: FileText },
                { id: 'emergency', label: 'F. Emergency & Phrases', icon: ShieldAlert },
                { id: 'assistant', label: 'Offline AI Assistant', icon: Sparkles },
                { id: 'storage', label: 'Storage Manager', icon: HardDrive },
              ].map((t) => {
                const Icon = t.icon
                const active = activeTab === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as OfflineTab)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
                      active
                        ? 'bg-[#38D9FF] border-[#38D9FF] text-[#050B18] font-bold'
                        : 'bg-[#09142B]/85 border-white/12 text-[#E2E8F0] hover:border-[#38D9FF]/60'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* SECTION A: MY ITINERARY */}
          {activeTab === 'itinerary' && (
            <div className="rounded-2xl border border-white/12 bg-[#09142B]/90 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    {selectedBundle.title} — Day-by-Day Offline Schedule
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Route: {selectedBundle.routeSummary} • Hotel: {selectedBundle.trip.selectedHotel.name}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedBundle.trip.days.map((d) => (
                    <button
                      key={d.dayNumber}
                      type="button"
                      onClick={() => setSelectedDayNum(d.dayNumber)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        selectedDayNum === d.dayNumber
                          ? 'bg-[#38D9FF] text-[#050B18]'
                          : 'bg-[#050B18] border border-white/12 text-[#E2E8F0]'
                      }`}
                    >
                      Day {d.dayNumber}
                    </button>
                  ))}
                </div>
              </div>

              {selectedBundle.trip.days
                .filter((d) => d.dayNumber === selectedDayNum)
                .map((day) => (
                  <div key={day.dayNumber} className="space-y-3">
                    <div className="text-xs text-[#38D9FF] font-semibold">
                      Day {day.dayNumber} • {day.weekdayName}, {day.dateLabel} — {day.theme}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {day.items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-white/10 bg-[#050B18] p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-bold text-[#38D9FF]">
                              {item.startTime} – {item.endTime}
                            </span>
                            <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] text-[#E2E8F0]">
                              {item.category}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-white">{item.title}</h3>
                          <p className="text-[11px] text-[#94A3B8]">{item.address}</p>
                          <p className="text-[11px] text-[#CBD5E1] pt-1">{item.aiReason}</p>
                        </div>
                      ))}
                    </div>

                    {/* Offline Day Notes synced conflict-safely */}
                    <div className="rounded-xl border border-[#ff98a2]/30 bg-[#170917]/75 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="offline-day-note"
                          className="text-xs font-bold text-[#ff98a2]"
                        >
                          Personal Offline Notes for Day {day.dayNumber} (Never overwritten on sync)
                        </label>
                        {noteSavedToast && (
                          <span className="text-[11px] font-bold text-emerald-300">
                            Saved locally &amp; queued!
                          </span>
                        )}
                      </div>
                      <textarea
                        id="offline-day-note"
                        rows={2}
                        value={dayNoteDraft}
                        onChange={(e) => setDayNoteDraft(e.target.value)}
                        placeholder="Add locker codes, meeting points, platform numbers, or offline reminders…"
                        className="w-full rounded-xl border border-white/15 bg-[#050B18] p-2.5 text-xs text-white focus:border-[#ff98a2] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveNote()}
                        className="rounded-lg bg-[#ff98a2] px-3.5 py-1.5 text-xs font-bold text-[#050B18] hover:brightness-105"
                      >
                        Save Day Note Offline
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* SECTION B: MY PLACES */}
          {activeTab === 'places' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-white/12 bg-[#09142B]/90 p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <Hotel className="h-5 w-5 text-[#38D9FF]" /> My Places, Hidden Gems &amp; Stay Base
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {selectedBundle.savedPlaces.map((place, idx) => (
                    <div
                      key={`${place.id}-${idx}`}
                      className="rounded-xl border border-white/10 bg-[#050B18] p-4 space-y-1.5"
                    >
                      <span className="rounded-full bg-[#38D9FF]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#38D9FF]">
                        {place.kind}
                      </span>
                      <h3 className="text-sm font-bold text-white">{place.name}</h3>
                      <p className="text-[11px] text-[#94A3B8]">{place.address}</p>
                      <p className="text-[10px] font-mono text-[#CBD5E1]">
                        {place.latitude.toFixed(4)}, {place.longitude.toFixed(4)}
                      </p>
                      {place.notes && <p className="text-[11px] text-[#E2E8F0]">{place.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>

              {selectedBundle.hiddenGems.length > 0 && (
                <div className="rounded-2xl border border-white/12 bg-[#09142B]/90 p-5 space-y-3">
                  <h3 className="font-display text-base font-bold text-white">
                    Cached Hidden Gems ({selectedBundle.hiddenGems.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedBundle.hiddenGems.map((g) => (
                      <div
                        key={g.id}
                        className="rounded-xl border border-white/10 bg-[#050B18] p-3.5 space-y-1"
                      >
                        <p className="text-xs font-bold text-[#ff98a2]">
                          {g.nearestCityName}, {g.countryName} • {g.category}
                        </p>
                        <p className="text-sm font-bold text-white">{g.name}</p>
                        <p className="text-[11px] text-[#94A3B8]">{g.address}</p>
                        <p className="text-[11px] text-[#CBD5E1]">{g.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION C: MY MAPS */}
          {activeTab === 'maps' && (
            <div className="rounded-2xl border border-white/12 bg-[#09142B]/90 p-5 space-y-3">
              <h2 className="font-display text-lg font-bold text-white">
                Offline Map &amp; Saved Route Vectors
              </h2>
              <OfflineRouteMap
                bundle={selectedBundle}
                effectiveOfflineMode={effectiveOfflineMode}
              />
            </div>
          )}

          {/* SECTION D: MY BOOKINGS */}
          {activeTab === 'bookings' && (
            <div className="rounded-2xl border border-white/12 bg-[#09142B]/90 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-white">
                  Offline Booking Confirmations &amp; Draft Cart
                </h2>
                <span className="text-xs font-mono text-[#94A3B8]">
                  Last Verified: {new Date(selectedBundle.lastVerifiedAt).toLocaleString()}
                </span>
              </div>

              {selectedBundle.bookingRecords.length > 0 ? (
                <div className="space-y-3">
                  {selectedBundle.bookingRecords.map((rec) => (
                    <div
                      key={rec.bookingRef}
                      className="rounded-xl border border-emerald-400/35 bg-[#050B18] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-emerald-300">{rec.status}</p>
                          <p className="text-sm font-bold text-white font-mono">
                            Booking Ref: {rec.bookingRef}
                          </p>
                        </div>
                        <span className="text-xs text-[#94A3B8]">
                          Issued: {new Date(rec.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {rec.vouchers.map((v) => (
                          <div
                            key={v.voucherCode}
                            className="rounded-lg border border-white/10 bg-[#0A1731] p-3 text-xs space-y-1"
                          >
                            <p className="font-bold text-white">{v.title}</p>
                            <p className="text-[#94A3B8]">{v.subtitle}</p>
                            <p className="font-mono text-[#38D9FF]">
                              PNR: {v.pnr} • Voucher: {v.voucherCode}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-[#050B18] p-4 text-xs text-[#94A3B8]">
                  No confirmed bookings archived yet. Complete checkout in Book &amp; Pay to generate
                  offline vouchers.
                </div>
              )}

              {selectedBundle.pendingCartItems.filter((c) => c.selected).length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <p className="text-xs font-bold text-amber-300">
                    Unconfirmed Draft Selections (NOT yet booked / not valid as tickets)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {selectedBundle.pendingCartItems
                      .filter((c) => c.selected)
                      .map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-amber-400/25 bg-[#050B18] p-3 text-xs space-y-1"
                        >
                          <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                            Not Confirmed (Draft)
                          </span>
                          <p className="font-bold text-white">{item.title}</p>
                          <p className="text-[#94A3B8]">{item.subtitle}</p>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION E: TRAVEL DOCUMENTS */}
          {activeTab === 'documents' && (
            <div className="rounded-2xl border border-white/12 bg-[#09142B]/90 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Offline Travel Documents &amp; Uploaded Passes
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Stored securely inside browser IndexedDB on your device only (not sent to external
                    third parties).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDocsLocked((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#050B18] px-3 py-2 text-xs font-semibold text-white hover:border-[#38D9FF]"
                  >
                    {docsLocked ? (
                      <>
                        <Unlock className="h-3.5 w-3.5 text-amber-300" /> Unlock Private Docs
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5 text-emerald-300" /> Privacy Shield
                      </>
                    )}
                  </button>

                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#38D9FF] px-3.5 py-2 text-xs font-bold text-[#050B18] cursor-pointer hover:brightness-110">
                    <Upload className="h-3.5 w-3.5" />
                    Upload PDF / Ticket
                    <input
                      type="file"
                      accept=".pdf,.txt,.png,.jpg,.jpeg,application/pdf,image/*,text/plain"
                      onChange={handleUploadDocument}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {docsLocked ? (
                <div className="rounded-xl border border-amber-400/35 bg-amber-950/20 p-6 text-center space-y-2 text-xs text-amber-200">
                  <Lock className="h-6 w-6 mx-auto text-amber-300" />
                  <p className="font-semibold">
                    Private Documents Shielded. Click “Unlock Private Docs” above to view passports,
                    vouchers, or PDF passes.
                  </p>
                </div>
              ) : documents.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#050B18] p-6 text-center text-xs text-[#94A3B8]">
                  No offline documents archived yet. Upload a PDF/image ticket above or confirm a
                  reservation in Book &amp; Pay.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-xl border border-white/10 bg-[#050B18] p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-bold uppercase text-[#38D9FF]">
                          {doc.source === 'booking-voucher' ? 'Confirmed Voucher' : 'User Upload'}
                        </span>
                        <h3 className="text-sm font-bold text-white truncate mt-1">{doc.title}</h3>
                        <p className="text-[11px] text-[#94A3B8]">
                          {doc.fileName} • {formatBytes(doc.sizeBytes)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={doc.dataUrl}
                          download={doc.fileName}
                          className="rounded-lg bg-[#38D9FF]/15 border border-[#38D9FF]/35 px-2.5 py-1.5 text-[11px] font-bold text-[#38D9FF]"
                        >
                          Open / Save
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleDeleteDoc(doc.id)}
                          aria-label={`Delete ${doc.title}`}
                          className="rounded-lg border border-white/10 p-1.5 text-rose-300 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SECTION F: EMERGENCY INFO & LOCAL PHRASES */}
          {activeTab === 'emergency' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#09142B]/90 p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-rose-400" />
                  Emergency Dispatch, Embassy &amp; ICE Profile
                </h2>

                <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/25 p-4 space-y-1.5 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />{' '}
                    {selectedBundle.emergencyProfile.verifiedNumberSource}
                  </span>
                  <p className="text-base font-extrabold text-white">
                    {selectedBundle.emergencyProfile.verifiedEmergencyNumber}
                  </p>
                  <p className="text-[#CBD5E1]">
                    <strong>Embassy Guidance:</strong> {selectedBundle.emergencyProfile.embassyGuidance}
                  </p>
                  <p className="text-[#CBD5E1]">
                    <strong>Hotel Base:</strong> {selectedBundle.emergencyProfile.hotelName} —{' '}
                    {selectedBundle.emergencyProfile.hotelAddress}
                  </p>
                </div>

                {/* User-Provided Emergency Contacts & Medical Info */}
                <div className="rounded-xl border border-white/10 bg-[#050B18] p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#ff98a2]/15 border border-[#ff98a2]/35 px-2.5 py-0.5 text-[10px] font-bold text-[#ff98a2]">
                      User-Provided Medical &amp; ICE Records
                    </span>
                    {emergencySavedToast && (
                      <span className="text-emerald-300 font-bold">Saved Offline!</span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] text-[#94A3B8] mb-1">
                        Travel Insurance Policy #
                      </label>
                      <input
                        type="text"
                        value={insuranceDraft}
                        onChange={(e) => setInsuranceDraft(e.target.value)}
                        placeholder="e.g., Allianz POL-88412"
                        className="w-full rounded-lg border border-white/15 bg-[#09142B] px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#94A3B8] mb-1">
                        Allergies / Blood Type / Medical Note
                      </label>
                      <input
                        type="text"
                        value={medicalNotesDraft}
                        onChange={(e) => setMedicalNotesDraft(e.target.value)}
                        placeholder="e.g., O+ Blood Type, Penicillin allergy"
                        className="w-full rounded-lg border border-white/15 bg-[#09142B] px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSaveEmergencyNotes()}
                    className="rounded-lg bg-white/10 border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-white hover:border-[#38D9FF]"
                  >
                    Save Medical &amp; Policy Notes
                  </button>

                  <div className="border-t border-white/10 pt-3 space-y-2">
                    <p className="font-bold text-white">Add Personal ICE Contact</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newContactName}
                        onChange={(e) => setNewContactName(e.target.value)}
                        placeholder="Contact Name"
                        className="rounded-lg border border-white/15 bg-[#09142B] px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={newContactRelation}
                        onChange={(e) => setNewContactRelation(e.target.value)}
                        placeholder="Relation"
                        className="rounded-lg border border-white/15 bg-[#09142B] px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={newContactPhone}
                        onChange={(e) => setNewContactPhone(e.target.value)}
                        placeholder="+91 98..."
                        className="rounded-lg border border-white/15 bg-[#09142B] px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleAddEmergencyContact()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#38D9FF] px-3 py-1.5 text-[11px] font-bold text-[#050B18]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Emergency Contact
                    </button>

                    {selectedBundle.emergencyProfile.userContacts.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border border-white/10 bg-[#09142B] p-2.5 flex items-center justify-between"
                      >
                        <div>
                          <p className="font-bold text-white">
                            {c.name} <span className="text-[#94A3B8]">({c.relation})</span>
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-300">
                          <Phone className="h-3 w-3" /> {c.phone}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Essential Local Travel Phrases */}
              <div className="lg:col-span-5 rounded-2xl border border-white/12 bg-[#09142B]/90 p-5 space-y-3">
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <Languages className="h-5 w-5 text-[#ff98a2]" />
                  Essential Phrases ({selectedBundle.localPhrases.language})
                </h2>
                <div className="space-y-2.5">
                  {selectedBundle.localPhrases.phrases.map((p) => (
                    <div
                      key={p.phrase}
                      className="rounded-xl border border-white/10 bg-[#050B18] p-3 space-y-0.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{p.phrase}</span>
                        <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] text-[#38D9FF]">
                          {p.context}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[#ff98a2]">{p.pronunciation}</p>
                      <p className="text-[#CBD5E1]">{p.meaning}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* OFFLINE AI TRAVEL ASSISTANT */}
          {activeTab === 'assistant' && (
            <div className="rounded-2xl border border-white/12 bg-[#09142B]/90 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-[#38D9FF]" />
                    Offline Structured Trip Assistant
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Queries strictly your local IndexedDB trip archive — explicitly reports when
                    internet is needed.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'What is my next destination?',
                  'Where is my hotel?',
                  'What activities are planned tomorrow?',
                  'Show my saved hidden gems.',
                  'What is the address of my hotel?',
                  'What is my next activity?',
                  'Live weather right now',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleAskOfflineAssistant(q)}
                    className="rounded-full border border-white/15 bg-[#050B18] px-3 py-1 text-[11px] font-semibold text-[#E2E8F0] hover:border-[#38D9FF] hover:text-[#38D9FF]"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#050B18] p-4 space-y-3 max-h-[340px] overflow-y-auto">
                {assistantHistory.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs whitespace-pre-line ${
                        m.role === 'user'
                          ? 'bg-[#3478FF] text-white font-semibold'
                          : 'bg-[#0B1833] border border-white/10 text-[#F4F7FF]'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleAskOfflineAssistant()
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={assistantInput}
                  onChange={(e) => setAssistantInput(e.target.value)}
                  placeholder="Ask your offline trip assistant (e.g., Where is my hotel?)"
                  className="flex-1 rounded-xl border border-white/15 bg-[#050B18] px-3.5 py-2 text-xs text-white focus:border-[#38D9FF] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#38D9FF] px-4 py-2 text-xs font-bold text-[#050B18]"
                >
                  <Send className="h-3.5 w-3.5" /> Ask
                </button>
              </form>
            </div>
          )}

          {/* OFFLINE STORAGE MANAGER */}
          {activeTab === 'storage' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-white/12 bg-[#09142B]/90 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">
                      Offline Storage &amp; Sync Queue Manager
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      Deleting an offline package clears local IndexedDB storage only — your online
                      saved trips &amp; confirmed bookings remain intact.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void clearOfflineMaps()}
                    className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
                  >
                    Clear All Cached Map Tiles
                  </button>
                </div>

                {storageSummary && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-xl border border-white/10 bg-[#050B18] p-3">
                      <p className="text-[10px] text-[#94A3B8] uppercase">Trips Size</p>
                      <p className="font-bold text-white mt-0.5">
                        {formatBytes(storageSummary.tripsBytes)} ({storageSummary.tripCount})
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#050B18] p-3">
                      <p className="text-[10px] text-[#94A3B8] uppercase">Documents</p>
                      <p className="font-bold text-white mt-0.5">
                        {formatBytes(storageSummary.docsBytes)} ({storageSummary.docCount})
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#050B18] p-3">
                      <p className="text-[10px] text-[#94A3B8] uppercase">Cached OSM Tiles</p>
                      <p className="font-bold text-white mt-0.5">
                        {formatBytes(storageSummary.tilesBytes)} ({storageSummary.tileCount})
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#050B18] p-3">
                      <p className="text-[10px] text-[#94A3B8] uppercase">Browser Quota Used</p>
                      <p className="font-bold text-[#38D9FF] mt-0.5">
                        {formatBytes(storageSummary.usedBytes)}
                        {storageSummary.quotaBytes
                          ? ` / ${formatBytes(storageSummary.quotaBytes)}`
                          : ''}
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  {offlineTrips.map((b) => (
                    <div
                      key={b.tripId}
                      className="rounded-xl border border-white/10 bg-[#050B18] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">{b.title}</p>
                        <p className="text-[#94A3B8]">
                          {b.routeSummary} • Size: {formatBytes(b.byteSize)} • Synced:{' '}
                          {new Date(b.lastSyncedAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setDownloadModalOpen(true)}
                          className="rounded-lg border border-[#38D9FF]/40 bg-[#38D9FF]/10 px-3 py-1.5 font-semibold text-[#38D9FF]"
                        >
                          Update Offline Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => void clearOfflineMaps(b.tripId)}
                          className="rounded-lg border border-white/15 px-3 py-1.5 font-medium text-[#E2E8F0]"
                        >
                          Clear Map Tiles
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeOfflineTrip(b.tripId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/10 px-3 py-1.5 font-semibold text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove Offline Data
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {syncQueue.length > 0 && (
                  <div className="rounded-xl border border-white/10 bg-[#050B18] p-4 space-y-2 text-xs">
                    <p className="font-bold text-[#ff98a2]">
                      Pending Offline Sync Mutations ({pendingSyncCount})
                    </p>
                    {syncQueue.map((m) => (
                      <div key={m.id} className="flex items-center justify-between text-[#CBD5E1]">
                        <span>{m.detail}</span>
                        <span className="font-mono text-[10px] text-amber-300 uppercase">
                          {m.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      <OfflineDownloadModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
      />
    </div>
  )
}
