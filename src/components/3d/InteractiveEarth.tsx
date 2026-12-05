import { Component, useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl('/maplibre-worker.mjs')
}
import {
  Compass,
  Layers,
  Minus,
  Pause,
  Play,
  Plus,
  Rotate3D,
} from 'lucide-react'
import type { City, HomeLocation } from '../../types/trip'
import {
  loadWorldCountriesGeo,
  type CountryGeoFeature,
} from '../../engine/countryGeo'

export interface InteractiveEarthProps {
  cities: City[]
  homeLocation?: HomeLocation
  selectedCityId?: string
  focusedCountry?: CountryGeoFeature | null
  focusResetNonce?: number
  onSelectCity?: (city: City) => void
  onHoverCity?: (city: City | null) => void
  onSelectCountry?: (country: CountryGeoFeature) => void
  onHoverCountry?: (country: CountryGeoFeature | null) => void
  heightClass?: string
  enableZoom?: boolean
  compact?: boolean
  scrollZoom?: number
  reducedMotion?: boolean
}

type BasemapStyle = 'hybrid' | 'satellite' | 'topo'

function SpaceStarfield() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let width = (canvas.width = canvas.offsetWidth * (window.devicePixelRatio || 1))
    let height = (canvas.height = canvas.offsetHeight * (window.devicePixelRatio || 1))

    const stars = Array.from({ length: 240 }, (_, i) => ({
      x: ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1,
      y: ((Math.sin(i * 78.233) * 19341.123) % 1 + 1) % 1,
      r: (i % 7 === 0 ? 1.5 : i % 3 === 0 ? 1.05 : 0.7) * (window.devicePixelRatio || 1),
      phase: i * 0.7,
      speed: 0.6 + (i % 5) * 0.25,
      tint: i % 9 === 0 ? '186,230,253' : i % 11 === 0 ? '255,214,224' : '255,255,255',
    }))

    const onResize = () => {
      if (!canvas) return
      width = canvas.width = canvas.offsetWidth * (window.devicePixelRatio || 1)
      height = canvas.height = canvas.offsetHeight * (window.devicePixelRatio || 1)
    }
    window.addEventListener('resize', onResize)

    const render = (t: number) => {
      ctx.clearRect(0, 0, width, height)
      const sec = t / 1000
      for (const s of stars) {
        const alpha = 0.28 + 0.52 * (0.5 + 0.5 * Math.sin(sec * s.speed + s.phase))
        ctx.fillStyle = `rgba(${s.tint},${alpha.toFixed(2)})`
        ctx.beginPath()
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
      rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full mix-blend-screen opacity-80"
      style={{
        WebkitMaskImage:
          'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 24%, rgba(0,0,0,0.45) 38%, rgba(0,0,0,1) 52%)',
        maskImage:
          'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 24%, rgba(0,0,0,0.45) 38%, rgba(0,0,0,1) 52%)',
      }}
    />
  )
}

function buildArcGeoJSON(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): GeoJSON.FeatureCollection {
  const coords: Array<[number, number]> = []
  const steps = 48
  // Handle shortest longitudinal arc across dateline if needed
  let dLng = to.lng - from.lng
  if (dLng > 180) dLng -= 360
  if (dLng < -180) dLng += 360

  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const lng = from.lng + dLng * t
    const lat = from.lat + (to.lat - from.lat) * t + Math.sin(t * Math.PI) * 5.5
    coords.push([lng, Math.max(-85, Math.min(85, lat))])
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
      },
    ],
  }
}

class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

function EarthFallback({
  cities,
  onSelectCity,
}: {
  cities: City[]
  onSelectCity?: (c: City) => void
}) {
  return (
    <div className="relative h-full w-full min-h-[420px] flex flex-col items-center justify-center rounded-2xl bg-[#050B18] text-[#F4F7FF] p-6 border border-[#38D9FF]/20">
      <p className="font-display text-xl font-semibold">Interactive 3D Earth Globe</p>
      <p className="text-xs text-[#94A3B8] mt-1">WebGL unavailable — select a destination below</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {cities.slice(0, 10).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onSelectCity?.(c)}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs hover:border-[#38D9FF]"
          >
            {c.name}, {c.countryName}
          </button>
        ))}
      </div>
    </div>
  )
}

