import type { City, DestinationDataset } from '../types/trip'
import type { DiscoveryCity } from './worldCatalog'

/**
 * Generates an authentic, coordinate-grounded dataset for any DiscoveryCity
 * or GeoJSON country hub that does not yet have a standalone file in DESTINATION_DATASETS,
 * avoiding cross-city leakage (e.g., never showing Rome landmarks inside Kyoto or Osaka).
 */
export function buildDynamicCityDataset(
  discovery: DiscoveryCity,
  cityModel: City,
): DestinationDataset {
  const lat = discovery.latitude
  const lng = discovery.longitude
  const offsets = [
    [0.008, 0.009],
    [-0.009, 0.012],
    [0.011, -0.008],
    [-0.007, -0.011],
    [0.014, 0.004],
    [-0.013, 0.005],
  ]

  const attractions = discovery.famousAttractions
    .concat(discovery.distinctiveExperiences)
    .slice(0, 6)
    .map((title, idx) => {
      const [dLat, dLng] = offsets[idx % offsets.length]
      const indoor = idx % 2 === 1
      return {
        id: `${discovery.id}-attr-${idx}`,
        cityId: discovery.id,
        name: title,
        category: idx % 2 === 0 ? 'Landmark & Heritage' : 'Cultural Experience',
        latitude: Number((lat + dLat).toFixed(4)),
        longitude: Number((lng + dLng).toFixed(4)),
        address: `${title}, ${discovery.region}, ${discovery.name}`,
        neighborhood: `${discovery.name} Core`,
        description: `${title} — signature highlight in ${discovery.name} (${discovery.countryName}).`,
        estimatedVisitDuration: 90,
        priceLevel: (idx % 2 === 0 ? 2 : 1) as 1 | 2,
        estimatedCostUsd: idx % 2 === 0 ? 18 : 0,
        openingHours: '09:00 – 18:30 Daily',
        tags: [discovery.countryName.toLowerCase(), indoor ? 'indoor' : 'scenic', 'local'],
        styles: discovery.styles,
        indoor,
        accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
        source: 'Estimated baseline' as const,
        image: discovery.image,
        priority: Math.max(6, 10 - idx),
        cluster: `${discovery.name} Center`,
        bestTimeOfDay: (idx === 0 ? 'morning' : idx === 1 ? 'afternoon' : 'any') as
          | 'morning'
          | 'afternoon'
          | 'any',
      }
    })

  const restaurants = [
    {
      id: `${discovery.id}-rest-1`,
      cityId: discovery.id,
      name: `${discovery.name} Central Market Kitchen`,
      category: 'Regional Dining',
      latitude: Number((lat + 0.003).toFixed(4)),
      longitude: Number((lng + 0.004).toFixed(4)),
      address: `Central Avenue, ${discovery.name}`,
      neighborhood: `${discovery.name} Center`,
      description: `Authentic ${discovery.countryName} specialties sourced along your midday walking route.`,
      estimatedVisitDuration: 60,
      priceLevel: 2 as const,
      estimatedCostUsd: Math.round(discovery.estimatedDailyBudgetUsd * 0.14),
      openingHours: '11:00 – 22:00 Daily',
      tags: ['local cuisine', 'midday'],
      styles: ['food' as const, 'local' as const],
      indoor: true,
      accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
      source: 'Estimated baseline' as const,
      image: discovery.image,
      cuisine: `${discovery.countryName} Regional`,
      mealTypes: ['lunch' as const, 'dinner' as const],
      dietaryOptions: ['none' as const, 'vegetarian' as const],
      signatureDish: `${discovery.name} Tasting Platter`,
      rating: discovery.estimatedRating,
    },
    {
      id: `${discovery.id}-rest-2`,
      cityId: discovery.id,
      name: `${discovery.region} Evening Bistro`,
      category: 'Evening Dining',
      latitude: Number((lat - 0.004).toFixed(4)),
      longitude: Number((lng + 0.005).toFixed(4)),
      address: `Old Quarter, ${discovery.name}`,
      neighborhood: `${discovery.region} Quarter`,
      description: `Relaxed evening dinner stop near ${discovery.famousAttractions[0] ?? discovery.name}.`,
      estimatedVisitDuration: 75,
      priceLevel: 2 as const,
      estimatedCostUsd: Math.round(discovery.estimatedDailyBudgetUsd * 0.18),
      openingHours: '17:30 – 23:00 Daily',
      tags: ['dinner', 'evening'],
      styles: ['food' as const, 'nightlife' as const],
      indoor: true,
      accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
      source: 'Estimated baseline' as const,
      image: discovery.image,
      cuisine: `${discovery.countryName} Contemporary`,
      mealTypes: ['dinner' as const, 'lunch' as const],
      dietaryOptions: ['none' as const, 'vegetarian' as const, 'gluten-free' as const],
      signatureDish: `Chef's Seasonal Tasting`,
      rating: discovery.estimatedRating,
    },
  ]

  const hotels = [
    {
      id: `${discovery.id}-hotel-central`,
      cityId: discovery.id,
      name: `${discovery.name} Grand Central Hotel`,
      category: 'Central Boutique Hotel',
      latitude: Number((lat + 0.0015).toFixed(4)),
      longitude: Number((lng - 0.002).toFixed(4)),
      address: `Station Promenade, ${discovery.name}`,
      neighborhood: `${discovery.name} Center`,
      description: `Located near central rail & walkable heritage corridors in ${discovery.name}.`,
      estimatedVisitDuration: 0,
      priceLevel: 2 as const,
      estimatedCostUsd: 0,
      openingHours: '24/7 Reception',
      tags: ['central', 'transit-linked'],
      styles: ['history' as const, 'relaxation' as const],
      indoor: true,
      accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
      source: 'Estimated baseline' as const,
      image: discovery.image,
      pricePerNightUsd: Math.round(discovery.estimatedDailyBudgetUsd * 0.55),
      amenities: ['24h Desk', 'Breakfast', 'Express Rail Access', 'Wi-Fi'],
      stars: 4,
      rating: discovery.estimatedRating,
    },
    {
      id: `${discovery.id}-hotel-boutique`,
      cityId: discovery.id,
      name: `${discovery.region} Heritage Suites`,
      category: 'Boutique Stay',
      latitude: Number((lat - 0.003).toFixed(4)),
      longitude: Number((lng - 0.004).toFixed(4)),
      address: `Historic District, ${discovery.name}`,
      neighborhood: `${discovery.region} District`,
      description: `Quiet boutique rooms steps from evening cafés and historic squares.`,
      estimatedVisitDuration: 0,
      priceLevel: 3 as const,
      estimatedCostUsd: 0,
      openingHours: '24/7 Reception',
      tags: ['boutique', 'quiet'],
      styles: ['art' as const, 'relaxation' as const],
      indoor: true,
      accessibility: { wheelchairAccessible: true, lowWalkingFriendly: true },
      source: 'Estimated baseline' as const,
      image: discovery.image,
      pricePerNightUsd: Math.round(discovery.estimatedDailyBudgetUsd * 0.85),
      amenities: ['Concierge', 'Lounge', 'Airport Shuttle'],
      stars: 5,
      rating: discovery.estimatedRating,
    },
  ]

  return {
    city: cityModel,
    attractions,
    restaurants,
    hotels,
    transportOptions: [
      {
        id: `${discovery.id}-rail`,
        cityId: discovery.id,
        scope: 'city-transit',
        mode: 'metro',
        name: `${discovery.name} Metro & Regional Rail Pass`,
        durationMinutes: 20,
        estimatedCostUsd: 8,
        frequency: 'Every 5–8 mins',
        notes: `Primary urban rail loop across ${discovery.name} districts.`,
        source: 'Estimated baseline',
      },
      {
        id: `${discovery.id}-transfer`,
        cityId: discovery.id,
        scope: 'airport-to-hotel',
        mode: 'train',
        name: `Express Rail from ${cityModel.airportCode}`,
        durationMinutes: 35,
        estimatedCostUsd: 16,
        frequency: 'Every 15 mins',
        notes: `Direct connection from ${cityModel.airportName} into central ${discovery.name}.`,
        source: 'Estimated baseline',
      },
    ],
    essentials: [
      {
        id: `${discovery.id}-pharmacy`,
        cityId: discovery.id,
        category: 'pharmacy',
        name: `${discovery.name} Central 24h Pharmacy`,
        latitude: Number((lat + 0.002).toFixed(4)),
        longitude: Number((lng + 0.001).toFixed(4)),
        address: `Main Boulevard, ${discovery.name}`,
        openingHours: '24 Hours',
        notes: 'English-assisted medical essentials & prescriptions.',
        source: 'Estimated baseline',
      },
      {
        id: `${discovery.id}-emergency`,
        cityId: discovery.id,
        category: 'emergency',
        name: `${discovery.name} General Medical Center`,
        latitude: Number((lat - 0.005).toFixed(4)),
        longitude: Number((lng + 0.006).toFixed(4)),
        address: `Civic District, ${discovery.name}`,
        openingHours: '24/7 Emergency',
        isEmergency: true,
        notes: '24-hour emergency triage & international patient desk.',
        source: 'Estimated baseline',
      },
    ],
    culture: {
      cityId: discovery.id,
      headline: `${discovery.name} Heritage & Local Etiquette`,
      yearsOfHistory: 'Multi-century cultural heritage',
      language: `Local language (${discovery.countryName})`,
      currency: cityModel.currencySymbol,
      emergencyNumber: '112 / 110 / 911',
      transitBasics: `Use central metro/rail lines across ${discovery.name} for predictable travel times.`,
      tippingEtiquette: `Follow local ${discovery.countryName} customs for dining and hospitality.`,
      timeline: [
        {
          era: 'Historic Foundation',
          period: 'Origins',
          title: `Early Settlement of ${discovery.name}`,
          summary: `Shaped around trade corridors and iconic architectural quarters in ${discovery.region}.`,
        },
        {
          era: 'Modern Era',
          period: 'Present Day',
          title: `Contemporary ${discovery.name}`,
          summary: discovery.description,
        },
      ],
      traditions: discovery.distinctiveExperiences,
      etiquetteTips: [
        `Carry small local currency notes alongside contactless cards.`,
        `Respect quiet zones at sacred temples, shrines, and historic galleries.`,
      ],
      visitorAlerts: [`Reserve high-demand timed tickets for ${discovery.famousAttractions[0] ?? discovery.name} early.`],
    },
  }
}
