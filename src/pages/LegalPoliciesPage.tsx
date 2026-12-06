import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  DollarSign,
  ExternalLink,
  FileText,
  Headphones,
  RotateCcw,
  Scale,
  ShieldCheck,
} from 'lucide-react'
import { useTrip } from '../context/TripContext'
import {
  fetchSupplierHealthApi,
  submitSupportTicketApi,
  type SupplierHealthSnapshot,
} from '../services/cloudAuthService'

type PolicyDocKey =
  | 'about'
  | 'terms'
  | 'privacy'
  | 'refunds'
  | 'booking-policy'
  | 'supplier-disclosures'
  | 'pricing-disclosures'
  | 'affiliate-disclosure'
  | 'grievance'
  | 'support'

function normalizePolicyKey(rawDoc?: string, pathname?: string): PolicyDocKey {
  if (pathname === '/support') return 'support'
  if (rawDoc === 'about') return 'about'
  if (rawDoc === 'privacy') return 'privacy'
  if (rawDoc === 'refunds') return 'refunds'
  if (rawDoc === 'booking-policy' || rawDoc === 'booking-terms') return 'booking-policy'
  if (rawDoc === 'supplier-disclosures') return 'supplier-disclosures'
  if (rawDoc === 'pricing-disclosures') return 'pricing-disclosures'
  if (rawDoc === 'affiliate-disclosure') return 'affiliate-disclosure'
  if (rawDoc === 'grievance') return 'grievance'
  if (rawDoc === 'terms') return 'terms'
  return 'about'
}

