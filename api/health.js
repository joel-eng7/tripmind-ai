export default function handler(_req, res) {
  res.status(200).json({
    ok: true,
    service: 'TripMind AI Vercel Serverless API',
    providers: {
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      weatherConfigured: Boolean(process.env.OPENWEATHER_API_KEY),
    },
  })
}
