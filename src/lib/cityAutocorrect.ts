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

const CITY_ALIASES: Record<string, string> = {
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
  rjy: 'Rajahmundry',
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

function editDistance(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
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

export function autocorrectCityClient(raw: string): {
  input: string;
  corrected: string;
  wasCorrected: boolean;
} {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return { input: '', corrected: '', wasCorrected: false };
  const lower = cleaned.toLowerCase();

  if (CITY_ALIASES[lower]) {
    const corrected = CITY_ALIASES[lower];
    return { input: cleaned, corrected, wasCorrected: corrected.toLowerCase() !== lower };
  }

  const exact = KNOWN_CITIES.find((c) => c.toLowerCase() === lower);
  if (exact) return { input: cleaned, corrected: exact, wasCorrected: false };

  let best: { name: string; dist: number } | null = null;
  const maxDist = lower.length <= 4 ? 1 : lower.length <= 7 ? 2 : 3;

  for (const [alias, canonical] of Object.entries(CITY_ALIASES)) {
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
    return {
      input: cleaned,
      corrected: best.name,
      wasCorrected: best.name.toLowerCase() !== lower,
    };
  }
  return { input: cleaned, corrected: cleaned, wasCorrected: false };
}

export function getCitySuggestions(query: string): string[] {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return KNOWN_CITIES.slice(0, 6);
  const auto = autocorrectCityClient(q);
  const matches = KNOWN_CITIES.filter(
    (c) =>
      c.toLowerCase().includes(q) ||
      (auto.wasCorrected && c.toLowerCase() === auto.corrected.toLowerCase())
  );
  if (auto.wasCorrected && !matches.includes(auto.corrected)) {
    matches.unshift(auto.corrected);
  }
  return matches.slice(0, 6);
}