export function LegalPoliciesPage() {
  const { doc } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useTrip()

  const initialKey = normalizePolicyKey(doc, location.pathname)
  const [activeTab, setActiveTab] = useState<PolicyDocKey>(initialKey)
  const [supplierInfo, setSupplierInfo] = useState<SupplierHealthSnapshot | null>(null)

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
    fetchSupplierHealthApi().then((s) => {
      if (s) setSupplierInfo(s)
    })
  }, [])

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
        `Ticket ${res.ticketId} logged cleanly in Neon Postgres. Reference this ID for follow-ups.`,
      )
      setSubject('')
      setMessage('')
    } catch (err) {
      setTicketError(err instanceof Error ? err.message : 'Unable to send support ticket.')
    } finally {
      setSubmitting(false)
    }
  }

  const bp = supplierInfo?.businessProfile
  const tabs: Array<{ id: PolicyDocKey; label: string; icon: typeof FileText }> = [
    { id: 'about', label: 'About TripMind', icon: Building2 },
    { id: 'terms', label: 'Terms & Conditions', icon: Scale },
    { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
    { id: 'refunds', label: 'Refund & Cancellation', icon: RotateCcw },
    { id: 'booking-policy', label: 'Booking Terms', icon: FileText },
    { id: 'pricing-disclosures', label: 'Pricing & Fee Disclosures', icon: DollarSign },
    { id: 'supplier-disclosures', label: 'Supplier Disclosures', icon: ExternalLink },
    { id: 'affiliate-disclosure', label: 'Affiliate Disclosure', icon: ExternalLink },
    { id: 'grievance', label: 'Grievance Process', icon: AlertCircle },
    { id: 'support', label: 'Contact & Support', icon: Headphones },
  ]

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 pb-24 space-y-6">
      <div className="space-glass rounded-2xl p-6 space-y-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#ff98a2]">
          MERCHANT &amp; SUPPLIER COMPLIANCE • INDIA BASE → GLOBAL TRAVELERS
        </p>
        <h1 className="font-panchang text-2xl sm:text-4xl font-bold uppercase text-white">
          Trust, Disclosures &amp; Support Center
        </h1>
        <p className="text-xs sm:text-sm text-[#b0b0b0]">
          Transparent legal entity configuration, affiliate-first disclosures, pricing &amp; INR reporting rules,
          DPDP privacy rights, grievance redressal, and customer support.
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
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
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

      {activeTab === 'about' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            About TripMind AI
          </h2>
          <p>
            <strong>TripMind AI</strong> is an India-based travel technology platform serving global
            travelers with live destination intelligence, multi-city itinerary architecture, hidden-gem
            discovery, offline travel readiness, and transparent partner referrals.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs rounded-xl border border-white/10 bg-black/40 p-4">
            <div>
              <span className="text-[#94A3B8]">Operating Base:</span>{' '}
              <strong className="text-white">{bp?.operatingBase || 'India (Serving Global Travelers)'}</strong>
            </div>
            <div>
              <span className="text-[#94A3B8]">Business Entity:</span>{' '}
              <strong className="text-white">{bp?.legalName || 'Pending Business Registration (Individual Founder)'}</strong>
            </div>
            <div>
              <span className="text-[#94A3B8]">Entity Structure:</span>{' '}
              <strong className="text-white">{bp?.entityType || 'Individual Founder (Configurable via BUSINESS_* env)'}</strong>
            </div>
            <div>
              <span className="text-[#94A3B8]">Reporting Currency:</span>{' '}
              <strong className="text-white">{bp?.reportingCurrency || 'INR'}</strong>
            </div>
            <div>
              <span className="text-[#94A3B8]">GSTIN / Tax Registration:</span>{' '}
              <strong className="text-white">{bp?.gstin || 'Not yet configured (Pending CA GST review)'}</strong>
            </div>
            <div>
              <span className="text-[#94A3B8]">Registered Address:</span>{' '}
              <strong className="text-white">{bp?.registeredAddress || 'Pending verified address configuration'}</strong>
            </div>
          </div>
          <p className="text-[11px] text-[#94A3B8]">
            No registration numbers or tax IDs are hardcoded; all business entity fields populate strictly from verified server configuration once formal registration completes.
          </p>
        </section>
      )}

      {activeTab === 'terms' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Terms and Conditions of Service
          </h2>
          <p>
            <strong>1. Scope of Service:</strong> TripMind AI provides itinerary planning, destination discovery
            (via OpenStreetMap, Wikipedia, and Open-Meteo), offline trip packaging, authorised partner links
            (Stage B), and TripMind service orders (Stage C sandbox).
          </p>
          <p>
            <strong>2. Account Security:</strong> Passwords are stored using salted <code>scrypt</code> cryptographic
            hashes and verified via signed <code>HttpOnly</code> session cookies.
          </p>
          <p>
            <strong>3. Jurisdiction &amp; Legal Review Note:</strong> Operating from India for global users. Live
            commercial collection remains disabled pending entity, CA (GST/TCS), RBI PA/PG, and merchant gateway approvals.
          </p>
        </section>
      )}

      {activeTab === 'privacy' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Privacy Policy &amp; DPDP Act 2023 Compliance
          </h2>
          <p>
            <strong>1. Data We Process:</strong> Name, email, home profile, saved trips, affiliate referral tokens,
            order ledger records (in Neon Postgres), and voluntary support tickets.
          </p>
          <p>
            <strong>2. Payment Card Security (PCI DSS SAQ-A):</strong> TripMind never sees or stores raw card numbers,
            expiry dates, CVV codes, or UPI PINs. Hosted checkouts on Stripe and Razorpay handle all payment credentials.
          </p>
          <p>
            <strong>3. Retention, Access &amp; Deletion:</strong> Users may delete cloud trips via their Account modal,
            wipe local IndexedDB bundles in Offline Travel Mode, or submit a data-erasure request via Grievance / Support.
          </p>
        </section>
      )}

      {activeTab === 'refunds' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Refund and Cancellation Policy
          </h2>
          <p>
            <strong>1. Partner-Direct Bookings (Stage B):</strong> Bookings completed after redirection on external supplier
            sites (Booking.com, Viator, Skyscanner airlines, Rail Europe) are governed strictly by that supplier&apos;s
            cancellation policy and refunded directly by that merchant.
          </p>
          <p>
            <strong>2. TripMind Gateway Orders:</strong> Refund requests on captured TripMind gateway orders execute via
            the gateway&apos;s refund API (`refunds` table + immutable audit log) to the original payment method.
          </p>
          <p>
            <strong>3. Failure Recovery:</strong> If a payment succeeds (`captured`) while a future live supplier confirmation
            fails (`failed`), orders transition automatically for full reversal or manual escalation rather than issuing false PNRs.
          </p>
        </section>
      )}

      {activeTab === 'booking-policy' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Booking Terms &amp; State Separation
          </h2>
          <p>
            <strong>1. Separate Payment &amp; Supplier Booking States:</strong> Payment states (`created`, `pending`,
            `authorised`, `captured`, `failed`, `refunded`, `partially_refunded`, `disputed`) never automatically assume
            supplier fulfillment (`draft`, `price_validation_pending`, `pending_supplier_confirmation`, `confirmed`,
            `ticket_issued`, `failed`, `cancellation_requested`, `cancelled`, `refund_pending`, `refunded`).
          </p>
          <p>
            <strong>2. Self-Reported External References:</strong> References saved after booking on third-party sites
            are clearly stored as <code>customer_reported_reference</code> until partner API confirmation exists.
          </p>
        </section>
      )}

      {activeTab === 'pricing-disclosures' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Pricing, Currency &amp; Fee Disclosures
          </h2>
          <p>
            <strong>1. Display vs. Actual Charge Currency:</strong> Home-currency equivalents use live exchange rates
            (`open.er-api.com`) for planning transparency. Checkout settles strictly in the displayed gateway currency (`USD` on
            Stripe Checkout or `INR` when Razorpay is activated) and logs both exact settlement amounts and INR reporting totals.
          </p>
          <p>
            <strong>2. Platform Fee &amp; Taxes:</strong> Platform service/handling fees (6%) and authorized discounts (`TRIP10`)
            are calculated exclusively by the backend before gateway order creation. Applicable Indian GST/TCS rules must be
            configured per CA advice prior to live commercial launch.
          </p>
        </section>
      )}

      {activeTab === 'supplier-disclosures' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Supplier &amp; Provider Integration Disclosures
          </h2>
          <p>
            Every external supplier adapter documents commercial contract status, booking rights, cancellation procedures,
            and data licence limits. Providers without signed agreements remain honestly labeled as <em>Awaiting Credentials</em> or
            <em>Stage B Direct Referral</em>.
          </p>
          {supplierInfo?.registry && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {Object.values(supplierInfo.registry).map((entry) => (
                <div key={entry.id} className="rounded-xl border border-white/10 bg-black/45 p-3.5 space-y-1">
                  <p className="font-bold text-white">{entry.name}</p>
                  <p className="text-[11px] text-[#38D9FF]">
                    Status: {entry.productionAccessStatus} • Env: {entry.apiEnvironment}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    <strong>Commercial:</strong> {entry.commercialAgreementStatus}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    <strong>Rights:</strong> {entry.bookingRights}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'affiliate-disclosure' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Affiliate &amp; Partner Redirection Disclosure
          </h2>
          <p>
            <strong>1. Leaving TripMind AI:</strong> In Stage B, selecting <strong>Book Direct</strong> for flights, hotels,
            activities, rail, or restaurants redirects you away from TripMind AI to an authorised travel partner or direct supplier website.
          </p>
          <p>
            <strong>2. Affiliate Commissions:</strong> Where partner affiliate IDs (`BOOKING_AFFILIATE_AID`, `VIATOR_PID`,
            `GETYOURGUIDE_PARTNER_ID`, `SKYSCANNER_AFFILIATE_ID`, `RAILEUROPE_PARTNER_ID`) are configured after partner approval,
            TripMind may earn a referral commission at zero added cost to you. When unconfigured, links route cleanly to the official supplier without fabricating tracking.
          </p>
        </section>
      )}

      {activeTab === 'grievance' && (
        <section className="space-glass rounded-2xl p-6 space-y-4 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <h2 className="font-panchang text-lg font-bold text-white uppercase">
            Complaint &amp; Grievance Redressal Process (India Consumer / IT Rules)
          </h2>
          <p>
            <strong>Grievance Desk:</strong>{' '}
            <strong className="text-white">
              {bp?.grievanceOfficer || 'Founder Grievance Desk (Configure BUSINESS_GRIEVANCE_OFFICER)'}
            </strong>
          </p>
          <p>
            <strong>1. Escalation SLA:</strong> Customer complaints, refund disputes, DPDP privacy queries, or billing concerns
            submitted via{' '}
            <button
              type="button"
              onClick={() => selectTab('support')}
              className="text-[#ff98a2] underline font-semibold"
            >
              Contact &amp; Support
            </button>{' '}
            generate an immutable ticket ID (`TKT-TM-XXXXXX`) logged in Neon Postgres and reviewed in the Admin Support Queue.
          </p>
          <p>
            <strong>2. Gateway Dispute Handling:</strong> Chargebacks or payment webhook events automatically transition the
            associated order&apos;s payment status to <code>disputed</code> for operator investigation and reconciliation.
          </p>
        </section>
      )}

      {activeTab === 'support' && (
        <section className="space-glass rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-panchang text-lg font-bold text-white uppercase">
              Contact Support &amp; Grievance Ticket Portal
            </h2>
            <p className="text-xs text-[#b0b0b0] mt-1">
              Every request creates a traceable ticket in Neon Postgres (`support_tickets`) audited for operations &amp; compliance.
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
                placeholder="Order / Referral Ref (optional, e.g. TRIP-ABC123)"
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
                <option value="grievance">Formal Grievance / Complaint</option>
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
              placeholder="Describe your request clearly including any reference codes…"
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

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-[#ff98a2] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:brightness-105 disabled:opacity-50 transition"
              >
                {submitting ? 'Submitting Ticket…' : 'Submit Support Request'}
              </button>
              <Link to="/booking" className="text-xs text-[#38D9FF] hover:underline">
                Return to Booking &amp; Wallet →
              </Link>
            </div>
          </form>
        </section>
      )}
    </div>
  )
}
