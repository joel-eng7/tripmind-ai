function decodeHeader(val) {
  if (!val || typeof val !== 'string') return ''
  try {
    return decodeURIComponent(val).trim()
  } catch {
    return val.trim()
  }
}

export default async function handler(req, res) {
  const weatherCity = typeof req.query?.weatherCity === 'string'
    ? req.query.weatherCity.replace(/[<>]/g, '').trim().slice(0, 60)
    : ''

  if (weatherCity) {
    const apiKey = process.env.OPENWEATHER_API_KEY
    if (apiKey) {
      try {
        const r = await fetch(
          `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(weatherCity)}&units=metric&appid=${apiKey}`,
        )
        if (r.ok) {
          const data = await r.json()
          return res.status(200).json({
            live: true,
            tempC: Math.round(data?.main?.temp),
            summary: `${data?.weather?.[0]?.description ?? 'Clear'} • ${Math.round(data?.main?.temp)}°C`,
            source: 'OpenWeatherMap Live API',
          })
        }
      } catch {
        // Fall through to Open-Meteo geocoding + forecast
      }
    }

    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(weatherCity)}&count=1&language=en&format=json`,
      )
      if (geoRes.ok) {
        const g = await geoRes.json()
        const hit = g?.results?.[0]
        if (hit) {
          const wRes = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}&current=temperature_2m&timezone=auto`,
          )
          if (wRes.ok) {
            const w = await wRes.json()
            if (typeof w?.current?.temperature_2m === 'number') {
              const t = Math.round(w.current.temperature_2m)
              return res.status(200).json({
                live: true,
                tempC: t,
                summary: `Live Open-Meteo reading • ${t}°C`,
                source: 'Open-Meteo Live API',
              })
            }
          }
        }
      }
    } catch {
      // Ignore network fallback
    }
    return res.status(200).json({ live: false })
  }

  // 1. Prefer instant Vercel Edge Geo headers in deployed production
  const edgeCountryCode = decodeHeader(req.headers?.['x-vercel-ip-country'])
  const edgeCity = decodeHeader(req.headers?.['x-vercel-ip-city'])
  const edgeRegion = decodeHeader(req.headers?.['x-vercel-ip-country-region'])
  const edgeLat = Number(req.headers?.['x-vercel-ip-latitude'])
  const edgeLng = Number(req.headers?.['x-vercel-ip-longitude'])

  if (edgeCountryCode && edgeCity && Number.isFinite(edgeLat) && Number.isFinite(edgeLng)) {
    let countryName = edgeCountryCode
    try {
      const display = new Intl.DisplayNames(['en'], { type: 'region' })
      countryName = display.of(edgeCountryCode) || edgeCountryCode
    } catch {
      // ignore Intl fallback
    }
    return res.status(200).json({
      country: countryName,
      countryCode: edgeCountryCode,
      region: edgeRegion || '',
      city: edgeCity,
      latitude: edgeLat,
      longitude: edgeLng,
      source: 'ip-geo',
    })
  }

  // 2. Clean IP geolocation fallback via ipwho.is
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    const geoRes = await fetch('https://ipwho.is/', { signal: controller.signal })
    clearTimeout(timer)
    if (geoRes.ok) {
      const data = await geoRes.json()
      if (data && data.success && data.country) {
        return res.status(200).json({
          country: data.country,
          countryCode: data.country_code || '',
          region: data.region || '',
          city: data.city || data.country,
          latitude: Number(data.latitude) || 20,
          longitude: Number(data.longitude) || 0,
          source: 'ip-geo',
        })
      }
    }
  } catch {
    // Graceful fallback below
  }

  return res.status(200).json({
    country: 'India',
    countryCode: 'IN',
    region: 'Andhra Pradesh',
    city: 'Visakhapatnam',
    latitude: 17.6868,
    longitude: 83.2185,
    source: 'manual',
  })
}
