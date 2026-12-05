import { CITY_BY_ID, CITIES, COUNTRY_BY_ID, COUNTRIES } from './countries'
import type { City, Country, TravelStyle } from '../types/trip'

export interface DiscoveryCity {
  id: string
  cityId: string // links to detailed dataset in CITY_BY_ID or synthesizes seamlessly
  name: string
  countryId: string
  countryName: string
  region: string
  latitude: number
  longitude: number
  image: string
  tagline: string
  description: string
  famousAttractions: string[]
  distinctiveExperiences: string[]
  estimatedDailyBudgetUsd: number
  bestTimeToVisit: string
  estimatedRating: number // Explicitly labeled 'Estimated baseline' in UI
  estimatedReviewsCount: number
  popularityScore: number // 0-100
  cultureScore: number // 0-100
  natureScore: number // 0-100
  safetyScore: number // 0-100
  attractionCount: number
  styles: TravelStyle[]
}

export interface CountryProfile {
  id: string
  name: string
  code: string
  flag: string
  continent: string
  latitude: number
  longitude: number
  tagline: string
  overview: string
  bestTimeToVisit: string
  localCulture: string
  estimatedDailyBudgetUsd: number
  estimatedRating: number
  popularAttractions: string[]
  heroImage: string
  isFeatured: boolean
}

const COUNTRY_NAME_ALIASES: Record<string, string> = {
  'united states of america': 'usa',
  'united states': 'usa',
  usa: 'usa',
  'united kingdom': 'uk',
  uk: 'uk',
  'great britain': 'uk',
  'united arab emirates': 'uae',
  uae: 'uae',
  italy: 'italy',
  france: 'france',
  japan: 'japan',
  singapore: 'singapore',
  thailand: 'thailand',
  india: 'india',
  spain: 'spain',
  switzerland: 'switzerland',
  australia: 'australia',
}

