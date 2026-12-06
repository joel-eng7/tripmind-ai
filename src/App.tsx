import { Suspense, lazy } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/Layout'
import { TripProvider } from './context/TripContext'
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
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/discover/:countryId" element={<CountryDiscoveryPage />} />
            <Route path="/destination/:city" element={<DestinationOverviewPage />} />
            <Route path="/plan" element={<PlanTripPage />} />
            <Route path="/itinerary/:id" element={<ItineraryPage />} />
            <Route path="/booking" element={<BookingCenterPage />} />
            <Route path="/hidden-gems" element={<HiddenGemsPage />} />
            <Route path="/offline" element={<OfflineTravelPage />} />
            <Route path="/stay" element={<StayPage />} />
            <Route path="/food" element={<FoodPage />} />
            <Route path="/transport" element={<TransportPage />} />
            <Route path="/essentials" element={<EssentialsPage />} />
            <Route path="/culture" element={<CulturePage />} />
            <Route path="/trip/:id" element={<TripSummaryPage />} />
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
