// Illustrative domain helpers: crop normalization, approximate distances,
// transportation cost estimation, rule-based matching, and profile completion.

export const CROP_LIST = [
  'Tomatoes',
  'Onions',
  'Potatoes',
  'Rice',
  'Maize',
  'Chillies',
  'Groundnuts',
];

const CROP_ALIASES = {
  tomato: 'tomatoes',
  tomatoes: 'tomatoes',
  onion: 'onions',
  onions: 'onions',
  potato: 'potatoes',
  potatoes: 'potatoes',
  rice: 'rice',
  paddy: 'rice',
  maize: 'maize',
  corn: 'maize',
  chilli: 'chillies',
  chilly: 'chillies',
  chillies: 'chillies',
  chilies: 'chillies',
  groundnut: 'groundnuts',
  groundnuts: 'groundnuts',
  peanut: 'groundnuts',
  peanuts: 'groundnuts',
};

export function normalizeCrop(name = '') {
  const cleaned = String(name).trim().toLowerCase();
  return CROP_ALIASES[cleaned] || cleaned;
}

export function cropsMatch(a, b) {
  if (!a || !b) return false;
  return normalizeCrop(a) === normalizeCrop(b);
}

const QUALITY_RANK = {
  'grade a': 3,
  premium: 3,
  'export grade': 3,
  'grade b': 2,
  standard: 2,
  good: 2,
  'grade c': 1,
  regular: 1,
  mixed: 1,
};

export function getQualityRank(quality = '') {
  const q = String(quality || '').trim().toLowerCase();
  if (!q || q === 'any' || q === 'any grade') return 0;
  for (const [k, v] of Object.entries(QUALITY_RANK)) {
    if (q.includes(k)) return v;
  }
  return 2; // default standard if custom label provided
}

// Rough illustrative coordinates for major agricultural districts/cities (NOT real-time routing)
const LOCATION_COORDS = {
  // Andhra Pradesh
  visakhapatnam: [17.6868, 83.2185],
  vizag: [17.6868, 83.2185],
  anakapalli: [17.6913, 83.0039],
  vizianagaram: [18.1067, 83.3956],
  srikakulam: [18.2949, 83.8938],
  kakinada: [16.9891, 82.2475],
  rajahmundry: [17.0005, 81.804],
  'east godavari': [17.0005, 81.804],
  'west godavari': [16.7107, 81.0952],
  eluru: [16.7107, 81.0952],
  guntur: [16.3067, 80.4365],
  chittoor: [13.2172, 79.1003],
  madanapalle: [13.5503, 78.5029],
  kurnool: [15.8281, 78.0373],
  vijayawada: [16.5062, 80.648],
  anantapur: [14.6819, 77.6006],
  tirupati: [13.6288, 79.4192],
  nellore: [14.4426, 79.9865],
  ongole: [15.5057, 80.0499],
  kadapa: [14.4673, 78.8242],
  // Telangana
  hyderabad: [17.385, 78.4867],
  warangal: [17.9689, 79.5941],
  nizamabad: [18.6725, 78.0941],
  khammam: [17.2473, 80.1514],
  karimnagar: [18.4386, 79.1288],
  // Karnataka
  kolar: [13.1367, 78.1292],
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  mysuru: [12.2958, 76.6394],
  hassan: [13.0072, 76.0962],
  hubballi: [15.3647, 75.124],
  // Maharashtra
  nashik: [19.9975, 73.7898],
  pune: [18.5204, 73.8567],
  lasalgaon: [20.1419, 74.2367],
  nagpur: [21.1458, 79.0882],
  mumbai: [19.076, 72.8777],
  // Tamil Nadu
  coimbatore: [11.0168, 76.9558],
  madurai: [9.9252, 78.1198],
  chennai: [13.0827, 80.2707],
  salem: [11.6643, 78.146],
  erode: [11.341, 77.7172],
};

