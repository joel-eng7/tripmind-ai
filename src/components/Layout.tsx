import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronDown,
  Compass,
  CreditCard,
  Globe,
  Hotel,
  Landmark,
  LocateFixed,
  MapPin,
  Menu,
  Route,
  ShieldAlert,
  Sparkles,
  Train,
  User,
  UserCheck,
  Utensils,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { useTrip } from '../context/TripContext'
import { CITY_BY_ID } from '../data/countries'
import { CURRENCY_CATALOG, getCurrencyByCode } from '../services/currencyService'
import { PRESET_HOME_LOCATIONS } from '../services/weatherAndGeoService'
import { AiAssistantDrawer } from './AiAssistantDrawer'
import { AuthModal } from './AuthModal'
import {
  LenisAmbientBackdrop,
  LenisCursorRing,
  LenisIntroCurtain,
  LenisScrollProgress,
  useLenisScroll,
} from './motion/LenisEffects'

export function Layout({ children }: { children: React.ReactNode }) {
  useLenisScroll()
  const {
    activeCityId,
    homeLocation,
    currentLocation,
    homeCurrencyCode,
    activeLocalCurrencyCode,
    fxRates,
    welcomeBannerVisible,
    confirmHomeLocation,
    dismissWelcomeBanner,
    setHomeCurrencyOverride,
    setLocalCurrencyOverride,
    setSimulatedCurrentLocation,
    homeStatus,
    detectHomeLocation,
    setManualHomeLocation,
    selectedDestinations,
    currentTrip,
    setAssistantOpen,
    resetDemoTrip,
    effectiveOfflineMode,
    manualOfflineMode,
    setManualOfflineMode,
    pendingSyncCount,
    user,
    setAuthModalOpen,
    requestAuthAccess,
  } = useTrip()

  function guardNavClick(
    e: React.MouseEvent,
    to: string,
    closeMenus?: () => void,
  ) {
    closeMenus?.()
    if (!user && to !== '/') {
      e.preventDefault()
      requestAuthAccess(
        'Sign in or create a free account to search destinations, explore hidden gems, plan trips, and book travel.',
        { path: to },
      )
    }
  }
  const homeCurrency = getCurrencyByCode(homeCurrencyCode)
  const localCurrency = getCurrencyByCode(activeLocalCurrencyCode)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [homePopoverOpen, setHomePopoverOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const activeCity = CITY_BY_ID[activeCityId] ?? currentTrip.city

  const navItems = [
    { to: '/', label: '3D Globe' },
    { to: '/explore', label: 'Explore', hasMenu: true },
    { to: '/hidden-gems', label: 'Hidden Gems' },
    { to: '/plan', label: 'AI Planner' },
    { to: `/itinerary/${currentTrip.id}`, label: 'Dashboard', matchPrefix: '/itinerary' },
    { to: '/booking', label: 'Book & Pay' },
    { to: '/offline', label: 'Offline' },
  ]

  return (
    <div className="relative min-h-screen flex flex-col bg-gradient-to-br from-[#18040d] via-[#070104] to-[#000000] text-[#efefef] overflow-x-clip">
      <LenisIntroCurtain />
      <LenisAmbientBackdrop />
      <LenisScrollProgress />
      <LenisCursorRing />

      {/* Lenis-Style Minimal High-Contrast Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#ff4d8d]/20 bg-[#090105]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
          {/* Brand Wordmark */}
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0">
            <img
              src="/tripmind-logo.jpg"
              alt="TripMind AI logo"
              className="h-8 w-11 sm:h-9 sm:w-14 rounded-lg object-cover border border-[#38D9FF]/45 shadow-[0_0_14px_rgba(56,217,255,0.22)] shrink-0"
            />
            <div className="leading-none">
              <span className="font-panchang text-[11px] sm:text-sm font-bold tracking-wider uppercase text-white whitespace-nowrap">
                TripMind <span className="text-[#ff98a2]">AI</span>
              </span>
              <p className="hidden xl:block text-[9px] uppercase tracking-[0.2em] text-[#b0b0b0] mt-0.5">
                Explore the World • Let AI Plan
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-5 font-ui" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const active =
                item.to === '/'
                  ? location.pathname === '/'
                  : item.matchPrefix
                    ? location.pathname.startsWith(item.matchPrefix)
                    : location.pathname === item.to ||
                      (item.to === '/explore' &&
                        (location.pathname.startsWith('/destination') ||
                          location.pathname.startsWith('/discover')))

              if (item.hasMenu) {
                return (
                  <div
                    key={item.label}
                    className="relative"
                    onMouseEnter={() => setMoreOpen(true)}
                    onMouseLeave={() => setMoreOpen(false)}
                  >
                    <NavLink
                      to={item.to}
                      onClick={(e) => guardNavClick(e, item.to, () => setMoreOpen(false))}
                      className={`relative inline-flex items-center gap-1 py-1.5 text-xs font-medium transition ${
                        active ? 'text-[#ff98a2]' : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                      {active && (
                        <motion.span
                          layoutId="nav-active-pill"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-[#ff98a2] to-[#38D9FF]"
                        />
                      )}
                    </NavLink>
                    {moreOpen && (
                      <div className="absolute left-0 top-full pt-2 w-64 z-50">
                        <div className="rounded-xl border border-white/15 bg-[#09142B]/95 backdrop-blur-xl p-2 shadow-2xl space-y-1">
                          <Link
                            to="/discover/japan"
                            onClick={(e) => guardNavClick(e, '/discover/japan', () => setMoreOpen(false))}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#F4F7FF] hover:bg-white/5"
                          >
                            <MapPin className="h-4 w-4 text-[#38D9FF]" />
                            City Discovery Map (Japan)
                          </Link>
                          <Link
                            to="/explore"
                            onClick={(e) => guardNavClick(e, '/explore', () => setMoreOpen(false))}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#F4F7FF] hover:bg-white/5"
                          >
                            <Compass className="h-4 w-4 text-[#38D9FF]" />
                            All Countries & Destinations
                          </Link>
                          <Link
                            to="/hidden-gems"
                            onClick={(e) => guardNavClick(e, '/hidden-gems', () => setMoreOpen(false))}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#F4F7FF] hover:bg-white/5"
                          >
                            <Sparkles className="h-4 w-4 text-[#ff98a2]" />
                            Hidden Gems Discovery
                          </Link>
                          <Link
                            to="/stay"
                            onClick={(e) => guardNavClick(e, '/stay', () => setMoreOpen(false))}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#F4F7FF] hover:bg-white/5"
                          >
                            <Hotel className="h-4 w-4 text-[#38D9FF]" />
                            Hotels &amp; Stays
                          </Link>
                          <Link
                            to="/food"
                            onClick={(e) => guardNavClick(e, '/food', () => setMoreOpen(false))}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#F4F7FF] hover:bg-white/5"
                          >
                            <Utensils className="h-4 w-4 text-[#38D9FF]" />
                            Food &amp; Local Dining
                          </Link>
                          <Link
                            to="/transport"
                            onClick={(e) => guardNavClick(e, '/transport', () => setMoreOpen(false))}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#F4F7FF] hover:bg-white/5"
                          >
                            <Train className="h-4 w-4 text-[#38D9FF]" />
                            Transport & Inter-City Transit
                          </Link>
                          <Link
                            to="/essentials"
                            onClick={(e) => guardNavClick(e, '/essentials', () => setMoreOpen(false))}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#F4F7FF] hover:bg-white/5"
                          >
                            <ShieldAlert className="h-4 w-4 text-rose-400" />
                            Nearby Essentials & SOS
                          </Link>
                          <Link
                            to={`/trip/${currentTrip.id}`}
                            onClick={(e) => guardNavClick(e, `/trip/${currentTrip.id}`, () => setMoreOpen(false))}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#F4F7FF] hover:bg-white/5"
                          >
                            <Route className="h-4 w-4 text-[#9270FF]" />
                            Trip Summary & Export
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                )
              }

              return (
                <NavLink
                  key={item.label}
                  to={item.to}
                  onClick={(e) => guardNavClick(e, item.to)}
                  className={`relative py-1.5 text-xs font-medium transition ${
                    active ? 'text-[#ff98a2]' : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-[#ff98a2] to-[#38D9FF]"
                    />
                  )}
                </NavLink>
              )
            })}
          </nav>

          {/* Right Utility Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {selectedDestinations.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/plan')}
                className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[#38D9FF]/40 bg-[#38D9FF]/12 px-3 py-1 text-xs font-semibold text-[#38D9FF] hover:bg-[#38D9FF]/20 transition"
              >
                <span>{selectedDestinations.length} Selected</span>
              </button>
            )}

            {/* Home Location & Dual Currency Origin Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setHomePopoverOpen((v) => !v)}
                className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full border border-white/15 bg-[#0C1833] px-2.5 sm:px-3 py-1.5 font-ui text-[11px] sm:text-xs font-medium text-[#F4F7FF] hover:border-[#ff98a2]/60 transition"
                aria-label="Home Location and Currency Settings"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="max-w-[66px] sm:max-w-[95px] truncate">{currentLocation.city}</span>
                <span className="hidden sm:inline font-mono text-[10px] text-[#ff98a2]">
                  {localCurrency.code === homeCurrency.code
                    ? `${homeCurrency.code} ${homeCurrency.symbol}`
                    : `${localCurrency.code} → ${homeCurrency.code}`}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>

              {homePopoverOpen && (
                <div
                  data-lenis-prevent
                  className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-auto sm:mt-2 w-[calc(100vw-2rem)] sm:w-96 max-h-[75dvh] overflow-y-auto rounded-2xl border border-white/15 bg-[#080c16]/96 backdrop-blur-xl p-4 shadow-2xl z-50 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        Permanent Home Country & Currency
                      </p>
                      <p className="text-xs font-semibold text-white mt-0.5">
                        {homeLocation.label} ({homeCurrency.code} {homeCurrency.symbol})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={detectHomeLocation}
                      disabled={homeStatus === 'detecting'}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#ff98a2]/45 bg-[#ff98a2]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#ff98a2] hover:bg-[#ff98a2] hover:text-black transition"
                    >
                      <LocateFixed className="h-3.5 w-3.5" />
                      {homeStatus === 'detecting' ? 'Locating…' : 'Detect GPS'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="home-location-select"
                        className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] mb-1"
                      >
                        Home Country
                      </label>
                      <select
                        id="home-location-select"
                        value={homeLocation.label}
                        onChange={(e) => {
                          const match = PRESET_HOME_LOCATIONS.find(
                            (p) => p.label === e.target.value,
                          )
                          if (match) setManualHomeLocation(match)
                        }}
                        className="w-full rounded-lg border border-white/15 bg-[#050B18] px-2 py-2 text-xs font-medium text-white focus:border-[#ff98a2] focus:outline-none"
                      >
                        {!PRESET_HOME_LOCATIONS.some((p) => p.label === homeLocation.label) && (
                          <option value={homeLocation.label}>{homeLocation.label}</option>
                        )}
                        {PRESET_HOME_LOCATIONS.map((loc) => (
                          <option key={loc.label} value={loc.label}>
                            {loc.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="home-currency-select"
                        className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] mb-1"
                      >
                        Home Currency
                      </label>
                      <select
                        id="home-currency-select"
                        value={homeCurrencyCode}
                        onChange={(e) => setHomeCurrencyOverride(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#050B18] px-2 py-2 text-xs font-medium text-white focus:border-[#ff98a2] focus:outline-none"
                      >
                        {Object.values(CURRENCY_CATALOG).map((cur) => (
                          <option key={cur.code} value={cur.code}>
                            {cur.code} ({cur.symbol.trim()}) — {cur.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Current Location / Travel Simulation Override */}
                  <div className="border-t border-white/10 pt-2.5 grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="current-location-select"
                        className="block text-[10px] font-bold uppercase tracking-wider text-[#38D9FF] mb-1"
                      >
                        Current Location
                      </label>
                      <select
                        id="current-location-select"
                        value={currentLocation.label}
                        onChange={(e) => {
                          const match = PRESET_HOME_LOCATIONS.find(
                            (p) => p.label === e.target.value,
                          )
                          if (match) setSimulatedCurrentLocation(match)
                        }}
                        className="w-full rounded-lg border border-white/15 bg-[#050B18] px-2 py-2 text-xs font-medium text-white focus:border-[#38D9FF] focus:outline-none"
                      >
                        {!PRESET_HOME_LOCATIONS.some((p) => p.label === currentLocation.label) && (
                          <option value={currentLocation.label}>{currentLocation.label}</option>
                        )}
                        {PRESET_HOME_LOCATIONS.map((loc) => (
                          <option key={`cur-${loc.label}`} value={loc.label}>
                            {loc.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="local-currency-select"
                        className="block text-[10px] font-bold uppercase tracking-wider text-[#38D9FF] mb-1"
                      >
                        Local Display FX
                      </label>
                      <select
                        id="local-currency-select"
                        value={localCurrency.code}
                        onChange={(e) =>
                          setLocalCurrencyOverride(e.target.value === 'AUTO' ? null : e.target.value)
                        }
                        className="w-full rounded-lg border border-white/15 bg-[#050B18] px-2 py-2 text-xs font-medium text-white focus:border-[#38D9FF] focus:outline-none"
                      >
                        <option value="AUTO">Auto ({localCurrency.code})</option>
                        {Object.values(CURRENCY_CATALOG).map((cur) => (
                          <option key={`loc-${cur.code}`} value={cur.code}>
                            {cur.code} ({cur.symbol.trim()})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-[#94A3B8]">
                    <span>FX Source: {fxRates.source}</span>
                    <span>
                      {homeCurrency.code} 1 = {localCurrency.code}{' '}
                      {((fxRates.rates[localCurrency.code] ?? 1) / (fxRates.rates[homeCurrency.code] ?? 1)).toFixed(2)}
                    </span>
                  </div>

                  <div className="border-t border-white/10 pt-2.5">
                    <p className="text-[11px] text-[#94A3B8]">
                      Active Trip:{' '}
                      <span className="text-white font-semibold">
                        {(currentTrip.selectedCities ?? [currentTrip.city])
                          .map((c) => c.name)
                          .join(' → ')}
                      </span>{' '}
                      ({currentTrip.days.length} days)
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to={`/itinerary/${currentTrip.id}`}
                      onClick={() => setHomePopoverOpen(false)}
                      className="rounded-lg bg-[#38D9FF] px-3 py-2 text-center text-xs font-semibold text-[#050B18] hover:bg-[#62E3FF]"
                    >
                      Open Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoTrip()
                        setHomePopoverOpen(false)
                      }}
                      className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-[#E2E8F0] hover:bg-white/5"
                    >
                      Reset Demo ({activeCity.name})
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setManualOfflineMode(!manualOfflineMode)}
              title={
                effectiveOfflineMode
                  ? 'Offline Mode Active — Click to switch online'
                  : 'Online Mode — Click to test Offline Mode'
              }
              aria-label="Toggle Offline Travel Mode"
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-ui text-[11px] font-bold transition ${
                effectiveOfflineMode
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                  : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300 hover:border-emerald-400/60'
              }`}
            >
              {effectiveOfflineMode ? (
                <WifiOff className="h-3.5 w-3.5" />
              ) : (
                <Wifi className="h-3.5 w-3.5" />
              )}
              <span>{effectiveOfflineMode ? 'Offline' : 'Online'}</span>
              {pendingSyncCount > 0 && (
                <span className="rounded-full bg-[#ff98a2] px-1.5 text-[9px] font-extrabold text-black">
                  {pendingSyncCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              aria-label={user ? `Account ${user.name}` : 'Sign In or Create Account'}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-ui text-xs font-semibold transition ${
                user
                  ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20'
                  : 'border-white/15 bg-white/5 text-[#efefef] hover:border-[#ff98a2]'
              }`}
            >
              {user ? (
                <UserCheck className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <User className="h-3.5 w-3.5 text-[#ff98a2]" />
              )}
              <span className="max-w-[90px] truncate">
                {user ? user.name.split(' ')[0] : 'Sign In'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  requestAuthAccess('Sign in or create a free account to ask TripMind AI Assistant.')
                  return
                }
                setAssistantOpen(true)
              }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#9270FF]/40 bg-[#9270FF]/15 px-3 py-1.5 font-ui text-xs font-semibold text-[#E9E4FF] hover:bg-[#9270FF]/25 transition"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#38D9FF]" />
              <span>AI Assistant</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden rounded-lg border border-white/15 bg-[#0C1833] p-2 text-white"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown with Spring Curtain */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="lg:hidden border-t border-[#ff4d8d]/20 bg-[#080106]/95 backdrop-blur-xl px-4 py-3 grid grid-cols-2 gap-2 shadow-2xl"
            >
              {[
                { to: '/', label: '3D Globe', icon: Globe },
                { to: '/explore', label: 'Explore', icon: Compass },
                { to: '/hidden-gems', label: 'Hidden Gems', icon: Sparkles },
                { to: '/offline', label: 'Offline Mode', icon: WifiOff },
                { to: '/discover/japan', label: 'City Map', icon: MapPin },
                { to: '/plan', label: 'AI Planner', icon: Route },
                { to: `/itinerary/${currentTrip.id}`, label: 'Dashboard', icon: Route },
                { to: '/booking', label: 'Book & Pay', icon: CreditCard },
                { to: '/stay', label: 'Stay', icon: Hotel },
                { to: '/food', label: 'Food', icon: Utensils },
                { to: '/transport', label: 'Transport', icon: Train },
                { to: '/essentials', label: 'Essentials', icon: ShieldAlert },
                { to: '/culture', label: 'Culture', icon: Landmark },
              ].map((item, idx) => {
                const Icon = item.icon
                return (
                  <motion.div
                    key={item.label}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.02, type: 'spring', stiffness: 380, damping: 26 }}
                  >
                    <NavLink
                      to={item.to}
                      onClick={(e) => guardNavClick(e, item.to, () => setMobileMenuOpen(false))}
                      className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0D1A35]/90 px-3 py-2 text-xs font-medium text-[#F4F7FF] active:scale-95 transition"
                    >
                      <Icon className="h-4 w-4 text-[#38D9FF]" />
                      {item.label}
                    </NavLink>
                  </motion.div>
                )
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  setAuthModalOpen(true)
                }}
                className="col-span-2 flex items-center justify-center gap-2 rounded-lg border border-[#ff98a2]/40 bg-[#ff98a2]/15 px-3 py-2 text-xs font-bold text-[#ff98a2]"
              >
                {user ? <UserCheck className="h-4 w-4" /> : <User className="h-4 w-4" />}
                {user ? `Account: ${user.name} (Synced)` : 'Sign In / Cloud Sync'}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Welcome Detected Home Country Toast */}
      {welcomeBannerVisible && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-emerald-400/35 bg-[#07121c]/95 backdrop-blur-xl px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <p className="text-[#efefef]">
              <strong>Welcome!</strong> We’ve detected your location in{' '}
              <strong className="text-white">{homeLocation.country}</strong> (
              <span className="text-[#ff98a2] font-semibold">
                {homeCurrency.code} {homeCurrency.symbol} — {homeCurrency.name}
              </span>
              ).
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={confirmHomeLocation}
              className="rounded-full bg-[#ff98a2] px-3 py-1 text-[11px] font-bold text-black hover:brightness-105"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => {
                dismissWelcomeBanner()
                setHomePopoverOpen(true)
              }}
              className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-medium text-[#b0b0b0] hover:text-white"
            >
              Change
            </button>
          </div>
        </div>
      )}

      <main className={`relative z-10 flex-1 ${location.pathname === '/' ? '' : 'pb-16 md:pb-0'}`}>
        {children}
      </main>

      {location.pathname !== '/' && (
        <footer className="relative z-10 border-t border-[#ff4d8d]/18 bg-gradient-to-r from-[#0d0207] via-[#040002] to-[#0d0207] py-8 px-4 text-xs text-[#b0b0b0]">
          <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/tripmind-logo.jpg"
                alt="TripMind AI logo"
                className="h-7 w-11 rounded-md object-cover border border-[#38D9FF]/35"
              />
              <span>
                <strong className="font-panchang text-white uppercase tracking-wider text-[11px]">
                  TripMind AI
                </strong>{' '}
                — Explore the World. Let AI Plan the Journey.
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-3.5 gap-y-1 text-[11px] md:pr-44">
              <Link to="/legal/about" className="hover:text-white transition">
                About
              </Link>
              <Link to="/legal/terms" className="hover:text-white transition">
                Terms
              </Link>
              <Link to="/legal/privacy" className="hover:text-white transition">
                Privacy (DPDP)
              </Link>
              <Link to="/legal/refunds" className="hover:text-white transition">
                Refunds
              </Link>
              <Link to="/legal/affiliate-disclosure" className="hover:text-white transition">
                Affiliates &amp; Suppliers
              </Link>
              <Link to="/legal/grievance" className="hover:text-white transition">
                Grievance
              </Link>
              <Link to="/support" className="text-[#ff98a2] hover:underline transition">
                Support
              </Link>
              {user?.role === 'admin' && (
                <Link to="/admin" className="text-[#38D9FF] font-semibold hover:underline transition">
                  Admin Ops
                </Link>
              )}
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Bar with Spring Active Indicator */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#ff4d8d]/25 bg-[#0c0207]/95 backdrop-blur-md px-2 py-1.5 flex justify-around"
      >
        {[
          { to: '/', label: 'Globe', icon: Globe },
          { to: '/hidden-gems', label: 'Gems', icon: Sparkles },
          { to: '/plan', label: 'AI Plan', icon: Route },
          { to: `/itinerary/${currentTrip.id}`, label: 'Trip', icon: Compass },
          { to: '/offline', label: 'Offline', icon: WifiOff },
        ].map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.label}
              to={item.to}
              onClick={(e) => guardNavClick(e, item.to)}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-medium active:scale-95 transition ${
                  isActive ? 'text-[#ff98a2]' : 'text-[#94A3B8]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute -top-1.5 inset-x-1 h-[2px] rounded-full bg-gradient-to-r from-[#ff98a2] to-[#38D9FF]"
                    />
                  )}
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      <AiAssistantDrawer />
      <AuthModal />
    </div>
  )
}
