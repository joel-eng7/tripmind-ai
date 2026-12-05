export interface EditorialAsset {
  id: string
  url: string
  alt: string
  location: string
  attribution: string
  license: 'Unsplash License'
}

export const ASSET_LIBRARY: Record<string, EditorialAsset> = {
  amalfiHero: {
    id: 'amalfi-hero',
    url: 'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1920&q=85',
    alt: 'Colorful coastal cliffside architecture overlooking turquoise Mediterranean sea in Italy',
    location: 'Italian Coastline, Italy',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  romeColosseum: {
    id: 'rome-colosseum',
    url: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1400&q=80',
    alt: 'The Colosseum in Rome bathed in natural daylight',
    location: 'Rome, Italy',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  romeForum: {
    id: 'rome-forum',
    url: 'https://images.unsplash.com/photo-1529260830199-42c24126f198?auto=format&fit=crop&w=1200&q=80',
    alt: 'Ancient stone columns and ruins of the Roman Forum',
    location: 'Rome, Italy',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  romePantheon: {
    id: 'rome-pantheon',
    url: 'https://images.unsplash.com/photo-1555992828-ca4dbe41d294?auto=format&fit=crop&w=1200&q=80',
    alt: 'The Pantheon facade and Piazza della Rotonda in Rome',
    location: 'Rome, Italy',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  romeTrastevere: {
    id: 'rome-trastevere',
    url: 'https://images.unsplash.com/photo-1534445867742-43195f401b6c?auto=format&fit=crop&w=1200&q=80',
    alt: 'Warm cobblestone street in historic Italy',
    location: 'Trastevere, Rome',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  parisEiffel: {
    id: 'paris-eiffel',
    url: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1400&q=80',
    alt: 'Eiffel Tower rising above Parisian avenues',
    location: 'Paris, France',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  parisLouvre: {
    id: 'paris-louvre',
    url: 'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=1200&q=80',
    alt: 'Historic Paris architecture along the Seine',
    location: 'Paris, France',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  tokyoShibuya: {
    id: 'tokyo-shibuya',
    url: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=1400&q=80',
    alt: 'Shibuya street crossing and city avenues in Tokyo',
    location: 'Tokyo, Japan',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  tokyoSensoji: {
    id: 'tokyo-sensoji',
    url: 'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?auto=format&fit=crop&w=1200&q=80',
    alt: 'Traditional Japanese pagoda and temple courtyard',
    location: 'Asakusa, Tokyo',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  dubaiSkyline: {
    id: 'dubai-skyline',
    url: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1400&q=80',
    alt: 'Dubai downtown skyline and Burj Khalifa in daylight',
    location: 'Dubai, U.A.E',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  londonLandmarks: {
    id: 'london-landmarks',
    url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1400&q=80',
    alt: 'London Bridge and River Thames cityscape',
    location: 'London, United Kingdom',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  newYorkSkyline: {
    id: 'nyc-skyline',
    url: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=1400&q=80',
    alt: 'New York City avenues and midtown architecture',
    location: 'New York, United States',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  singaporeSkyline: {
    id: 'singapore-skyline',
    url: 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1400&q=80',
    alt: 'Singapore Marina Bay waterfront and gardens',
    location: 'Singapore',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
  bangkokTemples: {
    id: 'bangkok-temples',
    url: 'https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=1400&q=80',
    alt: 'Bangkok riverside spires and Chao Phraya skyline',
    location: 'Bangkok, Thailand',
    attribution: 'Unsplash Curated Travel Photography',
    license: 'Unsplash License',
  },
}