// Normalize common spelling/nickname variations for district matching
const DISTRICT_ALIASES = {
  vizag: 'visakhapatnam',
  visakha: 'visakhapatnam',
  visakhapatnam: 'visakhapatnam',
  vishakhapatnam: 'visakhapatnam',
  vizanagaram: 'vizianagaram',
  vizianagarm: 'vizianagaram',
  vijayanagaram: 'vizianagaram',
  vizianagaram: 'vizianagaram',
  srikakulum: 'srikakulam',
  srikakulam: 'srikakulam',
  anakapalle: 'anakapalli',
  anakapalli: 'anakapalli',
  rajahmundry: 'east godavari',
  kakinada: 'east godavari',
  bangalore: 'bengaluru',
  bengaluru: 'bengaluru',
  mysore: 'mysuru',
  bezawada: 'vijayawada',
  ntr: 'vijayawada',
  krishna: 'vijayawada',
  madanapalle: 'chittoor',
  lasalgaon: 'nashik',
};

// Ordered neighboring districts for area-based search prioritization
// Example: Vizag -> Priority 1: Visakhapatnam, Priority 2: Vizianagaram, Srikakulam, Anakapalli, East Godavari
const NEIGHBOR_DISTRICTS = {
  visakhapatnam: ['vizianagaram', 'srikakulam', 'anakapalli', 'east godavari'],
  vizianagaram: ['visakhapatnam', 'srikakulam', 'anakapalli', 'east godavari'],
  srikakulam: ['vizianagaram', 'visakhapatnam', 'anakapalli'],
  anakapalli: ['visakhapatnam', 'vizianagaram', 'east godavari', 'srikakulam'],
  'east godavari': ['anakapalli', 'visakhapatnam', 'west godavari', 'khammam'],
  'west godavari': ['east godavari', 'vijayawada', 'eluru', 'khammam'],
  vijayawada: ['guntur', 'west godavari', 'khammam', 'ongole'],
  guntur: ['vijayawada', 'ongole', 'khammam', 'nellore'],
  chittoor: ['tirupati', 'kolar', 'anantapur', 'nellore', 'kadapa'],
  tirupati: ['chittoor', 'nellore', 'kadapa', 'chennai', 'kolar'],
  kurnool: ['anantapur', 'kadapa', 'hyderabad', 'guntur'],
  anantapur: ['kurnool', 'kadapa', 'chittoor', 'kolar', 'bengaluru'],
  hyderabad: ['warangal', 'nizamabad', 'karimnagar', 'khammam', 'kurnool'],
  warangal: ['karimnagar', 'khammam', 'hyderabad', 'nizamabad'],
  kolar: ['chittoor', 'bengaluru', 'tirupati', 'anantapur'],
  bengaluru: ['kolar', 'mysuru', 'hassan', 'chittoor'],
  nashik: ['pune', 'mumbai', 'nagpur'],
  pune: ['nashik', 'mumbai'],
  erode: ['coimbatore', 'salem', 'madurai'],
  coimbatore: ['erode', 'salem', 'madurai'],
};

// Known agricultural cities/districts for autocomplete & fuzzy autocorrect
export const KNOWN_CITIES = [
  'Visakhapatnam',
  'Vizianagaram',
  'Srikakulam',
  'Anakapalli',
  'Rajahmundry',
  'Kakinada',
  'Eluru',
  'Vijayawada',
  'Guntur',
  'Ongole',
  'Nellore',
  'Tirupati',
  'Chittoor',
  'Madanapalle',
  'Kadapa',
  'Anantapur',
  'Kurnool',
  'Hyderabad',
  'Warangal',
  'Nizamabad',
  'Khammam',
  'Karimnagar',
  'Kolar',
  'Bengaluru',
  'Mysuru',
  'Hassan',
  'Hubballi',
  'Nashik',
  'Lasalgaon',
  'Pune',
  'Nagpur',
  'Mumbai',
  'Coimbatore',
  'Madurai',
  'Chennai',
  'Salem',
  'Erode',
];

