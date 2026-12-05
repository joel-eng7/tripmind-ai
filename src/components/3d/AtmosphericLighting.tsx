import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'

interface AtmosphericLightingProps {
  radius?: number
  sunDirection?: [number, number, number]
}

export function AtmosphericLighting({
  radius = 1.15,
  sunDirection = [5.5, 2.2, 4.4],
}: AtmosphericLightingProps) {
  const haloRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    if (haloRef.current) {
      haloRef.current.rotation.z = clock.getElapsedTime() * 0.012
    }
  })

  return (
    <group>
      {/* Subtle deep-space starfield */}
      <Stars radius={55} depth={38} count={3200} factor={2.8} saturation={0.15} fade speed={0.4} />

      {/* Sunlit directional key light + cool cosmic rim light */}
      <ambientLight intensity={0.48} color="#cbd5e1" />
      <directionalLight position={sunDirection} intensity={2.65} color="#fffcf5" />
      <directionalLight position={[-4.5, -1.2, -3.5]} intensity={0.7} color="#6366f1" />
      <pointLight position={[-3, 2, 3]} intensity={0.45} color="#38D9FF" />

      {/* Atmospheric Fresnel Rayleigh scattering */}
      <mesh>
        <sphereGeometry args={[radius * 1.018, 64, 64]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={{
            glowColor: { value: new THREE.Color('#38D9FF') },
          }}
          vertexShader={`
            varying vec3 vNormal;
            void main() {
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform vec3 glowColor;
            varying vec3 vNormal;
            void main() {
              float rim = 1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0);
              float intensity = pow(rim, 3.6) * 0.56;
              gl_FragColor = vec4(glowColor, intensity);
            }
          `}
        />
      </mesh>

      {/* Subtle violet-blue outer corona */}
      <mesh ref={haloRef}>
        <sphereGeometry args={[radius * 1.095, 64, 64]} />
        <shaderMaterial
          transparent
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          uniforms={{
            glowColor: { value: new THREE.Color('#7c5cff') },
          }}
          vertexShader={`
            varying vec3 vNormal;
            void main() {
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform vec3 glowColor;
            varying vec3 vNormal;
            void main() {
              float intensity = pow(0.60 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.8);
              gl_FragColor = vec4(glowColor, 1.0) * intensity * 0.62;
            }
          `}
        />
      </mesh>
    </group>
  )
}
