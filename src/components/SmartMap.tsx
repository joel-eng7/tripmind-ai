import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import {
  Compass,
  ExternalLink,
  Hotel as HotelIcon,
  Layers,
  List,
  Map as MapIcon,
  Navigation,
  ShieldAlert,
  Utensils,
} from 'lucide-react'
import { buildExternalNavUrl, getMapProviderConfig } from '../services/config'
import type {
  EssentialService,
  Hotel,
  ItineraryItem,
  Restaurant,
} from '../types/trip'

export interface MapMarkerDetail {
  id: string
  title: string
  subtitle: string
  kind: 'itinerary' | 'hotel' | 'restaurant' | 'essential' | 'emergency'
  lat: number
  lng: number
  address: string
  hours?: string
  note?: string
  orderNumber?: number
}

interface SmartMapProps {
  center: { lat: number; lng: number }
  items?: ItineraryItem[]
  selectedHotel?: Hotel
  hotels?: Hotel[]
  restaurants?: Restaurant[]
  essentials?: EssentialService[]
  focusedItemId?: string | null
  heightClass?: string
  defaultShowEssentials?: boolean
  defaultShowRestaurants?: boolean
  defaultShowHotels?: boolean
}

function makeBadgeIcon(
  label: string,
  bgColor: string,
  borderColor: string,
  size = 28,
): L.DivIcon {
  return L.divIcon({
    className: 'tripmind-custom-marker',
    html: `<div style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${bgColor};
      border:2px solid ${borderColor};
      color:#FFFFFF;
      font-weight:700;
      font-size:11px;
      display:flex;
      align-items:center;
      justify-content:center;
      box-shadow:0 4px 12px rgba(32,37,34,0.28);
    ">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

export function SmartMap({
  center,
  items = [],
  selectedHotel,
  hotels = [],
  restaurants = [],
  essentials = [],
  focusedItemId,
  heightClass = 'h-[460px]',
  defaultShowEssentials = false,
  defaultShowRestaurants = false,
  defaultShowHotels = true,
}: SmartMapProps) {
  const mapElRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const layerGroupRef = useRef<L.LayerGroup | null>(null)

  const [showHotels, setShowHotels] = useState(defaultShowHotels)
  const [showRestaurants, setShowRestaurants] = useState(defaultShowRestaurants)
  const [showEssentials, setShowEssentials] = useState(defaultShowEssentials)
  const [listMode, setListMode] = useState(false)
  const [tileError, setTileError] = useState(false)
  const [selectedMarker, setSelectedMarker] = useState<MapMarkerDetail | null>(null)

  const providerConfig = useMemo(() => getMapProviderConfig(), [])

  const allMarkers = useMemo<MapMarkerDetail[]>(() => {
    const list: MapMarkerDetail[] = []
    items.forEach((item, idx) => {
      list.push({
        id: item.id,
        title: item.title,
        subtitle: `${item.startTime} • ${item.category}`,
        kind: 'itinerary',
        lat: item.latitude,
        lng: item.longitude,
        address: item.address,
        hours: item.openingStatus,
        note: item.aiReason,
        orderNumber: idx + 1,
      })
    })
    if (showHotels) {
      const hotelList = selectedHotel
        ? [selectedHotel, ...hotels.filter((h) => h.id !== selectedHotel.id)]
        : hotels
      hotelList.forEach((h) => {
        const isBase = selectedHotel?.id === h.id
        list.push({
          id: `hotel-${h.id}`,
          title: isBase ? `${h.name} (Your Stay)` : h.name,
          subtitle: `${h.category} • ${h.neighborhood}`,
          kind: 'hotel',
          lat: h.latitude,
          lng: h.longitude,
          address: h.address,
          hours: h.openingHours,
          note: `Demo rate: ~$${h.pricePerNightUsd}/night`,
        })
      })
    }
    if (showRestaurants) {
      restaurants.forEach((r) => {
        list.push({
          id: `rest-${r.id}`,
          title: r.name,
          subtitle: `${r.cuisine} • ${r.neighborhood}`,
          kind: 'restaurant',
          lat: r.latitude,
          lng: r.longitude,
          address: r.address,
          hours: r.openingHours,
          note: r.signatureDish,
        })
      })
    }
    if (showEssentials) {
      essentials.forEach((e) => {
        list.push({
          id: `ess-${e.id}`,
          title: e.name,
          subtitle: `${e.category.toUpperCase()}${e.isEmergency ? ' • EMERGENCY' : ''}`,
          kind: e.isEmergency ? 'emergency' : 'essential',
          lat: e.latitude,
          lng: e.longitude,
          address: e.address,
          hours: e.openingHours,
          note: e.phone ? `Phone: ${e.phone} — ${e.notes}` : e.notes,
        })
      })
    }
    return list
  }, [items, selectedHotel, hotels, restaurants, essentials, showHotels, showRestaurants, showEssentials])

  useEffect(() => {
    if (listMode || !mapElRef.current) return
    if (mapInstanceRef.current) return

    const map = L.map(mapElRef.current, {
      center: [center.lat, center.lng],
      zoom: 13,
      zoomControl: true,
    })

    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    })
    tiles.on('tileerror', () => {
      setTileError(true)
    })
    tiles.addTo(map)

    const layerGroup = L.layerGroup().addTo(map)
    mapInstanceRef.current = map
    layerGroupRef.current = layerGroup

    return () => {
      map.remove()
      mapInstanceRef.current = null
      layerGroupRef.current = null
    }
  }, [listMode, center.lat, center.lng])

  useEffect(() => {
    const map = mapInstanceRef.current
    const layerGroup = layerGroupRef.current
    if (!map || !layerGroup || listMode) return

    layerGroup.clearLayers()
    const boundsCoords: Array<[number, number]> = []

    if (items.length > 0) {
      const routePoints: Array<[number, number]> = []
      if (selectedHotel) {
        routePoints.push([selectedHotel.latitude, selectedHotel.longitude])
      }
      items.forEach((i) => routePoints.push([i.latitude, i.longitude]))

      if (routePoints.length > 1) {
        L.polyline(routePoints, {
          color: '#38D9FF',
          weight: 3,
          opacity: 0.85,
          dashArray: '6, 6',
        }).addTo(layerGroup)
      }
    }

    allMarkers.forEach((m) => {
      boundsCoords.push([m.lat, m.lng])
      let icon: L.DivIcon
      if (m.kind === 'itinerary') {
        icon = makeBadgeIcon(String(m.orderNumber ?? '•'), '#0E7490', '#38D9FF', 28)
      } else if (m.kind === 'hotel') {
        const isBase = m.title.includes('(Your Stay)')
        icon = makeBadgeIcon('H', isBase ? '#6D28D9' : '#334155', '#C4B5FD', isBase ? 30 : 25)
      } else if (m.kind === 'restaurant') {
        icon = makeBadgeIcon('R', '#B45309', '#FDE68A', 24)
      } else if (m.kind === 'emergency') {
        icon = makeBadgeIcon('!', '#B91C1C', '#FCA5A5', 26)
      } else {
        icon = makeBadgeIcon('+', '#047857', '#6EE7B7', 24)
      }

      const marker = L.marker([m.lat, m.lng], { icon })
      marker.on('click', () => {
        setSelectedMarker(m)
      })
      marker.bindTooltip(m.title, { direction: 'top', offset: [0, -12] })
      marker.addTo(layerGroup)
    })

    if (focusedItemId) {
      const target = allMarkers.find((m) => m.id === focusedItemId)
      if (target) {
        map.setView([target.lat, target.lng], 15, { animate: true })
        queueMicrotask(() => setSelectedMarker(target))
        return
      }
    }

    if (boundsCoords.length > 1) {
      map.fitBounds(L.latLngBounds(boundsCoords), { padding: [36, 36], maxZoom: 15 })
    } else if (boundsCoords.length === 1) {
      map.setView(boundsCoords[0], 14)
    } else {
      map.setView([center.lat, center.lng], 13)
    }
  }, [allMarkers, items, selectedHotel, focusedItemId, listMode, center.lat, center.lng])

  return (
    <div className="rounded-2xl bg-[#09142B]/90 border border-white/12 shadow-2xl overflow-hidden flex flex-col">
      {/* Header & Layer Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 bg-[#060F22]">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[#38D9FF]" />
          <span className="text-xs font-bold uppercase tracking-wider text-white">
            Interactive Map
          </span>
          <span className="rounded-full bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] text-[#94A3B8]">
            {providerConfig.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowHotels((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition border ${
              showHotels
                ? 'bg-[#9270FF]/25 text-[#D8CCFF] border-[#9270FF]'
                : 'bg-white/5 text-[#94A3B8] border-white/10 hover:text-white'
            }`}
          >
            <HotelIcon className="h-3 w-3" /> Stays
          </button>
          <button
            type="button"
            onClick={() => setShowRestaurants((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition border ${
              showRestaurants
                ? 'bg-amber-500/25 text-amber-200 border-amber-400'
                : 'bg-white/5 text-[#94A3B8] border-white/10 hover:text-white'
            }`}
          >
            <Utensils className="h-3 w-3" /> Food
          </button>
          <button
            type="button"
            onClick={() => setShowEssentials((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition border ${
              showEssentials
                ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400'
                : 'bg-white/5 text-[#94A3B8] border-white/10 hover:text-white'
            }`}
          >
            <ShieldAlert className="h-3 w-3" /> Essentials
          </button>
          <button
            type="button"
            onClick={() => setListMode((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/15 px-2.5 py-1 text-[11px] font-medium text-[#E2E8F0] hover:border-[#38D9FF]"
            title="Switch between map and accessible list view"
          >
            {listMode ? <MapIcon className="h-3 w-3" /> : <List className="h-3 w-3" />}
            {listMode ? 'Map' : 'List'}
          </button>
        </div>
      </div>

      {tileError && !listMode && (
        <div className="flex items-center justify-between bg-amber-950/50 border-b border-amber-400/25 px-4 py-2 text-xs text-amber-200">
          <span>Map tiles are limited offline. Coordinates and routes remain interactive.</span>
          <button
            type="button"
            onClick={() => setListMode(true)}
            className="underline font-semibold"
          >
            Open List View
          </button>
        </div>
      )}

      {listMode ? (
        <div className={`${heightClass} overflow-y-auto p-4 space-y-2.5 bg-[#050B18]`}>
          <div className="flex items-center gap-2 text-xs text-[#94A3B8] mb-2">
            <Layers className="h-3.5 w-3.5 text-[#38D9FF]" />
            Showing {allMarkers.length} mapped locations with GPS coordinates
          </div>
          {allMarkers.map((m) => (
            <div
              key={m.id}
              onClick={() => setSelectedMarker(m)}
              className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#0B162E] p-3 cursor-pointer hover:border-[#38D9FF]"
            >
              <div>
                <p className="text-sm font-semibold text-white">
                  {m.orderNumber ? `${m.orderNumber}. ` : ''}
                  {m.title}
                </p>
                <p className="text-xs text-[#38D9FF]">{m.subtitle}</p>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">{m.address}</p>
              </div>
              <a
                href={buildExternalNavUrl(m.lat, m.lng, m.title)}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#38D9FF] px-2.5 py-1.5 text-xs font-semibold text-[#050B18]"
              >
                <Navigation className="h-3 w-3" /> Go
              </a>
            </div>
          ))}
        </div>
      ) : (
        <div className={`relative w-full ${heightClass}`}>
          <div ref={mapElRef} className="h-full w-full z-0" />
        </div>
      )}

      {selectedMarker && (
        <div className="border-t border-white/10 bg-[#060F22] p-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-white truncate">{selectedMarker.title}</h4>
            <p className="text-xs text-[#38D9FF] font-medium mt-0.5">{selectedMarker.subtitle}</p>
            <p className="text-xs text-[#94A3B8] mt-0.5 truncate">{selectedMarker.address}</p>
            {selectedMarker.hours && (
              <p className="text-[11px] text-emerald-300 mt-1">Hours: {selectedMarker.hours}</p>
            )}
            {selectedMarker.note && (
              <p className="text-[11px] text-[#CBD5E1] mt-1 line-clamp-2">{selectedMarker.note}</p>
            )}
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <a
              href={buildExternalNavUrl(
                selectedMarker.lat,
                selectedMarker.lng,
                selectedMarker.title,
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#38D9FF] px-3 py-1.5 text-xs font-semibold text-[#050B18] hover:brightness-110 transition"
            >
              Navigate <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={() => setSelectedMarker(null)}
              className="text-[11px] text-[#94A3B8] hover:text-white"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
