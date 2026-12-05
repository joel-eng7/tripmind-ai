import * as THREE from 'three'

export interface CountryGeoFeature {
  type: 'Feature'
  properties: {
    name: string
    iso: string
  }
  geometry: {
    type: 'Polygon' | 'MultiPolygon'
    coordinates: number[][][] | number[][][][]
  }
  centroid: { lat: number; lng: number }
  rings: number[][][]
}

let cachedFeatures: CountryGeoFeature[] | null = null
let pendingLoad: Promise<CountryGeoFeature[]> | null = null

function computeRingCentroid(ring: number[][]): { lat: number; lng: number; area: number } {
  if (!ring || ring.length === 0) return { lat: 0, lng: 0, area: 0 }
  let minLng = Infinity
  let maxLng = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  let sumLng = 0
  let sumLat = 0
  for (const pt of ring) {
    const [lng, lat] = pt
    sumLng += lng
    sumLat += lat
    if (lng < minLng) minLng = lng
    if (lng > maxLng) maxLng = lng
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  }
  const area = Math.abs((maxLng - minLng) * (maxLat - minLat))
  return {
    lng: sumLng / ring.length,
    lat: sumLat / ring.length,
    area,
  }
}

function normalizeRings(feature: {
  geometry?: { type: string; coordinates: unknown }
}): number[][][] {
  if (!feature.geometry) return []
  if (feature.geometry.type === 'Polygon') {
    const coords = feature.geometry.coordinates as number[][][]
    return coords[0] ? [coords[0]] : []
  }
  if (feature.geometry.type === 'MultiPolygon') {
    const polys = feature.geometry.coordinates as number[][][][]
    return polys.map((p) => p[0]).filter((r) => Array.isArray(r) && r.length > 2)
  }
  return []
}

export async function loadWorldCountriesGeo(): Promise<CountryGeoFeature[]> {
  if (cachedFeatures) return cachedFeatures
  if (pendingLoad) return pendingLoad

  pendingLoad = fetch('/data/world-countries.geojson')
    .then((res) => {
      if (!res.ok) throw new Error('GeoJSON fetch failed')
      return res.json() as Promise<{
        features: Array<{
          type: 'Feature'
          properties: { name: string; iso: string }
          geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] }
        }>
      }>
    })
    .then((collection) => {
      const processed: CountryGeoFeature[] = collection.features.map((f) => {
        const rings = normalizeRings(f)
        let bestCentroid = { lat: 20, lng: 0, area: -1 }
        for (const r of rings) {
          const c = computeRingCentroid(r)
          if (c.area > bestCentroid.area) bestCentroid = c
        }
        return {
          ...f,
          rings,
          centroid: { lat: bestCentroid.lat, lng: bestCentroid.lng },
        }
      })
      cachedFeatures = processed
      return processed
    })
    .catch(() => {
      pendingLoad = null
      return []
    })

  return pendingLoad
}

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

export function findCountryAtLatLng(
  lat: number,
  lng: number,
  features: CountryGeoFeature[],
): CountryGeoFeature | null {
  for (const f of features) {
    for (const ring of f.rings) {
      if (pointInRing(lng, lat, ring)) {
        return f
      }
    }
  }
  return null
}

/**
 * Inverse of latLngToGlobeVector3: maps a local 3D point on the Earth sphere
 * back into geographic latitude/longitude coordinates.
 */
export function globeVector3ToLatLng(point: THREE.Vector3): { lat: number; lng: number } {
  const n = point.clone().normalize()
  const lat = 90 - Math.acos(THREE.MathUtils.clamp(n.y, -1, 1)) * (180 / Math.PI)
  const phi = Math.atan2(n.z, -n.x)
  let lng = phi * (180 / Math.PI) - 180
  while (lng < -180) lng += 360
  while (lng > 180) lng -= 360
  return { lat, lng }
}
