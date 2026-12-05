function sanitizeText(input, maxLen = 400) {
  if (typeof input !== 'string') return ''
  return input.replace(/[<>]/g, '').trim().slice(0, maxLen)
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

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
      notice: 'Running on TripMind Deterministic Agentic Engine (Demo Mode).',
    })
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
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

    if (!response.ok) {
      return res.status(200).json({ liveAi: false, explanations: summary })
    }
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