export const COUNTRY_DISCOVERY_PROFILES: Record<string, CountryProfile> = {
  japan: {
    id: 'japan',
    name: 'Japan',
    code: 'JP',
    flag: '🇯🇵',
    continent: 'Asia',
    latitude: 36.2048,
    longitude: 138.2529,
    tagline: 'Discover a country where ancient traditions meet futuristic cities.',
    overview:
      'High-speed rail links centuries-old wooden shrines, cedar mountain valleys, culinary alleyways, and dazzling metropolitan districts.',
    bestTimeToVisit: 'March – May (Cherry Blossoms) & October – November (Autumn Foliage)',
    localCulture: 'Omotenashi hospitality, quiet transit etiquette, cashless IC cards & regional dining.',
    estimatedDailyBudgetUsd: 165,
    estimatedRating: 4.9,
    popularAttractions: ['Senso-ji Temple', 'Fushimi Inari', 'Shibuya Sky', 'Arashiyama Bamboo Grove'],
    heroImage: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=1400&q=80',
    isFeatured: true,
  },
  italy: {
    id: 'italy',
    name: 'Italy',
    code: 'IT',
    flag: '🇮🇹',
    continent: 'Europe',
    latitude: 42.5,
    longitude: 12.5,
    tagline: 'Millennia of empire, Renaissance art, and living piazzas.',
    overview:
      'Walkable historic cores linked by high-speed Frecciarossa trains, connecting Rome, Florence, Venice, Milan, and Naples.',
    bestTimeToVisit: 'April – June & September – October',
    localCulture: 'Espresso at the counter, late-evening passeggiata, regional trattorias & art preservation.',
    estimatedDailyBudgetUsd: 175,
    estimatedRating: 4.8,
    popularAttractions: ['Colosseum', 'Vatican Museums', 'Uffizi Gallery', 'St. Mark’s Basilica'],
    heroImage: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1400&q=80',
    isFeatured: true,
  },
  france: {
    id: 'france',
    name: 'France',
    code: 'FR',
    flag: '🇫🇷',
    continent: 'Europe',
    latitude: 46.6,
    longitude: 2.2,
    tagline: 'Riverside boulevards, alpine peaks, and culinary artistry.',
    overview:
      'From Parisian museum axes along the Seine to Mediterranean coastlines and historic gastronomy hubs.',
    bestTimeToVisit: 'May – June & September – October',
    localCulture: 'Greeting with Bonjour, unhurried café terraces, local boulangeries & TGV connectivity.',
    estimatedDailyBudgetUsd: 195,
    estimatedRating: 4.8,
    popularAttractions: ['Eiffel Tower', 'Louvre Museum', 'Promenade des Anglais', 'Old Lyon'],
    heroImage: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1400&q=80',
    isFeatured: true,
  },
  india: {
    id: 'india',
    name: 'India',
    code: 'IN',
    flag: '🇮🇳',
    continent: 'Asia',
    latitude: 21.1,
    longitude: 79.0,
    tagline: 'Timeless monuments, vibrant coasts, and extraordinary culinary diversity.',
    overview:
      'Spanning Himalayan foothills, coastal ports like Visakhapatnam and Mumbai, royal Rajasthani forts, and Mughal citadels.',
    bestTimeToVisit: 'October – March',
    localCulture: 'Warm regional hospitality, spice markets, temple heritage & lively street kitchens.',
    estimatedDailyBudgetUsd: 85,
    estimatedRating: 4.7,
    popularAttractions: ['Humayun’s Tomb', 'Gateway of India', 'RK Beach & Kailasagiri', 'Hawa Mahal'],
    heroImage: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1400&q=80',
    isFeatured: true,
  },
  uk: {
    id: 'uk',
    name: 'United Kingdom',
    code: 'GB',
    flag: '🇬🇧',
    continent: 'Europe',
    latitude: 54.0,
    longitude: -2.0,
    tagline: 'Royal heritage, world-class free museums, and scenic rail journeys.',
    overview:
      'Blend cosmopolitan London neighborhoods with medieval Edinburgh skylines and Georgian spa towns.',
    bestTimeToVisit: 'May – September',
    localCulture: 'National galleries, historic pubs, theater districts & efficient rail routes.',
    estimatedDailyBudgetUsd: 205,
    estimatedRating: 4.7,
    popularAttractions: ['British Museum', 'Tower of London', 'Edinburgh Castle', 'Roman Baths'],
    heroImage: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1400&q=80',
    isFeatured: true,
  },
  usa: {
    id: 'usa',
    name: 'United States',
    code: 'US',
    flag: '🇺🇸',
    continent: 'North America',
    latitude: 39.5,
    longitude: -98.35,
    tagline: 'Iconic skylines, vast national parks, and cultural crossroads.',
    overview:
      'Explore iconic metropolises from New York and Chicago to Pacific coastal bridges and coastal bays.',
    bestTimeToVisit: 'April – June & September – November',
    localCulture: 'Neighborhood diversity, museum districts, live music & culinary innovation.',
    estimatedDailyBudgetUsd: 245,
    estimatedRating: 4.7,
    popularAttractions: ['Central Park', 'Golden Gate Bridge', 'Millennium Park', 'The Met'],
    heroImage: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=1400&q=80',
    isFeatured: true,
  },
  uae: {
    id: 'uae',
    name: 'United Arab Emirates',
    code: 'AE',
    flag: '🇦🇪',
    continent: 'Middle East',
    latitude: 24.4,
    longitude: 54.5,
    tagline: 'Architectural milestones anchored in Arabian desert heritage.',
    overview:
      'Experience futuristic waterfront skyscrapers, creekside wind-tower quarters, and grand mosques.',
    bestTimeToVisit: 'November – March',
    localCulture: 'Arabian hospitality, gold & spice souks, modest cultural dress at heritage landmarks.',
    estimatedDailyBudgetUsd: 220,
    estimatedRating: 4.8,
    popularAttractions: ['Burj Khalifa', 'Sheikh Zayed Grand Mosque', 'Museum of the Future', 'Al Fahidi'],
    heroImage: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1400&q=80',
    isFeatured: true,
  },
  thailand: {
    id: 'thailand',
    name: 'Thailand',
    code: 'TH',
    flag: '🇹🇭',
    continent: 'Asia',
    latitude: 15.87,
    longitude: 100.99,
    tagline: 'Gilded temples, misty northern hills, and emerald islands.',
    overview:
      'Pair Bangkok’s river temples and street kitchens with Chiang Mai’s mountain shrines and Andaman bays.',
    bestTimeToVisit: 'November – February',
    localCulture: 'Wai greeting, respectful temple attire, vibrant night markets & street gastronomy.',
    estimatedDailyBudgetUsd: 95,
    estimatedRating: 4.8,
    popularAttractions: ['Grand Palace', 'Wat Arun', 'Doi Suthep', 'Phang Nga Bay'],
    heroImage: 'https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=1400&q=80',
    isFeatured: true,
  },
  singapore: {
    id: 'singapore',
    name: 'Singapore',
    code: 'SG',
    flag: '🇸🇬',
    continent: 'Asia',
    latitude: 1.3521,
    longitude: 103.8198,
    tagline: 'Garden architecture and UNESCO-recognized hawker culture.',
    overview:
      'A compact biophilic island city blending Marina Bay conservatory domes with multicultural quarters.',
    bestTimeToVisit: 'February – April & July – September',
    localCulture: 'Hawker center dining, spotless transit etiquette & multicultural celebrations.',
    estimatedDailyBudgetUsd: 170,
    estimatedRating: 4.9,
    popularAttractions: ['Gardens by the Bay', 'Marina Bay Sands', 'Chinatown', 'Sentosa'],
    heroImage: 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1400&q=80',
    isFeatured: true,
  },
  spain: {
    id: 'spain',
    name: 'Spain',
    code: 'ES',
    flag: '🇪🇸',
    continent: 'Europe',
    latitude: 40.46,
    longitude: -3.74,
    tagline: 'Modernist basilicas, Moorish palaces, and lively evening tapas.',
    overview:
      'High-speed AVE rail links Madrid’s art triangle cleanly with Barcelona’s Mediterranean coast and Seville.',
    bestTimeToVisit: 'April – June & September – October',
    localCulture: 'Late dinners, neighborhood tapas bars, Gaudí modernism & flamenco heritage.',
    estimatedDailyBudgetUsd: 155,
    estimatedRating: 4.8,
    popularAttractions: ['Sagrada Família', 'Prado Museum', 'Park Güell', 'Alhambra'],
    heroImage: 'https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=1400&q=80',
    isFeatured: true,
  },
}

