import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { AlertTriangle, Compass, Layers, Map as MapIcon, MapPin, Navigation } from 'lucide-react'
import { haversineDistanceKm } from '../engine/geo'
import type { OfflineTripBundle } from '../types/trip'

interface OfflineRouteMapProps {
  bundle: OfflineTripBundle
  effectiveOfflineMode: boolean
}

interface VectorNode {
  id: string
  label: string
  sublabel: string
  kind: 'hotel' | 'stop' | 'gem'
  lat: number
  lng: number
  address: string
  order?: number
}

export function OfflineRouteMap({ bundle, effectiveOfflineMode }: OfflineRouteMapProps) {
  const cachedTileCount = bundle.mapCacheMeta?.cachedTileCount ?? 0
  const [viewMode, setViewMode] = useState<'vector' | 'cached-tiles'>(
    cachedTileCount > 0 ? 'vector' : 'vector',
  )
  const [selectedNode, setSelectedNode] = useState<VectorNode | null>(null)
  const leafletElRef = useRef<HTMLDivElement | null>(null)
  const leafletMapRef = useRef<L.Map | null>(null)

  const nodes = useMemo<VectorNode[]>(() => {
    const list: VectorNode[] = [
      {
        id: bundle.trip.selectedHotel.id,
        label: `${bundle.trip.selectedHotel.name} (Hotel Base)`,
        sublabel: bundle.trip.selectedHotel.neighborhood,
        kind: 'hotel',
        lat: bundle.trip.selectedHotel.latitude,
        lng: bundle.trip.selectedHotel.longitude,
        address: bundle.trip.selectedHotel.address,
      },
    ]

    let seq = 1
    bundle.trip.days.forEach((d) => {
      d.items.forEach((it) => {
        list.push({
          id: it.id,
          label: it.title,
          sublabel: `Day ${d.dayNumber} • ${it.startTime}`,
          kind: 'stop',
          lat: it.latitude,
          lng: it.longitude,
          address: it.address,
          order: seq++,
        })
      })
    })

    bundle.savedPlaces
      .filter((p) => p.kind === 'hidden-gem')
      .forEach((gem) => {
        list.push({
          id: gem.id,
          label: gem.name,
          sublabel: `Saved Hidden Gem • ${gem.cityName}`,
          kind: 'gem',
          lat: gem.latitude,
          lng: gem.longitude,
          address: gem.address,
        })
      })

    return list
  }, [bundle])

  // Render Leaflet cached-tiles layer only when user opens 'cached-tiles'
  useEffect(() => {
    if (viewMode !== 'cached-tiles' || !leafletElRef.current) return
    if (leafletMapRef.current) return

    const centerLat = bundle.mapCacheMeta?.centerLat ?? bundle.trip.city.latitude
    const centerLng = bundle.mapCacheMeta?.centerLng ?? bundle.trip.city.longitude

    const map = L.map(leafletElRef.current, {
      center: [centerLat, centerLng],
      zoom: 13,
      minZoom: 12,
      maxZoom: 13, // Restrict zoom strictly to downloaded offline tile zooms
      zoomControl: true,
    })

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap (Cached Offline Region)',
      minZoom: 12,
      maxZoom: 13,
    }).addTo(map)

    const pts: Array<[number, number]> = []
    nodes.forEach((n) => {
      pts.push([n.lat, n.lng])
      const bg = n.kind === 'hotel' ? '#6D28D9' : n.kind === 'gem' ? '#DB2777' : '#0E7490'
      const icon = L.divIcon({
        className: 'offline-pin',
        html: `<div style="width:24px;height:24px;border-radius:999px;background:${bg};border:2px solid #fff;color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center">${
          n.kind === 'hotel' ? 'H' : n.kind === 'gem' ? '★' : n.order
        }</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      })
      const m = L.marker([n.lat, n.lng], { icon }).addTo(map)
      m.on('click', () => setSelectedNode(n))
    })

    if (pts.length > 1) {
      L.polyline(pts, { color: '#38D9FF', weight: 3, dashArray: '6,6' }).addTo(map)
    }

    leafletMapRef.current = map
    return () => {
      map.remove()
      leafletMapRef.current = null
    }
  }, [viewMode, bundle, nodes])

  // Compute bounding projection for genuine 100%-offline Vector Coordinate SVG map
  const projection = useMemo(() => {
    const lats = nodes.map((n) => n.lat)
    const lngs = nodes.map((n) => n.lng)
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    const minLng = Math.min(...lngs)
    const maxLng = Math.max(...lngs)
    const padLat = Math.max(0.015, (maxLat - minLat) * 0.18)
    const padLng = Math.max(0.015, (maxLng - minLng) * 0.18)
    const loLat = minLat - padLat
    const hiLat = maxLat + padLat
    const loLng = minLng - padLng
    const hiLng = maxLng + padLng

    return nodes.map((n) => {
      const x = ((n.lng - loLng) / Math.max(0.0001, hiLng - loLng)) * 720 + 40
      const y = (1 - (n.lat - loLat) / Math.max(0.0001, hiLat - loLat)) * 320 + 30
      return { node: n, x, y }
    })
  }, [nodes])

  const hotelNode = nodes[0]

  return (
    <div className="space-y-3">
      {/* Map Mode & Honesty Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-950/25 px-4 py-2.5 text-xs">
        <div className="flex items-start gap-2 text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <div>
            <p className="font-semibold">
              {cachedTileCount > 0
                ? `${bundle.mapCacheMeta?.tileProviderLabel}`
                : 'Offline Coordinate & Vector Route Map Active (0 external raster tiles cached)'}
            </p>
            <p className="text-[11px] text-amber-200/80">
              Live turn-by-turn street navigation and uncached map tiles outside downloaded z12–z13
              bounds require an internet connection.
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-white/15 bg-[#050B18] p-1 gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('vector')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              viewMode === 'vector'
                ? 'bg-[#38D9FF] text-[#050B18]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" /> Offline Vector Route
          </button>
          <button
            type="button"
            disabled={cachedTileCount === 0 && effectiveOfflineMode}
            onClick={() => setViewMode('cached-tiles')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-40 ${
              viewMode === 'cached-tiles'
                ? 'bg-[#38D9FF] text-[#050B18]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
            title={
              cachedTileCount === 0
                ? 'Download local tiles while online to inspect raster map tiles offline'
                : 'View cached local OSM region tiles'
            }
          >
            <Layers className="h-3.5 w-3.5" /> Cached Tiles ({cachedTileCount})
          </button>
        </div>
      </div>

      {/* Map Viewport */}
      {viewMode === 'vector' ? (
        <div className="relative rounded-2xl border border-white/12 bg-[#040B18] overflow-hidden">
          <svg
            viewBox="0 0 800 380"
            className="w-full h-[360px] select-none"
            role="img"
            aria-label="Offline Trip Coordinate Vector Map"
          >
            <defs>
              <pattern id="offlineGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="rgba(56,217,255,0.08)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="800" height="380" fill="url(#offlineGrid)" />

            {/* Route Polyline across stops */}
            {projection.filter((p) => p.node.kind !== 'gem').length > 1 && (
              <polyline
                fill="none"
                stroke="#38D9FF"
                strokeOpacity="0.6"
                strokeWidth="2.5"
                strokeDasharray="6 5"
                points={projection
                  .filter((p) => p.node.kind !== 'gem')
                  .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                  .join(' ')}
              />
            )}

            {projection.map(({ node, x, y }) => {
              const isSelected = selectedNode?.id === node.id
              const fill =
                node.kind === 'hotel'
                  ? '#8B5CF6'
                  : node.kind === 'gem'
                    ? '#FF4D8D'
                    : '#0EA5E9'
              return (
                <g
                  key={node.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedNode(node)}
                >
                  {isSelected && (
                    <circle cx={x} cy={y} r={18} fill={fill} fillOpacity="0.22" />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={node.kind === 'hotel' ? 12 : 10}
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <text
                    x={x}
                    y={y + 3.5}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    {node.kind === 'hotel' ? 'H' : node.kind === 'gem' ? '★' : node.order}
                  </text>
                  <text
                    x={x}
                    y={y + 23}
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="9"
                    fontWeight="600"
                  >
                    {node.label.slice(0, 20)}
                  </text>
                </g>
              )
            })}
          </svg>

          <div className="border-t border-white/10 bg-[#071329] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
            <span className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#8B5CF6]" /> Stay Anchor
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0EA5E9]" /> Planned Stops
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF4D8D]" /> Saved Hidden Gems
              </span>
            </span>
            <span>Works 100% Offline • Click any node for GPS coordinates & address</span>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/12 overflow-hidden bg-[#040B18]">
          <div ref={leafletElRef} className="w-full h-[360px]" />
        </div>
      )}

      {/* Selected Node Inspection Bar */}
      {selectedNode && hotelNode && (
        <div className="rounded-xl border border-[#38D9FF]/35 bg-[#0A1731] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#38D9FF]">
              {selectedNode.sublabel}
            </p>
            <h4 className="text-sm font-bold text-white mt-0.5">{selectedNode.label}</h4>
            <p className="text-xs text-[#94A3B8] mt-1 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#ff98a2] shrink-0" />
              {selectedNode.address}
            </p>
            <p className="text-[11px] font-mono text-[#E2E8F0] mt-1">
              GPS: {selectedNode.lat.toFixed(5)}, {selectedNode.lng.toFixed(5)} •{' '}
              {haversineDistanceKm(
                { lat: hotelNode.lat, lng: hotelNode.lng },
                { lat: selectedNode.lat, lng: selectedNode.lng },
              ).toFixed(2)}{' '}
              km from hotel
            </p>
          </div>
          {!effectiveOfflineMode && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${selectedNode.lat},${selectedNode.lng}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#38D9FF] px-3 py-2 text-xs font-bold text-[#050B18] shrink-0"
            >
              <Navigation className="h-3.5 w-3.5" /> Open Live Navigation
            </a>
          )}
          {effectiveOfflineMode && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-200 shrink-0">
              <MapIcon className="h-3.5 w-3.5" /> Live turn-by-turn unavailable offline
            </span>
          )}
        </div>
      )}
    </div>
  )
}
