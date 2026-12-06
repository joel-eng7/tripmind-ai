import { Suspense, lazy, useEffect } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Globe, Lock } from 'lucide-react'
import { Layout } from './components/Layout'
import { TripProvider, useTrip } from './context/TripContext'
import { LandingPage } from './pages/LandingPage'

const ExplorePage = lazy(() =>
  import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage })),
)
const CountryDiscoveryPage = lazy(() =>
  import('./pages/CountryDiscoveryPage').then((m) => ({
    default: m.CountryDiscoveryPage,
  })),
)
const DestinationOverviewPage = lazy(() =>
  import('./pages/DestinationOverviewPage').then((m) => ({
    default: m.DestinationOverviewPage,
  })),
)
const PlanTripPage = lazy(() =>
  import('./pages/PlanTripPage').then((m) => ({ default: m.PlanTripPage })),
)
const ItineraryPage = lazy(() =>
  import('./pages/ItineraryPage').then((m) => ({ default: m.ItineraryPage })),
)
const StayPage = lazy(() =>
  import('./pages/StayPage').then((m) => ({ default: m.StayPage })),
)
const FoodPage = lazy(() =>
  import('./pages/FoodPage').then((m) => ({ default: m.FoodPage })),
)
const TransportPage = lazy(() =>
  import('./pages/TransportPage').then((m) => ({ default: m.TransportPage })),
)
const EssentialsPage = lazy(() =>
  import('./pages/EssentialsPage').then((m) => ({ default: m.EssentialsPage })),
)
const CulturePage = lazy(() =>
  import('./pages/CulturePage').then((m) => ({ default: m.CulturePage })),
)
const TripSummaryPage = lazy(() =>
  import('./pages/TripSummaryPage').then((m) => ({ default: m.TripSummaryPage })),
)
const BookingCenterPage = lazy(() =>
  import('./pages/BookingCenterPage').then((m) => ({ default: m.BookingCenterPage })),
)
const HiddenGemsPage = lazy(() =>
  import('./pages/HiddenGemsPage').then((m) => ({ default: m.HiddenGemsPage })),
)
const OfflineTravelPage = lazy(() =>
  import('./pages/OfflineTravelPage').then((m) => ({ default: m.OfflineTravelPage })),
)
const LegalPoliciesPage = lazy(() =>
  import('./pages/LegalPoliciesPage').then((m) => ({ default: m.LegalPoliciesPage })),
)
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
)

function RouteFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm font-medium text-[#38D9FF] animate-pulse">
      Loading TripMind AI module…
    </div>
  )
}

function RequireSignIn({ children }: { children: React.ReactNode }) {
  const { user, authLoading, requestAuthAccess } = useTrip()
  const location = useLocation()

  useEffect(() => {
    if (!authLoading && !user) {
      requestAuthAccess(
        'Sign in or create a free account to search destinations, explore cities, plan itineraries, or book travel.',
        { path: `${location.pathname}${location.search}`, state: location.state },
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, location.pathname, location.search])

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center text-sm font-medium text-[#38D9FF] animate-pulse">
        Checking your TripMind AI session…
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="space-glass rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ff98a2]/15 text-[#ff98a2]">
            <Lock className="h-6 w-6" />
          </span>
          <h1 className="font-panchang text-xl sm:text-2xl font-bold uppercase text-white">
            Sign In Required to Search &amp; Explore
          </h1>
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
            Anyone can explore our 3D Earth Globe first. To search worldwide cities, unlock AI
            itineraries, discover Hidden Gems, use Offline Mode, or manage bookings, please sign in
            or create a free account.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                requestAuthAccess(
                  'Sign in or create a free account to continue.',
                  { path: `${location.pathname}${location.search}`, state: location.state },
                )
              }
              className="rounded-full bg-[#ff98a2] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:brightness-105 transition"
            >
              Sign In / Create Account
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#38D9FF]/40 bg-[#38D9FF]/12 px-5 py-2.5 text-xs font-semibold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-black transition"
            >
              <Globe className="h-3.5 w-3.5" />
              Back to 3D Globe
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

function AnimatedRoutes() {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <Suspense fallback={<RouteFallback />}>
          <Routes location={location}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/explore" element={<RequireSignIn><ExplorePage /></RequireSignIn>} />
            <Route path="/discover/:countryId" element={<RequireSignIn><CountryDiscoveryPage /></RequireSignIn>} />
            <Route path="/destination/:city" element={<RequireSignIn><DestinationOverviewPage /></RequireSignIn>} />
            <Route path="/plan" element={<RequireSignIn><PlanTripPage /></RequireSignIn>} />
            <Route path="/itinerary/:id" element={<RequireSignIn><ItineraryPage /></RequireSignIn>} />
            <Route path="/booking" element={<RequireSignIn><BookingCenterPage /></RequireSignIn>} />
            <Route path="/hidden-gems" element={<RequireSignIn><HiddenGemsPage /></RequireSignIn>} />
            <Route path="/offline" element={<RequireSignIn><OfflineTravelPage /></RequireSignIn>} />
            <Route path="/stay" element={<RequireSignIn><StayPage /></RequireSignIn>} />
            <Route path="/food" element={<RequireSignIn><FoodPage /></RequireSignIn>} />
            <Route path="/transport" element={<RequireSignIn><TransportPage /></RequireSignIn>} />
            <Route path="/essentials" element={<RequireSignIn><EssentialsPage /></RequireSignIn>} />
            <Route path="/culture" element={<RequireSignIn><CulturePage /></RequireSignIn>} />
            <Route path="/trip/:id" element={<RequireSignIn><TripSummaryPage /></RequireSignIn>} />
            <Route path="/legal/:doc" element={<LegalPoliciesPage />} />
            <Route path="/support" element={<LegalPoliciesPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  )
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <TripProvider>
          <Layout>
            <AnimatedRoutes />
          </Layout>
        </TripProvider>
      </BrowserRouter>
    </MotionConfig>
  )
}

export default App