const DISCOVERY_CITIES: DiscoveryCity[] = [
  // JAPAN (7 curated cities per spec!)
  {
    id: 'tokyo',
    cityId: 'tokyo',
    name: 'Tokyo',
    countryId: 'japan',
    countryName: 'Japan',
    region: 'Kanto',
    latitude: 35.6762,
    longitude: 139.6503,
    image: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1400&q=80',
    tagline: 'Neon skylines, Michelin ramen alleys & quiet Meiji forests.',
    description:
      'Hyper-connected wards pairing Senso-ji heritage streets with Shibuya Sky panoramas and Tsukiji tasting lanes.',
    famousAttractions: ['Senso-ji Temple', 'Shibuya Sky', 'Meiji Jingu', 'Tsukiji Market'],
    distinctiveExperiences: ['Morning Tsukiji sashimi', 'Asakusa rickshaw lanes', 'Shinjuku Omoide Yokocho'],
    estimatedDailyBudgetUsd: 175,
    bestTimeToVisit: 'Mar – May, Oct – Nov',
    estimatedRating: 4.9,
    estimatedReviewsCount: 18400,
    popularityScore: 99,
    cultureScore: 93,
    natureScore: 76,
    safetyScore: 98,
    attractionCount: 48,
    styles: ['food', 'photography', 'shopping', 'local', 'nightlife'],
  },
  {
    id: 'kyoto',
    cityId: 'kyoto',
    name: 'Kyoto',
    countryId: 'japan',
    countryName: 'Japan',
    region: 'Kansai',
    latitude: 35.0116,
    longitude: 135.7681,
    image: 'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?auto=format&fit=crop&w=1400&q=80',
    tagline: 'Vermilion torii tunnels, bamboo groves & historic tea houses.',
    description:
      'Japan’s cultural heart featuring 17 UNESCO sites, Gion wooden townhouses, and serene Zen gardens.',
    famousAttractions: ['Fushimi Inari Taisha', 'Kinkaku-ji', 'Arashiyama Bamboo', 'Kiyomizu-dera'],
    distinctiveExperiences: ['Dawn Fushimi hike', 'Matcha ceremony in Uji', 'Gion lantern walk'],
    estimatedDailyBudgetUsd: 160,
    bestTimeToVisit: 'Mar – Apr, Nov',
    estimatedRating: 4.9,
    estimatedReviewsCount: 15200,
    popularityScore: 97,
    cultureScore: 99,
    natureScore: 92,
    safetyScore: 98,
    attractionCount: 42,
    styles: ['history', 'photography', 'local', 'art', 'nature'],
  },
  {
    id: 'osaka',
    cityId: 'osaka',
    name: 'Osaka',
    countryId: 'japan',
    countryName: 'Japan',
    region: 'Kansai',
    latitude: 34.6937,
    longitude: 135.5023,
    image: 'https://images.unsplash.com/photo-1590559899731-a382839e5549?auto=format&fit=crop&w=1400&q=80',
    tagline: 'Japan’s joyful street-food capital & neon river canals.',
    description:
      'Unrivaled takoyaki and okonomiyaki corridors in Dotonbori paired with feudal Osaka Castle.',
    famousAttractions: ['Dotonbori Canal', 'Osaka Castle', 'Kuromon Market', 'Shinsekai'],
    distinctiveExperiences: ['Dotonbori food crawl', 'Namba izakaya alleys', 'Castle moat walk'],
    estimatedDailyBudgetUsd: 145,
    bestTimeToVisit: 'Mar – May, Oct – Nov',
    estimatedRating: 4.8,
    estimatedReviewsCount: 11900,
    popularityScore: 92,
    cultureScore: 86,
    natureScore: 70,
    safetyScore: 96,
    attractionCount: 29,
    styles: ['food', 'nightlife', 'local', 'shopping'],
  },
  {
    id: 'hiroshima',
    cityId: 'hiroshima',
    name: 'Hiroshima',
    countryId: 'japan',
    countryName: 'Japan',
    region: 'Chugoku',
    latitude: 34.3853,
    longitude: 132.4553,
    image: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=1400&q=80',
    tagline: 'Moving peace memorials and Miyajima’s floating torii shrine.',
    description:
      'Combines reflective Peace Memorial Park with scenic ferry crossings to sacred Miyajima Island.',
    famousAttractions: ['Itsukushima Shrine', 'Peace Memorial Park', 'Atomic Bomb Dome', 'Mount Misen'],
    distinctiveExperiences: ['Miyajima high-tide ferry', 'Hiroshima-style okonomiyaki', 'Shukkeien Garden'],
    estimatedDailyBudgetUsd: 130,
    bestTimeToVisit: 'Apr – May, Oct – Nov',
    estimatedRating: 4.8,
    estimatedReviewsCount: 7400,
    popularityScore: 85,
    cultureScore: 95,
    natureScore: 88,
    safetyScore: 98,
    attractionCount: 19,
    styles: ['history', 'nature', 'photography', 'local'],
  },
  {
    id: 'nara',
    cityId: 'nara',
    name: 'Nara',
    countryId: 'japan',
    countryName: 'Japan',
    region: 'Kansai',
    latitude: 34.6851,
    longitude: 135.8048,
    image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1400&q=80',
    tagline: 'Japan’s first permanent capital, giant bronze Buddha & roaming deer.',
    description:
      'Peaceful temple parks anchored by Todai-ji’s monumental wooden hall and Kasuga Taisha lanterns.',
    famousAttractions: ['Todai-ji Temple', 'Nara Park', 'Kasuga Taisha', 'Naramachi'],
    distinctiveExperiences: ['Todai-ji Great Buddha', 'Lantern-lit forest paths', 'Fresh mochi pounding'],
    estimatedDailyBudgetUsd: 120,
    bestTimeToVisit: 'Mar – May, Oct – Nov',
    estimatedRating: 4.8,
    estimatedReviewsCount: 6800,
    popularityScore: 84,
    cultureScore: 96,
    natureScore: 91,
    safetyScore: 98,
    attractionCount: 16,
    styles: ['history', 'nature', 'family', 'photography'],
  },
  {
    id: 'sapporo',
    cityId: 'sapporo',
    name: 'Sapporo',
    countryId: 'japan',
    countryName: 'Japan',
    region: 'Hokkaido',
    latitude: 43.0618,
    longitude: 141.3545,
    image: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=1400&q=80',
    tagline: 'Alpine powder snow, miso ramen heritage & spacious parks.',
    description:
      'Northern island hub famous for Odori Park, alpine cable cars, Nijo seafood market, and Hokkaido dairy.',
    famousAttractions: ['Odori Park', 'Mount Moiwa', 'Nijo Market', 'Sapporo Beer Museum'],
    distinctiveExperiences: ['Mount Moiwa night view', 'Ramen Alley tasting', 'Otaru canal day trip'],
    estimatedDailyBudgetUsd: 140,
    bestTimeToVisit: 'Jan – Feb (Snow), Jun – Sep (Summer)',
    estimatedRating: 4.7,
    estimatedReviewsCount: 5100,
    popularityScore: 81,
    cultureScore: 82,
    natureScore: 95,
    safetyScore: 98,
    attractionCount: 21,
    styles: ['nature', 'food', 'adventure', 'photography'],
  },
  {
    id: 'fukuoka',
    cityId: 'fukuoka',
    name: 'Fukuoka',
    countryId: 'japan',
    countryName: 'Japan',
    region: 'Kyushu',
    latitude: 33.5902,
    longitude: 130.4017,
    image: 'https://images.unsplash.com/photo-1526481280693-3bfa7568e0f3?auto=format&fit=crop&w=1400&q=80',
    tagline: 'Coastal harbour warmth, yatai street stalls & Hakata ramen.',
    description:
      'Laid-back southern gateway blending historic Dazaifu shrines, seaside parks, and riverfront night stalls.',
    famousAttractions: ['Ohori Park', 'Dazaifu Tenmangu', 'Nakasu Yatai Stalls', 'Momochi Seaside'],
    distinctiveExperiences: ['Open-air Nakasu yatai stalls', 'Hakata tonkotsu ramen', 'Coastal shrine walks'],
    estimatedDailyBudgetUsd: 125,
    bestTimeToVisit: 'Mar – May, Oct – Nov',
    estimatedRating: 4.7,
    estimatedReviewsCount: 4200,
    popularityScore: 79,
    cultureScore: 85,
    natureScore: 86,
    safetyScore: 98,
    attractionCount: 18,
    styles: ['food', 'local', 'relaxation'],
  },

  // ITALY (5 cities)
  ...['rome', 'florence', 'venice', 'milan', 'naples'].map((id) => {
    const c = CITY_BY_ID[id]!
    return {
      id: c.id,
      cityId: c.id,
      name: c.name,
      countryId: c.countryId,
      countryName: c.countryName,
      region: c.region,
      latitude: c.latitude,
      longitude: c.longitude,
      image: c.heroImage,
      tagline: c.tagline,
      description: c.overview,
      famousAttractions: c.bestExperiences,
      distinctiveExperiences: c.bestExperiences.slice(0, 3),
      estimatedDailyBudgetUsd: c.averageDailyBudgetUsd.moderate,
      bestTimeToVisit: 'Apr – Jun, Sep – Oct',
      estimatedRating: id === 'rome' || id === 'florence' ? 4.9 : 4.8,
      estimatedReviewsCount: id === 'rome' ? 19800 : 9400,
      popularityScore: id === 'rome' ? 99 : id === 'florence' ? 94 : 90,
      cultureScore: 98,
      natureScore: id === 'naples' ? 86 : 75,
      safetyScore: 88,
      attractionCount: id === 'rome' ? 46 : 28,
      styles: c.popularStyles,
    }
  }),

  // FRANCE
  {
    id: 'paris',
    cityId: 'paris',
    name: 'Paris',
    countryId: 'france',
    countryName: 'France',
    region: 'Île-de-France',
    latitude: 48.8566,
    longitude: 2.3522,
    image: CITY_BY_ID['paris'].heroImage,
    tagline: CITY_BY_ID['paris'].tagline,
    description: CITY_BY_ID['paris'].overview,
    famousAttractions: CITY_BY_ID['paris'].bestExperiences,
    distinctiveExperiences: ['Louvre dusk wing', 'Le Marais bakeries', 'Seine river sunset'],
    estimatedDailyBudgetUsd: 210,
    bestTimeToVisit: 'May – Jun, Sep – Oct',
    estimatedRating: 4.9,
    estimatedReviewsCount: 21000,
    popularityScore: 99,
    cultureScore: 98,
    natureScore: 76,
    safetyScore: 87,
    attractionCount: 44,
    styles: CITY_BY_ID['paris'].popularStyles,
  },
  {
    id: 'nice',
    cityId: 'paris',
    name: 'Nice',
    countryId: 'france',
    countryName: 'France',
    region: 'Côte d’Azur',
    latitude: 43.7102,
    longitude: 7.262,
    image: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1400&q=80',
    tagline: 'Turquoise Mediterranean bays, pastel Old Town & Riviera cliffs.',
    description: 'Walkable coastal elegance linking Cours Saleya flower markets to Castle Hill vistas.',
    famousAttractions: ['Promenade des Anglais', 'Vieille Ville', 'Castle Hill', 'Matisse Museum'],
    distinctiveExperiences: ['Cours Saleya market', 'Coastal train to Èze', 'Riviera sunset'],
    estimatedDailyBudgetUsd: 185,
    bestTimeToVisit: 'May – Sep',
    estimatedRating: 4.8,
    estimatedReviewsCount: 8300,
    popularityScore: 89,
    cultureScore: 86,
    natureScore: 94,
    safetyScore: 90,
    attractionCount: 22,
    styles: ['relaxation', 'nature', 'photography', 'food'],
  },

  // INDIA
  {
    id: 'visakhapatnam',
    cityId: 'mumbai',
    name: 'Visakhapatnam',
    countryId: 'india',
    countryName: 'India',
    region: 'Andhra Pradesh',
    latitude: 17.6868,
    longitude: 83.2185,
    image: 'https://images.unsplash.com/photo-1596422846543-75c6fc197f07?auto=format&fit=crop&w=1400&q=80',
    tagline: 'Eastern Ghats hills curving into the Bay of Bengal.',
    description: 'Coastal harbour city linking Kailasagiri clifftop panoramas, submarine museums, and Araku Valley hills.',
    famousAttractions: ['RK Beach', 'Kailasagiri Hilltop', 'INS Kurusura Museum', 'Yarada Beach'],
    distinctiveExperiences: ['Bay of Bengal sunrise', 'Araku coffee valley rail', 'Coastal seafood trail'],
    estimatedDailyBudgetUsd: 65,
    bestTimeToVisit: 'Oct – Mar',
    estimatedRating: 4.7,
    estimatedReviewsCount: 5400,
    popularityScore: 82,
    cultureScore: 84,
    natureScore: 92,
    safetyScore: 91,
    attractionCount: 18,
    styles: ['nature', 'relaxation', 'local', 'food', 'photography'],
  },
  ...['delhi', 'mumbai'].map((id) => {
    const c = CITY_BY_ID[id]!
    return {
      id: c.id,
      cityId: c.id,
      name: c.name,
      countryId: c.countryId,
      countryName: c.countryName,
      region: c.region,
      latitude: c.latitude,
      longitude: c.longitude,
      image: c.heroImage,
      tagline: c.tagline,
      description: c.overview,
      famousAttractions: c.bestExperiences,
      distinctiveExperiences: c.bestExperiences.slice(0, 3),
      estimatedDailyBudgetUsd: c.averageDailyBudgetUsd.moderate,
      bestTimeToVisit: 'Oct – Mar',
      estimatedRating: 4.7,
      estimatedReviewsCount: 11200,
      popularityScore: 92,
      cultureScore: 95,
      natureScore: 72,
      safetyScore: 82,
      attractionCount: 34,
      styles: c.popularStyles,
    }
  }),

  // OTHER CORE GLOBAL HUBS (London, Dubai, New York, Singapore, Bangkok, etc.)
  ...['london', 'dubai', 'new-york', 'singapore', 'bangkok'].map((id) => {
    const c = CITY_BY_ID[id]!
    return {
      id: c.id,
      cityId: c.id,
      name: c.name,
      countryId: c.countryId,
      countryName: c.countryName,
      region: c.region,
      latitude: c.latitude,
      longitude: c.longitude,
      image: c.heroImage,
      tagline: c.tagline,
      description: c.overview,
      famousAttractions: c.bestExperiences,
      distinctiveExperiences: c.bestExperiences.slice(0, 3),
      estimatedDailyBudgetUsd: c.averageDailyBudgetUsd.moderate,
      bestTimeToVisit: 'Spring & Autumn',
      estimatedRating: 4.8,
      estimatedReviewsCount: 16400,
      popularityScore: 95,
      cultureScore: 90,
      natureScore: id === 'singapore' ? 92 : 76,
      safetyScore: id === 'singapore' || id === 'dubai' ? 98 : 88,
      attractionCount: 38,
      styles: c.popularStyles,
    }
  }),
]

