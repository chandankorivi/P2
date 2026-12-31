import type { BuyerRequirementItem } from '../types';

const IMAGE_MAP: Record<string, string> = {
  tomato: '/images/crops/tomatoes.jpg',
  tomatoes: '/images/crops/tomatoes.jpg',
  onion: '/images/crops/onions.jpg',
  onions: '/images/crops/onions.jpg',
  potato: '/images/crops/potatoes.jpg',
  potatoes: '/images/crops/potatoes.jpg',
  rice: '/images/crops/rice.png',
  paddy: '/images/crops/rice.png',
  maize: '/images/crops/maize.jpg',
  corn: '/images/crops/maize.jpg',
  chilli: '/images/crops/chillies.jpg',
  chilly: '/images/crops/chillies.jpg',
  chillies: '/images/crops/chillies.jpg',
  chilies: '/images/crops/chillies.jpg',
  groundnut: '/images/crops/groundnuts.jpg',
  groundnuts: '/images/crops/groundnuts.jpg',
  peanut: '/images/crops/groundnuts.jpg',
  peanuts: '/images/crops/groundnuts.jpg',
  mixed: '/images/crops/mixed-vegetables.jpg',
  'mixed vegetables': '/images/crops/mixed-vegetables.jpg',
};

export const MIXED_VEGETABLES_IMAGE = '/images/crops/mixed-vegetables.jpg';

export function getCropImage(cropName?: string | null): string {
  if (!cropName) return MIXED_VEGETABLES_IMAGE;
  const key = cropName.trim().toLowerCase();
  if (IMAGE_MAP[key]) return IMAGE_MAP[key];
  for (const [alias, src] of Object.entries(IMAGE_MAP)) {
    if (key.includes(alias)) return src;
  }
  return MIXED_VEGETABLES_IMAGE;
}

export function getRequirementImage(
  cropName?: string | null,
  items?: BuyerRequirementItem[] | null
): string {
  if (items && items.length > 1) return MIXED_VEGETABLES_IMAGE;
  if (items && items.length === 1) return getCropImage(items[0].cropName);
  return getCropImage(cropName);
}
