import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'

interface CinematicTransitionProps {
  children: ReactNode
  className?: string
  delay?: number
}

export function CinematicTransition({
  children,
  className = '',
  delay = 0,
}: CinematicTransitionProps) {
  const reduced = useReducedMotion()

  if (reduced) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