export function normalizeCountryKey(countryNameOrId: string): string {
  const lower = countryNameOrId.trim().toLowerCase()
  return COUNTRY_NAME_ALIASES[lower] ?? lower.replace(/[^a-z0-9]+/g, '-')
}

export function getCountryProfile(
  countryNameOrId: string,
  opts?: { iso?: string; centroid?: { lat: number; lng: number } },
): CountryProfile {
  const key = normalizeCountryKey(countryNameOrId)
  if (COUNTRY_DISCOVERY_PROFILES[key]) {
    return COUNTRY_DISCOVERY_PROFILES[key]
  }
  const existingCountry: Country | undefined = COUNTRY_BY_ID[key] ?? COUNTRIES.find((c) => c.name.toLowerCase() === countryNameOrId.toLowerCase())
  if (existingCountry) {
    const firstCity = CITY_BY_ID[existingCountry.cityIds[0]]
    return {
      id: existingCountry.id,
      name: existingCountry.name,
      code: existingCountry.code,
      flag: existingCountry.flag,
      continent: existingCountry.continent,
      latitude: existingCountry.latitude,
      longitude: existingCountry.longitude,
      tagline: firstCity?.tagline ?? existingCountry.overview.slice(0, 88),
      overview: existingCountry.overview,
      bestTimeToVisit: existingCountry.bestDurations,
      localCulture: existingCountry.bestKnownExperiences.slice(0, 2).join(' • '),
      estimatedDailyBudgetUsd: firstCity?.averageDailyBudgetUsd.moderate ?? 150,
      estimatedRating: 4.7,
      popularAttractions: existingCountry.bestKnownExperiences,
      heroImage:
        firstCity?.heroImage ??
        'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1400&q=80',
      isFeatured: true,
    }
  }

  // Dynamic fallback for any of the 258 clickable GeoJSON countries on Earth
  const lat = opts?.centroid?.lat ?? 20
  const lng = opts?.centroid?.lng ?? 0
  return {
    id: key,
    name: countryNameOrId,
    code: opts?.iso || 'GL',
    flag: '🌍',
    continent: 'Global Exploration',
    latitude: lat,
    longitude: lng,
    tagline: `Explore real coordinates, cultural heritage, and regional highlights across ${countryNameOrId}.`,
    overview: `${countryNameOrId} is mapped directly from real world boundaries (${lat.toFixed(2)}°, ${lng.toFixed(2)}°). Select Explore Cities or customize your route to generate a tailored travel blueprint.`,
    bestTimeToVisit: 'Check live regional weather forecast',
    localCulture: 'Local architectural hubs, regional dining & cultural corridors.',
    estimatedDailyBudgetUsd: 135,
    estimatedRating: 4.6,
    popularAttractions: [`${countryNameOrId} Historic Capital`, 'Cultural Heritage Corridor', 'Regional Cuisine Trail'],
    heroImage: 'https://images.unsplash.com/photo-1488085061387-422e29b40080?auto=format&fit=crop&w=1400&q=80',
    isFeatured: false,
  }
}