function editDistance(a = '', b = '') {
  const s = String(a).toLowerCase();
  const t = String(b).toLowerCase();
  const m = s.length;
  const n = t.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

const CITY_DISPLAY_ALIASES = {
  vizg: 'Visakhapatnam',
  vizag: 'Visakhapatnam',
  visakha: 'Visakhapatnam',
  vishakhapatnam: 'Visakhapatnam',
  visakhapatnam: 'Visakhapatnam',
  vzm: 'Vizianagaram',
  vizanagaram: 'Vizianagaram',
  vizangaram: 'Vizianagaram',
  vizianagarm: 'Vizianagaram',
  vijayanagaram: 'Vizianagaram',
  sklm: 'Srikakulam',
  srikakulum: 'Srikakulam',
  srikaklm: 'Srikakulam',
  anakapalle: 'Anakapalli',
  rajahmundry: 'Rajahmundry',
  rjy: 'Rajahmundry',
  kakinada: 'Kakinada',
  hyd: 'Hyderabad',
  hydrabad: 'Hyderabad',
  bza: 'Vijayawada',
  bezawada: 'Vijayawada',
  vijywada: 'Vijayawada',
  bangalore: 'Bengaluru',
  bnglr: 'Bengaluru',
  blr: 'Bengaluru',
  mysore: 'Mysuru',
  madanapalli: 'Madanapalle',
  tirupathi: 'Tirupati',
  tpt: 'Tirupati',
};

/**
 * Autocorrects misspelled or abbreviated city names (e.g., "vizg" -> "Visakhapatnam").
 */
export function autocorrectCity(raw = '') {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return { input: '', corrected: '', wasCorrected: false };
  const lower = cleaned.toLowerCase();

  if (CITY_DISPLAY_ALIASES[lower]) {
    const corrected = CITY_DISPLAY_ALIASES[lower];
    return { input: cleaned, corrected, wasCorrected: corrected.toLowerCase() !== lower };
  }

  const exactKnown = KNOWN_CITIES.find((c) => c.toLowerCase() === lower);
  if (exactKnown) return { input: cleaned, corrected: exactKnown, wasCorrected: false };

  // Fuzzy match against known cities and aliases using edit distance
  let best = null;
  const maxDist = lower.length <= 4 ? 1 : lower.length <= 7 ? 2 : 3;

  for (const [alias, canonical] of Object.entries(CITY_DISPLAY_ALIASES)) {
    const d = editDistance(lower, alias);
    if (d <= maxDist && (!best || d < best.dist)) {
      best = { name: canonical, dist: d };
    }
  }
  for (const city of KNOWN_CITIES) {
    const d = editDistance(lower, city.toLowerCase());
    if (d <= maxDist && (!best || d < best.dist)) {
      best = { name: city, dist: d };
    }
  }

  if (best) {
    return { input: cleaned, corrected: best.name, wasCorrected: best.name.toLowerCase() !== lower };
  }

  return { input: cleaned, corrected: cleaned, wasCorrected: false };
}

export function normalizePlace(name = '') {
  const cleaned = String(name || '').trim().toLowerCase();
  if (!cleaned) return '';
  if (DISTRICT_ALIASES[cleaned]) return DISTRICT_ALIASES[cleaned];
  for (const [alias, canonical] of Object.entries(DISTRICT_ALIASES)) {
    if (cleaned.includes(alias)) return canonical;
  }
  const auto = autocorrectCity(cleaned);
  if (auto.corrected && auto.corrected.toLowerCase() !== cleaned) {
    const canon = auto.corrected.toLowerCase();
    return DISTRICT_ALIASES[canon] || canon;
  }
  return cleaned;
}

const BASE_CROP_SAMPLE_PRICES = {
  tomatoes: 25,
  onions: 29,
  potatoes: 23,
  rice: 41,
  maize: 23,
  chillies: 158,
  groundnuts: 68,
};

function cityPriceOffset(cityName = '') {
  let hash = 0;
  const s = String(cityName).toLowerCase();
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) % 7;
  // Deterministic offset between -2 and +3 ₹/kg
  return hash - 2;
}

/**
 * Returns reasonable illustrative sample local market prices for a crop in the specified cities.
 * Always clearly marked as sample/estimated data (never live market quotes).
 */
