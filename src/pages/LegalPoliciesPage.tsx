import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  CheckCircle2,
  FileText,
  Headphones,
  RotateCcw,
  Scale,
  ShieldCheck,
} from 'lucide-react'
import { useTrip } from '../context/TripContext'
import { submitSupportTicketApi } from '../services/cloudAuthService'

type PolicyDocKey = 'terms' | 'privacy' | 'refunds' | 'booking-policy' | 'support'

export function LegalPoliciesPage() {
  const { doc } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useTrip()

  const initialKey: PolicyDocKey =
    location.pathname === '/support'
      ? 'support'
      : doc === 'privacy' || doc === 'refunds' || doc === 'booking-policy' || doc === 'terms'
        ? doc
        : 'terms'

  const [activeTab, setActiveTab] = useState<PolicyDocKey>(initialKey)
  const [name, setName] = useState(user?.name || '')
  const [email, setEmail] = useState(user?.email || '')
  const [orderRef, setOrderRef] = useState('')
  const [category, setCategory] = useState('booking_help')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [ticketConfirmation, setTicketConfirmation] = useState<string | null>(null)
  const [ticketError, setTicketError] = useState<string | null>(null)

  useEffect(() => {
    setActiveTab(initialKey)
  }, [initialKey])

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name)
      setEmail((prev) => prev || user.email)
    }
  }, [user])

  function selectTab(next: PolicyDocKey) {
    setActiveTab(next)
    navigate(next === 'support' ? '/support' : `/legal/${next}`)
  }

  async function handleSupportSubmit(e: React.FormEvent) {
    e.preventDefault()
    setTicketError(null)
    setTicketConfirmation(null)
    setSubmitting(true)
    try {
      const res = await submitSupportTicketApi({
        name: name.trim(),
        email: email.trim(),
        orderRef: orderRef.trim() || undefined,
        category,
        subject: subject.trim(),
        message: message.trim(),
      })
      setTicketConfirmation(
        `Support ticket ${res.ticketId} recorded cleanly in Postgres. An operator can review it under Admin Support.`,
      )
      setSubject('')
      setMessage('')
    } catch (err) {
      setTicketError(err instanceof Error ? err.message : 'Unable to send support ticket.')
    } finally {
      setSubmitting(false)
    }
  }

  const tabs: Array<{ id: PolicyDocKey; label: string; icon: typeof FileText }> = [
    { id: 'terms', label: 'Terms & Conditions', icon: Scale },
    { id: 'privacy', label: 'Privacy & DPDP Policy', icon: ShieldCheck },
    { id: 'refunds', label: 'Refund & Cancellation', icon: RotateCcw },
    { id: 'booking-policy', label: 'Booking, Fees & Compliance', icon: FileText },
    { id: 'support', label: 'Customer Support', icon: Headphones },
  ]

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 pb-24 space-y-6">
      <div className="space-glass rounded-2xl p-6 space-y-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#ff98a2]">
          TRUST • COMPLIANCE • CUSTOMER PROTECTION
        </p>
        <h1 className="font-panchang text-2xl sm:text-4xl font-bold uppercase text-white">
          Legal Disclosures &amp; Support Center
        </h1>
        <p className="text-xs sm:text-sm text-[#b0b0b0]">
          Transparent service rules, payment security disclosures, cancellation terms, Indian regulatory
          considerations (DPDP Act 2023, RBI, GST/TCS), and direct support escalation.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon
          const active = activeTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                active
                  ? 'border-[#ff98a2] bg-[#ff98a2] text-black'
                  : 'border-white/15 bg-[#080b12] text-[#efefef] hover:border-[#ff98a2]/60'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          )
        })}
      </div>

      {activeTab === 'terms' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Terms and Conditions of Service
          </h2>
          <p>
            <strong>1. Role of TripMind AI:</strong> TripMind AI provides AI-assisted travel planning,
            itinerary organization, offline trip packaging, and authorized checkout orchestration. Where
            external GDS airline, hotel, rail, or tour supplier APIs are marked as{' '}
            <em>Awaiting Activation</em>, itineraries display planning baselines and do not constitute
            issued carrier tickets.
          </p>
          <p>
            <strong>2. Accounts &amp; Acceptable Use:</strong> You are responsible for maintaining the
            confidentiality of your TripMind account credentials. Passwords are stored exclusively as
            salted <code>scrypt</code> cryptographic hashes and authenticated via signed{' '}
            <code>HttpOnly</code> cookies.
          </p>
          <p>
            <strong>3. Currency &amp; Estimated Prices:</strong> Home-currency equivalents use live
            exchange rates from Open ExchangeRate API or editorial baselines and are informational only.
            Checkout always settles in the explicit gateway currency shown at payment confirmation.
          </p>
        </section>
      )}

      {activeTab === 'privacy' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Privacy Policy &amp; Data Protection (DPDP Act 2023)
          </h2>
          <p>
            <strong>1. Data Collected:</strong> Account identity (name, email), saved itineraries,
            hidden gems bookmarks, payment transaction references, and voluntary support submissions
            stored in Neon Serverless Postgres. Offline travel documents (PDFs/vouchers) remain local in
            browser IndexedDB unless explicitly synced.
          </p>
          <p>
            <strong>2. Payment Data / PCI DSS Scope:</strong> TripMind AI never collects, transmits, or
            stores raw credit/debit card numbers, CVV codes, or net-banking credentials. All payment
            instruments are entered directly inside Stripe Checkout or Razorpay hosted interfaces.
          </p>
          <p>
            <strong>3. Your Rights (Access, Correction, Erasure):</strong> You may delete individual
            cloud trips from your Account modal, clear offline browser bundles in the Storage Manager, or
            request full account erasure via the{' '}
            <button
              type="button"
              onClick={() => selectTab('support')}
              className="text-[#ff98a2] underline font-semibold"
            >
              Customer Support form
            </button>
            .
          </p>
        </section>
      )}

      {activeTab === 'refunds' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Refund and Cancellation Policy
          </h2>
          <p>
            <strong>1. Gateway-Verified Refunds:</strong> When a refundable order is paid via Stripe or
            Razorpay, refund requests are processed directly via the gateway&apos;s refund API (`refunds`
            table + `audit_logs`), returning funds to the original payment method (typically 5–7 business
            days depending on the issuing bank).
          </p>
          <p>
            <strong>2. Orders with Unactivated Suppliers:</strong> Orders placed while supplier APIs are
            awaiting activation hold payment verification separately from supplier confirmation and
            qualify for full cancellation/refund directly from your{' '}
            <Link to="/booking" className="text-[#38D9FF] underline font-semibold">
              Travel Wallet
            </Link>
            .
          </p>
          <p>
            <strong>3. Live Supplier Bookings:</strong> Once live GDS/hotel/activity suppliers are enabled,
            carrier fare rules and property cancellation windows govern refund eligibility and will be
            shown clearly prior to payment.
          </p>
        </section>
      )}

      {activeTab === 'booking-policy' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Booking Policy, Fee Disclosures &amp; Indian Regulatory Notes
          </h2>
          <p>
            <strong>1. Pricing &amp; Platform Fee Disclosure:</strong> Every checkout order displays
            itemized service totals, a transparent <strong>6% platform &amp; payment handling fee</strong>
            , verified promo discounts (e.g., <code>TRIP10</code>), exact exchange rate source, and final
            settlement currency computed strictly on the backend.
          </p>
          <p>
            <strong>2. Payment vs. Supplier Status Separation:</strong> Payment confirmation proves
            settlement with Stripe/Razorpay only; carrier PNRs and hotel confirmations are issued only
            when the respective authorised supplier API confirms reservation inventory.
          </p>
          <p>
            <strong>3. Indian Regulatory Checklist (Before Live Commercial Launch):</strong> Enabling live
            INR/cross-border commercial collections in India requires legal counsel sign-off across RBI
            Payment Aggregator guidelines, GST invoicing on platform convenience fees (SAC 998552/9997),
            TCS obligations on Overseas Tour Program Packages (Section 206C(1G) where applicable), and
            IATA/supplier agency agreements.
          </p>
        </section>
      )}

      {activeTab === 'support' && (
        <section className="space-glass rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-panchang text-lg font-bold text-white uppercase">
              Contact Support &amp; Dispute Escalation
            </h2>
            <p className="text-xs text-[#b0b0b0] mt-1">
              Submit refund inquiries, failed supplier-booking escalations, or data deletion requests.
              Tracked directly in Neon Postgres.
            </p>
          </div>

          <form onSubmit={handleSupportSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Full Name *"
                className="rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-white placeholder:text-[#64748B] focus:border-[#ff98a2] focus:outline-none"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your Email Address *"
                className="rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-white placeholder:text-[#64748B] focus:border-[#ff98a2] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                placeholder="Booking / Order Ref (optional, e.g. TRIP-ABC123)"
                className="rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-white placeholder:text-[#64748B] focus:border-[#ff98a2] focus:outline-none"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl border border-white/15 bg-[#080b12] px-3.5 py-2.5 text-white focus:border-[#ff98a2] focus:outline-none"
              >
                <option value="booking_help">Booking &amp; Supplier Status</option>
                <option value="refund_request">Refund / Cancellation Escalation</option>
                <option value="payment_issue">Payment / Duplicate Charge Check</option>
                <option value="privacy_deletion">Data Export / Account Deletion (DPDP)</option>
              </select>
            </div>

            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject *"
              className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-white placeholder:text-[#64748B] focus:border-[#ff98a2] focus:outline-none"
            />
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe the issue clearly including any reference numbers…"
              className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-white placeholder:text-[#64748B] focus:border-[#ff98a2] focus:outline-none"
            />

            {ticketError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-rose-200">
                {ticketError}
              </div>
            )}
            {ticketConfirmation && (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2.5 text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                <span>{ticketConfirmation}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[#ff98a2] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:brightness-105 disabled:opacity-50 transition"
            >
              {submitting ? 'Submitting Ticket…' : 'Submit Support Request'}
            </button>
          </form>
        </section>
      )}
    </div>
  )
}
