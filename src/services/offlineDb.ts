import type {
  OfflineDocument,
  OfflineMapCacheMeta,
  OfflineTripBundle,
  SyncMutation,
} from '../types/trip'

const DB_NAME = 'tripmind_offline_db'
const DB_VERSION = 1

const STORES = {
  trips: 'offline_trips',
  docs: 'offline_documents',
  queue: 'sync_queue',
  tiles: 'offline_tiles',
} as const

export const MAP_TILE_CACHE_NAME = 'tripmind-map-tiles-v1'

interface StoredTileRecord {
  key: string // `${tripId}:${z}/${x}/${y}`
  tripId: string
  z: number
  x: number
  y: number
  blob: Blob
  storedAt: string
}

let dbPromise: Promise<IDBDatabase> | null = null

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined'
}

function openOfflineDb(): Promise<IDBDatabase> {
  if (!hasIndexedDb()) {
    return Promise.reject(new Error('IndexedDB unavailable'))
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORES.trips)) {
          db.createObjectStore(STORES.trips, { keyPath: 'tripId' })
        }
        if (!db.objectStoreNames.contains(STORES.docs)) {
          const docStore = db.createObjectStore(STORES.docs, { keyPath: 'id' })
          docStore.createIndex('tripId', 'tripId', { unique: false })
        }
        if (!db.objectStoreNames.contains(STORES.queue)) {
          db.createObjectStore(STORES.queue, { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains(STORES.tiles)) {
          const tileStore = db.createObjectStore(STORES.tiles, { keyPath: 'key' })
          tileStore.createIndex('tripId', 'tripId', { unique: false })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'))
    })
  }
  return dbPromise
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openOfflineDb()
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly')
      const req = tx.objectStore(storeName).getAll()
      req.onsuccess = () => resolve((req.result as T[]) || [])
      req.onerror = () => reject(req.error)
    })
  } catch {
    return []
  }
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openOfflineDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).put(value)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function idbDelete(storeName: string, key: IDBValidKey): Promise<void> {
  const db = await openOfflineDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// ---------- TRIPS ----------

export async function saveOfflineTripBundle(bundle: OfflineTripBundle): Promise<void> {
  try {
    await idbPut(STORES.trips, bundle)
  } catch {
    try {
      const list = await listOfflineTripBundles()
      const next = [bundle, ...list.filter((t) => t.tripId !== bundle.tripId)]
      localStorage.setItem('tripmind_offline_fallback_trips', JSON.stringify(next))
    } catch {
      // quota fallback ignored
    }
  }
}

export async function listOfflineTripBundles(): Promise<OfflineTripBundle[]> {
  const fromIdb = await idbGetAll<OfflineTripBundle>(STORES.trips)
  if (fromIdb.length > 0) {
    return fromIdb.sort((a, b) => b.downloadedAt.localeCompare(a.downloadedAt))
  }
  try {
    const raw = localStorage.getItem('tripmind_offline_fallback_trips')
    if (raw) return JSON.parse(raw) as OfflineTripBundle[]
  } catch {
    // ignore
  }
  return []
}

export async function getOfflineTripBundle(tripId: string): Promise<OfflineTripBundle | null> {
  const all = await listOfflineTripBundles()
  return all.find((t) => t.tripId === tripId) ?? null
}

export async function deleteOfflineTripBundle(tripId: string): Promise<void> {
  try {
    await idbDelete(STORES.trips, tripId)
    await clearTripMapTiles(tripId)
    const docs = await listOfflineDocuments(tripId)
    await Promise.all(docs.map((d) => idbDelete(STORES.docs, d.id)))
  } catch {
    // ignore
  }
  try {
    const raw = localStorage.getItem('tripmind_offline_fallback_trips')
    if (raw) {
      const parsed = JSON.parse(raw) as OfflineTripBundle[]
      localStorage.setItem(
        'tripmind_offline_fallback_trips',
        JSON.stringify(parsed.filter((t) => t.tripId !== tripId)),
      )
    }
  } catch {
    // ignore
  }
}

// ---------- DOCUMENTS ----------

export async function saveOfflineDocument(doc: OfflineDocument): Promise<void> {
  try {
    await idbPut(STORES.docs, doc)
  } catch {
    // ignore quota error
  }
}

export async function listOfflineDocuments(tripId?: string): Promise<OfflineDocument[]> {
  const docs = await idbGetAll<OfflineDocument>(STORES.docs)
  const filtered = tripId ? docs.filter((d) => d.tripId === tripId) : docs
  return filtered.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
}

export async function deleteOfflineDocument(docId: string): Promise<void> {
  try {
    await idbDelete(STORES.docs, docId)
  } catch {
    // ignore
  }
}

// ---------- SYNC QUEUE ----------

export async function enqueueSyncMutation(mutation: SyncMutation): Promise<void> {
  try {
    await idbPut(STORES.queue, mutation)
  } catch {
    // ignore
  }
}

export async function listSyncQueue(): Promise<SyncMutation[]> {
  const rows = await idbGetAll<SyncMutation>(STORES.queue)
  return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export async function updateSyncMutation(mutation: SyncMutation): Promise<void> {
  try {
    await idbPut(STORES.queue, mutation)
  } catch {
    // ignore
  }
}

export async function clearCompletedSyncMutations(): Promise<void> {
  const rows = await listSyncQueue()
  await Promise.all(
    rows
      .filter((r) => r.status === 'synced' || r.status === 'conflict-merged')
      .map((r) => idbDelete(STORES.queue, r.id).catch(() => {})),
  )
}

// ---------- POLICY-CAPPED OFFLINE MAP TILES ----------

function latLngToTile(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom)
  const x = Math.floor(((lng + 180) / 360) * n)
  const latRad = (lat * Math.PI) / 180
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  )
  return {
    x: Math.max(0, Math.min(n - 1, x)),
    y: Math.max(0, Math.min(n - 1, y)),
  }
}

