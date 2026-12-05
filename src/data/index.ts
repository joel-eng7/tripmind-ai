import type { DestinationDataset } from '../types/trip'
import { ROME_DATASET } from './romeDataset'
import { PARIS_DATASET, LONDON_DATASET, NEW_YORK_DATASET } from './europeAndAmericasDatasets'
import {
  TOKYO_DATASET,
  DUBAI_DATASET,
  SINGAPORE_DATASET,
  BANGKOK_DATASET,
  DELHI_DATASET,
  MUMBAI_DATASET,
} from './asiaAndMiddleEastDatasets'
import {
  FLORENCE_DATASET,
  MILAN_DATASET,
  VENICE_DATASET,
  NAPLES_DATASET,
} from './italianRegionalDatasets'

import {
  discoveryCityToCity,
  getAllDiscoveryCities,
} from './worldCatalog'
import { buildDynamicCityDataset } from './dynamicDataset'

export const DESTINATION_DATASETS: Record<string, DestinationDataset> = {
  rome: ROME_DATASET,
  paris: PARIS_DATASET,
  tokyo: TOKYO_DATASET,
  dubai: DUBAI_DATASET,
  london: LONDON_DATASET,
  'new-york': NEW_YORK_DATASET,
  singapore: SINGAPORE_DATASET,
  bangkok: BANGKOK_DATASET,
  delhi: DELHI_DATASET,
  mumbai: MUMBAI_DATASET,
  florence: FLORENCE_DATASET,
  milan: MILAN_DATASET,
  venice: VENICE_DATASET,
  naples: NAPLES_DATASET,
}

export function getDestinationDataset(cityId: string): DestinationDataset {
  if (DESTINATION_DATASETS[cityId]) {
    return DESTINATION_DATASETS[cityId]
  }
  const match = getAllDiscoveryCities().find((d) => d.id === cityId)
  if (match) {
    return buildDynamicCityDataset(match, discoveryCityToCity(match))
  }
  return ROME_DATASET
}
