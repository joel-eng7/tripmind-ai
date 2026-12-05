import { useState } from 'react'
import type { City, HomeLocation } from '../types/trip'
import type { CountryGeoFeature } from '../engine/countryGeo'
import { InteractiveEarth } from './3d/InteractiveEarth'

interface Globe3DProps {
  cities: City[]
  homeLocation?: HomeLocation
  selectedCityId?: string
  focusedCountry?: CountryGeoFeature | null
  focusResetNonce?: number
  onSelectCity?: (city: City) => void
  onSelectCountry?: (country: CountryGeoFeature) => void
  className?: string
  heightClass?: string
  compact?: boolean
  scrollZoom?: number
  enableZoom?: boolean
}

export function Globe3D({
  cities,
  homeLocation,
  selectedCityId,
  focusedCountry,
  focusResetNonce,
  onSelectCity,
  onSelectCountry,
  className = '',
  heightClass,
  compact = false,
  scrollZoom = 0,
  enableZoom = true,
}: Globe3DProps) {
  const [hoveredCity, setHoveredCity] = useState<City | null>(null)
  const [hoveredCountry, setHoveredCountry] = useState<CountryGeoFeature | null>(null)

  const computedHeight =
    heightClass ?? (compact ? 'h-[360px] md:h-[420px]' : 'h-[480px] sm:h-[580px]')

  return (
    <div className={`relative select-none overflow-hidden bg-[#050B18] ${className}`}>
      <InteractiveEarth
        cities={cities}
        homeLocation={homeLocation}
        selectedCityId={selectedCityId}
        focusedCountry={focusedCountry}
        focusResetNonce={focusResetNonce}
        onSelectCity={onSelectCity}
        onHoverCity={setHoveredCity}
        onSelectCountry={onSelectCountry}
        onHoverCountry={setHoveredCountry}
        scrollZoom={scrollZoom}
        enableZoom={enableZoom}
        compact={compact}
        heightClass={computedHeight}
      />

      {/* Hover Tooltip HUD */}
      {(hoveredCity || hoveredCountry) && (
        <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-full border border-[#38D9FF]/45 bg-[#061024]/92 px-4 py-1.5 text-xs font-medium text-[#F4F7FF] shadow-2xl backdrop-blur-md z-20 whitespace-nowrap">
          {hoveredCity ? (
            <>
              <span className="font-semibold text-[#38D9FF]">{hoveredCity.name}</span> •{' '}
              {hoveredCity.countryName} ({hoveredCity.latitude.toFixed(1)}°,{' '}
              {hoveredCity.longitude.toFixed(1)}°)
            </>
          ) : (
            <>
              <span className="font-semibold text-[#38D9FF]">
                {hoveredCountry?.properties.name}
              </span>{' '}
              • Click country to explore
            </>
          )}
        </div>
      )}

      {/* Subtle Orbital Interaction Hint */}
      <div className="pointer-events-none absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 sm:gap-3 whitespace-nowrap rounded-full border border-white/10 bg-[#000000]/80 px-3 sm:px-4 py-1 text-[10px] sm:text-[11px] text-[#b0b0b0] backdrop-blur-md z-10">
        <span className="inline-flex items-center gap-1.5 text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="hidden sm:inline">Your Home Location</span>
          <span className="sm:hidden">Home</span>
        </span>
        <span>•</span>
        <span className="hidden sm:inline">Drag to rotate</span>
        <span className="sm:hidden">Drag &amp; pinch</span>
        <span>•</span>
        <span className="hidden sm:inline">
          {enableZoom ? 'Scroll or pinch to zoom' : 'Use + / - to zoom'}
        </span>
        <span className="hidden sm:inline">•</span>
        <span className="text-[#ff98a2]">Tap any country</span>
      </div>
    </div>
  )
}
