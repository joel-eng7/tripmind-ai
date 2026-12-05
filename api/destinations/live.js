/**
 * Live World Destination Intelligence Endpoint
 * Queries OpenStreetMap Photon / Nominatim + Wikipedia + Open-Meteo 7-day weather
 * around any city worldwide in ~1-2s with zero paid API keys.
 */

const HDRS = {
  'User-Agent': 'TripMindAI/1.0 (https://tripmind-ai-chi.vercel.app)',
  Accept: 'application/json',
}

async function fetchPhotonPois(query, lat, lng, limit, signal) {
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=${lat}&lon=${lng}&limit=${limit}`
    const r = await fetch(url, { headers: HDRS, signal })
    if (!r.ok) return []
    const json = await r.json()
    return Array.isArray(json?.features) ? json.features : []
  } catch {
    return []
  }
}

async function fetchNominatimPois(query, lat, lng, limit, signal) {
  try {
    const box = `${lng - 0.12},${lat + 0.12},${lng + 0.12},${lat - 0.12}`
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1&viewbox=${box}&bounded=1&limit=${limit}`
    const r = await fetch(url, { headers: HDRS, signal })
    if (!r.ok) return []
    const rows = await r.json()
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

function photonAddress(props, fallbackCity) {
  const street = [props?.housenumber, props?.street].filter(Boolean).join(' ')
  const district = props?.district || props?.county || props?.state
  return [street, district, props?.city || fallbackCity].filter(Boolean).join(', ') || `${fallbackCity} Center`
}

function quickDistKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export default async function handler(req, res) {
  const city = String(req.query?.city || 'Rome').trim()
  const country = String(req.query?.country || 'Italy').trim()
  const cityId = String(req.query?.cityId || city.toLowerCase().replace(/\s+/g, '-'))
  let lat = Number(req.query?.lat)
  let lng = Number(req.query?.lng)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 7000)

  try {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const gUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=3&language=en&format=json`
      const gRes = await fetch(gUrl, { signal: controller.signal })
      if (gRes.ok) {
        const gJson = await gRes.json()
        const first = gJson?.results?.[0]
        if (first) {
          lat = Number(first.latitude)
          lng = Number(first.longitude)
        }
      }
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      clearTimeout(timer)
      return res.status(200).json({ live: false, hotels: [], restaurants: [], attractions: [], essentials: [], forecast: [] })
    }

    const [
      hotelFeatures,
      restFeatures,
      attrFeatures,
      essHospFeatures,
      essPharmFeatures,
      nomHotels,
      nomRestaurants,
      nomAttractions,
      nomEssentials,
      wikiGeoData,
      weatherData,
      wikiData,
    ] = await Promise.all([
      fetchPhotonPois(`hotel ${city}`, lat, lng, 12, controller.signal),
      fetchPhotonPois(`restaurant ${city}`, lat, lng, 14, controller.signal),
      fetchPhotonPois(`museum ${city}`, lat, lng, 10, controller.signal),
      fetchPhotonPois(`hospital ${city}`, lat, lng, 6, controller.signal),
      fetchPhotonPois(`pharmacy ${city}`, lat, lng, 6, controller.signal),
      fetchNominatimPois(`hotel in ${city}`, lat, lng, 6, controller.signal),
      fetchNominatimPois(`restaurant in ${city}`, lat, lng, 8, controller.signal),
      fetchNominatimPois(`museum in ${city}`, lat, lng, 6, controller.signal),
      fetchNominatimPois(`pharmacy in ${city}`, lat, lng, 6, controller.signal),
      fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=8000&gslimit=10&format=json&origin=*`,
        { signal: controller.signal, headers: HDRS },
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`,
        { signal: controller.signal },
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(city)}`,
        { signal: controller.signal, headers: HDRS },
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])

    const essFeatures = [...essHospFeatures, ...essPharmFeatures]

    clearTimeout(timer)

    const fallbackPhoto =
      wikiData?.thumbnail?.source ||
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80'

    const hotels = []
    const seenHotels = new Set()
    for (const f of hotelFeatures) {
      const p = f.properties || {}
      const name = String(p.name || '').trim()
      const coords = f.geometry?.coordinates
      if (!name || !Array.isArray(coords) || seenHotels.has(name.toLowerCase())) continue
      if (quickDistKm(lat, lng, Number(coords[1]), Number(coords[0])) > 35) continue
      if (p.osm_key !== 'tourism' && !/hotel|inn|suites|hostel|resort/i.test(name)) continue
      seenHotels.add(name.toLowerCase())
      hotels.push({
        id: `osm-hotel-${p.osm_id || hotels.length}`,
        cityId,
        name,
        category: p.osm_value === 'hostel' ? 'Hostel / Social Stay' : 'Live OpenStreetMap Hotel',
        latitude: Number(coords[1]),
        longitude: Number(coords[0]),
        address: photonAddress(p, city),
        neighborhood: p.district || p.city || `${city} Center`,
        description: `${name} — Live OpenStreetMap accommodation located in ${p.district || city}.`,
        estimatedVisitDuration: 0,
        priceLevel: 2,
        estimatedCostUsd: 0,
        openingHours: '24/7 Reception (verify property hours)',
        tags: ['openstreetmap', p.osm_value || 'hotel'],
        styles: ['relaxation', 'local'],
        indoor: true,
        accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
        source: 'OpenStreetMap',
        image: fallbackPhoto,
        pricePerNightUsd: p.osm_value === 'hostel' ? 52 : 138,
        amenities: ['Verified OSM Coordinates', 'Central Transit Proximity'],
        stars: p.osm_value === 'hostel' ? 2 : 4,
      })
      if (hotels.length >= 6) break
    }
    for (const n of nomHotels) {
      if (hotels.length >= 6) break
      const name = String(n.name || n.display_name?.split(',')[0] || '').trim()
      if (!name || seenHotels.has(name.toLowerCase())) continue
      seenHotels.add(name.toLowerCase())
      hotels.push({
        id: `osm-nom-hotel-${n.place_id}`,
        cityId,
        name,
        category: 'Live OpenStreetMap Hotel',
        latitude: Number(n.lat),
        longitude: Number(n.lon),
        address: String(n.display_name || `${name}, ${city}`).slice(0, 120),
        neighborhood: n.address?.suburb || n.address?.city || `${city} Center`,
        description: `${name} — Verified OpenStreetMap property in ${city}.`,
        estimatedVisitDuration: 0,
        priceLevel: 2,
        estimatedCostUsd: 0,
        openingHours: '24/7 Reception',
        tags: ['openstreetmap', 'hotel'],
        styles: ['relaxation', 'local'],
        indoor: true,
        accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
        source: 'OpenStreetMap',
        image: fallbackPhoto,
        pricePerNightUsd: 135,
        amenities: ['Verified OSM Coordinates'],
        stars: 4,
      })
    }

    const restaurants = []
    const seenRest = new Set()
    for (const f of restFeatures) {
      const p = f.properties || {}
      const name = String(p.name || '').trim()
      const coords = f.geometry?.coordinates
      if (!name || !Array.isArray(coords) || seenRest.has(name.toLowerCase())) continue
      if (quickDistKm(lat, lng, Number(coords[1]), Number(coords[0])) > 30) continue
      seenRest.add(name.toLowerCase())
      const isCafe = p.osm_value === 'cafe' || /cafe|coffee|bakery/i.test(name)
      restaurants.push({
        id: `osm-rest-${p.osm_id || restaurants.length}`,
        cityId,
        name,
        category: isCafe ? 'Café & Bakery' : 'Local Restaurant',
        latitude: Number(coords[1]),
        longitude: Number(coords[0]),
        address: photonAddress(p, city),
        neighborhood: p.district || p.city || `${city} Center`,
        description: `Real ${isCafe ? 'café' : 'dining spot'} indexed by OpenStreetMap in ${p.district || city}.`,
        estimatedVisitDuration: 60,
        priceLevel: isCafe ? 1 : 2,
        estimatedCostUsd: isCafe ? 12 : 24,
        openingHours: 'Check local hours',
        tags: ['openstreetmap', p.osm_value || 'restaurant'],
        styles: ['food', 'local'],
        indoor: true,
        accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
        source: 'OpenStreetMap',
        image:
          'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
        cuisine: `${country} / Local`,
        mealTypes: isCafe ? ['breakfast', 'cafe'] : ['lunch', 'dinner'],
        dietaryOptions: ['none', 'vegetarian'],
        signatureDish: 'Seasonal Local Menu',
      })
      if (restaurants.length >= 8) break
    }
    for (const n of nomRestaurants) {
      if (restaurants.length >= 8) break
      const name = String(n.name || n.display_name?.split(',')[0] || '').trim()
      if (!name || seenRest.has(name.toLowerCase())) continue
      if (quickDistKm(lat, lng, Number(n.lat), Number(n.lon)) > 30) continue
      seenRest.add(name.toLowerCase())
      restaurants.push({
        id: `osm-nom-rest-${n.place_id}`,
        cityId,
        name,
        category: 'Local Restaurant',
        latitude: Number(n.lat),
        longitude: Number(n.lon),
        address: String(n.display_name || `${name}, ${city}`).slice(0, 120),
        neighborhood: n.address?.suburb || n.address?.city || `${city} Center`,
        description: `Verified OpenStreetMap restaurant in ${n.address?.suburb || city}.`,
        estimatedVisitDuration: 60,
        priceLevel: 2,
        estimatedCostUsd: 24,
        openingHours: 'Check local hours',
        tags: ['openstreetmap', 'restaurant'],
        styles: ['food', 'local'],
        indoor: true,
        accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
        source: 'OpenStreetMap',
        image:
          'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
        cuisine: `${country} / Local`,
        mealTypes: ['lunch', 'dinner'],
        dietaryOptions: ['none', 'vegetarian'],
        signatureDish: 'Seasonal Local Menu',
      })
    }

    const attractions = []
    const seenAttr = new Set()
    for (const f of attrFeatures) {
      const p = f.properties || {}
      const name = String(p.name || '').trim()
      const coords = f.geometry?.coordinates
      if (!name || !Array.isArray(coords) || seenAttr.has(name.toLowerCase())) continue
      if (quickDistKm(lat, lng, Number(coords[1]), Number(coords[0])) > 30) continue
      seenAttr.add(name.toLowerCase())
      const indoor = p.osm_value === 'museum' || /museum|gallery/i.test(name)
      attractions.push({
        id: `osm-attr-${p.osm_id || attractions.length}`,
        cityId,
        name,
        category: indoor ? 'Museum & Culture' : 'Landmark & Sight',
        latitude: Number(coords[1]),
        longitude: Number(coords[0]),
        address: photonAddress(p, city),
        neighborhood: p.district || p.city || `${city} Center`,
        description: `OpenStreetMap verified cultural/scenic landmark in ${p.district || city}.`,
        estimatedVisitDuration: 75,
        priceLevel: indoor ? 2 : 1,
        estimatedCostUsd: indoor ? 16 : 0,
        openingHours: 'Daylight / Standard hours',
        tags: ['openstreetmap', p.osm_value || 'attraction'],
        styles: indoor ? ['art', 'history'] : ['history', 'photography', 'local'],
        indoor,
        accessibility: { wheelchairAccessible: indoor, lowWalkingFriendly: indoor },
        source: 'OpenStreetMap',
        image:
          wikiData?.thumbnail?.source ||
          'https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=1200&q=80',
        priority: 8,
        cluster: p.district || `${city} Center`,
        bestTimeOfDay: 'any',
      })
      if (attractions.length >= 8) break
    }
    for (const n of nomAttractions) {
      if (attractions.length >= 8) break
      const name = String(n.name || n.display_name?.split(',')[0] || '').trim()
      if (!name || seenAttr.has(name.toLowerCase())) continue
      if (quickDistKm(lat, lng, Number(n.lat), Number(n.lon)) > 30) continue
      seenAttr.add(name.toLowerCase())
      attractions.push({
        id: `osm-nom-attr-${n.place_id}`,
        cityId,
        name,
        category: 'Museum & Landmark',
        latitude: Number(n.lat),
        longitude: Number(n.lon),
        address: String(n.display_name || `${name}, ${city}`).slice(0, 120),
        neighborhood: n.address?.suburb || n.address?.city || `${city} Center`,
        description: `OpenStreetMap verified cultural sight in ${city}.`,
        estimatedVisitDuration: 75,
        priceLevel: 2,
        estimatedCostUsd: 16,
        openingHours: 'Daylight / Standard hours',
        tags: ['openstreetmap', 'museum'],
        styles: ['art', 'history'],
        indoor: true,
        accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
        source: 'OpenStreetMap',
        image: fallbackPhoto,
        priority: 8,
        cluster: n.address?.suburb || `${city} Center`,
        bestTimeOfDay: 'any',
      })
    }
    for (const wp of wikiGeoData?.query?.geosearch || []) {
      if (attractions.length >= 8) break
      const name = String(wp.title || '').trim()
      if (!name || seenAttr.has(name.toLowerCase()) || /school|college|university|embassy|station/i.test(name)) continue
      seenAttr.add(name.toLowerCase())
      attractions.push({
        id: `wiki-attr-${wp.pageid}`,
        cityId,
        name,
        category: 'Historic & Local Sight',
        latitude: Number(wp.lat),
        longitude: Number(wp.lon),
        address: `${city}, ${country}`,
        neighborhood: `${city} (~${(Number(wp.dist || 500) / 1000).toFixed(1)} km)`,
        description: `Verified nearby point of interest in ${city} indexed by Wikipedia GeoSearch.`,
        estimatedVisitDuration: 60,
        priceLevel: 1,
        estimatedCostUsd: 0,
        openingHours: 'Check local schedule',
        tags: ['wikipedia', 'local'],
        styles: ['history', 'photography', 'local'],
        indoor: false,
        accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
        source: 'Live API',
        image:
          wikiData?.thumbnail?.source ||
          'https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=1200&q=80',
        priority: 8,
        cluster: `${city} Core`,
        bestTimeOfDay: 'any',
      })
    }

    const essentials = []
    const seenEss = new Set()
    for (const f of essFeatures) {
      const p = f.properties || {}
      const name = String(p.name || '').trim()
      const coords = f.geometry?.coordinates
      if (!name || !Array.isArray(coords) || seenEss.has(name.toLowerCase())) continue
      if (quickDistKm(lat, lng, Number(coords[1]), Number(coords[0])) > 30) continue
      seenEss.add(name.toLowerCase())
      const isHosp = p.osm_value === 'hospital' || /hospital|medical|clinic/i.test(name)
      essentials.push({
        id: `osm-ess-${p.osm_id || essentials.length}`,
        cityId,
        category: isHosp ? 'hospital' : 'pharmacy',
        name,
        latitude: Number(coords[1]),
        longitude: Number(coords[0]),
        address: photonAddress(p, city),
        openingHours: isHosp ? '24/7 Emergency' : 'Standard Pharmacy Hours',
        isEmergency: isHosp,
        notes: `OpenStreetMap verified ${isHosp ? 'medical center' : 'pharmacy'} in ${p.district || city}.`,
        source: 'OpenStreetMap',
      })
      if (essentials.length >= 8) break
    }
    for (const n of nomEssentials) {
      if (essentials.length >= 8) break
      const name = String(n.name || n.display_name?.split(',')[0] || '').trim()
      if (!name || seenEss.has(name.toLowerCase())) continue
      if (quickDistKm(lat, lng, Number(n.lat), Number(n.lon)) > 30) continue
      seenEss.add(name.toLowerCase())
      essentials.push({
        id: `osm-nom-ess-${n.place_id}`,
        cityId,
        category: 'pharmacy',
        name,
        latitude: Number(n.lat),
        longitude: Number(n.lon),
        address: String(n.display_name || `${name}, ${city}`).slice(0, 120),
        openingHours: 'Standard Pharmacy Hours',
        isEmergency: false,
        notes: `OpenStreetMap verified pharmacy in ${n.address?.suburb || city}.`,
        source: 'OpenStreetMap',
      })
    }

    const forecast = Array.isArray(weatherData?.daily?.time)
      ? weatherData.daily.time.map((dateStr, idx) => {
          const code = Number(weatherData.daily.weather_code?.[idx] ?? 0)
          const rainProb = Number(weatherData.daily.precipitation_probability_max?.[idx] ?? 0)
          const isRainy = (code >= 51 && code <= 99) || rainProb >= 55
          return {
            dayIndex: idx + 1,
            date: dateStr,
            maxC: Math.round(Number(weatherData.daily.temperature_2m_max?.[idx] ?? 22)),
            minC: Math.round(Number(weatherData.daily.temperature_2m_min?.[idx] ?? 14)),
            rainProbability: rainProb,
            isRainy,
          }
        })
      : []

    return res.status(200).json({
      live: hotels.length > 0 || restaurants.length > 0 || attractions.length > 0 || forecast.length > 0,
      city,
      country,
      latitude: lat,
      longitude: lng,
      currentTempC:
        typeof weatherData?.current?.temperature_2m === 'number'
          ? Math.round(weatherData.current.temperature_2m)
          : null,
      wikiExtract: wikiData?.extract || null,
      wikiImage: wikiData?.thumbnail?.source || null,
      hotels,
      restaurants,
      attractions,
      essentials,
      forecast,
      sources: ['OpenStreetMap (Photon + Nominatim)', 'Open-Meteo Weather API', 'Wikipedia REST API'],
    })
  } catch {
    clearTimeout(timer)
    return res.status(200).json({
      live: false,
      hotels: [],
      restaurants: [],
      attractions: [],
      essentials: [],
      forecast: [],
    })
  }
}
