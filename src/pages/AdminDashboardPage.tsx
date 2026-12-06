import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Headphones,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useTrip } from '../context/TripContext'
import {
  adminReconcileOrderApi,
  adminUpdateTicketApi,
  fetchAdminOverviewApi,
  requestOrderRefundApi,
  type ActivationStageSnapshot,
  type AffiliateReferralRecord,
  type BusinessProfileSnapshot,
  type SupplierHealthSnapshot,
} from '../services/cloudAuthService'

interface AdminOverviewData {
  stats: Record<string, number>
  businessProfile?: BusinessProfileSnapshot
  activationStages?: ActivationStageSnapshot[]
  suppliers: SupplierHealthSnapshot
  users: Array<{
    id: string
    name: string
    email: string
    role: string
    home_country?: string
    created_at: string
  }>
  orders: Array<{
    id: string
    order_ref: string
    traveler_name: string
    traveler_email: string
    currency: string
    total_cents: number
    inr_reporting_paise?: number
    payment_status: string
    supplier_status: string
    gateway: string
    created_at: string
  }>
  refunds: Array<{
    id: string
    order_ref: string
    gateway: string
    gateway_refund_id: string
    amount_cents: number
    currency: string
    status: string
    created_by: string
    created_at: string
  }>
  tickets: Array<{
    id: string
    order_ref?: string
    name: string
    email: string
    category: string
    subject: string
    message: string
    status: string
    created_at: string
  }>
  auditLogs: Array<{
    id: string
    actor_email?: string
    action: string
    resource_type: string
    resource_id?: string
    ip_address?: string
    created_at: string
  }>
  securityAlerts?: Array<{
    id: string
    actor_email?: string
    action: string
    resource_type: string
    resource_id?: string
    ip_address?: string
    created_at: string
  }>
  webhookEvents: Array<{
    event_id: string
    gateway: string
    event_type: string
    order_id?: string
    processed_at: string
  }>
  affiliateReferrals?: AffiliateReferralRecord[]
}

