/**
 * Configurable Business & Regulatory Identity Profile.
 * Never fabricates tax IDs, CIN/GSTIN/PAN, or company registration numbers —
 * populates verified env vars when supplied and labels missing fields transparently.
 */

export function getBusinessProfile() {
  const legalName = process.env.BUSINESS_LEGAL_NAME || ''
  const operatingCountry = process.env.BUSINESS_COUNTRY || 'India'
  const operatingBase = process.env.BUSINESS_BASE || 'India (Serving Global Travelers)'
  const registeredAddress = process.env.BUSINESS_ADDRESS || ''
  const supportEmail = process.env.BUSINESS_SUPPORT_EMAIL || ''
  const grievanceOfficer = process.env.BUSINESS_GRIEVANCE_OFFICER || ''
  const gstin = process.env.BUSINESS_GSTIN || ''
  const entityType = process.env.BUSINESS_ENTITY_TYPE || 'Individual Founder (Sole / Unregistered Pending Incorporation)'

  const configured = Boolean(legalName && registeredAddress && supportEmail)

  return {
    brandName: 'TripMind AI',
    entityType,
    legalName: legalName || 'Pending Business Registration (Individual Founder)',
    operatingCountry,
    operatingBase,
    reportingCurrency: 'INR',
    registeredAddress: registeredAddress || 'Pending verified business address configuration',
    supportEmail: supportEmail || 'Use in-app /support ticket portal (Support email pending domain setup)',
    grievanceOfficer: grievanceOfficer || 'Founder Grievance Desk (Pending designated officer email via BUSINESS_GRIEVANCE_OFFICER)',
    gstin: gstin || 'Not yet registered / configured (Requires CA GST threshold review)',
    entityConfigured: configured,
    regulatoryFlags: {
      indianEntityReviewNeeded: !legalName || !gstin,
      rbiPaymentAggregatorComplianceRequiredForMarketplaces: true,
      caGstAndTcsReviewRequired: true,
      liveInternationalCardApprovalRequired:
        !String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_live_') &&
        !String(process.env.STRIPE_SECRET_KEY || '').startsWith('sk_live_'),
    },
  }
}

export function getActivationStagesStatus(suppliers) {
  const hasAnyAffiliate = Boolean(
    process.env.BOOKING_AFFILIATE_AID ||
      process.env.VIATOR_PID ||
      process.env.GETYOURGUIDE_PARTNER_ID ||
      process.env.SKYSCANNER_AFFILIATE_ID ||
      process.env.RAILEUROPE_PARTNER_ID,
  )
  const hasRazorpayOrStripeLive =
    String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_live_') ||
    String(process.env.STRIPE_SECRET_KEY || '').startsWith('sk_live_')

  const hasDirectSupplier = Boolean(
    suppliers?.flights?.configured ||
      suppliers?.hotels?.configured ||
      suppliers?.activities?.configured,
  )

  return [
    {
      stage: 'STAGE A',
      title: 'Travel Discovery, AI Planning & Live Destination Info',
      status: 'active',
      summary: '3D Globe, Open-Meteo weather, OpenStreetMap POIs, Wikipedia Hidden Gems & Offline Mode active.',
    },
    {
      stage: 'STAGE B',
      title: 'Affiliate-First & Supplier-Direct Referrals',
      status: hasAnyAffiliate ? 'partner_tagged_active' : 'redirect_ready_awaiting_partner_ids',
      summary: hasAnyAffiliate
        ? 'Affiliate tracking IDs active on configured travel partners.'
        : 'Official supplier-direct search handoff and booking-reference vault active; partner affiliate IDs awaiting approval.',
    },
    {
      stage: 'STAGE C',
      title: 'Approved Payments for TripMind Services',
      status: hasRazorpayOrStripeLive ? 'live_enabled' : 'sandbox_awaiting_kyc',
      summary: hasRazorpayOrStripeLive
        ? 'Live merchant gateway active.'
        : 'Stripe Sandbox + Razorpay HMAC interface built; awaiting live merchant KYC & INR approval.',
    },
    {
      stage: 'STAGE D',
      title: 'Authorised Direct Supplier Booking & Orchestration',
      status: hasDirectSupplier ? 'partial_connected' : 'awaiting_supplier_agreements',
      summary: 'Modular adapters & separate 8-payment / 10-booking state machines ready; awaiting GDS/hotel API keys.',
    },
    {
      stage: 'STAGE E',
      title: 'Global Marketplace & Multi-Supplier Settlement',
      status: 'gated_by_compliance',
      summary: 'Blocked pending entity incorporation, RBI PA/PG review, GST/TCS compliance & nodal/escrow banking.',
    },
  ]
}
