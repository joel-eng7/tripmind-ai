import { getSql, hasDatabaseConfigured } from './_lib/db.js'
import { getActivationStagesStatus, getBusinessProfile } from './_lib/businessConfig.js'
import { getSupplierHealthStatus } from './_lib/suppliers.js'

export default async function handler(_req, res) {
  let dbReachable = false
  if (hasDatabaseConfigured()) {
    try {
      await getSql()`SELECT 1`
      dbReachable = true
    } catch {
      dbReachable = false
    }
  }

  const suppliers = getSupplierHealthStatus()
  res.status(200).json({
    ok: true,
    service: 'TripMind AI Commercial-Grade Platform API',
    timestamp: new Date().toISOString(),
    businessProfile: getBusinessProfile(),
    activationStages: getActivationStagesStatus(suppliers),
    providers: {
      databaseConfigured: hasDatabaseConfigured(),
      databaseReachable: dbReachable,
      stripeConfigured: suppliers.gateways.stripe.configured,
      stripeMode: suppliers.gateways.stripe.mode,
      stripeWebhookConfigured: suppliers.gateways.stripe.webhookConfigured,
      razorpayConfigured: suppliers.gateways.razorpay.configured,
      razorpayMode: suppliers.gateways.razorpay.mode,
      authSecretConfigured: Boolean(process.env.AUTH_SECRET),
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      aiGatewayConfigured: Boolean(process.env.AI_GATEWAY_API_KEY),
      weatherConfigured: Boolean(process.env.OPENWEATHER_API_KEY),
    },
    suppliers,
  })
}
