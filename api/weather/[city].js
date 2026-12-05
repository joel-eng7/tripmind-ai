function sanitizeText(input, maxLen = 40) {
  if (typeof input !== 'string') return ''
  return input.replace(/[<>]/g, '').trim().slice(0, maxLen)
}

export default async function handler(req, res) {
  const city = sanitizeText(req.query?.city, 40)
  const apiKey = process.env.OPENWEATHER_API_KEY
  if (!apiKey || !city) {
    return res.status(200).json({ live: false })
  }
  try {
    const r = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=metric&appid=${apiKey}`,
    )
    if (!r.ok) return res.status(200).json({ live: false })
    const data = await r.json()
    return res.status(200).json({
      live: true,
      tempC: Math.round(data?.main?.temp),
      summary: `${data?.weather?.[0]?.description ?? 'Clear'} • ${Math.round(data?.main?.temp)}°C`,
      source: 'OpenWeatherMap Live API',
    })
  } catch {
    return res.status(200).json({ live: false })
  }
}