export function getLocalSampleMarketPrices(cropName, cities = [], existingMarketPrices = []) {
  const normCrop = normalizeCrop(cropName);
  const matchingExisting = existingMarketPrices.filter((p) => cropsMatch(p.cropName, cropName));
  const avgPrice =
    matchingExisting.length > 0
      ? Math.round(matchingExisting.reduce((s, p) => s + p.pricePerKg, 0) / matchingExisting.length)
      : BASE_CROP_SAMPLE_PRICES[normCrop] || 30;

  const uniqueCityNames = [];
  const seenCanon = new Set();
  for (const rawCity of cities) {
    if (!rawCity || !String(rawCity).trim()) continue;
    const { corrected } = autocorrectCity(rawCity);
    const canon = normalizePlace(corrected);
    if (!seenCanon.has(canon)) {
      seenCanon.add(canon);
      uniqueCityNames.push({ display: corrected, canon });
    }
  }

  const results = [];
  for (const { display, canon } of uniqueCityNames) {
    const found = matchingExisting.find(
      (p) =>
        normalizePlace(p.location?.city) === canon ||
        normalizePlace(p.location?.district) === canon
    );
    if (found) {
      results.push({
        cropName: found.cropName,
        city: found.location.city,
        marketName: found.marketName,
        pricePerKg: found.pricePerKg,
        lowEstimate: Math.max(1, found.pricePerKg - 2),
        highEstimate: found.pricePerKg + 2,
        lastUpdated: found.lastUpdated,
        isSampleData: true,
        isGeneratedEstimate: false,
      });
    } else {
      const offset = cityPriceOffset(display);
      const est = Math.max(8, avgPrice + (normCrop === 'chillies' ? offset * 2 : offset));
      results.push({
        cropName: cropName || 'Crop',
        city: display,
        marketName: `${display} Local Mandi (Sample Est.)`,
        pricePerKg: est,
        lowEstimate: Math.max(1, est - (normCrop === 'chillies' ? 5 : 2)),
        highEstimate: est + (normCrop === 'chillies' ? 5 : 2),
        lastUpdated: new Date().toISOString().slice(0, 10),
        isSampleData: true,
        isGeneratedEstimate: true,
      });
    }
  }

  // If user didn't give cities yet, fall back to top 3 sample mandis for that crop
  if (results.length === 0 && matchingExisting.length > 0) {
    for (const found of matchingExisting.slice(0, 3)) {
      results.push({
        cropName: found.cropName,
        city: found.location.city,
        marketName: found.marketName,
        pricePerKg: found.pricePerKg,
        lowEstimate: Math.max(1, found.pricePerKg - 2),
        highEstimate: found.pricePerKg + 2,
        lastUpdated: found.lastUpdated,
        isSampleData: true,
        isGeneratedEstimate: false,
      });
    }
  }

  return results.sort((a, b) => b.pricePerKg - a.pricePerKg);
}

/**
 * Returns area-based search priority from userLoc to targetLoc:
 * 1 = Same district/city (e.g., Vizag -> Vizag)
 * 2 = Neighboring district (e.g., Vizag -> Vizianagaram, Srikakulam, Anakapalli)
 * 3 = Same state
 * 4 = Nearby/other state
 */
export function getAreaPriority(userLoc = {}, targetLoc = {}) {
  const uDist = normalizePlace(userLoc.district || userLoc.city);
  const uCity = normalizePlace(userLoc.city || userLoc.district);
  const uState = String(userLoc.state || '').trim().toLowerCase();

  const tDist = normalizePlace(targetLoc.district || targetLoc.city);
  const tCity = normalizePlace(targetLoc.city || targetLoc.district);
  const tState = String(targetLoc.state || '').trim().toLowerCase();

  if (
    (uDist && tDist && uDist === tDist) ||
    (uCity && tCity && uCity === tCity) ||
    (uDist && tCity && uDist === tCity) ||
    (uCity && tDist && uCity === tDist)
  ) {
    return {
      rank: 1,
      subRank: 0,
      label: 'Your Area (Priority 1)',
      shortLabel: 'Local District',
    };
  }

  const neighbors = NEIGHBOR_DISTRICTS[uDist] || NEIGHBOR_DISTRICTS[uCity] || [];
  const nIdx = neighbors.findIndex((n) => n === tDist || n === tCity);
  if (nIdx >= 0) {
    return {
      rank: 2,
      subRank: nIdx,
      label: 'Nearby District (Priority 2)',
      shortLabel: 'Nearby District',
    };
  }

  if (uState && tState && uState === tState) {
    return {
      rank: 3,
      subRank: 0,
      label: 'Same State (Priority 3)',
      shortLabel: 'Same State',
    };
  }

  return {
    rank: 4,
    subRank: 0,
    label: 'Other Region',
    shortLabel: 'Other Region',
  };
}

