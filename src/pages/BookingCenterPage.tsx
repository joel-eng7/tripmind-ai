import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  Cloud,
  CreditCard,
  Download,
  ExternalLink,
  Lock,
  Plane,
  QrCode,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  Train,
} from 'lucide-react'
import { DualPrice } from '../components/DualPrice'
import { useLenisChoreography } from '../components/motion/LenisEffects'
import { useTrip } from '../context/TripContext'
import { CITIES, CITY_BY_ID } from '../data/countries'
import { resolveAirportCode, searchFlightsBetween } from '../engine/bookingEngine'
import {
  createAffiliateRedirectApi,
  fetchAffiliateReferralsApi,
  fetchSupplierHealthApi,
  requestOrderRefundApi,
  saveExternalBookingRefApi,
  verifyStripeCheckoutSessionApi,
  type AffiliateReferralRecord,
  type SupplierHealthSnapshot,
} from '../services/cloudAuthService'
import { formatDualPrice } from '../services/currencyService'
import type { BookingRecord, FlightCabin, FlightOption } from '../types/trip'

type SectionTab = 'all' | 'flight' | 'stay' | 'transport' | 'activity' | 'wallet'

export function BookingCenterPage() {
  const {
    currentTrip,
    homeLocation,
    homeCurrencyCode,
    activeLocalCurrencyCode,
    fxRates,
    bookingCart,
    confirmedBookings,
    toggleBookingCartItem,
    selectFlightIntoCart,
    selectStayIntoCart,
    selectHotel,
    checkoutBookings,
    recordConfirmedBooking,
    refreshBookingCartFromTrip,
    user,
    setAuthModalOpen,
    effectiveOfflineMode,
  } = useTrip()
  const [searchParams, setSearchParams] = useSearchParams()

  const rootRef = useRef<HTMLDivElement | null>(null)
  const destinationCountry = currentTrip.city.countryName
  useLenisChoreography(rootRef, [currentTrip.id])

  const routeCities = currentTrip.selectedCities?.length
    ? currentTrip.selectedCities
    : [currentTrip.city]

  // A. Interactive Flight Search State
  const [flightFromName, setFlightFromName] = useState<string>(homeLocation.city)
  const [flightToId, setFlightToId] = useState<string>(routeCities[0].id)
  const [flightDate, setFlightDate] = useState<string>(
    currentTrip.preferences.arrivalDate || '2026-12-06',
  )
  const [flightCabin, setFlightCabin] = useState<FlightCabin>(
    currentTrip.preferences.budget === 'luxury'
      ? 'Business'
      : currentTrip.preferences.budget === 'premium'
        ? 'Premium Economy'
        : 'Economy',
  )
  const [maxStops, setMaxStops] = useState<'any' | 0>('any')

  const [activeTab, setActiveTab] = useState<SectionTab>('all')
  const [roomTier, setRoomTier] = useState<'Standard' | 'Deluxe Terrace' | 'Executive Suite'>(
    'Standard',
  )

  // Checkout & Payment Gateway State
  const [travelerName, setTravelerName] = useState('')
  const [travelerEmail, setTravelerEmail] = useState('')
  const [travelerPhone, setTravelerPhone] = useState('')
  const [promoCode, setPromoCode] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'stripe-checkout' | 'razorpay'>('stripe-checkout')
  const [paying, setPaying] = useState(false)
  const [verifyingStripe, setVerifyingStripe] = useState(false)
  const [refundingRef, setRefundingRef] = useState<string | null>(null)
  const [supplierHealth, setSupplierHealth] = useState<SupplierHealthSnapshot | null>(null)
  const [affiliateReferrals, setAffiliateReferrals] = useState<AffiliateReferralRecord[]>([])
  const [redirectNotice, setRedirectNotice] = useState<{
    supplierName: string
    disclosure: string
    referralToken: string
    targetUrl: string
  } | null>(null)
  const [extSupplierName, setExtSupplierName] = useState('')
  const [extCategory, setExtCategory] = useState('stay')
  const [extItemTitle, setExtItemTitle] = useState('')
  const [extBookingRef, setExtBookingRef] = useState('')
  const [savingExtRef, setSavingExtRef] = useState(false)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null)
  const [latestConfirmation, setLatestConfirmation] = useState<BookingRecord | null>(null)

  useEffect(() => {
    fetchSupplierHealthApi().then((s) => {
      if (s) setSupplierHealth(s)
    })
  }, [])

  useEffect(() => {
    if (user) {
      fetchAffiliateReferralsApi().then(setAffiliateReferrals)
    } else {
      setAffiliateReferrals([])
    }
  }, [user])

  useEffect(() => {
    if (user) {
      setTravelerName((prev) => prev || user.name)
      setTravelerEmail((prev) => prev || user.email)
    }
  }, [user])

  // Verify returning Stripe Checkout Session on redirect
  useEffect(() => {
    const stripeSessionId = searchParams.get('stripe_session_id')
    const canceled = searchParams.get('stripe_canceled')

    if (canceled) {
      setCheckoutNotice('Stripe Checkout was canceled — your selected trip arrangements remain in your cart.')
      setSearchParams({}, { replace: true })
      return
    }

    if (!stripeSessionId) return
    let active = true
    setVerifyingStripe(true)
    setCheckoutError(null)
    verifyStripeCheckoutSessionApi(stripeSessionId)
      .then((res) => {
        if (!active) return
        if (res.paid && res.booking) {
          recordConfirmedBooking(res.booking)
          setLatestConfirmation(res.booking)
          setActiveTab('wallet')
          setCheckoutNotice(
            `Stripe payment verified (${res.booking.bookingRef}). Vouchers saved to Travel Wallet${user ? ' & synced to your Neon account' : ''}.`,
          )
        } else {
          setCheckoutError(`Payment status is currently "${res.status}". Please complete payment if needed.`)
        }
      })
      .catch((err) => {
        if (!active) return
        setCheckoutError(err instanceof Error ? err.message : 'Unable to verify Stripe payment.')
      })
      .finally(() => {
        if (active) {
          setVerifyingStripe(false)
          setSearchParams({}, { replace: true })
        }
      })

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const originOptions = useMemo(() => {
    const base = [
      {
        label: `${homeLocation.city} (${resolveAirportCode(homeLocation.city)}) — Home`,
        city: homeLocation.city,
        lat: homeLocation.latitude,
        lng: homeLocation.longitude,
      },
      ...CITIES.map((c) => ({
        label: `${c.name} (${c.airportCode})`,
        city: c.name,
        lat: c.latitude,
        lng: c.longitude,
      })),
    ]
    const seen = new Set<string>()
    return base.filter((o) => {
      if (seen.has(o.city)) return false
      seen.add(o.city)
      return true
    })
  }, [homeLocation])

  const destinationOptions = useMemo(() => {
    const map = new Map(CITIES.map((c) => [c.id, c]))
    routeCities.forEach((c) => {
      if (!map.has(c.id)) map.set(c.id, c)
    })
    return Array.from(map.values())
  }, [routeCities])

  const flightResults: FlightOption[] = useMemo(() => {
    const toCity =
      destinationOptions.find((c) => c.id === flightToId) ??
      CITY_BY_ID[flightToId] ??
      currentTrip.city
    const originObj = originOptions.find((o) => o.city === flightFromName)
    return searchFlightsBetween({
      fromCity: flightFromName,
      fromCoords: originObj ? { lat: originObj.lat, lng: originObj.lng } : undefined,
      toCity,
      cabin: flightCabin,
      maxStops,
    })
  }, [flightFromName, flightToId, flightCabin, maxStops, destinationOptions, originOptions, currentTrip.city])

  const selectedItems = useMemo(() => bookingCart.filter((i) => i.selected), [bookingCart])
  const subtotalUsd = Math.round(selectedItems.reduce((s, i) => s + i.totalUsd, 0))
  const taxesUsd = Math.round(subtotalUsd * 0.06)
  const discountUsd =
    promoCode.trim().toUpperCase() === 'TRIP10' ? Math.round(subtotalUsd * 0.1) : 0
  const finalTotalUsd = Math.max(0, subtotalUsd + taxesUsd - discountUsd)

  const roomMultiplier =
    roomTier === 'Executive Suite' ? 1.65 : roomTier === 'Deluxe Terrace' ? 1.28 : 1

  async function handlePayAndConfirm(e: React.FormEvent) {
    e.preventDefault()
    setCheckoutError(null)
    setCheckoutNotice(null)
    if (!travelerName.trim() || !travelerEmail.includes('@')) {
      setCheckoutError('Please enter traveler full name and a valid confirmation email.')
      return
    }
    if (selectedItems.length === 0) {
      setCheckoutError('Select at least one travel arrangement before confirming payment.')
      return
    }
    if (effectiveOfflineMode) {
      setCheckoutError('Payment gateways require an active internet connection. Reconnect before paying.')
      return
    }
    setPaying(true)
    try {
      const idempotencyKey = `tm-${currentTrip.id}-${selectedItems.length}-${finalTotalUsd}-${paymentMethod}-${Math.floor(Date.now() / 30000)}`
      const result = await checkoutBookings({
        travelerName: travelerName.trim(),
        travelerEmail: travelerEmail.trim(),
        travelerPhone: travelerPhone.trim(),
        paymentMethod,
        targetCurrency: paymentMethod === 'razorpay' ? 'INR' : 'USD',
        idempotencyKey,
        promoCode: promoCode.trim(),
      })
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl
        return
      }
      if (result.record) {
        setLatestConfirmation(result.record)
        setActiveTab('wallet')
      }
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed. Please try again.')
    } finally {
      setPaying(false)
    }
  }

  async function handleRefundOrder(rec: BookingRecord) {
    setCheckoutError(null)
    setCheckoutNotice(null)
    setRefundingRef(rec.bookingRef)
    try {
      const res = await requestOrderRefundApi({
        orderRef: rec.bookingRef,
        reason: 'Traveler cancellation requested from Travel Wallet',
      })
      recordConfirmedBooking({
        ...rec,
        status: 'Refunded & Cancelled',
        vouchers: rec.vouchers.map((v) => ({ ...v, status: 'Refunded' })),
      })
      setCheckoutNotice(
        `Refund issued via ${rec.paymentMethod} (Gateway Refund ID: ${res.gatewayRefundId || 'recorded'}).`,
      )
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to process refund.')
    } finally {
      setRefundingRef(null)
    }
  }

  async function handleSupplierDirectHandoff(params: {
    category: string
    itemTitle: string
    cityName?: string
  }) {
    setCheckoutError(null)
    try {
      const res = await createAffiliateRedirectApi({
        category: params.category,
        itemTitle: params.itemTitle,
        cityName: params.cityName || currentTrip.city.name,
        countryName: currentTrip.city.countryName,
        arrivalDate: currentTrip.preferences.arrivalDate,
        departureDate: currentTrip.preferences.departureDate,
        travelers: currentTrip.preferences.travelers,
        tripId: currentTrip.id,
      })
      setRedirectNotice({
        supplierName: res.supplierName,
        disclosure: res.disclosure,
        referralToken: res.referralToken,
        targetUrl: res.targetUrl,
      })
      if (user) {
        fetchAffiliateReferralsApi().then(setAffiliateReferrals)
      }
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Could not prepare supplier link.')
    }
  }

  async function handleSaveExternalSupplierRef(e: React.FormEvent) {
    e.preventDefault()
    setCheckoutError(null)
    if (!user) {
      setAuthModalOpen(true)
      return
    }
    setSavingExtRef(true)
    try {
      await saveExternalBookingRefApi({
        supplierName: extSupplierName.trim(),
        category: extCategory,
        itemTitle: extItemTitle.trim(),
        externalBookingRef: extBookingRef.trim(),
        tripId: currentTrip.id,
      })
      setExtItemTitle('')
      setExtBookingRef('')
      setCheckoutNotice('Saved external supplier booking reference to your TripMind Wallet.')
      const updated = await fetchAffiliateReferralsApi()
      setAffiliateReferrals(updated)
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Failed to save reference.')
    } finally {
      setSavingExtRef(false)
    }
  }

  function downloadConfirmationPass(rec: BookingRecord) {
    const paidDual = formatDualPrice({
      usdAmount: rec.totalPaidUsd,
      localCurrencyCode: activeLocalCurrencyCode,
      homeCurrencyCode,
      rates: fxRates.rates,
    })
    const lines = [
      '====================================================',
      'TRIPMIND AI — TRAVEL BOOKING CONFIRMATION PASS',
      '====================================================',
      `Booking Reference : ${rec.bookingRef}`,
      `Status            : ${rec.status}`,
      `Issued At         : ${new Date(rec.createdAt).toLocaleString()}`,
      `Lead Traveler     : ${rec.travelerName} (${rec.travelerEmail})`,
      `Payment Method    : ${rec.paymentMethod} (${rec.mode})`,
      `Total Paid        : ${paidDual.inlineText} [USD Ref $${rec.totalPaidUsd}]`,
      '',
      'CONFIRMED RESERVATIONS & VOUCHERS:',
      ...rec.vouchers.map((v, i) => {
        const vDual = formatDualPrice({
          usdAmount: v.totalUsd,
          localCurrencyCode: activeLocalCurrencyCode,
          homeCurrencyCode,
          rates: fxRates.rates,
        })
        return `${i + 1}. [${v.category.toUpperCase()}] ${v.title}\n   PNR: ${v.pnr} | Voucher: ${v.voucherCode} | Slot: ${v.dateOrSlot} | ${vDual.inlineText}`
      }),
      '====================================================',
    ].join('\n')

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tripmind-booking-${rec.bookingRef}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div ref={rootRef} className="mx-auto max-w-[1440px] px-4 py-7 sm:px-6 pb-20 space-y-6">
      {/* Top Booking Ecosystem Banner */}
      <div className="space-glass rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#ff98a2]">
            EXPLORE → DISCOVER → PLAN → BOOK → PAY → CONFIRM → TRAVEL
          </p>
          <h1 className="font-anton text-3xl sm:text-5xl uppercase tracking-tight text-white leading-none">
            YOUR TRIP – READY TO BOOK
          </h1>
          <p className="text-xs sm:text-sm text-[#b0b0b0]">
            Route:{' '}
            <strong className="text-white">{routeCities.map((c) => c.name).join(' → ')}</strong> •{' '}
            {currentTrip.days.length} Days • {currentTrip.preferences.travelers} Traveler(s) • Origin:{' '}
            <strong className="text-[#ff98a2]">{homeLocation.label}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refreshBookingCartFromTrip}
            className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#efefef] hover:border-[#ff98a2]"
          >
            Sync With Itinerary
          </button>
          <Link
            to={`/itinerary/${currentTrip.id}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#ff98a2]/40 bg-[#ff98a2]/10 px-4 py-2 text-xs font-semibold text-[#ff98a2] hover:bg-[#ff98a2] hover:text-black transition"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>

      {verifyingStripe && (
        <div className="rounded-2xl border border-[#38D9FF]/40 bg-[#38D9FF]/10 px-4 py-3 text-xs font-semibold text-[#38D9FF] flex items-center gap-2">
          <Sparkles className="h-4 w-4 animate-spin" />
          Verifying your Stripe Checkout payment and issuing confirmed vouchers…
        </div>
      )}

      {checkoutNotice && (
        <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 flex items-center justify-between gap-2">
          <span>{checkoutNotice}</span>
          <button
            type="button"
            onClick={() => setCheckoutNotice(null)}
            className="text-emerald-300 underline font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Honest Supplier Activation & Gateway Transparency Banner */}
      {supplierHealth && (
        <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100 space-y-2">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-white">
                Supplier Integration &amp; Sandbox Gateway Disclosure
              </p>
              <p className="text-[11px] text-amber-100/90 mt-0.5">
                Payments process via{' '}
                <strong>
                  Stripe ({supplierHealth.gateways.stripe.mode})
                </strong>
                . External airline, hotel, rail, and activity booking APIs are awaiting commercial
                activation — orders pay into a refundable service hold rather than issuing fake
                carrier PNRs.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
            {(['flights', 'hotels', 'activities', 'transport', 'restaurants'] as const).map((k) => (
              <span
                key={k}
                className={`rounded-full border px-2.5 py-0.5 ${
                  supplierHealth[k].configured
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                    : 'border-amber-300/30 bg-black/40 text-amber-200'
                }`}
              >
                {k.toUpperCase()}: {supplierHealth[k].configured ? 'LIVE API' : 'AWAITING API KEY'}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Leaving TripMind — Official Supplier Direct Handoff Modal */}
      {redirectNotice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          onClick={() => setRedirectNotice(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[#38D9FF]/45 bg-[#061829]/95 p-6 shadow-2xl text-xs space-y-4"
          >
            <div className="space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#38D9FF]">
                STAGE B • LEAVING TRIPMIND (REFERRAL TOKEN: {redirectNotice.referralToken})
              </p>
              <h3 className="font-panchang text-lg font-bold text-white uppercase">
                Proceed to {redirectNotice.supplierName}
              </h3>
              <p className="text-[#CBD5E1] text-xs leading-relaxed">
                {redirectNotice.disclosure}
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                Once booked on {redirectNotice.supplierName}, return to your Travel Wallet to save
                your external PNR/confirmation number.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setRedirectNotice(null)}
                className="rounded-full border border-white/15 px-4 py-2 text-xs text-[#94A3B8] hover:text-white"
              >
                Cancel
              </button>
              <a
                href={redirectNotice.targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#38D9FF] px-5 py-2 text-xs font-bold text-[#050B18] hover:brightness-105"
              >
                Open Supplier Site <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Booking Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All Arrangements' },
            { id: 'flight', label: 'A. Flights' },
            { id: 'stay', label: 'B. Stays & Rooms' },
            { id: 'transport', label: 'C. Rail & Transfers' },
            { id: 'activity', label: 'D. Timed Tickets' },
            {
              id: 'wallet',
              label: `Travel Wallet (${confirmedBookings.length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider border transition ${
              activeTab === tab.id
                ? 'bg-[#ff98a2] text-black border-[#ff98a2]'
                : 'bg-[#080b12] text-[#efefef] border-white/15 hover:border-[#ff98a2]/60'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: A. FLIGHTS, B. STAYS, C. TRANSPORT, D. TIMED TICKETS / WALLET */}
        <div className="lg:col-span-7 space-y-6">
          {/* WALLET VIEW */}
          {activeTab === 'wallet' && (
            <section className="space-glass rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-300">
                    CONFIRM → TRAVEL WALLET
                  </p>
                  <h2 className="font-panchang text-lg font-bold text-white uppercase mt-0.5">
                    Confirmed Bookings & Passes
                  </h2>
                </div>
                {latestConfirmation && (
                  <button
                    type="button"
                    onClick={() => downloadConfirmationPass(latestConfirmation)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#ff98a2] px-4 py-2 text-xs font-bold text-black"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Pass
                  </button>
                )}
              </div>

              {confirmedBookings.length === 0 ? (
                <p className="text-xs text-[#b0b0b0] py-6">
                  Complete payment on the right or save your supplier-direct confirmation reference
                  below.
                </p>
              ) : (
                <div className="space-y-4">
                  {confirmedBookings.map((rec) => (
                    <div
                      key={rec.bookingRef}
                      className="rounded-2xl border border-emerald-400/35 bg-[#07131a] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                        <div>
                          <span className="font-mono text-xs font-bold text-emerald-300">
                            REF: {rec.bookingRef}
                          </span>
                          <p className="text-xs text-[#b0b0b0]">
                            {rec.travelerName} ({rec.travelerEmail}) •{' '}
                            {new Date(rec.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                            {rec.status}
                          </span>
                          {user && !String(rec.status).toLowerCase().includes('refunded') && rec.stripeSessionId && (
                            <button
                              type="button"
                              onClick={() => void handleRefundOrder(rec)}
                              disabled={refundingRef === rec.bookingRef}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/10 px-2.5 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              {refundingRef === rec.bookingRef ? 'Refunding…' : 'Cancel & Refund'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadConfirmationPass(rec)}
                            className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-white hover:border-[#ff98a2]"
                            title="Download Receipt"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {rec.vouchers.map((v) => (
                          <div
                            key={v.voucherCode}
                            className="rounded-xl border border-white/10 bg-black/50 p-3 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[10px] uppercase text-[#ff98a2]">
                                {v.category} • PNR {v.pnr}
                              </span>
                              <QrCode className="h-3.5 w-3.5 text-[#38D9FF]" />
                            </div>
                            <p className="font-semibold text-white">{v.title}</p>
                            <p className="text-[11px] text-[#b0b0b0]">{v.dateOrSlot}</p>
                            <div className="font-mono text-[11px] text-emerald-300 flex flex-wrap items-center gap-1.5">
                              <DualPrice
                                usd={v.totalUsd}
                                localCountry={destinationCountry}
                                className="font-mono text-[11px] text-emerald-300"
                                subClassName="text-[10px] text-[#b0b0b0]"
                              />
                              <span>• {v.voucherCode}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* External Supplier-Direct Reference Vault (Stage B Affiliate-First) */}
              <div className="border-t border-white/10 pt-4 space-y-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[#38D9FF]">
                    STAGE B • SUPPLIER-DIRECT BOOKING REFERENCES
                  </p>
                  <p className="text-xs text-[#b0b0b0] mt-0.5">
                    After booking directly with Booking.com, an airline, Viator, or Rail Europe,
                    save your external PNR/reference here. Recorded as self-reported until supplier API
                    reconciliation.
                  </p>
                </div>

                <form onSubmit={handleSaveExternalSupplierRef} className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <input
                    type="text"
                    required
                    value={extSupplierName}
                    onChange={(e) => setExtSupplierName(e.target.value)}
                    placeholder="Supplier (e.g. Booking.com / IndiGo / Viator) *"
                    className="rounded-xl border border-white/15 bg-black/55 px-3 py-2 text-white placeholder:text-[#64748B]"
                  />
                  <select
                    value={extCategory}
                    onChange={(e) => setExtCategory(e.target.value)}
                    className="rounded-xl border border-white/15 bg-[#080b12] px-3 py-2 text-white"
                  >
                    <option value="stay">Hotel / Accommodation</option>
                    <option value="flight">Flight Ticket</option>
                    <option value="activity">Tour / Activity Ticket</option>
                    <option value="transport">Rail / Transfer</option>
                    <option value="restaurant">Restaurant Reservation</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={extItemTitle}
                    onChange={(e) => setExtItemTitle(e.target.value)}
                    placeholder="Property / Flight / Experience Name *"
                    className="rounded-xl border border-white/15 bg-black/55 px-3 py-2 text-white placeholder:text-[#64748B]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={extBookingRef}
                      onChange={(e) => setExtBookingRef(e.target.value)}
                      placeholder="External Ref / PNR *"
                      className="flex-1 rounded-xl border border-white/15 bg-black/55 px-3 py-2 text-white placeholder:text-[#64748B]"
                    />
                    <button
                      type="submit"
                      disabled={savingExtRef}
                      className="rounded-xl bg-[#38D9FF] px-3.5 py-2 font-bold text-[#050B18] shrink-0 disabled:opacity-50"
                    >
                      {savingExtRef ? 'Saving…' : 'Save Ref'}
                    </button>
                  </div>
                </form>

                {affiliateReferrals.length > 0 && (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {affiliateReferrals.map((ref) => (
                      <div
                        key={ref.referral_token}
                        className="rounded-xl border border-white/10 bg-black/45 p-3 text-xs flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-mono text-[10px] text-[#38D9FF]">
                            {ref.referral_token} • {ref.supplier_name}
                          </span>
                          <p className="font-semibold text-white">{ref.item_title}</p>
                          <p className="text-[10px] text-[#94A3B8]">
                            Status: {ref.customer_reported_status}
                            {ref.external_booking_ref ? ` • External Ref: ${ref.external_booking_ref}` : ''}
                          </p>
                        </div>
                        <a
                          href={ref.target_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[10px] text-[#ff98a2] hover:border-[#ff98a2]"
                        >
                          Partner <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* A. FLIGHT BOOKING & SEARCH BETWEEN DESTINATIONS */}
          {(activeTab === 'all' || activeTab === 'flight') && (
            <section
              aria-label="Flight Search and Booking"
              className="space-glass rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff98a2]/15 text-[#ff98a2]">
                    <Plane className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-panchang text-base sm:text-lg font-bold text-white uppercase">
                      A. Flight Search & Booking
                    </h2>
                    <p className="text-xs text-[#b0b0b0]">
                      Search flights between any origin & destination city and add to your booking
                      cart
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-[#b0b0b0]">
                  Estimated baseline fares
                </span>
              </div>

              {/* Search Controls Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 rounded-2xl border border-white/10 bg-black/50 p-3.5 text-xs">
                <div className="sm:col-span-4">
                  <label
                    htmlFor="flight-from"
                    className="block font-mono text-[10px] uppercase text-[#b0b0b0] mb-1"
                  >
                    From City
                  </label>
                  <select
                    id="flight-from"
                    value={flightFromName}
                    onChange={(e) => setFlightFromName(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#080b12] px-3 py-2 text-xs font-semibold text-white focus:border-[#ff98a2] focus:outline-none"
                  >
                    {originOptions.map((o) => (
                      <option key={o.city} value={o.city}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="flight-to"
                    className="block font-mono text-[10px] uppercase text-[#b0b0b0] mb-1"
                  >
                    To Destination
                  </label>
                  <select
                    id="flight-to"
                    value={flightToId}
                    onChange={(e) => setFlightToId(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#080b12] px-3 py-2 text-xs font-semibold text-white focus:border-[#ff98a2] focus:outline-none"
                  >
                    {destinationOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({resolveAirportCode(c.name, c.airportCode)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="flight-date"
                    className="block font-mono text-[10px] uppercase text-[#b0b0b0] mb-1"
                  >
                    Date
                  </label>
                  <input
                    id="flight-date"
                    type="date"
                    value={flightDate}
                    onChange={(e) => setFlightDate(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#080b12] px-2.5 py-2 text-xs text-white focus:border-[#ff98a2] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="flight-cabin"
                    className="block font-mono text-[10px] uppercase text-[#b0b0b0] mb-1"
                  >
                    Cabin
                  </label>
                  <select
                    id="flight-cabin"
                    value={flightCabin}
                    onChange={(e) => setFlightCabin(e.target.value as FlightCabin)}
                    className="w-full rounded-xl border border-white/15 bg-[#080b12] px-2.5 py-2 text-xs font-semibold text-white focus:border-[#ff98a2] focus:outline-none"
                  >
                    <option value="Economy">Economy</option>
                    <option value="Premium Economy">Premium</option>
                    <option value="Business">Business</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-[#b0b0b0]">
                  <Search className="h-3.5 w-3.5 text-[#ff98a2]" />
                  <span>
                    Showing <strong className="text-white">{flightResults.length}</strong> routes
                    from {flightFromName}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMaxStops('any')}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold border ${
                      maxStops === 'any'
                        ? 'bg-[#ff98a2] text-black border-[#ff98a2]'
                        : 'border-white/15 text-[#b0b0b0]'
                    }`}
                  >
                    Any Stops
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaxStops(0)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold border ${
                      maxStops === 0
                        ? 'bg-[#ff98a2] text-black border-[#ff98a2]'
                        : 'border-white/15 text-[#b0b0b0]'
                    }`}
                  >
                    Non-stop Only
                  </button>
                </div>
              </div>

              {/* Search Results */}
              <div className="space-y-2.5">
                {flightResults.map((flt) => {
                  const inCart = bookingCart.some(
                    (b) =>
                      b.selected &&
                      b.title.includes(flt.flightNumber) &&
                      b.title.includes(`${flt.fromCode} → ${flt.toCode}`),
                  )
                  return (
                    <div
                      key={flt.id}
                      className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                        inCart
                          ? 'border-[#ff98a2] bg-[#ff98a2]/10'
                          : 'border-white/12 bg-[#080b12] hover:border-white/30'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-white">{flt.carrier}</span>
                          <span className="font-mono text-[11px] text-[#ff98a2]">
                            {flt.flightNumber}
                          </span>
                          <span className="rounded-full bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] text-[#efefef]">
                            {flt.stops === 0 ? 'Non-stop' : '1 Stop'}
                          </span>
                          {flt.refundable && (
                            <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 text-[10px] text-emerald-300">
                              Flex Refundable
                            </span>
                          )}
                        </div>
                        <p className="font-panchang text-sm sm:text-base font-bold text-white">
                          {flt.fromCode} {flt.departureTime} → {flt.toCode} {flt.arrivalTime}
                        </p>
                        <p className="text-[11px] text-[#b0b0b0]">
                          {flt.durationLabel} • {flt.cabin} • {flt.baggageIncluded}
                        </p>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="text-left sm:text-right">
                          <DualPrice
                            usd={flt.priceUsdPerTraveler * Math.max(1, currentTrip.preferences.travelers)}
                            localCountry={destinationCountry}
                            stacked
                            className="font-anton text-2xl text-white"
                            subClassName="text-[11px] font-mono text-[#38D9FF]"
                          />
                          <DualPrice
                            usd={flt.priceUsdPerTraveler}
                            localCountry={destinationCountry}
                            suffix={`/pax × ${currentTrip.preferences.travelers}`}
                            className="text-[10px] text-[#b0b0b0] mt-0.5 block"
                            subClassName="text-[9px] text-[#888]"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleSupplierDirectHandoff({
                                category: 'flight',
                                itemTitle: `${flt.fromCity} to ${flt.toCity} (${flt.carrier})`,
                                cityName: flt.toCity,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[#38D9FF]/40 bg-[#38D9FF]/10 px-3 py-2 text-[11px] font-bold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-black transition"
                          >
                            Book Direct <ExternalLink className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => selectFlightIntoCart(flt, flightDate)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                              inCart
                                ? 'bg-emerald-400 text-black'
                                : 'bg-[#ff98a2] text-black hover:brightness-105'
                            }`}
                          >
                            {inCart ? (
                              <>
                                <Check className="h-3.5 w-3.5" /> Selected
                              </>
                            ) : (
                              'Select Flight'
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* B. STAY & ROOM BOOKING */}
          {(activeTab === 'all' || activeTab === 'stay') && (
            <section
              aria-label="Stay and Accommodation Booking"
              className="space-glass rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff98a2]/15 text-[#ff98a2]">
                    <BedDouble className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-panchang text-base sm:text-lg font-bold text-white uppercase">
                      B. Stay & Room Tier
                    </h2>
                    <p className="text-xs text-[#b0b0b0]">
                      Matched by proximity score to your {currentTrip.city.name} itinerary clusters
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-full border border-white/15 bg-black/50 p-1">
                  {(['Standard', 'Deluxe Terrace', 'Executive Suite'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => {
                        setRoomTier(tier)
                        const mult =
                          tier === 'Executive Suite'
                            ? 1.65
                            : tier === 'Deluxe Terrace'
                              ? 1.28
                              : 1
                        selectStayIntoCart(currentTrip.selectedHotel, tier, mult)
                      }}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                        roomTier === tier ? 'bg-[#ff98a2] text-black' : 'text-[#b0b0b0] hover:text-white'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentTrip.hotelFits.slice(0, 4).map((fit) => {
                  const isActive = currentTrip.selectedHotel.id === fit.hotel.id
                  const estTotal =
                    Math.round(fit.hotel.pricePerNightUsd * roomMultiplier) *
                    currentTrip.days.length
                  return (
                    <div
                      key={fit.hotel.id}
                      className={`rounded-2xl border p-4 space-y-2 transition ${
                        isActive
                          ? 'border-[#ff98a2] bg-[#ff98a2]/10'
                          : 'border-white/12 bg-[#080b12] hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[#ff98a2] font-bold">
                          Fit {fit.score}/100
                        </span>
                        <span className="text-[#b0b0b0]">{fit.hotel.stars}★ Stay</span>
                      </div>
                      <h3 className="font-bold text-sm text-white">{fit.hotel.name}</h3>
                      <p className="text-[11px] text-[#b0b0b0]">
                        {fit.hotel.neighborhood} • {fit.avgDistanceToItineraryKm.toFixed(1)} km avg
                        to sights
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-white/10 gap-2">
                        <div>
                          <DualPrice
                            usd={estTotal}
                            localCountry={destinationCountry}
                            stacked
                            className="font-anton text-xl text-white"
                            subClassName="text-[10px] font-mono text-[#38D9FF]"
                          />
                          <span className="text-[10px] text-[#b0b0b0]">
                            ({currentTrip.days.length} nights)
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleSupplierDirectHandoff({
                                category: 'stay',
                                itemTitle: fit.hotel.name,
                                cityName: currentTrip.city.name,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[#38D9FF]/40 bg-[#38D9FF]/10 px-2.5 py-1.5 text-[10px] font-bold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-black transition"
                            title="Open authorised partner search & pay directly with supplier"
                          >
                            Book Direct <ExternalLink className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              selectHotel(fit.hotel.id)
                              selectStayIntoCart(fit.hotel, roomTier, roomMultiplier)
                            }}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                              isActive
                                ? 'bg-emerald-400 text-black'
                                : 'bg-white/10 text-white hover:bg-[#ff98a2] hover:text-black'
                            }`}
                          >
                            {isActive ? 'In Cart' : 'Select Stay'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* C. INTER-CITY RAIL & AIRPORT TRANSFERS */}
          {(activeTab === 'all' || activeTab === 'transport') && (
            <section
              aria-label="Transport Passes"
              className="space-glass rounded-2xl p-5 sm:p-6 space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff98a2]/15 text-[#ff98a2]">
                  <Train className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-panchang text-base sm:text-lg font-bold text-white uppercase">
                    C. Rail & Airport Transfers
                  </h2>
                  <p className="text-xs text-[#b0b0b0]">
                    Pre-matched express airport links and inter-city rail segments
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {bookingCart
                  .filter((i) => i.category === 'transport')
                  .map((item) => (
                    <div
                      key={item.id}
                      onClick={() => toggleBookingCartItem(item.id)}
                      className={`cursor-pointer rounded-2xl border p-4 flex items-center justify-between gap-3 transition ${
                        item.selected
                          ? 'border-[#ff98a2] bg-[#ff98a2]/10'
                          : 'border-white/12 bg-[#080b12] opacity-65'
                      }`}
                    >
                      <div className="space-y-1">
                        <span className="font-mono text-[10px] uppercase text-[#ff98a2]">
                          {item.badge} • {item.dateOrSlot}
                        </span>
                        <h3 className="text-sm font-bold text-white">{item.title}</h3>
                        <p className="text-xs text-[#b0b0b0]">{item.subtitle}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <DualPrice
                          usd={item.totalUsd}
                          localCountry={destinationCountry}
                          stacked
                          className="font-anton text-xl text-white"
                          subClassName="text-[10px] font-mono text-[#38D9FF]"
                        />
                        <div className="flex items-center gap-2 mt-1 justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              void handleSupplierDirectHandoff({
                                category: 'transport',
                                itemTitle: item.title,
                                cityName: item.cityName,
                              })
                            }}
                            className="text-[10px] font-bold text-[#38D9FF] hover:underline inline-flex items-center gap-0.5"
                          >
                            Partner <ExternalLink className="h-2.5 w-2.5" />
                          </button>
                          <span className="text-[10px] text-emerald-300 font-semibold">
                            {item.selected ? 'Included' : 'Click to add'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* D. TIMED ATTRACTION TICKETS */}
          {(activeTab === 'all' || activeTab === 'activity') && (
            <section
              aria-label="Timed Attraction Tickets"
              className="space-glass rounded-2xl p-5 sm:p-6 space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff98a2]/15 text-[#ff98a2]">
                  <Ticket className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-panchang text-base sm:text-lg font-bold text-white uppercase">
                    D. Timed Entry Tickets & Passes
                  </h2>
                  <p className="text-xs text-[#b0b0b0]">
                    Pre-aligned to your exact itinerary hours for {currentTrip.preferences.travelers}{' '}
                    traveler(s)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {bookingCart
                  .filter((i) => i.category === 'activity')
                  .map((item) => (
                    <div
                      key={item.id}
                      onClick={() => toggleBookingCartItem(item.id)}
                      className={`cursor-pointer text-left rounded-2xl border p-4 space-y-1.5 transition ${
                        item.selected
                          ? 'border-[#ff98a2] bg-[#ff98a2]/10'
                          : 'border-white/12 bg-[#080b12] opacity-65 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-[#ff98a2]">{item.dateOrSlot}</span>
                        <span className={item.selected ? 'text-emerald-300' : 'text-[#b0b0b0]'}>
                          {item.selected ? '✓ Selected' : '+ Add'}
                        </span>
                      </div>
                      <h3 className="text-xs font-bold text-white line-clamp-1">{item.title}</h3>
                      <p className="text-[11px] text-[#b0b0b0] line-clamp-1">{item.subtitle}</p>
                      <div className="pt-1 flex items-center justify-between gap-2">
                        <DualPrice
                          usd={item.totalUsd}
                          localCountry={destinationCountry}
                          className="font-anton text-lg text-white"
                          subClassName="text-[10px] font-mono text-[#38D9FF]"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            void handleSupplierDirectHandoff({
                              category: 'activity',
                              itemTitle: item.title,
                              cityName: item.cityName,
                            })
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-[#38D9FF]/40 bg-[#38D9FF]/10 px-2.5 py-1 text-[10px] font-bold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-black transition"
                        >
                          Viator / Direct <ExternalLink className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT STICKY COLUMN: CHECKOUT & SANDBOX PAYMENT */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 space-glass rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#ff98a2]">
                BOOK → PAY → CONFIRM
              </p>
              <h2 className="font-panchang text-lg font-bold text-white uppercase">
                Unified Checkout
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              Stripe Powered
            </span>
          </div>

          {!user && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#38D9FF]/25 bg-[#38D9FF]/8 px-3 py-2 text-[11px] text-[#E2E8F0]">
              <span className="flex items-center gap-1.5">
                <Cloud className="h-3.5 w-3.5 text-[#38D9FF]" />
                Sign in to save vouchers &amp; trips across devices
              </span>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="font-bold text-[#ff98a2] hover:underline shrink-0"
              >
                Sign In
              </button>
            </div>
          )}

          {/* Itemized Cart Breakdown */}
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {selectedItems.length === 0 ? (
              <p className="text-xs text-[#b0b0b0] py-2">
                No items selected. Click any flight, stay, rail pass, or ticket to include it.
              </p>
            ) : (
              selectedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[9px] uppercase text-[#ff98a2]">
                      {item.category}
                    </span>
                    <p className="font-semibold text-white truncate">{item.title}</p>
                    <p className="text-[10px] text-[#b0b0b0]">{item.dateOrSlot}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <DualPrice
                      usd={item.totalUsd}
                      localCountry={destinationCountry}
                      stacked
                      className="font-mono font-bold text-white"
                      subClassName="text-[9px] font-mono text-[#b0b0b0]"
                    />
                    <button
                      type="button"
                      onClick={() => toggleBookingCartItem(item.id)}
                      className="block ml-auto text-[10px] text-rose-400 hover:underline mt-1"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Promo & Totals */}
          <div className="rounded-xl border border-white/10 bg-black/45 p-3.5 space-y-2 text-xs">
            <div className="flex gap-2">
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="Promo code (try TRIP10 for 10% off)"
                className="flex-1 rounded-lg border border-white/15 bg-[#080b12] px-3 py-1.5 text-xs text-white placeholder:text-[#777] focus:border-[#ff98a2] focus:outline-none"
              />
            </div>
            <div className="flex justify-between items-baseline gap-2 text-[#b0b0b0] pt-1">
              <span>Subtotal ({selectedItems.length} items)</span>
              <DualPrice
                usd={subtotalUsd}
                localCountry={destinationCountry}
                className="font-mono text-white text-right"
                subClassName="text-[10px] font-mono text-[#94A3B8]"
              />
            </div>
            <div className="flex justify-between items-baseline gap-2 text-[#b0b0b0]">
              <span>Taxes & Carrier Fees (6%)</span>
              <DualPrice
                usd={taxesUsd}
                localCountry={destinationCountry}
                className="font-mono text-white text-right"
                subClassName="text-[10px] font-mono text-[#94A3B8]"
              />
            </div>
            {discountUsd > 0 && (
              <div className="flex justify-between items-baseline gap-2 text-emerald-300">
                <span>Promo Discount (TRIP10)</span>
                <DualPrice
                  usd={discountUsd}
                  localCountry={destinationCountry}
                  prefix="-"
                  className="font-mono text-emerald-300 text-right"
                  subClassName="text-[10px] font-mono text-emerald-200/80"
                />
              </div>
            )}
            <div className="flex justify-between items-baseline gap-2 border-t border-white/10 pt-2">
              <span className="font-bold text-white">Total Estimated Payable</span>
              <div className="text-right">
                <DualPrice
                  usd={finalTotalUsd}
                  localCountry={destinationCountry}
                  stacked
                  className="font-anton text-2xl sm:text-3xl text-[#ff98a2]"
                  subClassName="text-[11px] font-mono text-[#38D9FF]"
                />
              </div>
            </div>
          </div>

          {/* Traveler Form & Payment Method */}
          <form onSubmit={handlePayAndConfirm} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={travelerName}
                onChange={(e) => setTravelerName(e.target.value)}
                placeholder="Lead Traveler Full Name *"
                className="rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-white placeholder:text-[#777] focus:border-[#ff98a2] focus:outline-none"
              />
              <input
                type="email"
                required
                value={travelerEmail}
                onChange={(e) => setTravelerEmail(e.target.value)}
                placeholder="Confirmation Email *"
                className="rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-white placeholder:text-[#777] focus:border-[#ff98a2] focus:outline-none"
              />
            </div>
            <input
              type="tel"
              value={travelerPhone}
              onChange={(e) => setTravelerPhone(e.target.value)}
              placeholder="Mobile Number (for voucher alerts)"
              className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-white placeholder:text-[#777] focus:border-[#ff98a2] focus:outline-none"
            />

            <div className="space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#b0b0b0]">
                Payment Gateway ({paymentMethod === 'razorpay' ? 'Settles in INR' : 'Settles in USD'})
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('stripe-checkout')}
                  className={`flex flex-col items-start gap-0.5 rounded-xl border p-2.5 text-left transition ${
                    paymentMethod === 'stripe-checkout'
                      ? 'border-[#ff98a2] bg-[#ff98a2]/15 text-[#ff98a2]'
                      : 'border-white/12 bg-black/45 text-[#b0b0b0] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-[11px] font-bold">
                    <CreditCard className="h-3.5 w-3.5" /> Stripe Checkout (USD)
                  </span>
                  <span className="text-[10px] opacity-80">
                    {supplierHealth?.gateways.stripe.configured
                      ? `Connected (${supplierHealth.gateways.stripe.mode})`
                      : 'Ready on server'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('razorpay')}
                  className={`flex flex-col items-start gap-0.5 rounded-xl border p-2.5 text-left transition ${
                    paymentMethod === 'razorpay'
                      ? 'border-[#ff98a2] bg-[#ff98a2]/15 text-[#ff98a2]'
                      : 'border-white/12 bg-black/45 text-[#b0b0b0] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-[11px] font-bold">
                    <CreditCard className="h-3.5 w-3.5" /> Razorpay (INR / UPI)
                  </span>
                  <span className="text-[10px] opacity-80">
                    {supplierHealth?.gateways.razorpay.configured
                      ? `Connected (${supplierHealth.gateways.razorpay.mode})`
                      : 'Awaiting Merchant KYC'}
                  </span>
                </button>
              </div>
            </div>

            {checkoutError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-rose-200">
                {checkoutError}
              </div>
            )}

            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-[#b0b0b0]">
              <Lock className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
              <span>
                {paymentMethod === 'stripe-checkout'
                  ? `Backend computes authoritative total (${finalTotalUsd} USD) and redirects to official Stripe Checkout. No card data touches TripMind servers.`
                  : 'Razorpay UPI / Cards requires activated RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET after merchant KYC.'}
              </span>
            </div>

            <button
              type="submit"
              disabled={paying || verifyingStripe || selectedItems.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#ff98a2] py-3.5 text-xs font-bold uppercase tracking-wider text-black shadow-lg hover:brightness-105 disabled:opacity-45 transition"
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {paying
                  ? 'Initiating Verified Gateway Session…'
                  : paymentMethod === 'razorpay'
                    ? 'START RAZORPAY ORDER (INR)'
                    : `PAY USD $${finalTotalUsd} VIA STRIPE`}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
            <p className="text-[10px] text-center text-[#94A3B8]">
              By continuing, you agree to our{' '}
              <Link to="/legal/booking-policy" className="text-[#ff98a2] underline">
                Booking &amp; Fee Policy
              </Link>{' '}
              and{' '}
              <Link to="/legal/refunds" className="text-[#38D9FF] underline">
                Refund Policy
              </Link>
              .
            </p>
          </form>

          {latestConfirmation && (
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 p-3 text-xs text-emerald-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                <span>
                  Confirmed! Ref <strong>{latestConfirmation.bookingRef}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('wallet')}
                className="underline font-bold"
              >
                View Vouchers
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
