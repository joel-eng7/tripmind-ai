import { useCallback, useEffect, useRef, useState } from 'react'
import type { DependencyList, ReactNode, RefObject } from 'react'
import { useLocation } from 'react-router-dom'
import { motion, useMotionTemplate, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })

/**
 * Mounts Lenis smooth scroll across scrollable pages (including syncTouch on phones)
 * while strictly skipping the fullscreen 3D globe (/) and any embedded map/globe containers.
 */
export function useLenisScroll() {
  const location = useLocation()
  const lenisRef = useRef<Lenis | null>(null)
  const isGlobeRoute = location.pathname === '/'

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced || isGlobeRoute) {
      document.documentElement.classList.remove('lenis', 'lenis-smooth')
      document.documentElement.style.setProperty('--scroll-velocity-skew', '0deg')
      return
    }

    const isTouchViewport = window.innerWidth < 1024 || window.matchMedia('(pointer: coarse)').matches
    const lenis = new Lenis({
      lerp: isTouchViewport ? 0.09 : 0.075,
      smoothWheel: true,
      syncTouch: true,
      syncTouchLerp: 0.09,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.3,
      prevent: (node) =>
        Boolean(node.closest('.maplibregl-map, .leaflet-container, [data-lenis-prevent]')),
    })
    lenisRef.current = lenis

    let settleTimer = 0
    const onScroll = ({ velocity }: { velocity: number }) => {
      ScrollTrigger.update()
      const skew = Math.max(-2.2, Math.min(2.2, velocity * 0.055))
      document.documentElement.style.setProperty('--scroll-velocity-skew', `${skew.toFixed(2)}deg`)
      window.clearTimeout(settleTimer)
      settleTimer = window.setTimeout(() => {
        document.documentElement.style.setProperty('--scroll-velocity-skew', '0deg')
      }, 110)
    }
    lenis.on('scroll', onScroll)

    const tick = (time: number) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)

    return () => {
      window.clearTimeout(settleTimer)
      gsap.ticker.remove(tick)
      lenis.off('scroll', onScroll)
      lenis.destroy()
      lenisRef.current = null
      document.documentElement.classList.remove('lenis', 'lenis-smooth')
      document.documentElement.style.setProperty('--scroll-velocity-skew', '0deg')
    }
  }, [isGlobeRoute])

  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true })
    } else {
      window.scrollTo(0, 0)
    }
    const raf = requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => cancelAnimationFrame(raf)
  }, [location.pathname])
}

/**
 * Reusable GSAP + ScrollTrigger choreography synced with Lenis across scrollable pages.
 */
