import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CheckCircle2,
  Cloud,
  CloudUpload,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { useTrip } from '../context/TripContext'

export function AuthModal() {
  const navigate = useNavigate()
  const {
    user,
    authModalOpen,
    setAuthModalOpen,
    authPromptReason,
    consumePendingRedirect,
    loginAccount,
    registerAccount,
    logoutAccount,
    cloudTrips,
    cloudSyncStatus,
    cloudLastSyncedAt,
    syncNowToCloud,
    loadCloudTrip,
    deleteCloudTrip,
    confirmedBookings,
    currentTrip,
  } = useTrip()

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      if (mode === 'login') {
        await loginAccount(email.trim(), password)
      } else {
        await registerAccount(name.trim(), email.trim(), password)
      }
      setPassword('')
      const redirect = consumePendingRedirect()
      setAuthModalOpen(false)
      if (redirect?.path) {
        navigate(redirect.path, { state: redirect.state })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          onClick={() => setAuthModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[#ff4d8d]/30 bg-[#0b0208]/95 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ff98a2]">
                  NEON POSTGRES CLOUD ACCOUNT
                </p>
                <h2 className="font-panchang text-lg font-bold text-white uppercase mt-0.5">
                  {user ? 'Traveler Account & Cloud Sync' : mode === 'login' ? 'Sign In to TripMind AI' : 'Create Traveler Account'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Close Account Dialog"
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-[#94A3B8] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {user ? (
              <div className="space-y-4">
                {/* Profile Card */}
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                      <UserCheck className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">{user.name}</p>
                      <p className="text-xs text-emerald-200/80">{user.email}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-black/40 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
                    <Cloud className="h-3 w-3" />
                    {cloudSyncStatus === 'syncing'
                      ? 'Syncing…'
                      : cloudSyncStatus === 'error'
                        ? 'Sync retry needed'
                        : 'Cloud Synced'}
                  </span>
                </div>

                {/* Sync Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs">
                  <div className="text-[#94A3B8]">
                    {cloudLastSyncedAt
                      ? `Last synced ${new Date(cloudLastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                      : 'Ready to sync active trip & saved gems'}
                    {' • '}
                    <span className="text-white font-semibold">{confirmedBookings.length} booking(s)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void syncNowToCloud()}
                    disabled={cloudSyncStatus === 'syncing'}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#38D9FF]/15 border border-[#38D9FF]/40 px-3 py-1.5 text-[11px] font-semibold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-black transition disabled:opacity-50"
                  >
                    {cloudSyncStatus === 'syncing' ? (
                      <RefreshCw className="h-3 w-3 animate-spin" />
                    ) : (
                      <CloudUpload className="h-3 w-3" />
                    )}
                    Sync Now
                  </button>
                </div>

                {/* Cloud-Saved Trips */}
                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[#ff98a2]">
                    Cloud-Saved Trips ({cloudTrips.length})
                  </p>
                  {cloudTrips.length === 0 ? (
                    <p className="text-xs text-[#94A3B8] py-3 rounded-xl border border-white/10 bg-black/30 px-3">
                      Your active itinerary will automatically appear here across all your devices.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {cloudTrips.map((t) => {
                        const isActive = t.id === currentTrip.id
                        const routeLabel = (t.selectedCities ?? [t.city])
                          .map((c) => c.name)
                          .join(' → ')
                        return (
                          <div
                            key={t.id}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                              isActive
                                ? 'border-[#ff98a2]/50 bg-[#ff98a2]/10'
                                : 'border-white/10 bg-black/45'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-white truncate">
                                {routeLabel} ({t.days.length}d)
                              </p>
                              <p className="text-[10px] text-[#94A3B8] truncate">
                                {t.city.countryName} • {t.preferences.budget}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isActive ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#ff98a2] px-2">
                                  <CheckCircle2 className="h-3 w-3" /> Active
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    loadCloudTrip(t)
                                    setAuthModalOpen(false)
                                    navigate(`/itinerary/${t.id}`)
                                  }}
                                  className="rounded-lg border border-[#38D9FF]/40 bg-[#38D9FF]/15 px-2.5 py-1 text-[11px] font-semibold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-black transition"
                                >
                                  Open
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void deleteCloudTrip(t.id)}
                                aria-label={`Delete ${routeLabel}`}
                                className="rounded-lg border border-white/10 p-1 text-[#94A3B8] hover:text-rose-400 hover:border-rose-400/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  {user.role === 'admin' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalOpen(false)
                        navigate('/admin')
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#38D9FF]/40 bg-[#38D9FF]/15 px-4 py-2 text-xs font-semibold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-black transition"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Admin Ops Console
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#94A3B8]">Role: Customer</span>
                  )}
                  <button
                    type="button"
                    onClick={() => void logoutAccount()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {authPromptReason && (
                  <div className="rounded-xl border border-[#38D9FF]/35 bg-[#38D9FF]/10 px-3.5 py-2.5 text-xs text-[#E2E8F0]">
                    <p className="font-semibold text-[#38D9FF]">Account Required</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed">{authPromptReason}</p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/50 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login')
                      setError(null)
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                      mode === 'login'
                        ? 'bg-[#ff98a2] text-black'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <LogIn className="h-3.5 w-3.5" /> Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register')
                      setError(null)
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                      mode === 'register'
                        ? 'bg-[#ff98a2] text-black'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Create Account
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                  {mode === 'register' && (
                    <div>
                      <label htmlFor="auth-name" className="block text-[11px] font-semibold text-[#94A3B8] mb-1">
                        Full Name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        minLength={2}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Mercer"
                        className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-white placeholder:text-[#64748B] focus:border-[#ff98a2] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="auth-email" className="block text-[11px] font-semibold text-[#94A3B8] mb-1">
                      Email Address
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-white placeholder:text-[#64748B] focus:border-[#ff98a2] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="auth-password" className="block text-[11px] font-semibold text-[#94A3B8] mb-1">
                      Password {mode === 'register' && '(min. 8 characters)'}
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-white placeholder:text-[#64748B] focus:border-[#ff98a2] focus:outline-none"
                    />
                  </div>

                  {error && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-rose-200">
                      {error}
                    </div>
                  )}

                  <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-[#94A3B8]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#38D9FF] shrink-0 mt-0.5" />
                    <span>
                      Syncs your trips, hidden gems, and Stripe bookings to Neon Postgres across devices.
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-full bg-[#ff98a2] py-3 text-xs font-bold uppercase tracking-wider text-black hover:brightness-105 disabled:opacity-50 transition"
                  >
                    {submitting
                      ? mode === 'login'
                        ? 'Signing In…'
                        : 'Creating Account…'
                      : mode === 'login'
                        ? 'Sign In & Sync Trips'
                        : 'Create Account & Sync Trips'}
                  </button>
                </form>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
