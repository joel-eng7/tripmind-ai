import { motion } from 'framer-motion'

export interface RouteGraphNode {
  id: string
  label: string
  sublabel?: string
  meta?: string
}

/**
 * Interactive SVG Bezier Trajectory Graph animated with Framer Motion `pathLength`
 * springs, traveling orbital pulses, and interactive spring waypoint nodes.
 */
export function AnimatedRouteGraph({
  nodes,
  title = 'SPATIAL TRAJECTORY GRAPH',
  accentHex = '#ff98a2',
}: {
  nodes: RouteGraphNode[]
  title?: string
  accentHex?: string
}) {
  if (nodes.length === 0) return null

  const width = 640
  const height = 148
  const padX = 52
  const usableW = width - padX * 2
  const count = nodes.length

  const coords = nodes.map((node, i) => {
    const x = count === 1 ? width / 2 : padX + (usableW * i) / (count - 1)
    const y = i % 2 === 0 ? 78 : 54
    return { ...node, x, y }
  })

  // Build smooth cubic Bezier curve string passing through all waypoint coordinates
  let d = `M ${coords[0].x} ${coords[0].y}`
  for (let i = 0; i < coords.length - 1; i++) {
    const curr = coords[i]
    const next = coords[i + 1]
    const cx = (curr.x + next.x) / 2
    d += ` C ${cx} ${curr.y}, ${cx} ${next.y}, ${next.x} ${next.y}`
  }

  return (
    <div className="rounded-2xl border border-[#ff4d8d]/22 bg-gradient-to-br from-[#19040e]/90 via-[#080105]/92 to-[#000000]/95 p-4 space-y-2 overflow-hidden shadow-[0_14px_38px_rgba(219,39,119,0.12)]">
      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em]">
        <span className="text-[#ff98a2]">{title}</span>
        <span className="text-[#94A3B8]">{nodes.length} Node(s) • Spring Bezier</span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[340px] h-[126px] overflow-visible"
          role="img"
          aria-label={title}
        >
          <defs>
            <linearGradient id="tmRouteGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={accentHex} />
              <stop offset="55%" stopColor="#ffd1d6" />
              <stop offset="100%" stopColor="#38D9FF" />
            </linearGradient>
            <filter id="tmGlow">
              <feGaussianBlur stdDeviation="3" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle baseline grid axis */}
          <line
            x1={padX - 18}
            y1={108}
            x2={width - padX + 18}
            y2={108}
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="3 5"
          />

          {/* Track under-glow */}
          {coords.length > 1 && (
            <path
              d={d}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth={4}
              strokeLinecap="round"
            />
          )}

          {/* Animated Framer Motion pathLength stroke (triggers live in viewport on mobile & desktop) */}
          {coords.length > 1 && (
            <motion.path
              key={d}
              d={d}
              fill="none"
              stroke="url(#tmRouteGrad)"
              strokeWidth={3}
              strokeLinecap="round"
              filter="url(#tmGlow)"
              initial={{ pathLength: 0, opacity: 0.35 }}
              whileInView={{ pathLength: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
            />
          )}

          {/* Waypoint nodes */}
          {coords.map((pt, idx) => (
            <g key={`${pt.id}-${idx}`}>
              <motion.circle
                cx={pt.x}
                cy={pt.y}
                r={14}
                fill={idx === coords.length - 1 ? 'rgba(56,217,255,0.16)' : 'rgba(255,152,162,0.16)'}
                initial={{ scale: 0.4, opacity: 0 }}
                whileInView={{ scale: [1, 1.25, 1], opacity: [0.55, 0.25, 0.55] }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 2.6, repeat: Infinity, delay: idx * 0.25 }}
              />
              <motion.circle
                cx={pt.x}
                cy={pt.y}
                r={6.5}
                fill={idx === coords.length - 1 ? '#38D9FF' : '#ff98a2'}
                stroke="#ffffff"
                strokeWidth={2}
                initial={{ scale: 0 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true, amount: 0.2 }}
                whileHover={{ scale: 1.35 }}
                whileTap={{ scale: 1.45 }}
                transition={{
                  type: 'spring',
                  stiffness: 340,
                  damping: 20,
                  delay: 0.15 + idx * 0.12,
                }}
              />
              <text
                x={pt.x}
                y={pt.y - 18}
                textAnchor="middle"
                fill="#efefef"
                fontSize="11.5"
                fontWeight="700"
                fontFamily="Space Grotesk, sans-serif"
              >
                {pt.label}
              </text>
              {pt.sublabel && (
                <text
                  x={pt.x}
                  y={128}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {pt.sublabel}
                </text>
              )}
              {pt.meta && (
                <text
                  x={pt.x}
                  y={pt.y + 22}
                  textAnchor="middle"
                  fill="#38D9FF"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {pt.meta}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
    </div>
  )
}

/**
 * Spring-animated bar powered by Framer Motion curve physics.
 */
export function AnimatedSpringBar({
  pct,
  className = 'h-full rounded-full bg-gradient-to-r from-[#ff98a2] to-[#38D9FF]',
}: {
  pct: number
  className?: string
}) {
  const clamped = Math.max(4, Math.min(100, pct))
  return (
    <motion.div
      initial={{ width: '0%' }}
      whileInView={{ width: `${clamped}%` }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ type: 'spring', stiffness: 170, damping: 24, mass: 0.85 }}
      className={className}
    />
  )
}