function GlobeCanvasInner({
  cities,
  homeLocation,
  selectedCityId,
  focusedCountry,
  focusResetNonce,
  onSelectCity,
  onHoverCity,
  onSelectCountry,
  onHoverCountry,
  heightClass = 'h-full w-full',
  enableZoom = true,
  compact = false,
  reducedMotion = false,
}: InteractiveEarthProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const cityMarkersRef = useRef<maplibregl.Marker[]>([])
  const homeMarkerRef = useRef<maplibregl.Marker | null>(null)
  const countriesGeoRef = useRef<CountryGeoFeature[]>([])

  const onSelectCityRef = useRef(onSelectCity)
  const onHoverCityRef = useRef(onHoverCity)
  const onSelectCountryRef = useRef(onSelectCountry)
  const onHoverCountryRef = useRef(onHoverCountry)
  onSelectCityRef.current = onSelectCity
  onHoverCityRef.current = onHoverCity
  onSelectCountryRef.current = onSelectCountry
  onHoverCountryRef.current = onHoverCountry

  const [basemap, setBasemap] = useState<BasemapStyle>('hybrid')
  const [autoRotate, setAutoRotate] = useState(!reducedMotion && !compact)
  const [isTilted, setIsTilted] = useState(false)
  const [mapLoaded, setMapLoaded] = useState(false)
  const [webglFailed, setWebglFailed] = useState(false)

  // Track user pointer interaction to pause auto-rotate smoothly
  const userInteractingRef = useRef(false)
  const hoveredFeatureIdRef = useRef<string | number | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        center: [
          homeLocation?.longitude ?? 78,
          Math.max(-50, Math.min(60, homeLocation?.latitude ?? 22)),
        ],
        zoom: compact ? 1.35 : 2.05,
        minZoom: 1.0,
        maxZoom: 17.5,
        pitch: 14,
        bearing: 0,
        attributionControl: { compact: true },
        scrollZoom: enableZoom,
        touchZoomRotate: true,
        touchPitch: true,
        dragRotate: true,
        style: {
          version: 8,
          projection: { type: 'globe' },
          sources: {
            'esri-satellite': {
              type: 'raster',
              tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
              ],
              tileSize: 256,
              maxzoom: 18,
              attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
            },
            'esri-labels': {
              type: 'raster',
              tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
              ],
              tileSize: 256,
              maxzoom: 18,
            },
            'esri-topo': {
              type: 'raster',
              tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
              ],
              tileSize: 256,
              maxzoom: 18,
            },
          },
          layers: [
            {
              id: 'layer-topo',
              type: 'raster',
              source: 'esri-topo',
              layout: { visibility: 'none' },
            },
            {
              id: 'layer-satellite',
              type: 'raster',
              source: 'esri-satellite',
              paint: {
                'raster-saturation': 0.08,
                'raster-contrast': 0.06,
              },
            },
            {
              id: 'layer-labels',
              type: 'raster',
              source: 'esri-labels',
              layout: { visibility: 'visible' },
            },
          ],
          sky: {
            'sky-color': '#070105',
            'horizon-color': '#f472b6',
            'fog-color': '#1e0512',
            'fog-ground-blend': 0.3,
            'horizon-fog-blend': 0.7,
            'sky-horizon-blend': 0.6,
            'atmosphere-blend': [
              'interpolate',
              ['linear'],
              ['zoom'],
              0,
              1,
              5.5,
              0.92,
              8.5,
              0,
            ],
          },
        },
      })
    } catch {
      setWebglFailed(true)
      return
    }

    mapRef.current = map

    map.on('mousedown', () => {
      userInteractingRef.current = true
    })
    map.on('touchstart', () => {
      userInteractingRef.current = true
    })
    map.on('mouseup', () => {
      userInteractingRef.current = false
    })
    map.on('touchend', () => {
      userInteractingRef.current = false
    })

    map.on('load', async () => {
      setMapLoaded(true)

      const features = await loadWorldCountriesGeo()
      countriesGeoRef.current = features

      if (!mapRef.current) return

      const featureCollection: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: features.map((f, idx) => ({
          type: 'Feature',
          id: idx,
          properties: {
            name: f.properties.name,
            iso: f.properties.iso,
            centroidLat: f.centroid.lat,
            centroidLng: f.centroid.lng,
          },
          geometry: f.geometry as GeoJSON.Geometry,
        })),
      }

      map.addSource('countries-geo', {
        type: 'geojson',
        data: featureCollection,
      })

      map.addLayer({
        id: 'country-hover-fill',
        type: 'fill',
        source: 'countries-geo',
        paint: {
          'fill-color': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            '#ff98a2',
            '#38D9FF',
          ],
          'fill-opacity': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            0.2,
            ['boolean', ['feature-state', 'hover'], false],
            0.14,
            0.0,
          ],
        },
      })

      map.addLayer({
        id: 'country-highlight-outline',
        type: 'line',
        source: 'countries-geo',
        paint: {
          'line-color': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            '#ff98a2',
            ['boolean', ['feature-state', 'hover'], false],
            '#38D9FF',
            'rgba(255,255,255,0.16)',
          ],
          'line-width': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            2.8,
            ['boolean', ['feature-state', 'hover'], false],
            1.8,
            0.45,
          ],
        },
      })

      // Geodesic arc from Home Location to focused country
      map.addSource('flight-arc', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      map.addLayer({
        id: 'flight-arc-line',
        type: 'line',
        source: 'flight-arc',
        paint: {
          'line-color': '#38D9FF',
          'line-width': 2.2,
          'line-dasharray': [2, 2],
          'line-opacity': 0.9,
        },
      })

      map.on('mousemove', 'country-hover-fill', (e: maplibregl.MapLayerMouseEvent) => {
        map.getCanvas().style.cursor = 'pointer'
        const feat = e.features?.[0]
        if (!feat) return
        if (hoveredFeatureIdRef.current !== null && hoveredFeatureIdRef.current !== feat.id) {
          map.setFeatureState(
            { source: 'countries-geo', id: hoveredFeatureIdRef.current },
            { hover: false },
          )
        }
        hoveredFeatureIdRef.current = feat.id ?? null
        if (feat.id !== undefined) {
          map.setFeatureState({ source: 'countries-geo', id: feat.id }, { hover: true })
        }
        const matched = countriesGeoRef.current.find(
          (c) => c.properties.name === feat.properties?.name,
        )
        if (matched) onHoverCountryRef.current?.(matched)
      })

      map.on('mouseleave', 'country-hover-fill', () => {
        map.getCanvas().style.cursor = 'grab'
        if (hoveredFeatureIdRef.current !== null) {
          map.setFeatureState(
            { source: 'countries-geo', id: hoveredFeatureIdRef.current },
            { hover: false },
          )
        }
        hoveredFeatureIdRef.current = null
        onHoverCountryRef.current?.(null)
      })

      map.on('click', 'country-hover-fill', (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0]
        if (!feat) return
        const matched = countriesGeoRef.current.find(
          (c) => c.properties.name === feat.properties?.name,
        )
        if (matched) {
          onSelectCountryRef.current?.(matched)
        }
      })
    })

    return () => {
      cityMarkersRef.current.forEach((m) => m.remove())
      cityMarkersRef.current = []
      homeMarkerRef.current?.remove()
      homeMarkerRef.current = null
      map.remove()
      mapRef.current = null
    }
  }, [compact, enableZoom])

  // Gentle orbital Earth rotation when zoomed out and idle
  useEffect(() => {
    if (!autoRotate || reducedMotion) return
    let rafId = 0
    let lastTime = performance.now()

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      const map = mapRef.current
      if (map && !userInteractingRef.current && !focusedCountry && map.getZoom() < 3.4) {
        const center = map.getCenter()
        map.setCenter([center.lng + dt * 3.2, center.lat])
      }
      rafId = requestAnimationFrame(step)
    }

    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [autoRotate, reducedMotion, focusedCountry])

  // Switch Basemap Layer Visibility
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapLoaded) return
    if (map.getLayer('layer-satellite')) {
      map.setLayoutProperty(
        'layer-satellite',
        'visibility',
        basemap === 'topo' ? 'none' : 'visible',
      )
    }
    if (map.getLayer('layer-labels')) {
      map.setLayoutProperty('layer-labels', 'visibility', basemap === 'hybrid' ? 'visible' : 'none')
    }
    if (map.getLayer('layer-topo')) {
      map.setLayoutProperty('layer-topo', 'visibility', basemap === 'topo' ? 'visible' : 'none')
    }
  }, [basemap, mapLoaded])

  // Home Location Marker
  useEffect(() => {
    const map = mapRef.current
    if (!map || !homeLocation) return
    homeMarkerRef.current?.remove()

    const el = document.createElement('button')
    el.type = 'button'
    el.setAttribute('aria-label', `Home Location: ${homeLocation.label}`)
    el.className = 'group relative flex items-center justify-center'
    el.innerHTML = `
      <span class="absolute h-6 w-6 rounded-full bg-emerald-400/35 animate-ping"></span>
      <span class="relative h-3.5 w-3.5 rounded-full bg-emerald-400 border-2 border-white shadow-[0_0_14px_#34D399]"></span>
      <span class="pointer-events-none absolute left-5 whitespace-nowrap rounded-full bg-[#030916]/92 border border-emerald-400/50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 shadow-lg backdrop-blur-md">
        YOUR HOME LOCATION • ${homeLocation.city}
      </span>
    `

    homeMarkerRef.current = new maplibregl.Marker({ element: el })
      .setLngLat([homeLocation.longitude, homeLocation.latitude])
      .addTo(map)
  }, [homeLocation])

  // City Beacons
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    cityMarkersRef.current.forEach((m) => m.remove())

    cityMarkersRef.current = cities.map((city) => {
      const isSelected = city.id === selectedCityId
      const el = document.createElement('button')
      el.type = 'button'
      el.setAttribute('aria-label', `${city.name}, ${city.countryName}`)
      el.className = 'relative flex items-center justify-center cursor-pointer'
      el.innerHTML = isSelected
        ? `<span class="h-3.5 w-3.5 rounded-full bg-[#38D9FF] border-2 border-white shadow-[0_0_14px_#38D9FF]"></span>`
        : `<span class="h-2.5 w-2.5 rounded-full bg-[#38D9FF]/85 border border-white/80 hover:scale-125 transition"></span>`

      el.addEventListener('click', (e) => {
        e.stopPropagation()
        onSelectCityRef.current?.(city)
      })
      el.addEventListener('mouseenter', () => {
        onHoverCityRef.current?.(city)
      })
      el.addEventListener('mouseleave', () => {
        onHoverCityRef.current?.(null)
      })

      return new maplibregl.Marker({ element: el })
        .setLngLat([city.longitude, city.latitude])
        .addTo(map)
    })
  }, [cities, selectedCityId])

  // Sync Highlighted Country GeoJSON state + FlyTo + Flight Arc
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapLoaded) return

    // Clear all selected states
    countriesGeoRef.current.forEach((_, idx) => {
      map.setFeatureState({ source: 'countries-geo', id: idx }, { selected: false })
    })

    const arcSource = map.getSource('flight-arc') as maplibregl.GeoJSONSource | undefined

    if (!focusedCountry) {
      arcSource?.setData({ type: 'FeatureCollection', features: [] })
      return
    }

    const idx = countriesGeoRef.current.findIndex(
      (c) => c.properties.name === focusedCountry.properties.name,
    )
    if (idx !== -1) {
      map.setFeatureState({ source: 'countries-geo', id: idx }, { selected: true })
    }

    if (homeLocation && arcSource) {
      arcSource.setData(
        buildArcGeoJSON(
          { lat: homeLocation.latitude, lng: homeLocation.longitude },
          focusedCountry.centroid,
        ),
      )
    }

    // Smoothly zoom and center onto the selected country's geographical region
    const rings = focusedCountry.rings ?? []
    let minLng = Infinity
    let maxLng = -Infinity
    let minLat = Infinity
    let maxLat = -Infinity
    for (const ring of rings) {
      for (const [lng, lat] of ring) {
        if (lng < minLng) minLng = lng
        if (lng > maxLng) maxLng = lng
        if (lat < minLat) minLat = lat
        if (lat > maxLat) maxLat = lat
      }
    }

    if (
      rings.length > 0 &&
      Number.isFinite(minLng) &&
      maxLng - minLng > 0.2 &&
      maxLng - minLng < 160 &&
      maxLat - minLat < 110
    ) {
      const isDesktop = window.innerWidth >= 1024
      map.fitBounds(
        [
          [minLng, minLat],
          [maxLng, maxLat],
        ],
        {
          padding: {
            top: isDesktop ? 90 : 48,
            bottom: isDesktop ? 90 : 280,
            left: isDesktop ? 70 : 36,
            right: isDesktop ? 420 : 36,
          },
          pitch: 28,
          maxZoom: 5.8,
          duration: 1400,
          essential: true,
        },
      )
    } else {
      map.flyTo({
        center: [focusedCountry.centroid.lng, focusedCountry.centroid.lat],
        zoom: Math.max(map.getZoom(), 3.6),
        pitch: 26,
        duration: 1400,
        essential: true,
      })
    }
  }, [focusedCountry, mapLoaded, homeLocation])

  // FlyTo when selecting a featured city pin directly
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedCityId || focusedCountry) return
    const city = cities.find((c) => c.id === selectedCityId)
    if (!city || !compact) return
    map.flyTo({
      center: [city.longitude, city.latitude],
      zoom: 4.2,
      duration: 1100,
    })
  }, [selectedCityId, cities, focusedCountry, compact])

  // Reset to full orbital view on Back to Globe
  useEffect(() => {
    const map = mapRef.current
    if (!map || !focusResetNonce) return
    map.flyTo({
      zoom: 2.05,
      pitch: 14,
      bearing: 0,
      duration: 1150,
    })
  }, [focusResetNonce])

  if (webglFailed) {
    return <EarthFallback cities={cities} onSelectCity={onSelectCity} />
  }

  return (
    <div className={`relative w-full ${heightClass} bg-[#060104] overflow-hidden`}>
      {/* Deep Blackpink Space Atmosphere & Directional Orbital Rim Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_38%_35%,rgba(219,39,119,0.24),rgba(20,3,11,0.45)_42%,rgba(0,0,0,1)_76%)]"
      />
      <SpaceStarfield />
      <div ref={containerRef} data-lenis-prevent className="relative z-0 h-full w-full" />

      {/* ArcGIS-Style Floating Globe Controls Toolbar + Layer Badge */}
      <div className="absolute right-3 top-3 sm:right-4 sm:top-20 z-20 flex flex-col items-end gap-2">
        <div className="flex flex-col gap-1.5 rounded-2xl border border-white/15 bg-[#060E20]/85 p-1.5 backdrop-blur-xl shadow-2xl">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn({ duration: 350 })}
            title="Zoom In"
            aria-label="Zoom In"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-white hover:bg-white/10 hover:text-[#38D9FF] transition"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut({ duration: 350 })}
            title="Zoom Out"
            aria-label="Zoom Out"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-white hover:bg-white/10 hover:text-[#38D9FF] transition"
          >
            <Minus className="h-4 w-4" />
          </button>
          <div className="h-px bg-white/10 mx-1" />
          <button
            type="button"
            onClick={() => {
              const nextTilt = !isTilted
              setIsTilted(nextTilt)
              mapRef.current?.easeTo({ pitch: nextTilt ? 52 : 12, duration: 550 })
            }}
            title="Toggle 3D Horizon Tilt"
            aria-label="Toggle 3D Horizon Tilt"
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
              isTilted ? 'bg-[#38D9FF] text-[#050B18]' : 'text-white hover:bg-white/10 hover:text-[#38D9FF]'
            }`}
          >
            <Rotate3D className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              mapRef.current?.easeTo({ bearing: 0, pitch: 12, duration: 500 })
            }
            title="Reset North"
            aria-label="Reset North"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-white hover:bg-white/10 hover:text-[#38D9FF] transition"
          >
            <Compass className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            title={autoRotate ? 'Pause Globe Rotation' : 'Resume Globe Rotation'}
            aria-label={autoRotate ? 'Pause Globe Rotation' : 'Resume Globe Rotation'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
              autoRotate ? 'text-[#38D9FF] bg-[#38D9FF]/15' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <div className="h-px bg-white/10 mx-1" />
          <button
            type="button"
            onClick={() =>
              setBasemap((b) => (b === 'hybrid' ? 'satellite' : b === 'satellite' ? 'topo' : 'hybrid'))
            }
            title={`Layer: ${
              basemap === 'hybrid'
                ? 'Satellite + Labels'
                : basemap === 'satellite'
                  ? 'Pure Satellite'
                  : 'Topographic'
            } (Click to switch)`}
            aria-label="Switch Globe Layer"
            className="flex flex-col items-center justify-center rounded-xl py-1 px-0.5 text-white hover:bg-white/10 hover:text-[#38D9FF] transition"
          >
            <Layers className="h-4 w-4" />
            <span className="mt-0.5 font-mono text-[8px] font-bold uppercase tracking-tighter text-[#38D9FF]">
              {basemap === 'hybrid' ? 'HYB' : basemap === 'satellite' ? 'SAT' : 'TOPO'}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}

export function InteractiveEarth(props: InteractiveEarthProps) {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const height = props.heightClass ?? 'h-[480px] sm:h-[580px]'

  return (
    <div className={`relative w-full ${height}`}>
      <WebGLErrorBoundary
        fallback={<EarthFallback cities={props.cities} onSelectCity={props.onSelectCity} />}
      >
        <GlobeCanvasInner {...props} reducedMotion={prefersReducedMotion} />
      </WebGLErrorBoundary>
    </div>
  )
}