export function useLenisChoreography(
  rootRef: RefObject<HTMLElement | null>,
  deps: DependencyList = [],
) {
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const root = rootRef.current
    if (prefersReduced || !root) return

    const ctx = gsap.context(() => {
      // 1. Forward & reverse dual horizontal scroll-scrubbed marquees
      gsap.utils.toArray<HTMLElement>('.lenis-marquee').forEach((el) => {
        gsap.fromTo(
          el,
          { xPercent: 4 },
          {
            xPercent: -26,
            ease: 'none',
            scrollTrigger: {
              trigger: el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.85,
            },
          },
        )
      })

      gsap.utils.toArray<HTMLElement>('.lenis-marquee-rev').forEach((el) => {
        gsap.fromTo(
          el,
          { xPercent: -22 },
          {
            xPercent: 6,
            ease: 'none',
            scrollTrigger: {
              trigger: el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.85,
            },
          },
        )
      })

      // 2. Vertical-to-horizontal showcase tracks with 3D perspective card tilt
      gsap.utils.toArray<HTMLElement>('.lenis-h-section').forEach((section) => {
        const track = section.querySelector<HTMLElement>('.lenis-h-track')
        if (!track) return
        gsap.to(track, {
          x: () => {
            const pad = window.innerWidth < 640 ? 36 : 96
            return -Math.max(0, track.scrollWidth - window.innerWidth + pad)
          },
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top+=64',
            end: 'bottom bottom',
            scrub: 0.85,
            invalidateOnRefresh: true,
          },
        })

        const cards = track.querySelectorAll<HTMLElement>('.lenis-h-card')
        if (cards.length > 0) {
          gsap.fromTo(
            cards,
            { rotateY: -6, y: 12 },
            {
              rotateY: 5,
              y: -8,
              ease: 'none',
              stagger: 0.04,
              scrollTrigger: {
                trigger: section,
                start: 'top top+=64',
                end: 'bottom bottom',
                scrub: 0.9,
              },
            },
          )
        }
      })

      // 3. Expanding theme-inversion container 3D straighten + scale reveal
      gsap.utils.toArray<HTMLElement>('.lenis-invert-box').forEach((box) => {
        gsap.fromTo(
          box,
          { scale: 0.92, borderRadius: '34px', rotateX: 6, transformPerspective: 1200 },
          {
            scale: 1,
            borderRadius: '20px',
            rotateX: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: box,
              start: 'top 96%',
              end: 'top 42%',
              scrub: 0.55,
              invalidateOnRefresh: true,
            },
          },
        )
      })

      // 4. Scrubbed parallax image frames
      gsap.utils.toArray<HTMLElement>('.lenis-img-parallax').forEach((el) => {
        gsap.fromTo(
          el,
          { scale: 1.13, yPercent: -6 },
          {
            scale: 1.13,
            yPercent: 6,
            ease: 'none',
            scrollTrigger: {
              trigger: el.parentElement ?? el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.65,
              invalidateOnRefresh: true,
            },
          },
        )
      })

      // 5. Scroll-scrubbed 3D card perspective lift (full opacity retained cleanly)
      gsap.utils.toArray<HTMLElement>('.lenis-card-3d').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 26, rotateX: 9, scale: 0.95, transformPerspective: 1100 },
          {
            y: 0,
            rotateX: 0,
            scale: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 98%',
              end: 'top 66%',
              scrub: 0.5,
              invalidateOnRefresh: true,
            },
          },
        )
      })

      // 6. Smooth upward kinetic reveal preserving full opacity
      gsap.utils.toArray<HTMLElement>('.lenis-reveal').forEach((el) => {
        gsap.from(el, {
          y: 22,
          duration: 0.55,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 96%',
            once: true,
          },
        })
      })
    }, root)

    const refreshEarly = window.setTimeout(() => ScrollTrigger.refresh(), 220)
    const refreshLate = window.setTimeout(() => ScrollTrigger.refresh(), 780)

    return () => {
      window.clearTimeout(refreshEarly)
      window.clearTimeout(refreshLate)
      ctx.revert()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/**
 * Interactive 3D Hovering Stage Card driven by Framer Motion springs (`useMotionValue` +
 * `useSpring` + `useTransform`) for damped 3D tilt, specular cursor glare, and ambient float.
 */
export function Spatial3DCard({
  children,
  className = '',
  ambientFloat = false,
  intensity = 8,
}: {
  children: ReactNode
  className?: string
  ambientFloat?: boolean
  intensity?: number
}) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const mouseX = useMotionValue(0.5)
  const mouseY = useMotionValue(0.5)
  const isHovering = useMotionValue(0)

  // Scroll-driven 3D depth & glare response so touch phones get full 3D motion on scroll
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start end', 'end start'],
  })
  const scrollTiltX = useTransform(scrollYProgress, [0, 0.5, 1], [5.5, 0, -5.5])
  const scrollSweepX = useTransform(scrollYProgress, [0.15, 0.85], [15, 85])
  const scrollSweepOpacity = useTransform(scrollYProgress, [0.1, 0.5, 0.9], [0, 0.55, 0])

  const springCfg = { stiffness: 240, damping: 24, mass: 0.7 }
  const smoothX = useSpring(mouseX, springCfg)
  const smoothY = useSpring(mouseY, springCfg)
  const smoothHover = useSpring(isHovering, { stiffness: 300, damping: 26 })
  const smoothScrollTilt = useSpring(scrollTiltX, { stiffness: 180, damping: 26 })

  const pointerRotateY = useTransform(smoothX, [0, 1], [-intensity, intensity])
  const pointerRotateX = useTransform(smoothY, [0, 1], [intensity, -intensity])
  const combinedRotateX = useTransform(
    [pointerRotateX, smoothScrollTilt],
    ([px, sx]) => (px as number) + (sx as number),
  )
  const combinedGlareOpacity = useTransform(
    [smoothHover, scrollSweepOpacity],
    ([h, s]) => Math.max(h as number, s as number),
  )

  const glareX = useTransform(
    [smoothX, scrollSweepX, smoothHover],
    ([mx, sx, h]) => {
      const m = ((mx as number) * 100)
      return (h as number) > 0.1 ? m : (sx as number)
    },
  )
  const glareY = useTransform(smoothY, [0, 1], [20, 80])
  const glareBg = useMotionTemplate`radial-gradient(280px circle at ${glareX}% ${glareY}%, rgba(255,152,162,0.18), rgba(56,217,255,0.08) 45%, transparent 72%)`

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!cardRef.current) return
      const rect = cardRef.current.getBoundingClientRect()
      mouseX.set((e.clientX - rect.left) / Math.max(1, rect.width))
      mouseY.set((e.clientY - rect.top) / Math.max(1, rect.height))
      isHovering.set(1)
    },
    [mouseX, mouseY, isHovering],
  )

  const handlePointerLeave = useCallback(() => {
    mouseX.set(0.5)
    mouseY.set(0.5)
    isHovering.set(0)
  }, [mouseX, mouseY, isHovering])

  return (
    <div className="stage-3d">
      <motion.div
        ref={cardRef}
        onPointerDown={handlePointerMove}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        onPointerLeave={handlePointerLeave}
        style={{
          rotateX: combinedRotateX,
          rotateY: pointerRotateY,
          transformPerspective: 1100,
          transformStyle: 'preserve-3d',
        }}
        whileHover={{ z: 16 }}
        whileTap={{ scale: 0.985, z: 12 }}
        className={`relative hover-3d-object ${ambientFloat ? 'float-3d-ambient' : ''} ${className}`}
      >
        <motion.div
          aria-hidden="true"
          style={{
            opacity: combinedGlareOpacity,
            background: glareBg,
          }}
          className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]"
        />
        {children}
      </motion.div>
    </div>
  )
}

