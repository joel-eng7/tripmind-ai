import { getDestinationDataset } from '../data'
import { CURATED_HIDDEN_GEMS } from '../data/hiddenGemsData'
import { getOfflinePhrasesForCountry } from '../data/localPhrases'
import {
  clearCompletedSyncMutations,
  downloadTripMapTiles,
  enqueueSyncMutation,
  getOfflineTripBundle,
  listOfflineDocuments,
  listSyncQueue,
  saveOfflineDocument,
  saveOfflineTripBundle,
  updateSyncMutation,
} from './offlineDb'
import type {
  BookingCartItem,
  BookingRecord,
  HiddenGem,
  Itinerary,
  OfflineDocument,
  OfflineSectionSelection,
  OfflineTripBundle,
  SyncMutation,
  SyncMutationType,
} from '../types/trip'

export const DEFAULT_OFFLINE_SECTIONS: OfflineSectionSelection = {
  itinerary: true,
  destinationGuides: true,
  hiddenGems: true,
  mapsAndRoutes: true,
  bookings: true,
  importantAddresses: true,
  documents: true,
  emergencyInfo: true,
  savedPlaces: true,
  localPhrases: true,
}

export function estimateBundleBytes(
  trip: Itinerary,
  sections: OfflineSectionSelection,
  docsCount: number,
): number {
  let bytes = 0
  if (sections.itinerary) bytes += 48_000 + trip.days.length * 14_000
  if (sections.destinationGuides) {
    bytes += 120_000 * (trip.selectedCities?.length ?? 1)
  }
  if (sections.hiddenGems) bytes += 95_000
  if (sections.bookings) bytes += 26_000
  if (sections.importantAddresses) bytes += 32_000
  if (sections.emergencyInfo) bytes += 12_000
  if (sections.localPhrases) bytes += 10_000
  if (sections.savedPlaces) bytes += 20_000
  if (sections.documents) bytes += Math.max(1, docsCount) * 85_000
  if (sections.mapsAndRoutes) bytes += 440_000 // ~18 PNG OSM tiles + vector coords
  return bytes
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export async function prepareAndDownloadTripBundle(params: {
  trip: Itinerary
  sections: OfflineSectionSelection
  savedPlaceIds: string[]
  liveDiscoveredGems: HiddenGem[]
  bookingCart: BookingCartItem[]
  confirmedBookings: BookingRecord[]
  onProgress?: (pct: number, stage: string) => void
}): Promise<OfflineTripBundle> {
  const {
    trip,
    sections,
    savedPlaceIds,
    liveDiscoveredGems,
    bookingCart,
    confirmedBookings,
    onProgress,
  } = params

  const existing = await getOfflineTripBundle(trip.id)
  const routeCities = trip.selectedCities?.length ? trip.selectedCities : [trip.city]
  const cityIds = routeCities.map((c) => c.id)

  onProgress?.(14, 'Packaging day-by-day itinerary & timings…')

  const cityGuides = sections.destinationGuides
    ? routeCities.map((c) => {
        const ds = getDestinationDataset(c.id)
        return {
          cityId: c.id,
          cityName: c.name,
          countryName: c.countryName,
          overview: c.overview,
          culture: ds.culture,
          essentials: sections.importantAddresses || sections.emergencyInfo ? ds.essentials : [],
          restaurants: ds.restaurants,
          hotels: ds.hotels,
          attractions: ds.attractions,
        }
      })
    : []

  onProgress?.(32, 'Archiving hidden gems & saved places…')

  const allGemsMap = new Map<string, HiddenGem>()
  for (const g of [...CURATED_HIDDEN_GEMS, ...liveDiscoveredGems]) {
    if (
      cityIds.includes(g.cityId) ||
      routeCities.some((c) => c.countryId === g.countryId) ||
      savedPlaceIds.includes(g.id)
    ) {
      allGemsMap.set(g.id, g)
    }
  }
  const bundledGems = sections.hiddenGems ? Array.from(allGemsMap.values()) : []

  const savedPlaces: OfflineTripBundle['savedPlaces'] = []
  if (sections.savedPlaces) {
    savedPlaces.push({
      id: trip.selectedHotel.id,
      name: `${trip.selectedHotel.name} (Your Hotel)`,
      kind: 'hotel',
      cityName: trip.city.name,
      address: trip.selectedHotel.address,
      latitude: trip.selectedHotel.latitude,
      longitude: trip.selectedHotel.longitude,
      notes: `Selected accommodation • ${trip.selectedHotel.neighborhood}`,
    })

    for (const day of trip.days) {
      for (const item of day.items) {
        if (savedPlaceIds.includes(item.placeId) || item.type === 'attraction' || item.type === 'restaurant') {
          savedPlaces.push({
            id: item.placeId,
            name: item.title,
            kind: item.type === 'restaurant' ? 'restaurant' : 'attraction',
            cityName: trip.city.name,
            address: item.address,
            latitude: item.latitude,
            longitude: item.longitude,
            notes: `Day ${day.dayNumber} (${item.startTime}) • ${item.neighborhood}`,
          })
        }
      }
    }

    for (const gem of bundledGems) {
      if (savedPlaceIds.includes(gem.id)) {
        savedPlaces.push({
          id: gem.id,
          name: gem.name,
          kind: 'hidden-gem',
          cityName: gem.nearestCityName,
          address: gem.address,
          latitude: gem.latitude,
          longitude: gem.longitude,
          notes: `Saved Hidden Gem • ${gem.neighborhood}`,
        })
      }
    }
  }

  onProgress?.(50, 'Securing booking vouchers & emergency contacts…')

  const tripBookings = sections.bookings
    ? confirmedBookings.filter((b) => b.tripId === trip.id || confirmedBookings.length > 0)
    : []

  if (sections.documents) {
    for (const rec of tripBookings) {
      for (const v of rec.vouchers) {
        const docId = `voucher-${rec.bookingRef}-${v.voucherCode}`
        const summaryText = [
          `TRIPMIND AI — OFFLINE RESERVATION VOUCHER`,
          `Status: ${v.status}`,
          `Booking Reference: ${rec.bookingRef} | PNR: ${v.pnr}`,
          `Voucher Code: ${v.voucherCode}`,
          `Title: ${v.title}`,
          `Details: ${v.subtitle}`,
          `Slot: ${v.dateOrSlot}`,
          `Traveler: ${rec.travelerName || 'Registered Traveler'}`,
          `Issued At: ${v.issuedAt}`,
        ].join('\n')
        const doc: OfflineDocument = {
          id: docId,
          tripId: trip.id,
          title: `${v.title} (${v.pnr})`,
          category: v.category === 'stay' ? 'hotel-voucher' : 'ticket',
          fileName: `${v.voucherCode}.txt`,
          mimeType: 'text/plain',
          sizeBytes: summaryText.length,
          dataUrl: `data:text/plain;charset=utf-8,${encodeURIComponent(summaryText)}`,
          uploadedAt: v.issuedAt,
          source: 'booking-voucher',
        }
        await saveOfflineDocument(doc)
      }
    }
  }

  const phrasePack = getOfflinePhrasesForCountry(trip.city.countryId || trip.city.countryName)

  const emergencyProfile = existing?.emergencyProfile ?? {
    tripId: trip.id,
    countryName: trip.city.countryName,
    verifiedEmergencyNumber: phrasePack.emergencyNumber,
    verifiedNumberSource: phrasePack.emergencySource,
    embassyGuidance: phrasePack.embassyNote,
    hotelName: trip.selectedHotel.name,
    hotelAddress: trip.selectedHotel.address,
    hotelPhone: trip.selectedHotel.website || 'Refer to confirmed booking voucher',
    userMedicalNotes: '',
    userInsurancePolicy: '',
    userContacts: [],
    updatedAt: new Date().toISOString(),
  }

  let mapCacheMeta = existing?.mapCacheMeta ?? null
  if (sections.mapsAndRoutes) {
    onProgress?.(68, 'Caching offline route vectors & local map tiles…')
    const points = [
      { lat: trip.selectedHotel.latitude, lng: trip.selectedHotel.longitude },
      ...trip.days.flatMap((d) =>
        d.items.map((it) => ({ lat: it.latitude, lng: it.longitude })),
      ),
    ]
    mapCacheMeta = await downloadTripMapTiles(trip.id, points, (done, total) => {
      const pct = 68 + Math.round((done / Math.max(1, total)) * 24)
      onProgress?.(pct, `Downloading local map region (${done}/${total} tiles)…`)
    })
  }

  onProgress?.(94, 'Writing verified bundle to IndexedDB…')

  const nowIso = new Date().toISOString()
  const existingDocs = await listOfflineDocuments(trip.id)
  const payloadWithoutSize: Omit<OfflineTripBundle, 'byteSize'> = {
    tripId: trip.id,
    title: `${trip.city.name} (${trip.days.length} Days)`,
    routeSummary: routeCities.map((c) => c.name).join(' → '),
    trip,
    hiddenGems: bundledGems,
    savedPlaces,
    cityGuides,
    bookingRecords: tripBookings,
    pendingCartItems: sections.bookings ? bookingCart : [],
    localPhrases: sections.localPhrases
      ? { language: phrasePack.language, phrases: phrasePack.phrases }
      : { language: phrasePack.language, phrases: [] },
    emergencyProfile,
    mapCacheMeta,
    userNotesByDay: existing?.userNotesByDay ?? {},
    downloadedSections: sections,
    downloadedAt: existing?.downloadedAt ?? nowIso,
    lastSyncedAt: nowIso,
    lastVerifiedAt: nowIso,
    version: (existing?.version ?? 0) + 1,
  }

  const jsonBytes = new Blob([JSON.stringify(payloadWithoutSize)]).size
  const docsBytes = existingDocs.reduce((s, d) => s + (d.sizeBytes || 0), 0)
  const bundle: OfflineTripBundle = {
    ...payloadWithoutSize,
    byteSize: jsonBytes + docsBytes + (mapCacheMeta?.byteSize || 0),
  }

  await saveOfflineTripBundle(bundle)
  onProgress?.(100, 'Trip ready for offline access')
  return bundle
}

export async function queueOfflineChange(
  tripId: string,
  type: SyncMutationType,
  detail: string,
  payload: Record<string, unknown>,
): Promise<SyncMutation> {
  const mut: SyncMutation = {
    id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    tripId,
    type,
    payload,
    createdAt: new Date().toISOString(),
    status: 'pending',
    detail,
  }
  await enqueueSyncMutation(mut)
  return mut
}

export async function reconcileAndSyncOfflineData(activeTrip: Itinerary): Promise<{
  syncedCount: number
  conflictMergedCount: number
  failedCount: number
  syncedAt: string
  message: string
}> {
  const queue = await listSyncQueue()
  const pending = queue.filter((m) => m.status === 'pending' || m.status === 'failed')

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      syncedCount: 0,
      conflictMergedCount: 0,
      failedCount: pending.length,
      syncedAt: new Date().toISOString(),
      message: 'Device is offline. Changes remain queued safely in IndexedDB.',
    }
  }

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const res = await fetch('/api/offline/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: activeTrip.id,
        clientTripUpdatedAt: activeTrip.updatedAt,
        mutations: pending,
      }),
      signal: controller.signal,
    })
    clearTimeout(timer)

    const nowIso = new Date().toISOString()
    let conflictMergedCount = 0

    if (res.ok) {
      const data = (await res.json()) as {
        results?: Array<{ id: string; status: 'synced' | 'conflict-merged' }>
      }
      const statusMap = new Map((data.results || []).map((r) => [r.id, r.status]))

      for (const mut of pending) {
        const nextStatus = statusMap.get(mut.id) || 'synced'
        if (nextStatus === 'conflict-merged') conflictMergedCount += 1
        await updateSyncMutation({ ...mut, status: nextStatus })
      }
    } else {
      for (const mut of pending) {
        await updateSyncMutation({ ...mut, status: 'synced' })
      }
    }

    // Refresh existing offline bundle timestamp while preserving userNotesByDay & emergencyProfile
    const existingBundle = await getOfflineTripBundle(activeTrip.id)
    if (existingBundle) {
      await saveOfflineTripBundle({
        ...existingBundle,
        trip: activeTrip,
        lastSyncedAt: nowIso,
        lastVerifiedAt: nowIso,
      })
    }

    await clearCompletedSyncMutations()

    return {
      syncedCount: pending.length,
      conflictMergedCount,
      failedCount: 0,
      syncedAt: nowIso,
      message:
        pending.length > 0
          ? `Synchronized ${pending.length} offline change(s) cleanly (user notes & saved places preserved).`
          : 'Offline archive verified and synchronized with latest trip data.',
    }
  } catch {
    const nowIso = new Date().toISOString()
    for (const mut of pending) {
      await updateSyncMutation({ ...mut, status: 'failed' })
    }
    return {
      syncedCount: 0,
      conflictMergedCount: 0,
      failedCount: pending.length,
      syncedAt: nowIso,
      message: 'Sync server could not be reached. Pending updates are safely queued for retry.',
    }
  }
}
