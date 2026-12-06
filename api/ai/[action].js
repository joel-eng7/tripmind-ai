import { sanitizeText } from '../_lib/auth.js'
import { applySecurityHeaders, checkRateLimit, getClientIp, verifySameOrigin } from '../_lib/security.js'

function resolveAction(req) {
  if (typeof req.query?.action === 'string' && req.query.action) {
    return sanitizeText(req.query.action, 40)
  }
  const pathPart = (req.url || '').split('?')[0]
  return sanitizeText(pathPart.split('/').filter(Boolean).pop() || '', 40)
}

function extractPlaceCandidate(prompt, lookupTopic) {
  const raw = sanitizeText(lookupTopic || prompt, 120)
  const cleaned = raw
    .replace(
      /\b(what|where|which|when|how|why|who|can|could|would|should|you|me|my|the|a|an|is|are|was|for|to|in|on|at|of|with|about|tell|give|plan|trip|days?|day|visit|best|top|places?|things|do|good|weather|visa|cost|budget|itinerary|compare|and|from|india|flights?)\b/gi,
      ' ',
    )
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned || raw
}

async function fetchJsonWithTimeout(url, timeoutMs = 2400) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'TripMindAI/1.0' },
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function synthesizeLiveWorldKnowledge({ prompt, lookupTopic, route, homeCurrency }) {
  const candidate = extractPlaceCandidate(prompt, lookupTopic)
  if (!candidate || candidate.length < 2) return null
  const normalizedCandidate = candidate.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

  const [geoData, wikiDirect, wikiSearch] = await Promise.all([
    fetchJsonWithTimeout(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(normalizedCandidate)}&count=8&language=en&format=json`,
    ),
    fetchJsonWithTimeout(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(normalizedCandidate.replace(/\s+/g, '_'))}`,
    ),
    fetchJsonWithTimeout(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(normalizedCandidate)}&srlimit=1&format=json&origin=*`,
    ),
  ])

  let wikiData = wikiDirect?.extract && wikiDirect?.type !== 'disambiguation' ? wikiDirect : null
  if (!wikiData && wikiSearch?.query?.search?.[0]?.title) {
    wikiData = await fetchJsonWithTimeout(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiSearch.query.search[0].title.replace(/\s+/g, '_'))}`,
    )
  }

  const results = Array.isArray(geoData?.results) ? geoData.results : []
  const extractLower = (wikiData?.extract || wikiData?.description || '').toLowerCase()
  const scored = [...results].sort((a, b) => {
    const aWikiMatch = a.country && extractLower.includes(a.country.toLowerCase()) ? 1 : 0
    const bWikiMatch = b.country && extractLower.includes(b.country.toLowerCase()) ? 1 : 0
    if (aWikiMatch !== bWikiMatch) return bWikiMatch - aWikiMatch
    return (b.population || 0) - (a.population || 0)
  })
  const place = scored[0]

  const [weatherData, countryData, photonData] = await Promise.all([
    place
      ? fetchJsonWithTimeout(
          `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code&timezone=auto`,
        )
      : Promise.resolve(null),
    place?.country_code
      ? fetchJsonWithTimeout(
          `https://restcountries.com/v3.1/alpha/${encodeURIComponent(place.country_code)}?fields=name,capital,currencies,languages,region`,
        )
      : Promise.resolve(null),
    place
      ? fetchJsonWithTimeout(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(`museum ${place.name}`)}&lat=${place.latitude}&lon=${place.longitude}&limit=5&lang=en`,
        )
      : Promise.resolve(null),
  ])

  const summaryExtract = wikiData?.extract
    ? wikiData.extract.split('. ').slice(0, 2).join('. ').trim()
    : null

  if (!place && !summaryExtract) return null

  const lines = []
  const headerName = place
    ? `${place.name}, ${place.country || ''}`.replace(/,\s*$/, '')
    : wikiData?.title || candidate
  lines.push(`🌍 ${headerName}${wikiData?.description ? ` — ${wikiData.description}` : ''}`)

  if (summaryExtract) {
    lines.push(`\n${summaryExtract}${summaryExtract.endsWith('.') ? '' : '.'}`)
  }

  if (weatherData?.current && typeof weatherData.current.temperature_2m === 'number') {
    lines.push(
      `\n• Verified Live Weather (Open-Meteo): ${Math.round(weatherData.current.temperature_2m)}°C`,
    )
  }

  const osmFeatures = Array.isArray(photonData?.features)
    ? photonData.features
        .map((f) => f?.properties?.name)
        .filter((n) => typeof n === 'string' && n.trim().length > 1)
    : []
  const uniqueSpots = Array.from(new Set(osmFeatures)).slice(0, 4)
  if (uniqueSpots.length > 0) {
    lines.push(`• Verified Places Nearby (OpenStreetMap): ${uniqueSpots.join(' • ')}`)
  }

  if (countryData) {
    const currencyEntries = Object.entries(countryData.currencies || {})
    const curText = currencyEntries
      .map(([code, info]) => `${info?.name || code} (${code} ${info?.symbol || ''})`)
      .join(', ')
    const langs = Object.values(countryData.languages || {}).slice(0, 3).join(', ')
    if (curText || langs) {
      lines.push(
        `• Verified Local Essentials: ${curText ? `Currency ${curText}` : ''}${curText && langs ? ' • ' : ''}${langs ? `Languages: ${langs}` : ''}${countryData.capital?.[0] ? ` • Capital: ${countryData.capital[0]}` : ''}`,
      )
    }
  }

  const dayMatch = prompt.toLowerCase().match(/\b(\d+)\s*days?\b/)
  if (/\b(plan|itinerary|trip|schedule)\b/i.test(prompt)) {
    const d = Math.max(2, Math.min(7, Number(dayMatch?.[1]) || 4))
    lines.push(
      `\nAI Suggested ${d}-Day Rhythm for ${place?.name || candidate}:\n` +
        `• Day 1: Arrival, neighborhood orientation walk & local signature dinner\n` +
        `• Day 2: Core historic/cultural landmarks in morning + scenic viewpoint at sunset\n` +
        `• Day ${Math.min(d, 3)}–${d}: Culinary markets, nature excursion & relaxed departure buffer`,
    )
  }

  lines.push(
    `\n(Grounded via Open-Meteo + OpenStreetMap + Wikipedia. Live airline/hotel supplier confirmation requires explicit checkout; your active route remains ${route || 'unchanged'}${homeCurrency ? ` • Display FX in ${homeCurrency}` : ''}.)`,
  )
  return lines.join('\n')
}

async function tryLlmResponse(params) {
  const {
    prompt,
    city,
    route,
    selectedHotel,
    daysCount,
    changesSummary,
    localAnswer,
    history,
    homeCurrency,
    localCurrency,
  } = params
  const gatewayKey = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN
  const openaiKey = process.env.OPENAI_API_KEY
  const geminiKey = process.env.GEMINI_API_KEY

  const isReplan = changesSummary.length > 0
  const historyMsgs = Array.isArray(history)
    ? history
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .slice(-6)
        .map((m) => ({ role: m.role, content: sanitizeText(m.content, 500) }))
    : []

  const systemPrompt = isReplan
    ? `You are TripMind AI, a grounded travel concierge. The user's itinerary was just updated (${changesSummary.join('; ')}). Confirm changes clearly and distinguish verified trip facts from estimates. Never claim a flight/hotel booking is confirmed unless backed by a supplier booking.`
    : `You are TripMind AI, a grounded travel concierge.
Active Trip: ${route || city} (${daysCount} days), Base Stay: ${selectedHotel || 'Selected stay'}, Home Currency: ${homeCurrency || 'USD'}, Destination Currency: ${localCurrency || 'USD'}.
Use grounded facts when answering (${localAnswer ? localAnswer.slice(0, 500) : 'none'}). Explicitly distinguish Verified information, Estimated information, and Unavailable live supplier inventory. Never invent booking confirmations or live airline availability.`

  const chatMessages = [
    { role: 'system', content: systemPrompt },
    ...historyMsgs,
    { role: 'user', content: prompt },
  ]

  if (openaiKey) {
    try {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.4, messages: chatMessages }),
      })
      if (r.ok) {
        const j = await r.json()
        const text = j?.choices?.[0]?.message?.content?.trim()
        if (text) return text
      }
    } catch {
      // fall through
    }
  }

  if (geminiKey) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${systemPrompt}\n\nConversation:\n${historyMsgs.map((m) => `${m.role}: ${m.content}`).join('\n')}\nuser: ${prompt}`,
                  },
                ],
              },
            ],
          }),
        },
      )
      if (r.ok) {
        const j = await r.json()
        const text = j?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
        if (text) return text
      }
    } catch {
      // fall through
    }
  }

  if (gatewayKey) {
    try {
      const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${gatewayKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'google/gemini-2.5-flash', temperature: 0.4, messages: chatMessages }),
      })
      if (r.ok) {
        const j = await r.json()
        const text = j?.choices?.[0]?.message?.content?.trim()
        if (text) return text
      }
    } catch {
      // fall through
    }
  }

  return null
}

async function handlePlan(req, res) {
  const preferences = req.body?.preferences
  const summary = Array.isArray(req.body?.summary) ? req.body.summary : []
  if (!preferences || typeof preferences.cityId !== 'string') {
    return res.status(400).json({ error: 'Invalid preferences payload' })
  }

  const openaiKey = process.env.OPENAI_API_KEY
  if (!openaiKey) {
    return res.status(200).json({
      liveAi: false,
      explanations: summary,
      notice: 'Running on TripMind Deterministic Planning Engine (Generative LLM key not active).',
    })
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content:
              'You are TripMind AI. Return 3 concise bullet explanations (under 22 words each) justifying why this clustered itinerary fits the traveler.',
          },
          {
            role: 'user',
            content: `City: ${sanitizeText(preferences.cityId, 40)}, Days: ${Number(preferences.days) || 4}, Budget: ${sanitizeText(preferences.budget, 20)}, Base reasons: ${summary.join(' | ')}`,
          },
        ],
      }),
    })

    if (!response.ok) return res.status(200).json({ liveAi: false, explanations: summary })
    const json = await response.json()
    const text = json?.choices?.[0]?.message?.content || ''
    const lines = text
      .split('\n')
      .map((l) => l.replace(/^[-•*\d.\s]+/, '').trim())
      .filter(Boolean)
      .slice(0, 4)

    return res.status(200).json({
      liveAi: lines.length > 0,
      explanations: lines.length > 0 ? lines : summary,
    })
  } catch {
    return res.status(200).json({ liveAi: false, explanations: summary })
  }
}

async function handleReplan(req, res) {
  const prompt = sanitizeText(req.body?.prompt, 400)
  const city = sanitizeText(req.body?.city, 80)
  const route = sanitizeText(req.body?.route, 160)
  const selectedHotel = sanitizeText(req.body?.selectedHotel, 100)
  const daysCount = Number(req.body?.daysCount) || 4
  const changesSummary = Array.isArray(req.body?.changesSummary) ? req.body.changesSummary : []
  const localAnswer = sanitizeText(req.body?.localAnswer, 1400)
  const needsLiveLookup = Boolean(req.body?.needsLiveLookup)
  const lookupTopic = sanitizeText(req.body?.lookupTopic, 120)
  const homeCurrency = sanitizeText(req.body?.homeCurrency, 12)
  const localCurrency = sanitizeText(req.body?.localCurrency, 12)
  const history = Array.isArray(req.body?.history) ? req.body.history : []

  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required' })
  }

  const llmReply = await tryLlmResponse({
    prompt,
    city,
    route,
    selectedHotel,
    daysCount,
    changesSummary,
    localAnswer,
    history,
    homeCurrency,
    localCurrency,
  })
  if (llmReply) {
    return res.status(200).json({ liveAi: true, replyMessage: llmReply })
  }

  if (needsLiveLookup && changesSummary.length === 0) {
    const worldReply = await synthesizeLiveWorldKnowledge({
      prompt,
      lookupTopic,
      route,
      homeCurrency,
    })
    if (worldReply) {
      return res.status(200).json({ liveAi: true, replyMessage: worldReply })
    }
  }

  return res.status(200).json({
    liveAi: false,
    replyMessage: localAnswer || changesSummary.join(' '),
  })
}

export default async function handler(req, res) {
  applySecurityHeaders(res)
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!verifySameOrigin(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected.' })
  }

  const rl = checkRateLimit('ai', getClientIp(req), 40, 60_000)
  if (!rl.allowed) {
    return res.status(429).json({ error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` })
  }

  const action = resolveAction(req)
  if (action === 'plan') return handlePlan(req, res)
  if (action === 'replan') return handleReplan(req, res)
  return res.status(404).json({ error: 'Unknown AI action' })
}
