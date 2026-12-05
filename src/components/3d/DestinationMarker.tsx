import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { City } from '../../types/trip'

export function latLngToGlobeVector3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const theta = (90 - lat) * (Math.PI / 180)
  const phi = (lng + 180) * (Math.PI / 180)
  const x = -(radius * Math.sin(theta) * Math.cos(phi))
  const z = radius * Math.sin(theta) * Math.sin(phi)
  const y = radius * Math.cos(theta)
  return new THREE.Vector3(x, y, z)
}

interface DestinationMarkerProps {
  city: City
  radius: number
  isSelected: boolean
  onSelect: (city: City) => void
  onHover: (city: City | null) => void
}

export function DestinationMarker({
  city,
  radius,
  isSelected,
  onSelect,
  onHover,
}: DestinationMarkerProps) {
  const [hovered, setHovered] = useState(false)
  const ringRef = useRef<THREE.Mesh>(null)

  const position = useMemo(
    () => latLngToGlobeVector3(city.latitude, city.longitude, radius * 1.016),
    [city.latitude, city.longitude, radius],
  )

  const quaternion = useMemo(() => {
    const up = new THREE.Vector3(0, 0, 1)
    const dir = position.clone().normalize()
    return new THREE.Quaternion().setFromUnitVectors(up, dir)
  }, [position])

  useFrame(({ clock }) => {
    if (ringRef.current) {
      const base = isSelected || hovered ? 1.35 : 1
      const pulse = base + Math.sin(clock.getElapsedTime() * 2.5 + city.latitude) * 0.16
      ringRef.current.scale.set(pulse, pulse, 1)
    }
  })

  const markerColor = isSelected ? '#38D9FF' : hovered ? '#FFFFFF' : '#93C5FD'

  return (
    <group position={position} quaternion={quaternion}>
      <mesh
        onClick={(e) => {
          if (e.delta > 6) return
          e.stopPropagation()
          onSelect(city)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHovered(true)
          onHover(city)
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setHovered(false)
          onHover(null)
          document.body.style.cursor = 'auto'
        }}
      >
        <sphereGeometry args={[isSelected ? 0.024 : 0.016, 16, 16]} />
        <meshStandardMaterial
          color={markerColor}
          emissive={isSelected ? '#38D9FF' : '#6366f1'}
          emissiveIntensity={isSelected ? 1.4 : 0.75}
          roughness={0.25}
        />
      </mesh>

      <mesh ref={ringRef} position={[0, 0, 0.002]}>
        <ringGeometry args={[0.023, 0.034, 32]} />
        <meshBasicMaterial
          color={markerColor}
          transparent
          opacity={isSelected || hovered ? 0.95 : 0.55}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  )
}

export function HomeLocationBeacon({
  latitude,
  longitude,
  radius,
}: {
  latitude: number
  longitude: number
  radius: number
}) {
  const pulseRef = useRef<THREE.Mesh>(null)
  const position = useMemo(
    () => latLngToGlobeVector3(latitude, longitude, radius * 1.018),
    [latitude, longitude, radius],
  )
  const quaternion = useMemo(() => {
    const up = new THREE.Vector3(0, 0, 1)
    return new THREE.Quaternion().setFromUnitVectors(up, position.clone().normalize())
  }, [position])

  useFrame(({ clock }) => {
    if (pulseRef.current) {
      const s = 1 + (Math.sin(clock.getElapsedTime() * 3.0) + 1) * 0.45
      pulseRef.current.scale.set(s, s, 1)
    }
  })

  return (
    <group position={position} quaternion={quaternion}>
      <mesh>
        <sphereGeometry args={[0.026, 20, 20]} />
        <meshStandardMaterial
          color="#34D399"
          emissive="#10B981"
          emissiveIntensity={1.6}
          roughness={0.2}
        />
      </mesh>
      <mesh ref={pulseRef} position={[0, 0, 0.002]}>
        <ringGeometry args={[0.03, 0.044, 32]} />
        <meshBasicMaterial color="#34D399" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}
