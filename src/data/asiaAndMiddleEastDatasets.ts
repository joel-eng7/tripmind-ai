import type { DestinationDataset, City, Attraction, Restaurant, Hotel, TransportOption, EssentialService, CultureGuide } from '../types/trip'
import { CITY_BY_ID } from './countries'

interface QuickCitySpec {
  city: City
  attractions: Array<{
    id: string
    name: string
    category: string
    lat: number
    lng: number
    neighborhood: string
    cluster: string
    duration: number
    cost: number
    hours: string
    closedDays?: number[]
    indoor: boolean
    styles: Attraction['styles']
    priority: number
    bestTime: Attraction['bestTimeOfDay']
    description: string
    image: string
  }>
  restaurants: Array<{
    id: string
    name: string
    cuisine: string
    lat: number
    lng: number
    neighborhood: string
    cost: number
    priceLevel: Restaurant['priceLevel']
    mealTypes: Restaurant['mealTypes']
    dietary: Restaurant['dietaryOptions']
    signature: string
    rating: number
    image: string
  }>
  hotels: Array<{
    id: string
    name: string
    category: string
    lat: number
    lng: number
    neighborhood: string
    price: number
    priceLevel: Hotel['priceLevel']
    stars: number
    rating: number
    amenities: string[]
    image: string
  }>
  transport: Array<{
    id: string
    scope: TransportOption['scope']
    mode: TransportOption['mode']
    name: string
    duration: number
    cost: number
    frequency: string
    notes: string
  }>
  essentials: Array<{
    id: string
    category: EssentialService['category']
    name: string
    lat: number
    lng: number
    address: string
    hours: string
    phone?: string
    isEmergency?: boolean
    notes: string
  }>
  culture: Omit<CultureGuide, 'cityId'>
}

function buildDataset(spec: QuickCitySpec): DestinationDataset {
  const { city } = spec
  return {
    city,
    attractions: spec.attractions.map((a) => ({
      id: a.id,
      cityId: city.id,
      name: a.name,
      category: a.category,
      latitude: a.lat,
      longitude: a.lng,
      address: `${a.neighborhood}, ${city.name}`,
      neighborhood: a.neighborhood,
      description: a.description,
      estimatedVisitDuration: a.duration,
      priceLevel: a.cost === 0 ? 1 : a.cost < 20 ? 2 : 3,
      estimatedCostUsd: a.cost,
      openingHours: a.hours,
      closedDays: a.closedDays ?? [],
      tags: [a.cluster.toLowerCase(), a.indoor ? 'indoor' : 'outdoor'],
      styles: a.styles,
      indoor: a.indoor,
      accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
      source: 'Demo data',
      image: a.image,
      priority: a.priority,
      cluster: a.cluster,
      bestTimeOfDay: a.bestTime,
    })),
    restaurants: spec.restaurants.map((r) => ({
      id: r.id,
      cityId: city.id,
      name: r.name,
      category: 'Restaurant',
      cuisine: r.cuisine,
      latitude: r.lat,
      longitude: r.lng,
      address: `${r.neighborhood}, ${city.name}`,
      neighborhood: r.neighborhood,
      description: `Local favorite in ${r.neighborhood} known for ${r.signature}.`,
      estimatedVisitDuration: 60,
      priceLevel: r.priceLevel,
      estimatedCostUsd: r.cost,
      openingHours: '10:00 – 22:30',
      tags: [r.cuisine.toLowerCase()],
      styles: ['food', 'local'],
      indoor: true,
      accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
      source: 'Demo data',
      image: r.image,
      mealTypes: r.mealTypes,
      dietaryOptions: r.dietary,
      signatureDish: r.signature,
      rating: r.rating,
    })),
    hotels: spec.hotels.map((h) => ({
      id: h.id,
      cityId: city.id,
      name: h.name,
      category: h.category,
      latitude: h.lat,
      longitude: h.lng,
      address: `${h.neighborhood}, ${city.name}`,
      neighborhood: h.neighborhood,
      description: `Well-connected ${h.category.toLowerCase()} base in ${h.neighborhood}.`,
      estimatedVisitDuration: 0,
      priceLevel: h.priceLevel,
      estimatedCostUsd: h.price,
      pricePerNightUsd: h.price,
      openingHours: '24/7 Reception',
      tags: [h.neighborhood.toLowerCase()],
      styles: ['history', 'food', 'relaxation'],
      indoor: true,
      accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
      source: 'Demo data',
      image: h.image,
      rating: h.rating,
      stars: h.stars,
      amenities: h.amenities,
    })),
    transportOptions: spec.transport.map((t) => ({
      id: t.id,
      cityId: city.id,
      scope: t.scope,
      mode: t.mode,
      name: t.name,
      durationMinutes: t.duration,
      estimatedCostUsd: t.cost,
      frequency: t.frequency,
      notes: t.notes,
      source: 'Demo data',
    })),
    essentials: spec.essentials.map((e) => ({
      id: e.id,
      cityId: city.id,
      category: e.category,
      name: e.name,
      latitude: e.lat,
      longitude: e.lng,
      address: e.address,
      openingHours: e.hours,
      phone: e.phone,
      isEmergency: e.isEmergency,
      notes: e.notes,
      source: 'Demo data',
    })),
    culture: {
      cityId: city.id,
      ...spec.culture,
    },
  }
}