export function getNeighborDistrictList(location = {}) {
  const d = normalizePlace(location.district || location.city);
  const c = normalizePlace(location.city || location.district);
  return NEIGHBOR_DISTRICTS[d] || NEIGHBOR_DISTRICTS[c] || [];
}

const STATE_COORDS = {
  'andhra pradesh': [15.9129, 79.74],
  telangana: [18.1124, 79.0193],
  karnataka: [15.3173, 75.7139],
  maharashtra: [19.7515, 75.7139],
  'tamil nadu': [11.1271, 78.6569],
  gujarat: [22.2587, 71.1924],
  madhya_pradesh: [22.9734, 78.6569],
  'madhya pradesh': [22.9734, 78.6569],
  punjab: [31.1471, 75.3412],
  'uttar pradesh': [26.8467, 80.9462],
};

function getCoords(location = {}) {
  if (
    location &&
    Number.isFinite(Number(location.lat)) &&
    Number.isFinite(Number(location.lng)) &&
    Math.abs(Number(location.lat)) > 0.01 &&
    Math.abs(Number(location.lng)) > 0.01
  ) {
    return [Number(location.lat), Number(location.lng)];
  }
  const city = String(location?.city || '').trim().toLowerCase();
  const district = String(location?.district || '').trim().toLowerCase();
  const state = String(location?.state || '').trim().toLowerCase();

  if (LOCATION_COORDS[city]) return LOCATION_COORDS[city];
  const canonCity = normalizePlace(city);
  if (LOCATION_COORDS[canonCity]) return LOCATION_COORDS[canonCity];
  if (LOCATION_COORDS[district]) return LOCATION_COORDS[district];
  const canonDist = normalizePlace(district);
  if (LOCATION_COORDS[canonDist]) return LOCATION_COORDS[canonDist];
  if (STATE_COORDS[state]) return STATE_COORDS[state];
  return null;
}

export function resolveLocationCoords(location = {}) {
  const pair = getCoords(location);
  if (!pair) return null;
  return { lat: pair[0], lng: pair[1] };
}

export function findNearestKnownCity(lat, lng) {
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return null;
  let best = null;
  for (const [key, coords] of Object.entries(LOCATION_COORDS)) {
    const dist = haversineKm([latNum, lngNum], coords);
    if (!best || dist < best.dist) {
      best = {
        name: key.replace(/\b\w/g, (c) => c.toUpperCase()),
        key,
        dist,
        lat: coords[0],
        lng: coords[1],
      };
    }
  }
  return best;
}

function haversineKm([lat1, lon1], [lat2, lon2]) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Returns an approximate distance in km between two locations.
 * Uses exact GPS coordinates when provided on both ends (with road-factor ~1.18x).
 */
export function estimateDistanceKm(locA = {}, locB = {}) {
  const hasExactA =
    locA &&
    Number.isFinite(Number(locA.lat)) &&
    Number.isFinite(Number(locA.lng)) &&
    Math.abs(Number(locA.lat)) > 0.01;
  const hasExactB =
    locB &&
    Number.isFinite(Number(locB.lat)) &&
    Number.isFinite(Number(locB.lng)) &&
    Math.abs(Number(locB.lat)) > 0.01;

  if (hasExactA && hasExactB) {
    const straight = haversineKm(
      [Number(locA.lat), Number(locA.lng)],
      [Number(locB.lat), Number(locB.lng)]
    );
    return Math.max(1, Math.round(straight * 1.18));
  }

  const cityA = String(locA?.city || '').trim().toLowerCase();
  const cityB = String(locB?.city || '').trim().toLowerCase();
  const distA = String(locA?.district || '').trim().toLowerCase();
  const distB = String(locB?.district || '').trim().toLowerCase();
  const stateA = String(locA?.state || '').trim().toLowerCase();
  const stateB = String(locB?.state || '').trim().toLowerCase();

  if (cityA && cityB && cityA === cityB && stateA === stateB) return 15;
  if (distA && distB && distA === distB && stateA === stateB) return 35;

  const coordsA = getCoords(locA);
  const coordsB = getCoords(locB);
  if (coordsA && coordsB) {
    const straight = haversineKm(coordsA, coordsB);
    return Math.max(15, Math.round((straight * 1.18) / 5) * 5);
  }

  if (stateA && stateB && stateA === stateB) return 140;
  return 380;
}