/**
 * Splits display text into interactive Framer Motion spring 3D characters that respond
 * smoothly to viewport entrance (desktop & mobile) as well as hover & touch taps.
 */
export function Kinetic3DText({
  text,
  className = '',
}: {
  text: string
  className?: string
}) {
  let charCounter = 0
  return (
    <span className={`inline-block [perspective:900px] ${className}`}>
      {text.split(' ').map((word, wIdx, words) => (
        <span key={`${word}-${wIdx}`} className="inline-block whitespace-nowrap">
          {Array.from(word).map((ch, cIdx) => {
            const delaySec = Math.min(charCounter * 0.012, 0.34)
            charCounter += 1
            return (
              <motion.span
                key={`${wIdx}-${cIdx}`}
                initial={{ opacity: 0, y: 14, rotateX: -36 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                whileHover={{
                  y: -6,
                  scale: 1.12,
                  color: '#ff98a2',
                  transition: { type: 'spring', stiffness: 460, damping: 18 },
                }}
                whileTap={{
                  y: -6,
                  scale: 1.12,
                  color: '#ff98a2',
                  transition: { type: 'spring', stiffness: 460, damping: 18 },
                }}
                transition={{
                  type: 'spring',
                  stiffness: 300,
                  damping: 22,
                  delay: delaySec,
                }}
                className="char-3d"
              >
                {ch}
              </motion.span>
            )
          })}
          {wIdx < words.length - 1 && <span>&nbsp;</span>}
        </span>
      ))}
    </span>
  )
}

/**
 * Lenis.dev-inspired pure black + coral-pink architectural grid backdrop for scrollable pages
 * (strictly disabled on the fullscreen 3D globe page /).
 */
export function LenisAmbientBackdrop() {
  const location = useLocation()
  if (location.pathname === '/') return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[radial-gradient(ellipse_90%_55%_at_50%_-5%,rgba(190,24,93,0.34),rgba(18,3,10,0.88)_52%,#000000_95%)]"
    >
      {/* Subtle Rose-Tinted Architectural Hairline Grid */}
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,140,180,0.65) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,140,180,0.65) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />
      {/* Rich Blackpink Dark-Rose & Magenta Radial Auras */}
      <div className="absolute -top-32 sm:-top-44 left-1/2 h-[420px] sm:h-[600px] w-[135vw] sm:w-[920px] -translate-x-1/2 rounded-full bg-[#db2777]/[0.24] blur-[120px] sm:blur-[150px]" />
      <div className="absolute top-[38%] -left-24 h-[320px] sm:h-[460px] w-[320px] sm:w-[460px] rounded-full bg-[#9d174d]/[0.24] blur-[120px] sm:blur-[150px]" />
      <div className="absolute bottom-[-120px] sm:bottom-[-180px] right-[-80px] sm:right-[-120px] h-[340px] sm:h-[500px] w-[340px] sm:w-[500px] rounded-full bg-[#ff4d8d]/[0.18] blur-[110px] sm:blur-[150px]" />
    </div>
  )
}

/**
 * Hardware-accelerated Framer Motion `useScroll` + `useSpring` scroll progress bar
 * (hidden on fullscreen non-scrolling 3D globe page /).
 */
export function LenisScrollProgress() {
  const location = useLocation()
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  })

  if (location.pathname === '/') return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 right-0 z-50 h-[3px] bg-white/5"
    >
      <motion.div
        style={{ scaleX, transformOrigin: '0% 50%' }}
        className="h-full w-full bg-gradient-to-r from-[#ff98a2] via-[#ffd1d6] to-[#38D9FF]"
      />
    </div>
  )
}

