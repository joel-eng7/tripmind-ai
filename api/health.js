import { hasDatabaseConfigured } from './_lib/db.js'

export default function handler(_req, res) {
  res.status(200).json({
    ok: true,
    service: 'TripMind AI Vercel Serverless API',
    providers: {
      databaseConfigured: hasDatabaseConfigured(),
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
      authSecretConfigured: Boolean(process.env.AUTH_SECRET),
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      aiGatewayConfigured: Boolean(process.env.AI_GATEWAY_API_KEY),
      weatherConfigured: Boolean(process.env.OPENWEATHER_API_KEY),
    },
  })
}