export function AdminDashboardPage() {
  const { user, setAuthModalOpen } = useTrip()
  const [data, setData] = useState<AdminOverviewData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [tab, setTab] = useState<
    'orders' | 'affiliates' | 'suppliers' | 'tickets' | 'users' | 'audit'
  >('orders')

  const loadOverview = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = (await fetchAdminOverviewApi()) as AdminOverviewData
      setData(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin operations data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadOverview()
    }
  }, [user, loadOverview])

  async function handleReconcile(orderRef: string) {
    setNotice(null)
    setError(null)
    try {
      const res = (await adminReconcileOrderApi(orderRef)) as { paymentStatus: string }
      setNotice(`Reconciled ${orderRef}: gateway reports "${res.paymentStatus}".`)
      await loadOverview()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reconciliation failed.')
    }
  }

  async function handleRefund(orderRef: string) {
    setNotice(null)
    setError(null)
    try {
      const res = await requestOrderRefundApi({
        orderRef,
        reason: 'Admin initiated full refund',
      })
      setNotice(`Refund ${res.gatewayRefundId || ''} submitted (${res.status}).`)
      await loadOverview()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refund failed.')
    }
  }

  async function handleResolveTicket(ticketId: string, status: 'in_progress' | 'resolved' | 'closed') {
    setNotice(null)
    setError(null)
    try {
      await adminUpdateTicketApi({ ticketId, status })
      setNotice(`Updated ticket ${ticketId} to "${status}".`)
      await loadOverview()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ticket update failed.')
    }
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="space-glass rounded-2xl p-6 sm:p-8 space-y-4 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ff98a2]/15 text-[#ff98a2]">
            <Lock className="h-6 w-6" />
          </span>
          <h1 className="font-panchang text-2xl font-bold uppercase text-white">
            Admin Access Restricted
          </h1>
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
            {!user
              ? 'Sign in with an authorized administrator email to inspect orders, INR reporting totals, affiliate referrals, supplier registry configurations, support tickets, and security logs.'
              : `Signed in as ${user.email} (${user.role || 'customer'}). Administrator privileges are enforced server-side via ADMIN_EMAILS in Vercel environment configuration.`}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {!user && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-full bg-[#ff98a2] px-5 py-2.5 text-xs font-bold uppercase text-black"
              >
                Sign In
              </button>
            )}
            <Link
              to="/"
              className="rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold text-white"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const inrTotal = Math.round(Number(data?.stats?.inr_reporting_paise_total || 0) / 100)

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-7 sm:px-6 pb-24 space-y-6">
      <div className="space-glass rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#38D9FF]">
            RBAC ADMIN CONSOLE • INDIA REPORTING CURRENCY (INR) • STAGES A–E
          </p>
          <h1 className="font-panchang text-2xl sm:text-3xl font-bold uppercase text-white mt-1">
            Operations, Suppliers, Affiliates &amp; Security
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#38D9FF]/40 bg-[#38D9FF]/15 px-4 py-2 text-xs font-semibold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-black transition disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Telemetry
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {data && (
        <>
          {/* Progressive Activation Stages A-E */}
          {data.activationStages && (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
              {data.activationStages.map((st) => (
                <div key={st.stage} className="space-glass rounded-xl p-3 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[#ff98a2] font-bold">{st.stage}</span>
                    <span className="text-[#38D9FF]">{st.status}</span>
                  </div>
                  <p className="text-xs font-bold text-white">{st.title}</p>
                  <p className="text-[10px] text-[#94A3B8]">{st.summary}</p>
                </div>
              ))}
            </div>
          )}

          {/* KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5">
            {[
              { label: 'Users', val: data.stats.users_count ?? 0 },
              { label: 'Trips', val: data.stats.trips_count ?? 0 },
              { label: 'Referrals', val: data.stats.affiliate_referrals_count ?? 0 },
              { label: 'Orders', val: data.stats.orders_count ?? 0 },
              { label: 'Captured', val: data.stats.paid_orders_count ?? 0 },
              { label: 'INR Reported', val: `₹${inrTotal.toLocaleString()}` },
              { label: 'Pending', val: data.stats.pending_orders_count ?? 0 },
              { label: 'Failed/Disp.', val: data.stats.failed_or_disputed_count ?? 0 },
              { label: 'Refunds', val: data.stats.refunds_count ?? 0 },
              { label: 'Open Tickets', val: data.stats.open_tickets_count ?? 0 },
            ].map((k) => (
              <div key={k.label} className="space-glass rounded-xl p-3">
                <p className="font-mono text-[9px] uppercase text-[#94A3B8]">{k.label}</p>
                <p className="font-anton text-xl text-white mt-1 truncate">{k.val}</p>
              </div>
            ))}
          </div>

          {/* Nav Tabs */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'orders', label: `Orders & Refunds (${data.orders.length})`, icon: CreditCard },
                {
                  id: 'affiliates',
                  label: `Affiliate Referrals (${data.affiliateReferrals?.length ?? 0})`,
                  icon: ExternalLink,
                },
                { id: 'suppliers', label: 'Supplier Registry & Health', icon: Activity },
                { id: 'tickets', label: `Support Queue (${data.tickets.length})`, icon: Headphones },
                { id: 'users', label: `Users (${data.users.length})`, icon: Users },
                {
                  id: 'audit',
                  label: `Audit & Security (${data.securityAlerts?.length ?? 0} alerts)`,
                  icon: ShieldCheck,
                },
              ] as const
            ).map((t) => {
              const Icon = t.icon
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                    tab === t.id
                      ? 'border-[#ff98a2] bg-[#ff98a2] text-black'
                      : 'border-white/15 bg-[#080b12] text-[#efefef]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              )
            })}
          </div>

          {tab === 'orders' && (
            <section className="space-glass rounded-2xl p-5 space-y-3 overflow-x-auto">
              <h2 className="font-panchang text-sm font-bold uppercase text-white">
                Orders, Gateway Status, INR Reporting &amp; Reconciliation
              </h2>
              {data.orders.length === 0 ? (
                <p className="text-xs text-[#94A3B8] py-4">No orders created yet.</p>
              ) : (
                <table className="w-full text-left text-xs border-collapse min-w-[860px]">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] font-mono uppercase text-[#94A3B8]">
                      <th className="py-2 pr-3">Order Ref</th>
                      <th className="py-2 pr-3">Customer</th>
                      <th className="py-2 pr-3">Charge Amount</th>
                      <th className="py-2 pr-3">INR Report</th>
                      <th className="py-2 pr-3">Gateway</th>
                      <th className="py-2 pr-3">Payment State</th>
                      <th className="py-2 pr-3">Booking State</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {data.orders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[#ff98a2]">{o.order_ref}</td>
                        <td className="py-2.5 pr-3 text-white">
                          {o.traveler_name}
                          <div className="text-[10px] text-[#94A3B8]">{o.traveler_email}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-white">
                          {o.currency} {(o.total_cents / 100).toFixed(2)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[#38D9FF]">
                          ₹{Math.round(Number(o.inr_reporting_paise || 0) / 100).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-3 uppercase font-mono">{o.gateway}</td>
                        <td className="py-2.5 pr-3">{o.payment_status}</td>
                        <td className="py-2.5 pr-3 text-[#94A3B8]">{o.supplier_status}</td>
                        <td className="py-2.5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => void handleReconcile(o.order_ref)}
                            className="rounded-lg border border-[#38D9FF]/40 px-2.5 py-1 text-[10px] font-semibold text-[#38D9FF] hover:bg-[#38D9FF] hover:text-black"
                          >
                            Reconcile
                          </button>
                          {['captured', 'authorised', 'paid_sandbox', 'paid_live'].includes(o.payment_status) && (
                            <button
                              type="button"
                              onClick={() => void handleRefund(o.order_ref)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-400/40 px-2.5 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/20"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Refund
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {tab === 'affiliates' && (
            <section className="space-glass rounded-2xl p-5 space-y-3 overflow-x-auto text-xs">
              <h2 className="font-panchang text-sm font-bold uppercase text-white">
                Stage B Affiliate Partner Redirects &amp; Customer-Saved References
              </h2>
              {!data.affiliateReferrals?.length ? (
                <p className="text-[#94A3B8] py-4">No affiliate referrals logged yet.</p>
              ) : (
                <table className="w-full text-left border-collapse min-w-[760px]">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] font-mono uppercase text-[#94A3B8]">
                      <th className="py-2 pr-3">Token</th>
                      <th className="py-2 pr-3">Partner / Supplier</th>
                      <th className="py-2 pr-3">Item</th>
                      <th className="py-2 pr-3">Tagged Affiliate?</th>
                      <th className="py-2 pr-3">External Ref</th>
                      <th className="py-2 pr-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {data.affiliateReferrals.map((r) => (
                      <tr key={r.referral_token}>
                        <td className="py-2.5 pr-3 font-mono text-[#38D9FF]">{r.referral_token}</td>
                        <td className="py-2.5 pr-3 text-white">{r.supplier_name}</td>
                        <td className="py-2.5 pr-3 text-[#CBD5E1]">{r.item_title}</td>
                        <td className="py-2.5 pr-3">{r.affiliate_tagged ? 'Yes' : 'Official Link'}</td>
                        <td className="py-2.5 pr-3 font-mono text-[#ff98a2]">
                          {r.external_booking_ref || '—'}
                        </td>
                        <td className="py-2.5 pr-3 text-[#94A3B8]">{r.customer_reported_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {tab === 'suppliers' && (
            <section className="space-y-4">
              {data.suppliers.registry && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {Object.values(data.suppliers.registry).map((entry) => (
                    <div key={entry.id} className="space-glass rounded-2xl p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-white">{entry.name}</h3>
                        <span className="rounded-full border border-white/15 px-2.5 py-0.5 font-mono text-[10px] text-[#38D9FF]">
                          {entry.productionAccessStatus}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#94A3B8]">
                        <strong>Auth:</strong> {entry.authMethod}
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        <strong>Commercial:</strong> {entry.commercialAgreementStatus}
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        <strong>Booking/Cancel Rights:</strong> {entry.bookingRights} • {entry.cancellationRights}
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        <strong>Rate Limit / Licence:</strong> {entry.rateLimits} — {entry.dataLicenceRestrictions}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-glass rounded-2xl p-5 space-y-2 text-xs">
                <h2 className="font-panchang text-sm font-bold uppercase text-white">
                  Signed Webhook Deliveries ({data.webhookEvents.length})
                </h2>
                {data.webhookEvents.length === 0 ? (
                  <p className="text-[#94A3B8]">No signed webhook events recorded yet.</p>
                ) : (
                  data.webhookEvents.map((ev) => (
                    <div key={ev.event_id} className="rounded-lg border border-white/10 bg-black/35 px-3 py-2 flex justify-between text-[11px]">
                      <span className="font-mono text-[#38D9FF]">
                        [{ev.gateway}] {ev.event_type}
                      </span>
                      <span className="text-[#94A3B8]">{new Date(ev.processed_at).toLocaleString()}</span>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {tab === 'tickets' && (
            <section className="space-glass rounded-2xl p-5 space-y-3 text-xs">
              <h2 className="font-panchang text-sm font-bold uppercase text-white">
                Customer Support &amp; Grievance Queue
              </h2>
              {data.tickets.length === 0 ? (
                <p className="text-[#94A3B8]">No support tickets opened yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.tickets.map((t) => (
                    <div key={t.id} className="rounded-xl border border-white/10 bg-black/45 p-3.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#ff98a2]">
                          {t.id} {t.order_ref ? `• ${t.order_ref}` : ''}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-[10px]">
                            {t.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleResolveTicket(t.id, 'resolved')}
                            className="rounded-lg border border-emerald-400/40 px-2 py-0.5 text-[10px] text-emerald-300"
                          >
                            Mark Resolved
                          </button>
                        </div>
                      </div>
                      <p className="font-semibold text-white">{t.subject}</p>
                      <p className="text-[#CBD5E1]">{t.message}</p>
                      <p className="text-[10px] text-[#94A3B8]">
                        {t.name} ({t.email}) • {t.category}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'users' && (
            <section className="space-glass rounded-2xl p-5 space-y-3 text-xs">
              <h2 className="font-panchang text-sm font-bold uppercase text-white">
                Registered Traveler Accounts
              </h2>
              <div className="space-y-2">
                {data.users.map((u) => (
                  <div key={u.id} className="rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 flex justify-between">
                    <div>
                      <p className="font-semibold text-white">
                        {u.name} <span className="text-[#94A3B8]">({u.email})</span>
                      </p>
                      <p className="text-[10px] text-[#94A3B8]">{u.home_country || 'Location unset'}</p>
                    </div>
                    <span className="font-mono text-[10px] uppercase text-[#38D9FF]">{u.role}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === 'audit' && (
            <section className="space-y-4 text-xs">
              {Boolean(data.securityAlerts?.length) && (
                <div className="space-glass rounded-2xl p-5 space-y-2 border border-rose-400/35">
                  <h2 className="font-panchang text-sm font-bold uppercase text-rose-300 flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4" />
                    Security Alerts ({data.securityAlerts?.length})
                  </h2>
                  {data.securityAlerts?.map((a) => (
                    <div key={a.id} className="rounded-lg border border-rose-400/20 bg-rose-950/30 px-3 py-2 flex justify-between text-[11px]">
                      <span className="font-mono text-rose-200">{a.action}</span>
                      <span className="text-[#CBD5E1]">{a.actor_email || 'anonymous'} • {a.ip_address}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-glass rounded-2xl p-5 space-y-2">
                <h2 className="font-panchang text-sm font-bold uppercase text-white">
                  Full Audit Trail ({data.auditLogs.length})
                </h2>
                {data.auditLogs.map((a) => (
                  <div key={a.id} className="rounded-lg border border-white/10 bg-black/35 px-3 py-2 flex flex-wrap justify-between gap-2 text-[11px]">
                    <span className="font-mono text-[#ff98a2]">{a.action}</span>
                    <span className="text-white">{a.actor_email || 'system'}</span>
                    <span className="text-[#94A3B8]">
                      {a.resource_type} {a.resource_id || ''} • {a.ip_address} •{' '}
                      {new Date(a.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
