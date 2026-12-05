/**
 * Live GeoSearch Discovery Endpoint for Lesser-Known Destinations.
 * Queries Wikipedia's official GeoSearch + extracts API for real coordinates
 * around any city without inventing ratings, review counts, or prices.
 */

const EXCLUDED_KEYWORDS = [
  'station',
  'airport',
  'hospital',
  'school',
  'college',
  'university',
  'bank',
  'hotel',
  'company',
  'headquarters',
  'colosseum',
  'eiffel tower',
  'louvre',
  'burj khalifa',
  'marina bay sands',
  'shibuya',
  'times square',
  'central park',
  'british museum',
]

function inferCategory(title, summary) {
  const txt = `${title} ${summary}`.toLowerCase()
  if (/waterfall|falls|cascade/.test(txt)) return 'hidden-waterfall'
  if (/beach|cove|bay|coast/.test(txt)) return 'secret-beach'
  if (/village|hamlet|settlement/.test(txt)) return 'cultural-village'
  if (/market|food|culinary|alley|street/.test(txt)) return 'food-street'
  if (/park|trail|forest|reserve|botanical|lake|valley/.test(txt)) return 'nature-trail'
  if (/hill|tower|ridge|view|lookout|terrace/.test(txt)) return 'quiet-viewpoint'
  if (/museum|ruins|abbey|temple|shrine|bridge|palace|stepwell/.test(txt)) return 'historic-gem'
  return 'local-experience'
}

export default async function handler(req, res) {
  const city = String(req.query?.city || 'Tokyo')
  const country = String(req.query?.country || 'Japan')
  const cityId = String(req.query?.cityId || city.toLowerCase())
  const countryId = String(req.query?.countryId || country.toLowerCase())
  const lat = Number(req.query?.lat)
  const lng = Number(req.query?.lng)

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(200).json({ gems: [], liveApiUsed: false })
  }

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4000)

    const geoUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=10000&gslimit=18&format=json&origin=*`
    const geoRes = await fetch(geoUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'TripMindAI/1.0 (https://tripmind-ai-chi.vercel.app)' },
    })

    if (!geoRes.ok) {
      clearTimeout(timer)
      return res.status(200).json({ gems: [], liveApiUsed: false })
    }

    const geoData = await geoRes.json()
    const rawPlaces = (geoData?.query?.geosearch || []).filter((p) => {
      const lower = String(p.title || '').toLowerCase()
      return !EXCLUDED_KEYWORDS.some((bad) => lower.includes(bad))
    })

    const selected = rawPlaces.slice(0, 6)
    if (selected.length === 0) {
      clearTimeout(timer)
      return res.status(200).json({ gems: [], liveApiUsed: true })
    }

    const pageIds = selected.map((p) => p.pageid).join('|')
    const detailUrl = `https://en.wikipedia.org/w/api.php?action=query&pageids=${pageIds}&prop=extracts|pageimages&exintro=true&explaintext=true&exsentences=2&pithumbsize=900&format=json&origin=*`
    const detailRes = await fetch(detailUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'TripMindAI/1.0 (https://tripmind-ai-chi.vercel.app)' },
    })
    clearTimeout(timer)

    const detailData = detailRes.ok ? await detailRes.json() : {}
    const pages = detailData?.query?.pages || {}

    const gems = selected
      .map((item) => {
        const page = pages[String(item.pageid)] || {}
        const extract = String(page.extract || '').trim()
        if (!extract || extract.length < 30) return null
        const category = inferCategory(item.title, extract)
        const image =
          page.thumbnail?.source ||
          'https://images.unsplash.com/photo-1500835556837-99ac94a94552?auto=format&fit=crop&w=1200&q=80'

        return {
          id: `wiki-gem-${item.pageid}`,
          name: item.title,
          countryId,
          countryName: country,
          cityId,
          nearestCityName: city,
          category,
          latitude: Number(item.lat),
          longitude: Number(item.lon),
          address: `Near ${city}, ${country} (${Number(item.lat).toFixed(4)}, ${Number(item.lon).toFixed(4)})`,
          neighborhood: `~${(Number(item.dist || 1000) / 1000).toFixed(1)} km from ${city}`,
          description: extract.slice(0, 260),
          aiRecommendationReason: `Discovered dynamically near ${city} via Wikipedia GeoSearch (${Math.round(Number(item.dist || 0))} m from city anchor). Suggested for off-path exploration.`,
          image,
          estimatedVisitDurationMin: 75,
          estimatedCostUsd: null,
          costIsEstimated: true,
          bestTimeToVisit: undefined,
          suitableSeasons: [],
          styles: ['local', 'photography', 'history'],
          indoor: false,
          accessibilityNote: 'Accessibility details not verified via GeoSearch API—check local access signage.',
          safetyNote: 'Live GeoSearch coordinate; verify opening status and weather before visiting.',
          verificationStatus: 'wikipedia-geosearch',
          sourceLabel: 'Wikipedia GeoSearch API (Verified coordinates & summary)',
          tags: ['live-discovered', 'geosearch', city.toLowerCase()],
        }
      })
      .filter(Boolean)

    return res.status(200).json({
      gems,
      liveApiUsed: true,
    })
  } catch {
    return res.status(200).json({ gems: [], liveApiUsed: false })
  }
}
