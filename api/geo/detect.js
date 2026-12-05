function decodeHeader(val) {
  if (!val || typeof val !== 'string') return ''
  try {
    return decodeURIComponent(val).trim()
  } catch {
    return val.trim()
  }
}

export default async function handler(req, res) {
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