/**
 * Custom #ff98a2 trailing circular cursor ring on desktop pointers, plus tactile
 * coral-pink tap ripple halo on mobile touchscreens (hidden on 3D globe /).
 */
export function LenisCursorRing() {
  const location = useLocation()
  const ringRef = useRef<HTMLDivElement | null>(null)
  const [visible, setVisible] = useState(false)
  const [touchRipple, setTouchRipple] = useState<{ x: number; y: number; id: number } | null>(null)
  const isGlobeRoute = location.pathname === '/'

  useEffect(() => {
    if (isGlobeRoute) return
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return

    const onTouch = (e: TouchEvent) => {
      const touch = e.touches[0]
      if (!touch) return
      setTouchRipple({ x: touch.clientX, y: touch.clientY, id: Date.now() })
    }
    window.addEventListener('touchstart', onTouch, { passive: true })

    const isFinePointer = window.matchMedia('(pointer: fine)').matches
    if (!isFinePointer) {
      return () => window.removeEventListener('touchstart', onTouch)
    }

    let targetX = window.innerWidth / 2
    let targetY = window.innerHeight / 2
    let currX = targetX
    let currY = targetY
    let rafId = 0

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      targetX = e.clientX
      targetY = e.clientY
      if (!visible) setVisible(true)
    }

    const onLeave = () => setVisible(false)

    const loop = () => {
      currX += (targetX - currX) * 0.18
      currY += (targetY - currY) * 0.18
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${currX - 18}px, ${currY - 18}px, 0)`
      }
      rafId = requestAnimationFrame(loop)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    rafId = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('touchstart', onTouch)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [visible, isGlobeRoute])

  useEffect(() => {
    if (!touchRipple) return
    const timer = window.setTimeout(() => setTouchRipple(null), 460)
    return () => window.clearTimeout(timer)
  }, [touchRipple])

  if (isGlobeRoute) return null

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden="true"
        className={`pointer-events-none fixed left-0 top-0 z-[60] hidden lg:block h-9 w-9 rounded-full border border-[#ff98a2]/80 shadow-[0_0_16px_rgba(255,152,162,0.3)] transition-opacity duration-200 ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {touchRipple && (
        <div
          key={touchRipple.id}
          aria-hidden="true"
          style={{
            left: touchRipple.x - 22,
            top: touchRipple.y - 22,
          }}
          className="pointer-events-none fixed z-[60] lg:hidden h-11 w-11 rounded-full border-2 border-[#ff98a2]/85 animate-ping"
        />
      )}
    </>
  )
}