/**
 * Illustrative transportation cost estimation.
 * Designed so 100 kg at short local distance ≈ ₹300, scaling smoothly with weight & distance.
 * Always display as illustrative estimate until actual delivery arrangements are confirmed.
 */
export function estimateTransportCost(quantityKg, distanceKm = 35) {
  const qty = Math.max(0, Number(quantityKg) || 0);
  const dist = Math.max(10, Number(distanceKm) || 35);
  if (qty <= 0) return 0;

  // Local small-lot benchmark: ~₹150 base + weight & distance factor
  const baseHandling = qty <= 250 ? 150 : qty <= 1000 ? 250 : 400;
  const weightRatePerKm = Math.max(0.03, Math.min(0.18, qty * 0.00018 + 0.03));
  const perKgLocal = qty * 0.9;
  const distancePart = dist * (1.2 + (qty / 500) * 1.8) + weightRatePerKm * dist * 0.2;

  const raw =
    dist <= 40 && qty <= 150
      ? 180 + qty * 1.1 + dist * 0.5
      : baseHandling + perKgLocal * 0.45 + distancePart;

  return Math.max(150, Math.round(raw / 10) * 10);
}

export function calculateDealBreakdown({
  quantityKg,
  pricePerKg,
  transportCost,
  transportArrangement = 'buyer_pickup',
}) {
  const qty = Math.max(0, Number(quantityKg) || 0);
  const price = Math.max(0, Number(pricePerKg) || 0);
  const cropValue = Math.round(qty * price * 100) / 100;
  const transport = Math.max(0, Number(transportCost) || 0);

  let farmerTransportShare = 0;
  let buyerTransportShare = 0;

  if (transportArrangement === 'farmer_delivers') {
    farmerTransportShare = transport;
  } else if (transportArrangement === 'shared') {
    farmerTransportShare = Math.round(transport / 2);
    buyerTransportShare = transport - farmerTransportShare;
  } else {
    // buyer_pickup
    buyerTransportShare = transport;
  }

  return {
    quantityKg: qty,
    pricePerKg: price,
    cropValue,
    transportCost: transport,
    transportArrangement,
    farmerTransportShare,
    buyerTransportShare,
    farmerEstimatedProceeds: Math.round((cropValue - farmerTransportShare) * 100) / 100,
    buyerEstimatedTotal: Math.round((cropValue + buyerTransportShare) * 100) / 100,
  };
}

/**
 * Rule-based matching score between a farmer crop listing and a buyer requirement.
 * Strict rule: Never label a listing "Excellent Match" or "Good Match" if crop mismatches,
 * available quantity cannot cover required quantity, or mandatory quality requirement fails.
 */
