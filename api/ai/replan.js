function sanitizeText(input, maxLen = 600) {
  if (typeof input !== 'string') return ''
  return input.replace(/[<>]/g, '').trim().slice(0, maxLen)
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

  // Pick the most prominent geographic match (preferring match mentioned in Wikipedia summary, then highest population)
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
  const headerName = place ? `${place.name}, ${place.country || ''}`.replace(/,\s*$/, '') : wikiData?.title || candidate
  lines.push(`🌍 ${headerName}${wikiData?.description ? ` — ${wikiData.description}` : ''}`)

  if (summaryExtract) {
    lines.push(`\n${summaryExtract}${summaryExtract.endsWith('.') ? '' : '.'}`)
  }

  if (weatherData?.current && typeof weatherData.current.temperature_2m === 'number') {
    lines.push(
      `\n• Live Current Weather: ${Math.round(weatherData.current.temperature_2m)}°C (Open-Meteo real-time reading)`,
    )
  }

  const osmFeatures = Array.isArray(photonData?.features)
    ? photonData.features
        .map((f) => f?.properties?.name)
        .filter((n) => typeof n === 'string' && n.trim().length > 1)
    : []
  const uniqueSpots = Array.from(new Set(osmFeatures)).slice(0, 4)
  if (uniqueSpots.length > 0) {
    lines.push(`• Live OpenStreetMap Highlights Nearby: ${uniqueSpots.join(' • ')}`)
  }

  if (countryData) {
    const currencyEntries = Object.entries(countryData.currencies || {})
    const curText = currencyEntries
      .map(([code, info]) => `${info?.name || code} (${code} ${info?.symbol || ''})`)
      .join(', ')
    const langs = Object.values(countryData.languages || {}).slice(0, 3).join(', ')
    if (curText || langs) {
      lines.push(
        `• Local Essentials: ${curText ? `Currency ${curText}` : ''}${curText && langs ? ' • ' : ''}${langs ? `Languages: ${langs}` : ''}${countryData.capital?.[0] ? ` • Capital: ${countryData.capital[0]}` : ''}`,
      )
    }
  } else if (place?.country) {
    const basicCur = {
      Indonesia: 'Indonesian Rupiah (IDR Rp)',
      Japan: 'Japanese Yen (JPY ¥)',
      Italy: 'Euro (EUR €)',
      France: 'Euro (EUR €)',
      Thailand: 'Thai Baht (THB ฿)',
      Switzerland: 'Swiss Franc (CHF Fr)',
      'United Kingdom': 'British Pound (GBP £)',
      'United Arab Emirates': 'UAE Dirham (AED)',
      India: 'Indian Rupee (INR ₹)',
      Singapore: 'Singapore Dollar (SGD S$)',
    }[place.country]
    if (basicCur) {
      lines.push(`• Local Essentials: Currency ${basicCur}`)
    }
  }

  const dayMatch = prompt.toLowerCase().match(/\b(\d+)\s*days?\b/)
  if (/\b(plan|itinerary|trip|schedule)\b/i.test(prompt)) {
    const d = Math.max(2, Math.min(7, Number(dayMatch?.[1]) || 4))
    lines.push(
      `\nSuggested ${d}-Day Rhythm for ${place?.name || candidate}:\n` +
        `• Day 1: Arrival, neighborhood orientation walk & local signature dinner\n` +
        `• Day 2: Core historic/cultural landmarks in morning + scenic viewpoint at sunset\n` +
        `• Day ${Math.min(d, 3)}–${d}: Culinary markets, nature/day excursion & relaxed departure buffer`,
    )
  }

  lines.push(
    `\n(Your active route remains ${route || 'unchanged'}${homeCurrency ? ` • Prices converted to ${homeCurrency} inside TripMind` : ''}.)`,
  )
  return lines.join('\n')
}

async function tryLlmResponse({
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
}) {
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
    ? `You are TripMind AI, an expert spatial travel companion. The user's itinerary was just updated (${changesSummary.join('; ')}). Confirm the updates clearly and add 1 practical concierge tip.`
    : `You are TripMind AI, an intelligent, concise world travel concierge.
Active Trip: ${route || city} (${daysCount} days), Base Stay: ${selectedHotel || 'Selected stay'}, Home Currency: ${homeCurrency || 'USD'}, Destination Currency: ${localCurrency || 'USD'}.
Use the grounded facts when answering about the user's trip (${localAnswer ? localAnswer.slice(0, 500) : 'none'}). If the user asks about ANY city/country worldwide outside their active trip (e.g., Tokyo, Bali, Switzerland, visas, packing, comparisons), answer directly, accurately, and concisely with structured bullets. Never claim you edited their itinerary unless changesSummary has updates.`

  const chatMessages = [
    { role: 'system', content: systemPrompt },
    ...historyMsgs,
    { role: 'user', content: prompt },
  ]

  // 1. Direct OpenAI if configured
  if (openaiKey) {
    try {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          'Content-Type': 'application/json',
        },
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

  // 2. Direct Gemini if configured
  if (geminiKey) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${systemPrompt}\n\nConversation:\n${historyMsgs.map((m) => `${m.role}: ${m.content}`).join('\n')}\nuser: ${prompt}` }],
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

  // 3. Vercel AI Gateway (AI_GATEWAY_API_KEY or live production VERCEL_OIDC_TOKEN)
  if (gatewayKey) {
    try {
      const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gatewayKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          temperature: 0.4,
          messages: chatMessages,
        }),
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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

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

  // Try real LLM first (OpenAI / Gemini / Vercel AI Gateway)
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

  // When query asks about open-world places outside local 14-city catalog, synthesize live Wikipedia + Open-Meteo + REST Countries facts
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