/**
 * Spatial dark-space opening curtain with staggered kinetic branding, 3D hovering logo
 * emblem, gradient loader bar sweep, and smooth clip-path shutter exit.
 */
export function LenisIntroCurtain() {
  const [done, setDone] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('tripmind_intro_seen') === '1'
    } catch {
      return false
    }
  })
  const [exiting, setExiting] = useState(false)
  const [barFull, setBarFull] = useState(false)

  useEffect(() => {
    if (done) return
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) {
      setDone(true)
      return
    }
    const t0 = window.setTimeout(() => setBarFull(true), 60)
    const t1 = window.setTimeout(() => setExiting(true), 820)
    const t2 = window.setTimeout(() => {
      setDone(true)
      try {
        sessionStorage.setItem('tripmind_intro_seen', '1')
      } catch {
        // ignore
      }
    }, 1480)
    return () => {
      window.clearTimeout(t0)
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [done])

  if (done) return null

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-[radial-gradient(circle_at_50%_38%,#2b0617_0%,#0b0106_55%,#000000_100%)] text-[#efefef] transition-all duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] ${
        exiting ? '-translate-y-full opacity-0 scale-105' : 'translate-y-0 opacity-100 scale-100'
      }`}
    >
      {/* Ambient Orbital Glow */}
      <div className="absolute h-80 w-80 sm:h-[480px] sm:w-[480px] rounded-full bg-gradient-to-tr from-[#ec4899]/30 via-[#ff98a2]/20 to-transparent blur-[95px] animate-pulse" />

      <div className="relative z-10 text-center space-y-5 px-6 max-w-md w-full stage-3d">
        <div className="float-3d-ambient inline-block">
          <img
            src="/tripmind-logo.jpg"
            alt="TripMind AI"
            className="mx-auto h-36 sm:h-48 w-auto rounded-2xl border border-[#38D9FF]/40 shadow-[0_28px_70px_rgba(56,217,255,0.28)] object-cover"
          />
        </div>

        <div className="space-y-1.5">
          <p className="font-anton text-2xl sm:text-4xl font-extrabold uppercase tracking-[0.14em] text-white">
            TRIPMIND <span className="text-[#ff98a2]">AI</span>
          </p>
          <p className="font-panchang text-[10px] sm:text-xs font-medium uppercase tracking-[0.3em] text-[#38D9FF]">
            Explore the World • Spatial Travel OS
          </p>
        </div>

        <div className="mx-auto h-1 w-48 sm:w-56 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full bg-gradient-to-r from-[#ff98a2] via-[#f9c5ca] to-[#38D9FF] transition-all duration-700 ease-out ${
              barFull ? 'w-full' : 'w-0'
            }`}
          />
        </div>
      </div>
    </div>
  )
}