export const TOKYO_DATASET = buildDataset({
  city: CITY_BY_ID['tokyo'],
  attractions: [
    { id: 'tyo-sensoji', name: 'Senso-ji Temple & Nakamise Street', category: 'Historic Temple', lat: 35.7148, lng: 139.7967, neighborhood: 'Asakusa', cluster: 'Asakusa & Ueno', duration: 90, cost: 0, hours: '06:00 – 17:00', indoor: false, styles: ['history', 'local', 'photography'], priority: 10, bestTime: 'morning', description: 'Tokyo’s oldest Buddhist temple approached through traditional snack & craft stalls.', image: 'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-ueno', name: 'Tokyo National Museum & Ueno Park', category: 'Museum & Park', lat: 35.7188, lng: 139.7765, neighborhood: 'Ueno', cluster: 'Asakusa & Ueno', duration: 110, cost: 8, hours: '09:30 – 17:00 (Closed Mon)', closedDays: [1], indoor: true, styles: ['history', 'art', 'nature'], priority: 8, bestTime: 'afternoon', description: 'Samurai armor, ukiyo-e prints, and cherry-lined park paths. Closed Mondays.', image: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-meiji', name: 'Meiji Jingu Forest Shrine', category: 'Shinto Shrine', lat: 35.6764, lng: 139.6993, neighborhood: 'Harajuku', cluster: 'Shibuya & Harajuku', duration: 70, cost: 0, hours: 'Sunrise – Sunset', indoor: false, styles: ['nature', 'history', 'relaxation'], priority: 10, bestTime: 'morning', description: 'Tranquil cedar forest shrine steps from Harajuku Station.', image: 'https://images.unsplash.com/photo-1583766395091-2eb9994ed094?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-shibuya-sky', name: 'Shibuya Scramble & Shibuya Sky Deck', category: 'Observation & District', lat: 35.6585, lng: 139.7022, neighborhood: 'Shibuya', cluster: 'Shibuya & Harajuku', duration: 90, cost: 18, hours: '10:00 – 22:30', indoor: false, styles: ['photography', 'shopping', 'nightlife'], priority: 10, bestTime: 'evening', description: 'Iconic pedestrian crossing and 229m open-air rooftop overlooking Mount Fuji & Tokyo.', image: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-teamlab', name: 'teamLab Planets TOKYO', category: 'Digital Art Museum', lat: 35.6491, lng: 139.7898, neighborhood: 'Toyosu', cluster: 'Tsukiji & Bayfront', duration: 105, cost: 28, hours: '09:00 – 22:00', indoor: true, styles: ['art', 'photography', 'family'], priority: 9, bestTime: 'afternoon', description: 'Immersive barefoot light, water, and mirrored digital installations.', image: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-tsukiji', name: 'Tsukiji Outer Market', category: 'Culinary Market', lat: 35.6655, lng: 139.7707, neighborhood: 'Tsukiji', cluster: 'Tsukiji & Bayfront', duration: 75, cost: 0, hours: '07:00 – 14:30', indoor: false, styles: ['food', 'local', 'photography'], priority: 9, bestTime: 'morning', description: 'Bustling lanes of fresh tamagoyaki, matcha, and grilled seafood skewers.', image: 'https://images.unsplash.com/photo-1553621042-f6e147245754?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-ginza', name: 'Ginza Chuo-dori & Itoya Stationery', category: 'Shopping & Design', lat: 35.6722, lng: 139.7668, neighborhood: 'Ginza', cluster: 'Tsukiji & Bayfront', duration: 80, cost: 0, hours: '10:00 – 20:00', indoor: true, styles: ['shopping', 'art', 'photography'], priority: 7, bestTime: 'afternoon', description: 'Architectural flagship stores, 12-floor stationery emporium, and department food halls.', image: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-shinjuku-gyoen', name: 'Shinjuku Gyoen National Garden', category: 'Botanical Garden', lat: 35.6852, lng: 139.7101, neighborhood: 'Shinjuku', cluster: 'Shinjuku', duration: 75, cost: 4, hours: '09:00 – 16:30 (Closed Mon)', closedDays: [1], indoor: false, styles: ['nature', 'relaxation', 'family'], priority: 8, bestTime: 'morning', description: 'Blend of Japanese landscape, French formal, and greenhouse gardens. Closed Mondays.', image: 'https://images.unsplash.com/photo-1524413840807-0c3cb6fa808d?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-omoide', name: 'Shinjuku Omoide Yokocho & Kabukicho', category: 'Lantern Alley & Nightlife', lat: 35.6929, lng: 139.6995, neighborhood: 'Shinjuku', cluster: 'Shinjuku', duration: 75, cost: 0, hours: '17:00 – 00:00', indoor: false, styles: ['nightlife', 'food', 'photography', 'local'], priority: 8, bestTime: 'evening', description: 'Atmospheric yakitori lantern alleys beside neon Shinjuku towers.', image: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-mori', name: 'Mori Art Museum & Roppongi Sky Deck', category: 'Contemporary Museum', lat: 35.6605, lng: 139.7292, neighborhood: 'Roppongi', cluster: 'Shibuya & Harajuku', duration: 95, cost: 16, hours: '10:00 – 22:00', indoor: true, styles: ['art', 'photography'], priority: 7, bestTime: 'evening', description: '53rd-floor contemporary art gallery with Tokyo Tower panorama.', image: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=900&q=80' },
  ],
  restaurants: [
    { id: 'tyo-r1', name: 'Ichiran Shibuya', cuisine: 'Tonkotsu Ramen', lat: 35.6611, lng: 139.7011, neighborhood: 'Shibuya', cost: 12, priceLevel: 1, mealTypes: ['lunch', 'dinner'], dietary: ['none'], signature: 'Customizable Solo-Booth Tonkotsu Ramen', rating: 4.6, image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80' },
    { id: 'tyo-r2', name: 'T’s TanTan Tokyo Station', cuisine: '100% Vegan Ramen', lat: 35.6812, lng: 139.7671, neighborhood: 'Marunouchi / Ginza', cost: 11, priceLevel: 1, mealTypes: ['lunch', 'dinner'], dietary: ['vegetarian', 'vegan'], signature: 'Golden Sesame Vegan TanTanMen', rating: 4.7, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80' },
    { id: 'tyo-r3', name: 'Naritaya Halal Ramen Asakusa', cuisine: 'Halal Japanese Ramen & Bento', lat: 35.7161, lng: 139.7952, neighborhood: 'Asakusa', cost: 14, priceLevel: 1, mealTypes: ['lunch', 'dinner'], dietary: ['halal', 'none'], signature: 'Certified Halal Mazesoba & Chicken Ramen', rating: 4.7, image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80' },
    { id: 'tyo-r4', name: 'Littlebird Cafe Gluten-Free', cuisine: 'Gluten-Free Japanese Kitchen', lat: 35.6684, lng: 139.6873, neighborhood: 'Yoyogi / Shibuya', cost: 18, priceLevel: 2, mealTypes: ['lunch', 'dinner'], dietary: ['gluten-free', 'vegetarian'], signature: 'Gluten-Free Ramen & Okonomiyaki', rating: 4.8, image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80' },
    { id: 'tyo-r5', name: 'Tsukiji Sushi Zanmai', cuisine: 'Fresh Sushi & Sashimi', lat: 35.6652, lng: 139.7705, neighborhood: 'Tsukiji', cost: 28, priceLevel: 2, mealTypes: ['breakfast', 'lunch', 'dinner'], dietary: ['none', 'gluten-free'], signature: 'Chef Nigiri Assortment', rating: 4.5, image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=800&q=80' },
    { id: 'tyo-r6', name: 'Koffee Mameya Omotesando', cuisine: 'Specialty Pour-Over', lat: 35.6669, lng: 139.7104, neighborhood: 'Harajuku / Omotesando', cost: 9, priceLevel: 1, mealTypes: ['breakfast', 'cafe'], dietary: ['none', 'vegetarian', 'vegan', 'halal', 'gluten-free'], signature: 'Single-Origin Japanese Pour-Over', rating: 4.8, image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' },
  ],
  hotels: [
    { id: 'tyo-h1', name: 'Hotel Groove Shinjuku', category: 'Design 4-Star', lat: 35.6956, lng: 139.7007, neighborhood: 'Shinjuku', price: 195, priceLevel: 2, stars: 4, rating: 4.7, amenities: ['Airport Limousine Stop', 'Skyline Views', 'JR 4 min'], image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-h2', name: 'Muji Hotel Ginza', category: 'Minimalist Boutique', lat: 35.6736, lng: 139.7662, neighborhood: 'Ginza', price: 240, priceLevel: 3, stars: 4, rating: 4.8, amenities: ['Organic Bakery', 'Tokyo Station 7 min', 'Design Store'], image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-h3', name: 'Wired Hotel Asakusa', category: 'Smart Local Stay', lat: 35.7169, lng: 139.7945, neighborhood: 'Asakusa', price: 115, priceLevel: 1, stars: 3, rating: 4.5, amenities: ['Craft Café', 'Senso-ji 3 min', 'Ginza Line'], image: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80' },
    { id: 'tyo-h4', name: 'Aman / Palace Hotel Tokyo', category: 'Luxury 5-Star', lat: 35.6844, lng: 139.7611, neighborhood: 'Marunouchi / Imperial', price: 620, priceLevel: 4, stars: 5, rating: 4.9, amenities: ['Imperial Moat Views', 'Spa', 'Chauffeur'], image: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80' },
  ],
  transport: [
    { id: 'tyo-t1', scope: 'airport-to-hotel', mode: 'train', name: 'Tokyo Monorail + Yamanote / Narita Express', duration: 35, cost: 16, frequency: 'Every 10 min', notes: 'Add Suica/PASMO directly to Apple/Google Wallet before landing.' },
    { id: 'tyo-t2', scope: 'airport-to-hotel', mode: 'taxi', name: 'Fixed-Zone Airport Taxi', duration: 40, cost: 75, frequency: '24/7', notes: 'Automatic doors; flat zone fare from Haneda.' },
    { id: 'tyo-t3', scope: 'city-transit', mode: 'metro', name: 'JR Yamanote Loop + Tokyo Metro', duration: 14, cost: 2, frequency: 'Every 2–4 min', notes: 'Punctual to the second; digital IC card taps everywhere.' },
  ],
  essentials: [
    { id: 'tyo-e1', category: 'emergency', name: 'Japan Police (110) & Ambulance/Fire (119)', lat: 35.6762, lng: 139.6503, address: 'City-wide Dispatch', hours: '24/7', phone: '110 / 119', isEmergency: true, notes: 'Multilingual emergency support available via #7119 medical triage.' },
    { id: 'tyo-e2', category: 'hospital', name: 'St. Luke’s International Hospital', lat: 35.6675, lng: 139.7745, address: '9-1 Akashicho, Chuo City, Tokyo', hours: '24/7 ER', phone: '+81 3-3541-5151', isEmergency: true, notes: 'English-friendly international hospital near Tsukiji/Ginza.' },
    { id: 'tyo-e3', category: 'pharmacy', name: 'Matsumoto Kiyoshi — Shibuya', lat: 35.6602, lng: 139.7001, address: '22-3 Udagawacho, Shibuya', hours: '10:00 – 23:00', notes: 'Major drugstore & travel pharmacy.' },
    { id: 'tyo-e4', category: 'atm', name: '7-Eleven / 7-Bank International ATM', lat: 35.672, lng: 139.766, address: 'Every Konbini across Tokyo', hours: 'Open 24 Hours', notes: 'Accepts nearly all international Visa/Mastercard/Amex debit cards.' },
    { id: 'tyo-e5', category: 'convenience', name: '7-Eleven / Lawson Konbini', lat: 35.694, lng: 139.701, address: 'Shinjuku & All Wards', hours: 'Open 24 Hours', notes: 'Fresh onigiri, water, umbrellas, and IC card top-up.' },
  ],
  culture: {
    headline: 'Tokyo — Edo Heritage Meets Precision Futurism',
    yearsOfHistory: '400+ years (Edo to Modern Tokyo)',
    language: 'Japanese (station signs & menus widely bilingual)',
    currency: 'Japanese Yen (¥) — Carry a small cash reserve for shrines & ramen machines',
    emergencyNumber: '110 (Police) / 119 (Ambulance & Fire)',
    transitBasics: 'Load digital Suica/PASMO on your phone; follow floor boarding arrows and keep calls silent on trains.',
    tippingEtiquette: 'Never tip in Japan—service excellence is included and tipping causes confusion.',
    timeline: [
      { era: 'Edo Period', period: '1603 – 1868', title: 'Shogunate Capital', summary: 'Asakusa temples, wooden merchant towns, and culinary sushi/soba roots.' },
      { era: 'Meiji & Showa', period: '1868 – 1989', title: 'Railways & Modernization', summary: 'Tokyo Station, Meiji Jingu forest, and bullet-train infrastructure.' },
      { era: 'Heisei & Reiwa', period: '1989 – Present', title: 'Global Design & Gastronomy', summary: 'Digital art spaces, neighborhood specialty coffee, and Michelin dining.' },
    ],
    traditions: ['Bow politely when thanking shopkeepers', 'Carry a small bag for trash as public bins are rare'],
    etiquetteTips: ['Do not eat while walking down crowded sidewalks; pause beside vending machines or benches.'],
    visitorAlerts: ['Ueno museums and Shinjuku Gyoen close Mondays; plan Shibuya/Asakusa on Mondays.'],
  },
})

export const DUBAI_DATASET = buildDataset({
  city: CITY_BY_ID['dubai'],
  attractions: [
    { id: 'dxb-burj', name: 'Burj Khalifa At The Top & Dubai Fountain', category: 'Skyscraper Landmark', lat: 25.1972, lng: 55.2744, neighborhood: 'Downtown Dubai', cluster: 'Downtown & DIFC', duration: 105, cost: 48, hours: '08:30 – 23:00', indoor: true, styles: ['photography', 'family', 'shopping'], priority: 10, bestTime: 'evening', description: 'World’s tallest tower observation deck paired with choreographed evening lake fountains.', image: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-mall-aquarium', name: 'Dubai Mall & Underwater Aquarium', category: 'Indoor Complex', lat: 25.1985, lng: 55.2797, neighborhood: 'Downtown Dubai', cluster: 'Downtown & DIFC', duration: 95, cost: 35, hours: '10:00 – 00:00', indoor: true, styles: ['shopping', 'family', 'relaxation'], priority: 8, bestTime: 'afternoon', description: 'Climate-controlled indoor complex ideal for midday heat or rare rain showers.', image: 'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-future', name: 'Museum of the Future', category: 'Futuristic Museum', lat: 25.2192, lng: 55.2819, neighborhood: 'Sheikh Zayed Rd', cluster: 'Downtown & DIFC', duration: 105, cost: 41, hours: '09:30 – 21:00', indoor: true, styles: ['art', 'photography', 'family'], priority: 10, bestTime: 'morning', description: 'Calligraphy-clad torus building showcasing 2071 climate, space, and wellness futures.', image: 'https://images.unsplash.com/photo-1580674684081-7617fbf3d745?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-fahidi', name: 'Al Fahidi Historical Neighbourhood & Creek Abra', category: 'Heritage Quarter', lat: 25.2636, lng: 55.2972, neighborhood: 'Bur Dubai', cluster: 'Old Dubai & Creek', duration: 105, cost: 2, hours: '07:00 – 20:00', indoor: false, styles: ['history', 'local', 'photography'], priority: 9, bestTime: 'morning', description: 'Wind-tower coral courtyards, coffee museum, and $0.30 traditional wooden abra ferry.', image: 'https://images.unsplash.com/photo-1546412414-e1885259563a?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-souks', name: 'Spice Souk & Gold Souk (Deira)', category: 'Traditional Markets', lat: 25.2712, lng: 55.2981, neighborhood: 'Deira', cluster: 'Old Dubai & Creek', duration: 75, cost: 0, hours: '09:00 – 22:00', indoor: true, styles: ['shopping', 'local', 'food'], priority: 8, bestTime: 'afternoon', description: 'Covered aromatic spice lanes and historic gold bazaar across Dubai Creek.', image: 'https://images.unsplash.com/photo-1526495124232-a04e1849168c?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-frame', name: 'Dubai Frame', category: 'Architectural Landmark', lat: 25.2355, lng: 55.3003, neighborhood: 'Zabeel Park', cluster: 'Old Dubai & Creek', duration: 65, cost: 14, hours: '09:00 – 21:00', indoor: true, styles: ['photography', 'history', 'family'], priority: 7, bestTime: 'afternoon', description: '150m gilded frame visually linking Old Dubai to the modern skyline.', image: 'https://images.unsplash.com/photo-1597659840241-37e2b9c2f55f?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-marina', name: 'Dubai Marina Walk & JBR Beach', category: 'Waterfront Promenade', lat: 25.0772, lng: 55.138, neighborhood: 'Dubai Marina', cluster: 'Marina & Palm', duration: 90, cost: 0, hours: 'Open 24 hours', indoor: false, styles: ['relaxation', 'photography', 'nightlife'], priority: 8, bestTime: 'evening', description: 'Skyscraper-ringed yacht marina and illuminated beachfront dining.', image: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-palm', name: 'The View at The Palm & Nakheel', category: 'Observation Deck', lat: 25.1142, lng: 55.1397, neighborhood: 'Palm Jumeirah', cluster: 'Marina & Palm', duration: 75, cost: 28, hours: '09:00 – 22:00', indoor: true, styles: ['photography', 'family'], priority: 8, bestTime: 'evening', description: '360-degree view of the Palm Jumeirah crescent and Arabian Gulf.', image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-jumeirah', name: 'Madinat Jumeirah Souk & Burj Al Arab View', category: 'Waterfront Souk', lat: 25.1332, lng: 55.1846, neighborhood: 'Umm Suqeim', cluster: 'Marina & Palm', duration: 70, cost: 0, hours: '10:00 – 23:00', indoor: true, styles: ['shopping', 'photography', 'relaxation'], priority: 7, bestTime: 'evening', description: 'Modern Arabian canalside bazaar framing Burj Al Arab.', image: 'https://images.unsplash.com/photo-1582672060674-bc2bd808a8b5?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-miracle', name: 'Alserkal Avenue Art District', category: 'Contemporary Art Hub', lat: 25.1419, lng: 55.226, neighborhood: 'Al Quoz', cluster: 'Downtown & DIFC', duration: 75, cost: 0, hours: '10:00 – 19:00', indoor: true, styles: ['art', 'local', 'photography'], priority: 7, bestTime: 'afternoon', description: 'Industrial warehouses converted into galleries, indie cinema, and specialty coffee roasters.', image: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=900&q=80' },
  ],
  restaurants: [
    { id: 'dxb-r1', name: 'Arabian Tea House Al Fahidi', cuisine: 'Emirati Heritage (Halal)', lat: 25.2634, lng: 55.2983, neighborhood: 'Al Fahidi', cost: 22, priceLevel: 2, mealTypes: ['breakfast', 'lunch'], dietary: ['halal', 'vegetarian', 'gluten-free'], signature: 'Emirati Breakfast Tray & Karak Chai', rating: 4.8, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80' },
    { id: 'dxb-r2', name: 'Al Ustad Special Kabab', cuisine: 'Persian Grill (Halal)', lat: 25.2602, lng: 55.2974, neighborhood: 'Bur Dubai', cost: 18, priceLevel: 1, mealTypes: ['lunch', 'dinner'], dietary: ['halal', 'gluten-free'], signature: 'Saffron Yogurt Chicken Kebab & Rice', rating: 4.7, image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80' },
    { id: 'dxb-r3', name: 'Time Out Market Dubai', cuisine: 'Global Chef Hall', lat: 25.1959, lng: 55.2764, neighborhood: 'Downtown Dubai', cost: 28, priceLevel: 2, mealTypes: ['lunch', 'dinner'], dietary: ['halal', 'vegetarian', 'vegan', 'gluten-free'], signature: 'Fountain-View Curated Local Stalls', rating: 4.7, image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80' },
    { id: 'dxb-r4', name: 'Wild & The Moon Alserkal', cuisine: '100% Plant-Based & GF', lat: 25.1419, lng: 55.2261, neighborhood: 'Al Quoz', cost: 20, priceLevel: 2, mealTypes: ['breakfast', 'lunch', 'cafe'], dietary: ['vegan', 'vegetarian', 'gluten-free', 'halal'], signature: 'Matcha Bowl & Organic Wraps', rating: 4.6, image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' },
    { id: 'dxb-r5', name: 'Pier 7 Marina Dining', cuisine: 'Seafood & Modern Asian', lat: 25.0762, lng: 55.1404, neighborhood: 'Dubai Marina', cost: 45, priceLevel: 3, mealTypes: ['dinner'], dietary: ['halal', 'none', 'vegetarian'], signature: 'Marina Terrace Grill', rating: 4.6, image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80' },
  ],
  hotels: [
    { id: 'dxb-h1', name: 'Rove Downtown Dubai', category: 'Smart Modern 3-Star', lat: 25.2007, lng: 55.2827, neighborhood: 'Downtown Dubai', price: 145, priceLevel: 2, stars: 3, rating: 4.7, amenities: ['Burj View Pool', 'Dubai Mall 8 min walk', '24h Gym'], image: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-h2', name: 'XVA Art Hotel Al Fahidi', category: 'Heritage Boutique', lat: 25.2633, lng: 55.2976, neighborhood: 'Al Fahidi', price: 165, priceLevel: 2, stars: 4, rating: 4.7, amenities: ['Courtyard Café', 'Art Gallery', 'Creek 3 min'], image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80' },
    { id: 'dxb-h3', name: 'Address Downtown', category: 'Luxury 5-Star', lat: 25.1945, lng: 55.2788, neighborhood: 'Downtown Dubai', price: 480, priceLevel: 4, stars: 5, rating: 4.9, amenities: ['Infinity Pool', 'Fountain Views', 'Spa'], image: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80' },
  ],
  transport: [
    { id: 'dxb-t1', scope: 'airport-to-hotel', mode: 'metro', name: 'Dubai Metro Red Line (DXB → Burj Khalifa/Downtown)', duration: 24, cost: 2.2, frequency: 'Every 5 min', notes: 'Air-conditioned automated rail directly from Terminal 1 & 3.' },
    { id: 'dxb-t2', scope: 'airport-to-hotel', mode: 'taxi', name: 'RTA Metered Airport Taxi / Careem', duration: 18, cost: 22, frequency: '24/7', notes: 'Clean, regulated fleet; ~25 AED airport flagfall.' },
    { id: 'dxb-t3', scope: 'city-transit', mode: 'metro', name: 'Nol Card Metro & Marina Tram', duration: 15, cost: 2, frequency: 'Every 4 min', notes: 'Gold Class cabin option available for panoramic front views.' },
  ],
  essentials: [
    { id: 'dxb-e1', category: 'emergency', name: 'Dubai Police (999) & Ambulance (998)', lat: 25.2048, lng: 55.2708, address: 'City-wide Dispatch', hours: '24/7', phone: '999 / 998', isEmergency: true, notes: 'Immediate emergency response.' },
    { id: 'dxb-e2', category: 'hospital', name: 'Mediclinic City Hospital', lat: 25.2305, lng: 55.3198, address: 'Dubai Healthcare City', hours: '24/7 ER', phone: '+971 4 435 9999', isEmergency: true, notes: 'Leading international hospital 10 min from Downtown.' },
    { id: 'dxb-e3', category: 'pharmacy', name: 'Aster Pharmacy 24h — Downtown', lat: 25.195, lng: 55.2804, address: 'Sheikh Mohammed bin Rashid Blvd', hours: 'Open 24 Hours', notes: 'Full-service pharmacy.' },
    { id: 'dxb-e4', category: 'sim', name: 'Du / Etisalat Visitor eSIM Desk', lat: 25.2532, lng: 55.3657, address: 'DXB Terminal & Dubai Mall', hours: '24/7', notes: 'Free starter tourist SIM often provided at immigration.' },
  ],
  culture: {
    headline: 'Dubai — Pearl-Diving Creek to Futuristic Oasis',
    yearsOfHistory: '200+ years (Modern Emirate)',
    language: 'Arabic (English spoken universally across tourism & transit)',
    currency: 'UAE Dirham (AED)',
    emergencyNumber: '999 (Police) / 998 (Ambulance)',
    transitBasics: 'Use a Silver Nol Card for Metro, buses, and marine abras; Red Line runs along Sheikh Zayed Rd.',
    tippingEtiquette: '10% is appreciated for great dining service; not obligatory.',
    timeline: [
      { era: 'Creek Trading Era', period: '1833 – 1950s', title: 'Pearl Diving & Wind Towers', summary: 'Al Fahidi coral architecture and Deira spice trading port.' },
      { era: 'Federation & Port', period: '1971 – 1999', title: 'UAE Formation', summary: 'Jebel Ali port and early hospitality landmarks emerge.' },
      { era: 'Global Hub', period: '2000 – Present', title: 'Burj Khalifa & Future Design', summary: 'Driverless metro, Museum of the Future, and sustainable neighborhoods.' },
    ],
    traditions: ['Friday midday mosque etiquette', 'Arabic coffee (gahwa) & dates hospitality'],
    etiquetteTips: ['Dress modestly in Old Dubai neighborhoods and mosques.', 'Avoid eating or drinking inside Metro cabins.'],
    visitorAlerts: ['Schedule outdoor walks before 10:30 or after 17:00 during warm months.'],
  },
})

export const SINGAPORE_DATASET = buildDataset({
  city: CITY_BY_ID['singapore'],
  attractions: [
    { id: 'sin-gardens', name: 'Gardens by the Bay (Cloud Forest & Supertrees)', category: 'Biophilic Park', lat: 1.2816, lng: 103.8636, neighborhood: 'Marina Bay', cluster: 'Marina Bay', duration: 135, cost: 24, hours: '09:00 – 21:00', indoor: true, styles: ['nature', 'photography', 'family'], priority: 10, bestTime: 'evening', description: 'Air-conditioned glass biomes with a 35m indoor waterfall and nightly Supertree light show.', image: 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-artscience', name: 'ArtScience Museum & Marina Bay Sands Walk', category: 'Interactive Museum', lat: 1.2863, lng: 103.8593, neighborhood: 'Marina Bay', cluster: 'Marina Bay', duration: 90, cost: 22, hours: '10:00 – 19:00', indoor: true, styles: ['art', 'family', 'photography'], priority: 9, bestTime: 'afternoon', description: 'Lotus-shaped digital art & science museum along the bayfront.', image: 'https://images.unsplash.com/photo-1508964942454-1a56651d54ac?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-merlion', name: 'Merlion Park & Esplanade Waterfront', category: 'Waterfront Landmark', lat: 1.2868, lng: 103.8545, neighborhood: 'Marina Bay', cluster: 'Marina Bay', duration: 45, cost: 0, hours: 'Open 24 hours', indoor: false, styles: ['photography', 'family', 'relaxation'], priority: 8, bestTime: 'morning', description: 'Breezy bay promenade framing the Singapore skyline.', image: 'https://images.unsplash.com/photo-1565967511849-76a60a516170?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-chinatown', name: 'Chinatown Heritage & Buddha Tooth Relic Temple', category: 'Historic Quarter', lat: 1.2815, lng: 103.8443, neighborhood: 'Chinatown', cluster: 'Chinatown & Civic', duration: 85, cost: 0, hours: '07:00 – 17:00', indoor: true, styles: ['history', 'local', 'food'], priority: 9, bestTime: 'morning', description: 'Restored shophouses, vibrant murals, and red-lacquer Tang-style temple.', image: 'https://images.unsplash.com/photo-1555217851-6141535bd771?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-national-gallery', name: 'National Gallery Singapore', category: 'Art Museum', lat: 1.2902, lng: 103.8515, neighborhood: 'Civic District', cluster: 'Chinatown & Civic', duration: 105, cost: 15, hours: '10:00 – 19:00', indoor: true, styles: ['art', 'history'], priority: 8, bestTime: 'afternoon', description: 'Southeast Asia’s premier modern art museum inside the former Supreme Court & City Hall.', image: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-kampong', name: 'Kampong Glam & Haji Lane', category: 'Heritage & Boutiques', lat: 1.3022, lng: 103.8591, neighborhood: 'Kampong Glam', cluster: 'Heritage Quarters', duration: 80, cost: 0, hours: '10:00 – 22:00', indoor: false, styles: ['local', 'shopping', 'photography', 'food'], priority: 9, bestTime: 'afternoon', description: 'Sultan Mosque golden dome surrounded by indie boutiques and street art alleys.', image: 'https://images.unsplash.com/photo-1574227492706-f65b24c3688a?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-little-india', name: 'Little India & Tekka Market', category: 'Cultural Quarter', lat: 1.3066, lng: 103.8518, neighborhood: 'Little India', cluster: 'Heritage Quarters', duration: 75, cost: 0, hours: '08:00 – 21:00', indoor: false, styles: ['local', 'food', 'photography'], priority: 7, bestTime: 'morning', description: 'Colorful colonial shophouses, flower garlands, and South Asian spice markets.', image: 'https://images.unsplash.com/photo-1582650625119-3a31f8fa2699?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-botanic', name: 'Singapore Botanic Gardens & National Orchid Garden', category: 'UNESCO Garden', lat: 1.3138, lng: 103.8159, neighborhood: 'Orchard / Tanglin', cluster: 'Botanic & Orchard', duration: 90, cost: 11, hours: '05:00 – 00:00', indoor: false, styles: ['nature', 'relaxation', 'family'], priority: 8, bestTime: 'morning', description: '160-year-old tropical UNESCO garden in the heart of the city.', image: 'https://images.unsplash.com/photo-1519331379826-f10be5486c6f?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-jewel', name: 'Jewel Rain Vortex & Canopy', category: 'Indoor Wonder', lat: 1.3602, lng: 103.9897, neighborhood: 'Changi', cluster: 'Changi', duration: 75, cost: 0, hours: 'Open 24 hours', indoor: true, styles: ['nature', 'photography', 'shopping', 'family'], priority: 8, bestTime: 'afternoon', description: '40m indoor rainforest waterfall ideal on arrival/departure days.', image: 'https://images.unsplash.com/photo-1565967511849-76a60a516170?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-clarke-quay', name: 'Singapore River Boat & Clarke Quay', category: 'Riverfront Evening', lat: 1.2906, lng: 103.8465, neighborhood: 'Singapore River', cluster: 'Chinatown & Civic', duration: 70, cost: 18, hours: '10:00 – 23:00', indoor: false, styles: ['nightlife', 'relaxation', 'photography'], priority: 7, bestTime: 'evening', description: 'Electric river cruise past historic warehouses to Marina Bay.', image: 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=900&q=80' },
  ],
  restaurants: [
    { id: 'sin-r1', name: 'Maxwell Food Centre', cuisine: 'UNESCO Hawker Classics', lat: 1.2803, lng: 103.8448, neighborhood: 'Chinatown', cost: 7, priceLevel: 1, mealTypes: ['breakfast', 'lunch', 'street-food'], dietary: ['none', 'vegetarian', 'halal'], signature: 'Tian Tian Hainanese Chicken Rice & Kaya Toast', rating: 4.7, image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80' },
    { id: 'sin-r2', name: 'Zam Zam Singapore (Halal)', cuisine: 'Indian-Muslim Murtabak', lat: 1.3021, lng: 103.8584, neighborhood: 'Kampong Glam', cost: 10, priceLevel: 1, mealTypes: ['lunch', 'dinner'], dietary: ['halal', 'vegetarian'], signature: 'Mutton Murtabak & Teh Tarik', rating: 4.6, image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80' },
    { id: 'sin-r3', name: 'Whole Earth Peranakan Vegan', cuisine: 'Plant-Based Peranakan', lat: 1.2775, lng: 103.8443, neighborhood: 'Tanjong Pagar', cost: 22, priceLevel: 2, mealTypes: ['lunch', 'dinner'], dietary: ['vegetarian', 'vegan', 'gluten-free'], signature: 'Penang Rendang Shiitake & Olive Rice', rating: 4.7, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80' },
    { id: 'sin-r4', name: 'Lau Pa Sat Satay Street', cuisine: 'Victorian Hawker Hall', lat: 1.2805, lng: 103.8504, neighborhood: 'Marina Bay / CBD', cost: 12, priceLevel: 1, mealTypes: ['dinner', 'street-food'], dietary: ['none', 'halal', 'vegetarian', 'gluten-free'], signature: 'Charcoal Satay Skewers & Laksa', rating: 4.6, image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80' },
    { id: 'sin-r5', name: 'Ya Kun Kaya Toast', cuisine: 'Singapore Breakfast', lat: 1.2837, lng: 103.8482, neighborhood: 'Chinatown / CBD', cost: 6, priceLevel: 1, mealTypes: ['breakfast', 'cafe'], dietary: ['none', 'vegetarian', 'halal'], signature: 'Crispy Kaya Toast, Soft Eggs & Kopi', rating: 4.6, image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' },
  ],
  hotels: [
    { id: 'sin-h1', name: 'Parkroyal Collection Pickering', category: 'Biophilic Eco 5-Star', lat: 1.2856, lng: 103.8461, neighborhood: 'Chinatown / Clarke Quay', price: 255, priceLevel: 3, stars: 5, rating: 4.8, amenities: ['Sky Gardens', 'MRT 2 min', 'Infinity Pool'], image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-h2', name: 'Hotel Mono Chinatown', category: 'Smart Boutique', lat: 1.2836, lng: 103.8439, neighborhood: 'Chinatown', price: 135, priceLevel: 1, stars: 3, rating: 4.5, amenities: ['Heritage Shophouse', 'MRT 1 min', 'Fast Wi-Fi'], image: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80' },
    { id: 'sin-h3', name: 'The Fullerton Bay / Marina Bay', category: 'Waterfront Luxury', lat: 1.2838, lng: 103.8534, neighborhood: 'Marina Bay', price: 470, priceLevel: 4, stars: 5, rating: 4.9, amenities: ['Rooftop Pool', 'Bay Panorama', 'Concierge'], image: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80' },
  ],
  transport: [
    { id: 'sin-t1', scope: 'airport-to-hotel', mode: 'metro', name: 'MRT East-West / Downtown Line (Changi → City)', duration: 32, cost: 2, frequency: 'Every 6 min', notes: 'Tap contactless Visa/Mastercard directly at MRT gates.' },
    { id: 'sin-t2', scope: 'airport-to-hotel', mode: 'taxi', name: 'Metered Taxi / Grab Rideshare', duration: 22, cost: 24, frequency: '24/7', notes: 'Clean, flat highway route via ECP.' },
    { id: 'sin-t3', scope: 'city-transit', mode: 'metro', name: 'MRT Underground Network', duration: 12, cost: 1.5, frequency: 'Every 3 min', notes: 'Air-conditioned underground links with covered walkways.' },
  ],
  essentials: [
    { id: 'sin-e1', category: 'emergency', name: 'Singapore Police (999) / Ambulance & Fire (995)', lat: 1.286, lng: 103.851, address: 'City-wide Dispatch', hours: '24/7', phone: '999 / 995', isEmergency: true, notes: 'Immediate emergency response.' },
    { id: 'sin-e2', category: 'hospital', name: 'Singapore General Hospital A&E', lat: 1.2794, lng: 103.8358, address: 'Outram Rd, Singapore 169608', hours: '24/7 A&E', phone: '+65 6222 3322', isEmergency: true, notes: 'Flagship hospital steps from Outram Park MRT.' },
    { id: 'sin-e3', category: 'pharmacy', name: 'Guardian / Watsons — Raffles City', lat: 1.2939, lng: 103.8533, address: '252 North Bridge Rd', hours: '10:00 – 22:00', notes: 'Pharmacy & travel essentials.' },
    { id: 'sin-e4', category: 'grocery', name: 'FairPrice Finest — Chinatown Point', lat: 1.2852, lng: 103.8449, address: '133 New Bridge Rd', hours: '08:00 – 22:30', notes: 'Full supermarket.' },
  ],
  culture: {
    headline: 'Singapore — Garden City-State of Multicultural Heritage',
    yearsOfHistory: '700+ years (Temasek to Modern Singapore)',
    language: 'English, Mandarin, Malay & Tamil',
    currency: 'Singapore Dollar (SGD)',
    emergencyNumber: '999 (Police) / 995 (Ambulance)',
    transitBasics: 'Tap contactless card on MRT & buses; keep water bottles closed on trains.',
    tippingEtiquette: 'No tipping expected; 10% service charge is included at sit-down restaurants.',
    timeline: [
      { era: 'Maritime Port', period: '1819', title: 'Singapore River Trading Hub', summary: 'Chinatown, Little India, and Kampong Glam settle along the harbor.' },
      { era: 'Independence', period: '1965 – 1990s', title: 'Garden City Vision', summary: 'Urban greenery, MRT rail, and UNESCO hawker culture flourish.' },
      { era: 'Biophilic Future', period: '2010 – Present', title: 'Marina Bay & Jewel', summary: 'Vertical gardens and climate-smart urban architecture.' },
    ],
    traditions: ['Place a tissue packet on a hawker table to reserve ("chope") your seat'],
    etiquetteTips: ['Return hawker trays to designated stations after eating (legally enforced).'],
    visitorAlerts: ['Keep an umbrella handy for brief afternoon tropical showers; Gardens biomes are great indoor retreats.'],
  },
})

export const BANGKOK_DATASET = buildDataset({
  city: CITY_BY_ID['bangkok'],
  attractions: [
    { id: 'bkk-grand-palace', name: 'The Grand Palace & Wat Phra Kaew', category: 'Royal Complex', lat: 13.75, lng: 100.4913, neighborhood: 'Rattanakosin Old City', cluster: 'Old City Riverfront', duration: 120, cost: 15, hours: '08:30 – 15:30', indoor: false, styles: ['history', 'art', 'photography'], priority: 10, bestTime: 'morning', description: 'Gilded royal complex housing the Emerald Buddha along the Chao Phraya.', image: 'https://images.unsplash.com/photo-1563492065599-3520f775eeed?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-wat-pho', name: 'Wat Pho (Reclining Buddha)', category: 'Historic Temple', lat: 13.7465, lng: 100.493, neighborhood: 'Rattanakosin', cluster: 'Old City Riverfront', duration: 75, cost: 9, hours: '08:00 – 18:30', indoor: true, styles: ['history', 'relaxation', 'photography'], priority: 10, bestTime: 'morning', description: '46m gold-leaf Reclining Buddha and traditional Thai massage school.', image: 'https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-wat-arun', name: 'Wat Arun (Temple of Dawn)', category: 'Riverside Temple', lat: 13.7437, lng: 100.4888, neighborhood: 'Thonburi Riverfront', cluster: 'Old City Riverfront', duration: 65, cost: 6, hours: '08:00 – 18:00', indoor: false, styles: ['photography', 'history', 'local'], priority: 9, bestTime: 'evening', description: 'Porcelain-inlaid river spire reached by a 3-minute cross-river ferry.', image: 'https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-yaowarat', name: 'Yaowarat Road (Chinatown Night Food)', category: 'Street Food District', lat: 13.741, lng: 100.5086, neighborhood: 'Chinatown', cluster: 'Chinatown & Talat Noi', duration: 90, cost: 0, hours: '17:00 – 00:00', indoor: false, styles: ['food', 'local', 'nightlife', 'photography'], priority: 9, bestTime: 'evening', description: 'Neon-lit culinary corridor packed with wok stalls and Michelin street carts.', image: 'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-talat-noi', name: 'Talat Noi Heritage Lanes & River Art', category: 'Local Quarter', lat: 13.7336, lng: 100.513, neighborhood: 'Talat Noi', cluster: 'Chinatown & Talat Noi', duration: 70, cost: 0, hours: '09:00 – 19:00', indoor: false, styles: ['local', 'art', 'photography'], priority: 7, bestTime: 'afternoon', description: 'Street art alleys, vintage shophouse cafés, and riverside shrines.', image: 'https://images.unsplash.com/photo-1519451241324-20b4ea2c4220?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-jim-thompson', name: 'Jim Thompson House Museum', category: 'Teak Heritage Museum', lat: 13.7492, lng: 100.5284, neighborhood: 'Siam', cluster: 'Siam & Silom', duration: 75, cost: 6, hours: '10:00 – 17:00', indoor: true, styles: ['art', 'history', 'nature'], priority: 8, bestTime: 'morning', description: 'Lush tropical garden of traditional Thai teak houses and silk art.', image: 'https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-bacc', name: 'Bangkok Art & Culture Centre (BACC)', category: 'Contemporary Art Center', lat: 13.7468, lng: 100.5303, neighborhood: 'Siam', cluster: 'Siam & Silom', duration: 75, cost: 0, hours: '10:00 – 20:00 (Closed Mon)', closedDays: [1], indoor: true, styles: ['art', 'shopping', 'relaxation'], priority: 7, bestTime: 'afternoon', description: 'Spiraling air-conditioned contemporary gallery & indie craft shops. Closed Mondays.', image: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-iconsiam', name: 'ICONSIAM & SookSiam Indoor Floating Market', category: 'Riverfront Complex', lat: 13.7267, lng: 100.5105, neighborhood: 'Charoen Nakhon', cluster: 'Chinatown & Talat Noi', duration: 85, cost: 0, hours: '10:00 – 22:00', indoor: true, styles: ['shopping', 'food', 'family'], priority: 8, bestTime: 'afternoon', description: 'Climate-controlled indoor regional market representing all 77 Thai provinces.', image: 'https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-lumpini', name: 'Lumphini Park & Benjakitti Skywalk', category: 'Urban Park', lat: 13.7314, lng: 100.5414, neighborhood: 'Silom', cluster: 'Siam & Silom', duration: 65, cost: 0, hours: '04:30 – 21:00', indoor: false, styles: ['nature', 'relaxation', 'family'], priority: 7, bestTime: 'morning', description: 'Lakefront green oasis connected by an elevated pedestrian bridge.', image: 'https://images.unsplash.com/photo-1519331379826-f10be5486c6f?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-mahanakhon', name: 'King Power Mahanakhon SkyWalk', category: 'Skyline Deck', lat: 13.7235, lng: 100.5284, neighborhood: 'Silom / Chong Nonsi', cluster: 'Siam & Silom', duration: 75, cost: 26, hours: '10:00 – 23:00', indoor: true, styles: ['photography', 'nightlife'], priority: 8, bestTime: 'evening', description: '78th-floor glass-tray skywalk over Bangkok’s illuminated Chao Phraya bend.', image: 'https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=900&q=80' },
  ],
  restaurants: [
    { id: 'bkk-r1', name: 'Thipsamai Pad Thai Pratu Phi', cuisine: 'Classic Thai Street Kitchen', lat: 13.7528, lng: 100.5048, neighborhood: 'Old City', cost: 8, priceLevel: 1, mealTypes: ['dinner', 'street-food'], dietary: ['none', 'vegetarian', 'gluten-free'], signature: 'Wok-Fired Pad Thai & Fresh Orange Juice', rating: 4.6, image: 'https://images.unsplash.com/photo-1559314809-0d155014e29e?auto=format&fit=crop&w=800&q=80' },
    { id: 'bkk-r2', name: 'May Veggie Home (Vegan Thai)', cuisine: '100% Vegan Thai', lat: 13.7364, lng: 100.5612, neighborhood: 'Asok / Sukhumvit', cost: 11, priceLevel: 1, mealTypes: ['lunch', 'dinner'], dietary: ['vegetarian', 'vegan'], signature: 'Vegan Green Curry & Mango Sticky Rice', rating: 4.8, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80' },
    { id: 'bkk-r3', name: 'Yana Restaurant MBK (Halal Thai)', cuisine: 'Certified Halal Thai', lat: 13.7448, lng: 100.5298, neighborhood: 'Siam', cost: 12, priceLevel: 1, mealTypes: ['lunch', 'dinner'], dietary: ['halal', 'vegetarian'], signature: 'Halal Tom Yum & Massaman Beef', rating: 4.6, image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80' },
    { id: 'bkk-r4', name: 'Supanniga Eating Room Tha Tien', cuisine: 'Riverside Regional Thai', lat: 13.7453, lng: 100.491, neighborhood: 'Tha Tien / Wat Arun View', cost: 24, priceLevel: 2, mealTypes: ['lunch', 'dinner'], dietary: ['none', 'vegetarian', 'gluten-free'], signature: 'Crab Curry & Wat Arun Sunset View', rating: 4.7, image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80' },
    { id: 'bkk-r5', name: 'Mother Roaster Talat Noi', cuisine: 'Artisan Coffee', lat: 13.7335, lng: 100.5133, neighborhood: 'Talat Noi', cost: 5, priceLevel: 1, mealTypes: ['breakfast', 'cafe'], dietary: ['none', 'vegetarian', 'vegan', 'halal', 'gluten-free'], signature: 'Cold Brew Drip in Heritage Garage', rating: 4.7, image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' },
  ],
  hotels: [
    { id: 'bkk-h1', name: 'Siam@Siam Design Hotel', category: 'Design 4-Star', lat: 13.7478, lng: 100.5276, neighborhood: 'Siam / BTS National Stadium', price: 115, priceLevel: 2, stars: 4, rating: 4.6, amenities: ['BTS Skytrain 2 min', 'Infinity Pool', 'Rooftop'], image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-h2', name: 'Riva Surya Riverside', category: 'Riverfront Boutique', lat: 13.7606, lng: 100.4932, neighborhood: 'Phra Arthit / Old City', price: 125, priceLevel: 2, stars: 4, rating: 4.7, amenities: ['Pier Access', 'Pool', 'Grand Palace 10 min'], image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80' },
    { id: 'bkk-h3', name: 'Capella / Mandarin Oriental Riverside', category: 'Luxury 5-Star', lat: 13.7235, lng: 100.5142, neighborhood: 'Charoen Krung River', price: 420, priceLevel: 4, stars: 5, rating: 4.9, amenities: ['Private Shuttle Boat', 'Spa', 'Fine Dining'], image: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80' },
  ],
  transport: [
    { id: 'bkk-t1', scope: 'airport-to-hotel', mode: 'train', name: 'Airport Rail Link (BKK → Phaya Thai BTS)', duration: 30, cost: 1.5, frequency: 'Every 10 min', notes: 'Avoids highway traffic completely; connects straight to BTS Skytrain.' },
    { id: 'bkk-t2', scope: 'airport-to-hotel', mode: 'taxi', name: 'Official Metered Airport Taxi / Grab', duration: 45, cost: 14, frequency: '24/7', notes: 'Add ~75 THB expressway tolls + 50 THB airport surcharge.' },
    { id: 'bkk-t3', scope: 'city-transit', mode: 'metro', name: 'BTS Skytrain, MRT Blue Line & River Express Boat', duration: 15, cost: 1.2, frequency: 'Every 3–6 min', notes: 'Combine MRT Sanam Chai + Chao Phraya Boat for Old City temples.' },
  ],
  essentials: [
    { id: 'bkk-e1', category: 'emergency', name: 'Thailand Emergency (191 Police / 1669 Medical / 1155 Tourist Police)', lat: 13.7563, lng: 100.5018, address: 'City-wide Dispatch', hours: '24/7', phone: '1155 / 1669', isEmergency: true, notes: '1155 connects directly to English-speaking Tourist Police.' },
    { id: 'bkk-e2', category: 'hospital', name: 'BNH Hospital / Bumrungrad International', lat: 13.749, lng: 100.5529, address: '33 Sukhumvit 3, Watthana, Bangkok', hours: '24/7 International ER', phone: '+66 2 066 8888', isEmergency: true, notes: 'World-renowned international hospital near Nana/Siam.' },
    { id: 'bkk-e3', category: 'pharmacy', name: 'Boots Pharmacy — Siam Paragon', lat: 13.7466, lng: 100.5347, address: '991 Rama I Rd, Pathum Wan', hours: '10:00 – 22:00', notes: 'Pharmacist-staffed chemist.' },
    { id: 'bkk-e4', category: 'convenience', name: '7-Eleven Bangkok (Every Block)', lat: 13.745, lng: 100.529, address: 'Siam & All Districts', hours: 'Open 24 Hours', notes: 'Cold water, SIM top-up, and toasted snacks.' },
  ],
  culture: {
    headline: 'Bangkok — River Temples, Street Kitchens & Modern Skytrain Hubs',
    yearsOfHistory: '240+ years (Rattanakosin Era)',
    language: 'Thai (English common in hotels & BTS/MRT stations)',
    currency: 'Thai Baht (THB) — Cash useful for street stalls & ferries',
    emergencyNumber: '1155 (Tourist Police) / 1669 (Medical)',
    transitBasics: 'Always prioritize BTS Skytrain, MRT Blue Line, and river ferries during rush hours (17:00–20:00).',
    tippingEtiquette: 'Not mandatory; rounding up 20–50 THB or 10% at upscale restaurants is appreciated.',
    timeline: [
      { era: 'Rattanakosin Founding', period: '1782', title: 'Grand Palace & Canals', summary: 'King Rama I establishes the river island capital.' },
      { era: 'Trade & Chinatown', period: '19th Century', title: 'Yaowarat & Talat Noi', summary: 'Riverfront trade shapes Bangkok’s iconic culinary scene.' },
      { era: 'Modern Metropolis', period: '1999 – Present', title: 'BTS Skytrain & Creative Hubs', summary: 'Elevated transit unites Old City heritage with Siam & Sukhumvit.' },
    ],
    traditions: ['Wai greeting with palms pressed together', 'Respectful dress (covered shoulders/knees) at temples'],
    etiquetteTips: ['Remove shoes before entering temple prayer halls.', 'Use MRT/BTS instead of taxis during peak traffic.'],
    visitorAlerts: ['Grand Palace closes entry at 15:30; visit early morning for cooler air.'],
  },
})

export const DELHI_DATASET = buildDataset({
  city: CITY_BY_ID['delhi'],
  attractions: [
    { id: 'del-red-fort', name: 'Red Fort (Lal Qila) & Chandni Chowk', category: 'UNESCO Mughal Citadel', lat: 28.6562, lng: 77.241, neighborhood: 'Old Delhi', cluster: 'Old Delhi', duration: 105, cost: 8, hours: '09:30 – 16:30 (Closed Mon)', closedDays: [1], indoor: false, styles: ['history', 'photography', 'local'], priority: 10, bestTime: 'morning', description: '17th-century red sandstone imperial fort beside bustling spice bazaars. Closed Mondays.', image: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-jama-masjid', name: 'Jama Masjid', category: 'Historic Mosque', lat: 28.6507, lng: 77.2334, neighborhood: 'Old Delhi', cluster: 'Old Delhi', duration: 55, cost: 0, hours: '07:00 – 12:00, 13:30 – 18:30', indoor: false, styles: ['history', 'photography', 'local'], priority: 9, bestTime: 'morning', description: 'One of India’s largest historic mosques built by Shah Jahan in 1656.', image: 'https://images.unsplash.com/photo-1597074866923-dc0589150358?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-humayun', name: 'Humayun’s Tomb & Sunder Nursery', category: 'UNESCO Garden Tomb', lat: 28.5933, lng: 77.2507, neighborhood: 'Nizamuddin', cluster: 'Central & Lutyens Delhi', duration: 100, cost: 8, hours: '06:00 – 18:00', indoor: false, styles: ['history', 'nature', 'photography'], priority: 10, bestTime: 'morning', description: '1570 Mughal charbagh garden mausoleum that inspired the Taj Mahal.', image: 'https://images.unsplash.com/photo-1585135497273-1a86b09fe70e?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-national-museum', name: 'National Museum of India', category: 'History & Art Museum', lat: 28.6119, lng: 77.2193, neighborhood: 'Janpath / Lutyens', cluster: 'Central & Lutyens Delhi', duration: 105, cost: 7, hours: '10:00 – 18:00 (Closed Mon)', closedDays: [1], indoor: true, styles: ['history', 'art'], priority: 8, bestTime: 'afternoon', description: '5,000 years of Indus Valley, Chola bronzes, and Mughal miniature art. Closed Mondays.', image: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-india-gate', name: 'India Gate & Kartavya Path', category: 'National Monument', lat: 28.6129, lng: 77.2295, neighborhood: 'Lutyens Delhi', cluster: 'Central & Lutyens Delhi', duration: 50, cost: 0, hours: 'Open 24 hours', indoor: false, styles: ['history', 'photography', 'family', 'relaxation'], priority: 9, bestTime: 'evening', description: 'Illuminated sandstone triumphal arch along landscaped evening promenades.', image: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-lodhi', name: 'Lodhi Gardens & Lodhi Art District', category: 'Heritage Park & Street Art', lat: 28.5931, lng: 77.2197, neighborhood: 'Lodhi Road', cluster: 'Central & Lutyens Delhi', duration: 75, cost: 0, hours: '06:00 – 20:00', indoor: false, styles: ['nature', 'art', 'relaxation', 'photography'], priority: 8, bestTime: 'morning', description: '15th-century stone tombs set inside leafy gardens next to open-air murals.', image: 'https://images.unsplash.com/photo-1519331379826-f10be5486c6f?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-qutub', name: 'Qutub Minar & Mehrauli Park', category: 'UNESCO Complex', lat: 28.5245, lng: 77.1855, neighborhood: 'Mehrauli', cluster: 'South Delhi', duration: 95, cost: 8, hours: '07:00 – 17:00', indoor: false, styles: ['history', 'photography', 'family'], priority: 10, bestTime: 'morning', description: '73-meter 12th-century victory tower, Iron Pillar, and intricate stone carvings.', image: 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-dilli-haat', name: 'Dilli Haat INA Craft & Food Bazaar', category: 'Open-Air Artisan Market', lat: 28.5733, lng: 77.2075, neighborhood: 'INA / South Delhi', cluster: 'South Delhi', duration: 75, cost: 2, hours: '10:30 – 22:00', indoor: false, styles: ['shopping', 'food', 'local', 'family'], priority: 8, bestTime: 'evening', description: 'State-by-state Indian crafts and regional food pavilions directly on Yellow Line Metro.', image: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-crafts-museum', name: 'National Crafts Museum & Hastkala Academy', category: 'Cultural & Textile Museum', lat: 28.6134, lng: 77.2417, neighborhood: 'Pragati Maidan', cluster: 'Central & Lutyens Delhi', duration: 85, cost: 4, hours: '10:00 – 18:00 (Closed Mon)', closedDays: [1], indoor: true, styles: ['art', 'shopping', 'local'], priority: 7, bestTime: 'afternoon', description: 'Rich textile galleries, folk art, and open-air artisan courtyards. Closed Mondays.', image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-lotus', name: 'Lotus Temple (Bahá’í House of Worship)', category: 'Architectural Landmark', lat: 28.5535, lng: 77.2588, neighborhood: 'Kalkaji', cluster: 'South Delhi', duration: 55, cost: 0, hours: '08:30 – 18:00 (Closed Mon)', closedDays: [1], indoor: true, styles: ['architecture', 'relaxation', 'photography'] as Attraction['styles'], priority: 8, bestTime: 'afternoon', description: '27-petal white marble blossom welcoming quiet reflection. Closed Mondays.', image: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=900&q=80' },
  ],
  restaurants: [
    { id: 'del-r1', name: 'Karim’s Old Delhi (Since 1913)', cuisine: 'Mughlai Heritage (Halal)', lat: 28.6494, lng: 77.2339, neighborhood: 'Jama Masjid', cost: 10, priceLevel: 1, mealTypes: ['lunch', 'dinner'], dietary: ['halal', 'none'], signature: 'Mutton Burra & Tandoori Roti', rating: 4.5, image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80' },
    { id: 'del-r2', name: 'Saravana Bhavan Janpath', cuisine: 'Pure Vegetarian South Indian', lat: 28.6327, lng: 77.2194, neighborhood: 'Connaught Place', cost: 8, priceLevel: 1, mealTypes: ['breakfast', 'lunch', 'dinner'], dietary: ['vegetarian', 'vegan', 'gluten-free', 'halal'], signature: 'Crispy Masala Dosa & Filter Coffee', rating: 4.6, image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=800&q=80' },
    { id: 'del-r3', name: 'Cafe Lota (Crafts Museum Courtyard)', cuisine: 'Regional Indian', lat: 28.6134, lng: 77.2417, neighborhood: 'Pragati Maidan', cost: 16, priceLevel: 2, mealTypes: ['breakfast', 'lunch'], dietary: ['none', 'vegetarian', 'gluten-free'], signature: 'Palak Patta Chaat & Millet Pancakes', rating: 4.7, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80' },
    { id: 'del-r4', name: 'United Coffee House Connaught Place', cuisine: 'Heritage North Indian & Café', lat: 28.6317, lng: 77.2206, neighborhood: 'Connaught Place', cost: 22, priceLevel: 2, mealTypes: ['breakfast', 'lunch', 'dinner'], dietary: ['none', 'vegetarian'], signature: 'Keema Samosa & Classic Masala Chai', rating: 4.6, image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80' },
    { id: 'del-r5', name: 'Greenr Cafe Khan Market', cuisine: 'Plant-Forward & Vegan', lat: 28.6001, lng: 77.227, neighborhood: 'Khan Market', cost: 16, priceLevel: 2, mealTypes: ['lunch', 'dinner', 'cafe'], dietary: ['vegetarian', 'vegan', 'gluten-free'], signature: 'Himalayan Millet Bowl & Baja Tofu', rating: 4.6, image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' },
  ],
  hotels: [
    { id: 'del-h1', name: 'The Imperial New Delhi', category: 'Heritage Luxury 5-Star', lat: 28.6254, lng: 77.2186, neighborhood: 'Janpath / Connaught Place', price: 320, priceLevel: 4, stars: 5, rating: 4.9, amenities: ['Heritage Gardens', 'Pool', 'Metro 4 min'], image: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-h2', name: 'Bloomrooms @ Janpath', category: 'Smart Value Boutique', lat: 28.6279, lng: 77.2194, neighborhood: 'Connaught Place', price: 78, priceLevel: 1, stars: 3, rating: 4.5, amenities: ['Central Metro Hub', 'Café', 'Clean Modern Rooms'], image: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80' },
    { id: 'del-h3', name: 'The Claridges New Delhi', category: 'Classic 5-Star', lat: 28.6012, lng: 77.2153, neighborhood: 'Lutyens / Lodhi', price: 210, priceLevel: 3, stars: 5, rating: 4.7, amenities: ['Heated Pool', 'Lodhi Gardens 5 min', 'Concierge'], image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80' },
  ],
  transport: [
    { id: 'del-t1', scope: 'airport-to-hotel', mode: 'metro', name: 'Delhi Airport Metro Express (DEL → New Delhi Station)', duration: 22, cost: 1, frequency: 'Every 10 min', notes: 'Fastest clean rail link directly into Connaught Place.' },
    { id: 'del-t2', scope: 'airport-to-hotel', mode: 'rideshare', name: 'Uber / BluSmart Electric Cab', duration: 35, cost: 9, frequency: '24/7 App', notes: 'Upfront pricing and AC comfort.' },
    { id: 'del-t3', scope: 'city-transit', mode: 'metro', name: 'Delhi Metro (Yellow & Violet Lines)', duration: 15, cost: 0.6, frequency: 'Every 3–5 min', notes: 'Directly serves Chandni Chowk, Janpath, Khan Market, and Qutub Minar.' },
  ],
  essentials: [
    { id: 'del-e1', category: 'emergency', name: 'India Emergency (112) / Ambulance (102)', lat: 28.6139, lng: 77.209, address: 'City-wide Dispatch', hours: '24/7', phone: '112', isEmergency: true, notes: 'All-in-one police, medical & fire dispatch.' },
    { id: 'del-e2', category: 'hospital', name: 'Sir Ganga Ram / Max Hospital Saket', lat: 28.5276, lng: 77.2121, address: 'Press Enclave Marg, Saket, New Delhi', hours: '24/7 ER', phone: '+91 11 2651 5050', isEmergency: true, notes: 'Major multi-specialty emergency hospital.' },
    { id: 'del-e3', category: 'pharmacy', name: 'Apollo Pharmacy 24h — Connaught Place', lat: 28.6328, lng: 77.2197, address: 'Block M, Connaught Place', hours: 'Open 24 Hours', notes: '24/7 chemist & hydration.' },
    { id: 'del-e4', category: 'atm', name: 'HDFC Bank ATM — Janpath', lat: 28.6284, lng: 77.2193, address: 'Janpath Rd, New Delhi', hours: '24/7', notes: 'Major bank ATM.' },
  ],
  culture: {
    headline: 'Delhi — Seven Cities of Mughal, Sultanate & Modern Heritage',
    yearsOfHistory: '3,000+ years',
    language: 'Hindi & English (English widely used across metro & hospitality)',
    currency: 'Indian Rupee (₹)',
    emergencyNumber: '112',
    transitBasics: 'Delhi Metro Violet & Yellow lines link almost every monument cluster; use UPI or metro smart cards.',
    tippingEtiquette: '10% at sit-down restaurants when service charge is not already included.',
    timeline: [
      { era: 'Indraprastha & Sultanate', period: '1192 – 1526', title: 'Qutub Minar & Mehrauli', summary: 'Early stone complexes and stepwells in South Delhi.' },
      { era: 'Mughal Capital', period: '1556 – 1857', title: 'Humayun’s Tomb & Shahjahanabad', summary: 'Red Fort, Jama Masjid, and Old Delhi bazaars.' },
      { era: 'New Delhi & Modern India', period: '1911 – Present', title: 'Lutyens Avenues & Metro', summary: 'Kartavya Path, National Museum, and solar-powered metro.' },
    ],
    traditions: ['Remove footwear before entering mosques, temples, and gurdwaras'],
    etiquetteTips: ['Drink only sealed bottled or filtered water; carry cash small change for bazaars.'],
    visitorAlerts: ['Red Fort, National Museum, Crafts Museum, and Lotus Temple are closed on Mondays!'],
  },
})

export const MUMBAI_DATASET = buildDataset({
  city: CITY_BY_ID['mumbai'],
  attractions: [
    { id: 'bom-gateway', name: 'Gateway of India & Apollo Bunder', category: 'Harbor Monument', lat: 18.922, lng: 72.8347, neighborhood: 'Colaba', cluster: 'Colaba & Fort Heritage', duration: 55, cost: 0, hours: 'Open 24 hours', indoor: false, styles: ['history', 'photography', 'family'], priority: 10, bestTime: 'morning', description: 'Basalt waterfront arch facing the Arabian Sea beside the Taj Mahal Palace.', image: 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-csmvs', name: 'Chhatrapati Shivaji Maharaj Vastu Sangrahalaya (CSMVS)', category: 'Heritage Museum', lat: 18.9269, lng: 72.8327, neighborhood: 'Kala Ghoda', cluster: 'Colaba & Fort Heritage', duration: 105, cost: 8, hours: '10:15 – 18:00', indoor: true, styles: ['art', 'history'], priority: 9, bestTime: 'afternoon', description: 'Indo-Saracenic dome museum showcasing sculpture, miniature paintings, and coastal history.', image: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-kala-ghoda', name: 'Kala Ghoda Art Precinct & Horniman Circle', category: 'Art & Architecture Walk', lat: 18.928, lng: 72.8318, neighborhood: 'Fort', cluster: 'Colaba & Fort Heritage', duration: 70, cost: 0, hours: '10:00 – 20:00', indoor: false, styles: ['art', 'photography', 'shopping', 'local'], priority: 8, bestTime: 'afternoon', description: 'Victorian Gothic facades, Jehangir Art Gallery, and independent cafés.', image: 'https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-csmt', name: 'CSMT UNESCO Railway Terminus & Crawford Market', category: 'UNESCO Architecture', lat: 18.9398, lng: 72.8355, neighborhood: 'Fort North', cluster: 'Colaba & Fort Heritage', duration: 60, cost: 0, hours: '08:00 – 21:00', indoor: false, styles: ['history', 'photography', 'local'], priority: 9, bestTime: 'morning', description: 'Flamboyant Victorian Gothic terminal beside bustling fruit & spice lanes.', image: 'https://images.unsplash.com/photo-1567157577867-05ccb1388e66?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-marine-drive', name: 'Marine Drive (Queen’s Necklace) & Girgaon Chowpatty', category: 'Seafront Promenade', lat: 18.9438, lng: 72.823, neighborhood: 'Marine Lines', cluster: 'Marine Drive & Malabar', duration: 70, cost: 0, hours: 'Open 24 hours', indoor: false, styles: ['relaxation', 'photography', 'food', 'family'], priority: 10, bestTime: 'evening', description: 'Sweeping Art Deco bayfront crescent glowing at sunset.', image: 'https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-mani-bhavan', name: 'Mani Bhavan Gandhi Sangrahalaya', category: 'Historic House Museum', lat: 18.9605, lng: 72.8112, neighborhood: 'Gamdevi', cluster: 'Marine Drive & Malabar', duration: 60, cost: 1, hours: '09:30 – 18:00', indoor: true, styles: ['history'], priority: 8, bestTime: 'morning', description: 'Quiet tree-shaded residence chronicling Mahatma Gandhi’s Mumbai years.', image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-hanging-gardens', name: 'Hanging Gardens & Kamala Nehru Park', category: 'Hilltop Park', lat: 18.9562, lng: 72.8048, neighborhood: 'Malabar Hill', cluster: 'Marine Drive & Malabar', duration: 55, cost: 0, hours: '05:00 – 21:00', indoor: false, styles: ['nature', 'family', 'photography'], priority: 7, bestTime: 'morning', description: 'Elevated sea views looking back across the entire Marine Drive bay.', image: 'https://images.unsplash.com/photo-1519331379826-f10be5486c6f?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-bandra-fort', name: 'Bandra Bandstand, Sea Link View & Chapel Road', category: 'Coastal Quarter', lat: 19.0432, lng: 72.8184, neighborhood: 'Bandra West', cluster: 'Bandra', duration: 85, cost: 0, hours: 'Open 24 hours', indoor: false, styles: ['local', 'photography', 'nightlife', 'food'], priority: 8, bestTime: 'evening', description: 'Portuguese-era fort ruins overlooking the Bandra-Worli Sea Link and street murals.', image: 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-pali-hill', name: 'Pali Hill & Ranwar Village Walk', category: 'Local Heritage Lane', lat: 19.0607, lng: 72.8295, neighborhood: 'Bandra West', cluster: 'Bandra', duration: 65, cost: 0, hours: '09:00 – 22:00', indoor: false, styles: ['local', 'food', 'shopping'], priority: 7, bestTime: 'afternoon', description: 'Leafy heritage cottages, indie bakeries, and artisan boutiques.', image: 'https://images.unsplash.com/photo-1567157577867-05ccb1388e66?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-nmacc', name: 'Nita Mukesh Ambani Cultural Centre (NMACC)', category: 'Contemporary Arts Center', lat: 19.0663, lng: 72.8679, neighborhood: 'Bandra Kurla Complex', cluster: 'Bandra', duration: 90, cost: 12, hours: '11:00 – 20:00', indoor: true, styles: ['art', 'photography', 'family'], priority: 7, bestTime: 'afternoon', description: 'Climate-controlled visual art galleries and performance halls.', image: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=900&q=80' },
  ],
  restaurants: [
    { id: 'bom-r1', name: 'Britannia & Co. Ballard Estate', cuisine: 'Parsi Heritage', lat: 18.9347, lng: 72.8404, neighborhood: 'Ballard Estate / Fort', cost: 16, priceLevel: 2, mealTypes: ['lunch'], dietary: ['none', 'vegetarian'], signature: 'Berry Pulao & Caramel Custard', rating: 4.6, image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80' },
    { id: 'bom-r2', name: 'Kala Ghoda Cafe', cuisine: 'Artisan Café & Organic', lat: 18.9287, lng: 72.8323, neighborhood: 'Kala Ghoda', cost: 13, priceLevel: 2, mealTypes: ['breakfast', 'cafe', 'lunch'], dietary: ['none', 'vegetarian', 'vegan', 'gluten-free'], signature: 'Waffles, Quinoa Bowls & Estate Coffee', rating: 4.7, image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' },
    { id: 'bom-r3', name: 'Swati Snacks Tardeo', cuisine: 'Pure Vegetarian Gujarati/Street', lat: 18.9675, lng: 72.8117, neighborhood: 'Tardeo / Malabar', cost: 12, priceLevel: 1, mealTypes: ['lunch', 'dinner'], dietary: ['vegetarian', 'vegan', 'gluten-free', 'halal'], signature: 'Panki Chutney & Dal Dhokli', rating: 4.8, image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=800&q=80' },
    { id: 'bom-r4', name: 'Bademiya Colaba (Halal Grill)', cuisine: 'Halal Kebab & Rolls', lat: 18.9234, lng: 72.8322, neighborhood: 'Colaba', cost: 11, priceLevel: 1, mealTypes: ['dinner', 'street-food'], dietary: ['halal', 'none'], signature: 'Seekh Kebab & Bhuna Roll', rating: 4.4, image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80' },
    { id: 'bom-r5', name: 'Pali Village Cafe Bandra', cuisine: 'Coastal European & Modern', lat: 19.0604, lng: 72.8287, neighborhood: 'Bandra West', cost: 28, priceLevel: 3, mealTypes: ['lunch', 'dinner'], dietary: ['none', 'vegetarian', 'gluten-free'], signature: 'Truffle Pasta & Artisanal Breads', rating: 4.7, image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80' },
  ],
  hotels: [
    { id: 'bom-h1', name: 'Abode Bombay Boutique', category: 'Design Heritage Stay', lat: 18.9228, lng: 72.8336, neighborhood: 'Colaba', price: 110, priceLevel: 2, stars: 4, rating: 4.7, amenities: ['Gateway 3 min walk', 'Organic Breakfast', 'Vintage Decor'], image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-h2', name: 'The Taj Mahal Palace', category: 'Iconic Heritage 5-Star', lat: 18.9217, lng: 72.8332, neighborhood: 'Colaba Seafront', price: 360, priceLevel: 4, stars: 5, rating: 4.9, amenities: ['Harbor Views', 'Jiva Spa', 'Pool'], image: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80' },
    { id: 'bom-h3', name: 'Theory9 Bandra', category: 'Smart Boutique', lat: 19.0638, lng: 72.8342, neighborhood: 'Bandra West', price: 75, priceLevel: 1, stars: 3, rating: 4.4, amenities: ['Café', 'Walkable Bandra', 'Fast Wi-Fi'], image: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80' },
  ],
  transport: [
    { id: 'bom-t1', scope: 'airport-to-hotel', mode: 'rideshare', name: 'Uber / Prepaid Airport Cab via Coastal Road & Sea Link', duration: 45, cost: 11, frequency: '24/7', notes: 'New Coastal Road cuts South Mumbai airport transfer times significantly.' },
    { id: 'bom-t2', scope: 'city-transit', mode: 'metro', name: 'Mumbai Metro Aqua Line 3 & Black-Yellow Taxis', duration: 15, cost: 1.5, frequency: 'Every 5 min', notes: 'Metered kaali-peeli cabs are affordable and abundant throughout Colaba & Fort.' },
  ],
  essentials: [
    { id: 'bom-e1', category: 'emergency', name: 'India Emergency (112) / Mumbai Police (100)', lat: 18.928, lng: 72.832, address: 'City-wide Dispatch', hours: '24/7', phone: '112', isEmergency: true, notes: 'Immediate police, medical, and fire dispatch.' },
    { id: 'bom-e2', category: 'hospital', name: 'Bombay Hospital & Medical Research Centre', lat: 18.9408, lng: 72.8286, address: '12 Marine Lines, Mumbai 400020', hours: '24/7 ER', phone: '+91 22 2206 7676', isEmergency: true, notes: 'Central South Mumbai hospital beside Marine Drive.' },
    { id: 'bom-e3', category: 'pharmacy', name: 'Wellness Forever 24h — Colaba', lat: 18.9182, lng: 72.8305, address: 'Colaba Causeway, Mumbai', hours: 'Open 24 Hours', notes: 'Round-the-clock pharmacy & convenience essentials.' },
    { id: 'bom-e4', category: 'atm', name: 'ICICI Bank ATM — Kala Ghoda', lat: 18.9283, lng: 72.8321, address: 'Fort, Mumbai', hours: '24/7', notes: 'Central bank ATM.' },
  ],
  culture: {
    headline: 'Mumbai — Art Deco Seafronts, Irani Cafés & Island Heritage',
    yearsOfHistory: '500+ years (Seven Islands to Modern Metropolis)',
    language: 'Marathi, Hindi & English',
    currency: 'Indian Rupee (₹)',
    emergencyNumber: '112',
    transitBasics: 'South Mumbai (Colaba/Fort) is compact on foot; use metered taxis or Metro Aqua Line for north-south hops.',
    tippingEtiquette: '10% at restaurants if service charge is absent; round up cab fares slightly.',
    timeline: [
      { era: 'Seven Islands', period: '16th – 18th Century', title: 'Fort & Fishing Villages', summary: 'Koli communities and East India port grow into a harbor city.' },
      { era: 'Gothic & Art Deco', period: '1860 – 1940s', title: 'UNESCO Skyline', summary: 'CSMT Station, Kala Ghoda, and Marine Drive Art Deco ensembles.' },
      { era: 'Modern Mumbai', period: '1990 – Present', title: 'Financial & Cinema Capital', summary: 'Sea Link, Coastal Road, and Bandra creative scene.' },
    ],
    traditions: ['Irani chai & bun maska mornings', 'Sunset walks along Marine Drive'],
    etiquetteTips: ['Avoid local suburban trains during peak rush hours (08:30–10:30, 18:00–20:30).'],
    visitorAlerts: ['South Mumbai museums and Bandra sit ~45 min apart; group them on separate days!'],
  },
})
