import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import type { City } from '../../types/trip'
import { latLngToGlobeVector3 } from './DestinationMarker'

interface FlightRouteProps {
  from: City
  to: City
  radius: number
  index: number
}

export function FlightRoute({ from, to, radius, index }: FlightRouteProps) {
  const pulseRef = useRef<THREE.Mesh>(null)

  const { curve, linePoints } = useMemo(() => {
    const v1 = latLngToGlobeVector3(from.latitude, from.longitude, radius * 1.015)
    const v2 = latLngToGlobeVector3(to.latitude, to.longitude, radius * 1.015)
    const mid = v1.clone().add(v2).multiplyScalar(0.5)
    const dist = v1.distanceTo(v2)
    mid.normalize().multiplyScalar(radius + Math.max(0.12, dist * 0.3))
    const c = new THREE.QuadraticBezierCurve3(v1, mid, v2)
    const pts = c.getPoints(52).map((p) => [p.x, p.y, p.z] as [number, number, number])
    return { curve: c, linePoints: pts }
  }, [from, to, radius])

  useFrame(({ clock }) => {
    const t = (clock.getElapsedTime() * 0.1 + index * 0.18) % 1
    if (pulseRef.current) {
      pulseRef.current.position.copy(curve.getPointAt(t))
    }
  })

  return (
    <group>
      <Line points={linePoints} color="#D9CBB5" lineWidth={1.0} transparent opacity={0.45} />
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.01, 10, 10]} />
        <meshBasicMaterial color="#F7F5F0" />
      </mesh>
    </group>
  )
}