export function evaluateMatch(cropListing, requirement) {
  if (!cropListing || !requirement) {
    return {
      label: 'Partial Match',
      score: 0,
      reasons: [],
      gaps: ['Incomplete details to compare.'],
      distanceKm: null,
      distanceIsEstimate: true,
    };
  }

  const reasons = [];
  const gaps = [];
  let score = 0;

  // 1. Crop compatibility (mandatory) — supports multi-crop buyer requirements
  let effectiveReq = requirement;
  if (Array.isArray(requirement.items) && requirement.items.length > 0) {
    const matchedSub = requirement.items.find((it) =>
      cropsMatch(cropListing.cropName, it.cropName)
    );
    if (matchedSub) {
      effectiveReq = {
        ...requirement,
        cropName: matchedSub.cropName,
        requiredQtyKg: matchedSub.requiredQtyKg,
        offeredPricePerKg: matchedSub.offeredPricePerKg || requirement.offeredPricePerKg,
      };
    } else {
      return {
        label: 'No Match',
        score: 0,
        reasons: [],
        gaps: [`Crop mismatch (${cropListing.cropName} not in requested list).`],
        distanceKm: estimateDistanceKm(cropListing.location, requirement.location),
        distanceIsEstimate: true,
      };
    }
  } else if (!cropsMatch(cropListing.cropName, requirement.cropName)) {
    return {
      label: 'No Match',
      score: 0,
      reasons: [],
      gaps: [`Crop mismatch (${cropListing.cropName} vs ${requirement.cropName}).`],
      distanceKm: estimateDistanceKm(cropListing.location, requirement.location),
      distanceIsEstimate: true,
    };
  }
  score += 35;
  reasons.push(`Same crop: ${effectiveReq.cropName}`);

  // 2. Quantity compatibility (mandatory for complete match)
  const avail = Number(cropListing.availableQtyKg) || 0;
  const reqQty = Number(effectiveReq.requiredQtyKg) || 0;
  let qtySatisfied = false;

  if (avail >= reqQty && reqQty > 0) {
    qtySatisfied = true;
    score += 25;
    reasons.push(`Available quantity (${avail.toLocaleString('en-IN')} kg) meets full need (${reqQty.toLocaleString('en-IN')} kg)`);
  } else if (avail > 0 && reqQty > 0) {
    const pct = Math.round((avail / reqQty) * 100);
    score += Math.min(14, Math.round((pct / 100) * 14));
    gaps.push(`Quantity shortfall: ${avail.toLocaleString('en-IN')} kg available vs ${reqQty.toLocaleString('en-IN')} kg required (${pct}% covered)`);
  }

  // 3. Location, Preferred Cities & illustrative distance
  const distanceKm = estimateDistanceKm(cropListing.location, requirement.location);
  const farmerPref = (cropListing.preferredCities || []).map((c) => normalizePlace(c)).filter(Boolean);
  const buyerPref = (requirement.preferredCities || []).map((c) => normalizePlace(c)).filter(Boolean);
  const farmerLocCanon = normalizePlace(cropListing.location?.district || cropListing.location?.city);
  const buyerLocCanon = normalizePlace(requirement.location?.district || requirement.location?.city);
  const farmerCityCanon = normalizePlace(cropListing.location?.city || cropListing.location?.district);
  const buyerCityCanon = normalizePlace(requirement.location?.city || requirement.location?.district);

  const prefCityMatch =
    farmerPref.includes(buyerLocCanon) ||
    farmerPref.includes(buyerCityCanon) ||
    buyerPref.includes(farmerLocCanon) ||
    buyerPref.includes(farmerCityCanon) ||
    farmerPref.some((p) => buyerPref.includes(p));

  if (prefCityMatch) {
    score += 18;
    reasons.push(`Matches preferred city (${requirement.location?.city || cropListing.location?.city})`);
  } else if (distanceKm <= 60) {
    score += 18;
    reasons.push(`Nearby location (~${distanceKm} km est.)`);
  } else if (distanceKm <= 180) {
    score += 12;
    reasons.push(`Same region (~${distanceKm} km est.)`);
  } else if (distanceKm <= 350) {
    score += 6;
    gaps.push(`Moderate distance (~${distanceKm} km est.) increases transport cost`);
  } else {
    score += 2;
    gaps.push(`Long distance (~${distanceKm} km est.) may increase transport cost`);
  }

  // 4. Price compatibility
  const expected = Number(cropListing.expectedPricePerKg) || 0;
  const offered = Number(effectiveReq.offeredPricePerKg) || 0;
  if (offered > 0 && expected > 0) {
    if (offered >= expected) {
      score += 14;
      reasons.push(`Offered price (₹${offered}/kg) meets or beats expected (₹${expected}/kg)`);
    } else {
      const diffPct = ((expected - offered) / expected) * 100;
      if (diffPct <= 10) {
        score += 9;
        reasons.push(`Close price gap (₹${offered}/kg offered vs ₹${expected}/kg expected)`);
      } else {
        score += 3;
        gaps.push(`Price gap: buyer offers ₹${offered}/kg vs farmer expects ₹${expected}/kg`);
      }
    }
  } else {
    score += 7;
  }

  // 5. Quality compatibility
  const farmerRank = getQualityRank(cropListing.qualityGrade);
  const buyerRank = getQualityRank(requirement.qualityRequirements);
  let qualitySatisfied = true;

  if (buyerRank > 0) {
    if (farmerRank === 0) {
      qualitySatisfied = false;
      score += 2;
      gaps.push(`Buyer requests "${requirement.qualityRequirements}" — crop grade not specified yet`);
    } else if (farmerRank >= buyerRank) {
      score += 8;
      reasons.push(`Quality matches (${cropListing.qualityGrade} meets ${requirement.qualityRequirements})`);
    } else {
      qualitySatisfied = false;
      score += 1;
      gaps.push(`Quality below requirement (${cropListing.qualityGrade} vs ${requirement.qualityRequirements})`);
    }
  } else {
    score += 8;
  }

  // Strict label cap: never mark as Excellent/Good complete match if mandatory quantity or quality isn't met
  let label = 'Partial Match';
  if (qtySatisfied && qualitySatisfied && score >= 82) {
    label = 'Excellent Match';
  } else if (qtySatisfied && qualitySatisfied && score >= 62) {
    label = 'Good Match';
  } else {
    label = 'Partial Match';
  }

  return {
    label,
    score: Math.min(100, score),
    reasons,
    gaps,
    distanceKm,
    distanceIsEstimate: true,
  };
}