/**
 * Downloads a tight, OSM-policy-respecting 3x3 raster tile radius at zooms 12 & 13
 * (~18 tiles total) into Cache Storage + IndexedDB, plus bounding box metadata.
 * Never performs bulk scraping of country-wide tile pyramids.
 */
export async function downloadTripMapTiles(
  tripId: string,
  points: Array<{ lat: number; lng: number }>,
  onProgress?: (done: number, total: number) => void,
): Promise<OfflineMapCacheMeta> {
  const fallbackPoint = points[0] || { lat: 41.9028, lng: 12.4964 }
  const lats = points.map((p) => p.lat)
  const lngs = points.map((p) => p.lng)
  const centerLat = lats.reduce((a, b) => a + b, fallbackPoint.lat) / Math.max(1, lats.length)
  const centerLng = lngs.reduce((a, b) => a + b, fallbackPoint.lng) / Math.max(1, lngs.length)

  const zoomLevels = [12, 13]
  const coordsToFetch: Array<{ z: number; x: number; y: number }> = []

  for (const z of zoomLevels) {
    const c = latLngToTile(centerLat, centerLng, z)
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        coordsToFetch.push({ z, x: c.x + dx, y: c.y + dy })
      }
    }
  }

  // Strict safety cap <= 24 tiles per download
  const capped = coordsToFetch.slice(0, 18)
  let cachedCount = 0
  let byteSize = 0
  const canCache = typeof caches !== 'undefined'
  const cache = canCache ? await caches.open(MAP_TILE_CACHE_NAME).catch(() => null) : null

  for (let i = 0; i < capped.length; i++) {
    const { z, x, y } = capped[i]
    const tileUrl = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 3500)
      const res = await fetch(tileUrl, { signal: controller.signal })
      clearTimeout(timer)
      if (res.ok) {
        const blob = await res.blob()
        byteSize += blob.size
        cachedCount += 1
        if (cache) {
          await cache.put(tileUrl, new Response(blob, { headers: { 'Content-Type': 'image/png' } }))
        }
        try {
          await idbPut<StoredTileRecord>(STORES.tiles, {
            key: `${tripId}:${z}/${x}/${y}`,
            tripId,
            z,
            x,
            y,
            blob,
            storedAt: new Date().toISOString(),
          })
        } catch {
          // ignore idb tile failure
        }
      }
    } catch {
      // continue smoothly if offline or tile host unreachable
    }
    onProgress?.(i + 1, capped.length)
  }

  return {
    tripId,
    centerLat,
    centerLng,
    cachedTileCount: cachedCount,
    zoomLevels,
    bounds: {
      south: Math.min(...(lats.length ? lats : [centerLat])) - 0.05,
      west: Math.min(...(lngs.length ? lngs : [centerLng])) - 0.05,
      north: Math.max(...(lats.length ? lats : [centerLat])) + 0.05,
      east: Math.max(...(lngs.length ? lngs : [centerLng])) + 0.05,
    },
    vectorStopsCount: points.length,
    tileProviderLabel:
      cachedCount > 0
        ? `OpenStreetMap Cached Region (${cachedCount} tiles, z12–z13) + Offline Vector Route`
        : 'Offline Coordinate & Vector Route Map (No raster tiles downloaded)',
    cachedAt: new Date().toISOString(),
    byteSize,
  }
}

