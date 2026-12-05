export type MapProviderId = 'openstreetmap' | 'mapbox' | 'google'

export interface MapProviderConfig {
  provider: MapProviderId
  label: string
  tileUrl: string
  attribution: string
  mapboxToken?: string
}

const rawProvider = (import.meta.env.VITE_MAP_PROVIDER as string | undefined)?.toLowerCase()
const ACTIVE_PROVIDER: MapProviderId =
  rawProvider === 'mapbox' || rawProvider === 'google' ? rawProvider : 'openstreetmap'

export function getMapProviderConfig(): MapProviderConfig {
  const mapboxToken = import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN as string | undefined

  if (ACTIVE_PROVIDER === 'mapbox' && mapboxToken) {
    return {
      provider: 'mapbox',
      label: 'Mapbox Dark Navigation',
      tileUrl: `https://api.mapbox.com/styles/v1/mapbox/navigation-night-v1/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`,
      attribution: '© Mapbox © OpenStreetMap',
      mapboxToken,
    }
  }

  if (ACTIVE_PROVIDER === 'google') {
    return {
      provider: 'google',
      label: 'Google-Compatible Tile Bridge',
      tileUrl: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      attribution: '© CARTO © OpenStreetMap',
    }
  }

  return {
    provider: 'openstreetmap',
    label: 'OpenStreetMap',
    tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
  }
}

export function buildExternalNavUrl(lat: number, lng: number, label?: string): string {
  const q = label ? `${lat},${lng} (${encodeURIComponent(label)})` : `${lat},${lng}`
  return `https://www.google.com/maps/search/?api=1&query=${q}`
}