/**
 * Computes the best match for a buyer requirement against a list of farmer's active crops.
 */
export function bestMatchForFarmer(farmerCrops = [], requirement) {
  const active = farmerCrops.filter((c) => c.status === 'active');
  if (active.length === 0) {
    return {
      label: 'Partial Match',
      score: 10,
      reasons: [],
      gaps: ['Add an active crop listing to check exact match.'],
      distanceKm: null,
      distanceIsEstimate: true,
      matchedCropId: null,
      matchedCropName: null,
    };
  }

  let best = null;
  for (const crop of active) {
    const m = evaluateMatch(crop, requirement);
    if (m.label === 'No Match') continue;
    const candidate = {
      ...m,
      matchedCropId: crop.id,
      matchedCropName: crop.cropName,
      matchedAvailableQtyKg: crop.availableQtyKg,
    };
    if (!best || candidate.score > best.score) {
      best = candidate;
    }
  }

  if (!best) {
    return {
      label: 'No Match',
      score: 0,
      reasons: [],
      gaps: [`You have no active ${requirement.cropName} listing.`],
      distanceKm: null,
      distanceIsEstimate: true,
      matchedCropId: null,
      matchedCropName: null,
    };
  }
  return best;
}

/**
 * Computes the best match for a farmer crop listing against a list of buyer's active requirements.
 */
export function bestMatchForBuyer(buyerRequirements = [], cropListing, buyerLocation = {}) {
  const active = buyerRequirements.filter((r) => r.status === 'active');
  let best = null;

  for (const req of active) {
    const m = evaluateMatch(cropListing, req);
    if (m.label === 'No Match') continue;
    const candidate = {
      ...m,
      matchedRequirementId: req.id,
      matchedRequirementCrop: req.cropName,
      matchedRequiredQtyKg: req.requiredQtyKg,
    };
    if (!best || candidate.score > best.score) {
      best = candidate;
    }
  }

  if (!best) {
    const dist = estimateDistanceKm(buyerLocation, cropListing.location);
    return {
      label: 'No Match',
      score: 0,
      reasons: [],
      gaps: [`No active buyer requirement for ${cropListing.cropName}.`],
      distanceKm: dist,
      distanceIsEstimate: true,
      matchedRequirementId: null,
      matchedRequirementCrop: null,
    };
  }
  return best;
}

export function calculateProfileCompletion(user, extras = {}) {
  if (!user) return 0;
  const fields = [
    user.fullName,
    user.phone,
    user.email,
    user.location?.state,
    user.location?.district,
    user.location?.city,
  ];
  if (user.role === 'farmer') {
    fields.push(user.farmSize || user.bio);
    fields.push(extras.activeCropsCount > 0 ? 'yes' : '');
  } else {
    fields.push(user.companyName);
    fields.push(user.businessCategory);
    fields.push(user.cropsCommonlyPurchased?.length ? 'yes' : '');
    fields.push(user.companyDescription);
  }
  const filled = fields.filter((v) => v !== undefined && v !== null && String(v).trim() !== '').length;
  return Math.round((filled / fields.length) * 100);
}