export async function getCachedTileBlobUrl(
  tripId: string,
  z: number,
  x: number,
  y: number,
): Promise<string | null> {
  try {
    const db = await openOfflineDb()
    const record = await new Promise<StoredTileRecord | undefined>((resolve) => {
      const tx = db.transaction(STORES.tiles, 'readonly')
      const req = tx.objectStore(STORES.tiles).get(`${tripId}:${z}/${x}/${y}`)
      req.onsuccess = () => resolve(req.result as StoredTileRecord | undefined)
      req.onerror = () => resolve(undefined)
    })
    if (record?.blob) {
      return URL.createObjectURL(record.blob)
    }
  } catch {
    // ignore
  }
  return null
}

export async function clearTripMapTiles(tripId?: string): Promise<void> {
  try {
    const tiles = await idbGetAll<StoredTileRecord>(STORES.tiles)
    const targets = tripId ? tiles.filter((t) => t.tripId === tripId) : tiles
    await Promise.all(targets.map((t) => idbDelete(STORES.tiles, t.key)))
    if (!tripId && typeof caches !== 'undefined') {
      await caches.delete(MAP_TILE_CACHE_NAME)
    }
  } catch {
    // ignore
  }
}

export async function getOfflineStorageSummary(): Promise<{
  supported: boolean
  usedBytes: number
  quotaBytes: number | null
  tripsBytes: number
  docsBytes: number
  tilesBytes: number
  tripCount: number
  docCount: number
  tileCount: number
}> {
  const trips = await listOfflineTripBundles()
  const docs = await listOfflineDocuments()
  const tiles = await idbGetAll<StoredTileRecord>(STORES.tiles)

  const tripsBytes = trips.reduce((s, t) => s + (t.byteSize || 0), 0)
  const docsBytes = docs.reduce((s, d) => s + (d.sizeBytes || 0), 0)
  const tilesBytes = tiles.reduce((s, t) => s + (t.blob?.size || 0), 0)

  let quotaBytes: number | null = null
  let browserUsage = 0
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate()
      quotaBytes = typeof est.quota === 'number' ? est.quota : null
      browserUsage = typeof est.usage === 'number' ? est.usage : 0
    } catch {
      // ignore
    }
  }

  return {
    supported: hasIndexedDb(),
    usedBytes: Math.max(browserUsage, tripsBytes + docsBytes + tilesBytes),
    quotaBytes,
    tripsBytes,
    docsBytes,
    tilesBytes,
    tripCount: trips.length,
    docCount: docs.length,
    tileCount: tiles.length,
  }
}