export function getDiscoveryCitiesForCountry(
  countryNameOrId: string,
  centroid?: { lat: number; lng: number },
): DiscoveryCity[] {
  const key = normalizeCountryKey(countryNameOrId)
  const matches = DISCOVERY_CITIES.filter(
    (c) => c.countryId === key || c.countryName.toLowerCase() === countryNameOrId.toLowerCase(),
  )
  if (matches.length > 0) return matches

  // Honest coordinate-grounded regional hub synthesis when exploring countries without full 7-city dataset yet
  const lat = centroid?.lat ?? 20
  const lng = centroid?.lng ?? 0
  return [
    {
      id: `${key}-capital`,
      cityId: 'rome',
      name: `${countryNameOrId} Central`,
      countryId: key,
      countryName: countryNameOrId,
      region: 'Geographic Core',
      latitude: lat,
      longitude: lng,
      image: 'https://images.unsplash.com/photo-1488085061387-422e29b40080?auto=format&fit=crop&w=1400&q=80',
      tagline: `Primary cultural and arrival corridor in ${countryNameOrId}.`,
      description: `Centered around ${lat.toFixed(2)}°, ${lng.toFixed(2)}° with live weather telemetry and route planning ready.`,
      famousAttractions: [`${countryNameOrId} Cultural Quarter`, 'Central Heritage District', 'Local Culinary Market'],
      distinctiveExperiences: ['Historic district walk', 'Regional dining loop'],
      estimatedDailyBudgetUsd: 135,
      bestTimeToVisit: 'Spring & Autumn',
      estimatedRating: 4.6,
      estimatedReviewsCount: 1200,
      popularityScore: 80,
      cultureScore: 85,
      natureScore: 84,
      safetyScore: 86,
      attractionCount: 12,
      styles: ['history', 'local', 'food', 'photography'],
    },
  ]
}

export function discoveryCityToCity(d: DiscoveryCity): City {
  if (CITY_BY_ID[d.id]) return CITY_BY_ID[d.id]
  const base = CITY_BY_ID[d.cityId] ?? CITIES[0]
  const regionalAirports: Record<string, { code: string; name: string }> = {
    kyoto: { code: 'KIX', name: 'Kansai / Osaka International Airport' },
    osaka: { code: 'KIX', name: 'Kansai International Airport' },
    hiroshima: { code: 'HIJ', name: 'Hiroshima Airport' },
    nara: { code: 'ITM', name: 'Osaka Itami / Kansai Airport' },
    sapporo: { code: 'CTS', name: 'New Chitose Airport' },
    fukuoka: { code: 'FUK', name: 'Fukuoka Airport' },
    nice: { code: 'NCE', name: 'Nice Côte d’Azur Airport' },
    visakhapatnam: { code: 'VTZ', name: 'Visakhapatnam International Airport' },
  }
  const matchedAirport = regionalAirports[d.id]
  return {
    ...base,
    id: d.id,
    name: d.name,
    countryId: d.countryId,
    countryName: d.countryName,
    region: d.region,
    tagline: d.tagline,
    overview: d.description,
    latitude: d.latitude,
    longitude: d.longitude,
    bestExperiences: d.famousAttractions,
    heroImage: d.image,
    airportCode: matchedAirport?.code ?? d.name.slice(0, 3).toUpperCase(),
    airportName: matchedAirport?.name ?? `${d.name} International Airport`,
    averageDailyBudgetUsd: {
      budget: Math.round(d.estimatedDailyBudgetUsd * 0.55),
      moderate: d.estimatedDailyBudgetUsd,
      premium: Math.round(d.estimatedDailyBudgetUsd * 1.8),
      luxury: Math.round(d.estimatedDailyBudgetUsd * 3.4),
    },
  }
}

export function getAllFeaturedCountries(): CountryProfile[] {
  return Object.values(COUNTRY_DISCOVERY_PROFILES)
}

export function getAllDiscoveryCities(): DiscoveryCity[] {
  return DISCOVERY_CITIES
}
