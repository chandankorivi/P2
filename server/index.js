import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { connectDb, loadDb, saveDb } from './store.js';
import {
  hashPassword,
  verifyPassword,
  generateToken,
  generateId,
  generateRequestCode,
  sanitizeUser,
} from './utils/security.js';
import {
  CROP_LIST,
  KNOWN_CITIES,
  cropsMatch,
  estimateDistanceKm,
  estimateTransportCost,
  calculateDealBreakdown,
  evaluateMatch,
  bestMatchForFarmer,
  bestMatchForBuyer,
  calculateProfileCompletion,
  getAreaPriority,
  getNeighborDistrictList,
  normalizePlace,
  autocorrectCity,
  getLocalSampleMarketPrices,
  resolveLocationCoords,
  findNearestKnownCity,
} from './utils/domain.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// MongoDB is connected before the server accepts requests.

// ---------- Auth Middleware ----------
function getAuthToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

function requireAuth(req, res, next) {
  const token = getAuthToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }
  const db = loadDb();
  const session = db.sessions.find((s) => s.token === token);
  if (!session) {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    return res.status(401).json({ error: 'Account not found.' });
  }
  req.user = user;
  req.token = token;
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Please sign in to continue.' });
    }
    if (req.user.role !== role) {
      return res.status(403).json({
        error: `This feature is available only to ${role} accounts.`,
      });
    }
    next();
  };
}

// Helper: Rating summary for any user
function getUserRatingSummary(userId, db) {
  const list = Array.isArray(db.reviews)
    ? db.reviews.filter((rv) => rv.revieweeId === userId)
    : [];
  const reviewCount = list.length;
  const avgRating =
    reviewCount > 0
      ? Math.round((list.reduce((sum, rv) => sum + (Number(rv.rating) || 0), 0) / reviewCount) * 10) / 10
      : 0;
  return { avgRating, reviewCount };
}

// Helper to enrich a request with farmer, buyer, crop, and requirement details
function enrichRequest(reqObj, db, viewerUserId = null) {
  const farmer = db.users.find((u) => u.id === reqObj.farmerId);
  const buyer = db.users.find((u) => u.id === reqObj.buyerId);
  const cropListing = reqObj.cropListingId
    ? db.cropListings.find((c) => c.id === reqObj.cropListingId)
    : null;
  const requirement = reqObj.requirementId
    ? db.buyerRequirements.find((r) => r.id === reqObj.requirementId)
    : null;
  const messageCount = db.messages.filter((m) => m.requestId === reqObj.id).length;
  const farmerRating = farmer ? getUserRatingSummary(farmer.id, db) : { avgRating: 0, reviewCount: 0 };
  const buyerRating = buyer ? getUserRatingSummary(buyer.id, db) : { avgRating: 0, reviewCount: 0 };
  const myReview =
    viewerUserId && Array.isArray(db.reviews)
      ? db.reviews.find((rv) => rv.requestId === reqObj.id && rv.reviewerId === viewerUserId) || null
      : null;

  return {
    ...reqObj,
    farmer: farmer
      ? {
          id: farmer.id,
          fullName: farmer.fullName,
          phone: farmer.phone,
          location: farmer.location,
          avgRating: farmerRating.avgRating,
          reviewCount: farmerRating.reviewCount,
          isSample: Boolean(farmer.isSample),
        }
      : null,
    buyer: buyer
      ? {
          id: buyer.id,
          fullName: buyer.fullName,
          companyName: buyer.companyName || buyer.fullName,
          businessCategory: buyer.businessCategory || 'Buyer',
          phone: buyer.phone,
          location: buyer.location,
          avgRating: buyerRating.avgRating,
          reviewCount: buyerRating.reviewCount,
          isSample: Boolean(buyer.isSample),
        }
      : null,
    myReview,
    cropListing: cropListing
      ? {
          id: cropListing.id,
          cropName: cropListing.cropName,
          availableQtyKg: cropListing.availableQtyKg,
          expectedPricePerKg: cropListing.expectedPricePerKg,
          qualityGrade: cropListing.qualityGrade,
          status: cropListing.status,
        }
      : null,
    requirement: requirement
      ? {
          id: requirement.id,
          cropName: requirement.cropName,
          requiredQtyKg: requirement.requiredQtyKg,
          offeredPricePerKg: requirement.offeredPricePerKg,
          qualityRequirements: requirement.qualityRequirements,
          status: requirement.status,
        }
      : null,
    messageCount,
  };
}

function sanitizePreferredCities(raw, fallbackCity = '') {
  const list = Array.isArray(raw)
    ? raw
    : String(raw || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const entry of list) {
    const { corrected } = autocorrectCity(entry);
    if (!corrected) continue;
    const key = normalizePlace(corrected);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(corrected);
    }
  }
  if (out.length === 0 && fallbackCity) {
    const { corrected } = autocorrectCity(fallbackCity);
    if (corrected) out.push(corrected);
  }
  return out.slice(0, 8);
}

function enrichRequirementForFarmer(reqmt, farmerUser, farmerCrops, db, savedIds) {
  const buyer = db.users.find((u) => u.id === reqmt.buyerId);
  const buyerRating = buyer ? getUserRatingSummary(buyer.id, db) : { avgRating: 0, reviewCount: 0 };
  const match = bestMatchForFarmer(farmerCrops, reqmt);
  const areaPriority = getAreaPriority(farmerUser.location, reqmt.location);
  const distanceKm = match.distanceKm ?? estimateDistanceKm(farmerUser.location, reqmt.location);
  const sampleQty = Math.min(
    Math.max(100, Number(reqmt.requiredQtyKg) || 100),
    match.matchedAvailableQtyKg || Number(reqmt.requiredQtyKg) || 100
  );
  const estimatedTransport = estimateTransportCost(sampleQty, distanceKm);

  return {
    ...reqmt,
    buyer: buyer
      ? {
          id: buyer.id,
          fullName: buyer.fullName,
          companyName: buyer.companyName || buyer.fullName,
          businessCategory: buyer.businessCategory || 'Buyer',
          location: buyer.location,
          phone: buyer.phone,
          avgRating: buyerRating.avgRating,
          reviewCount: buyerRating.reviewCount,
          isSample: Boolean(buyer.isSample),
        }
      : null,
    match,
    areaPriority,
    distanceKm,
    distanceIsEstimate: true,
    estimatedTransportForSample: estimatedTransport,
    estimatedTransportSampleQtyKg: sampleQty,
    isSaved: savedIds.has(reqmt.id),
  };
}

function enrichCropForBuyer(crop, buyerUser, buyerReqs, db, savedIds) {
  const farmer = db.users.find((u) => u.id === crop.farmerId);
  const farmerRating = farmer ? getUserRatingSummary(farmer.id, db) : { avgRating: 0, reviewCount: 0 };
  const match = bestMatchForBuyer(buyerReqs, crop, buyerUser.location);
  const areaPriority = getAreaPriority(buyerUser.location, crop.location);
  const distanceKm = match.distanceKm ?? estimateDistanceKm(buyerUser.location, crop.location);
  const sampleQty = Math.min(
    Math.max(100, Number(crop.availableQtyKg) || 100),
    match.matchedRequiredQtyKg || Number(crop.availableQtyKg) || 100
  );
  const estimatedTransport = estimateTransportCost(sampleQty, distanceKm);

  return {
    ...crop,
    farmer: farmer
      ? {
          id: farmer.id,
          fullName: farmer.fullName,
          phone: farmer.phone,
          location: farmer.location,
          farmSize: farmer.farmSize || '',
          avgRating: farmerRating.avgRating,
          reviewCount: farmerRating.reviewCount,
          isSample: Boolean(farmer.isSample),
        }
      : null,
    match,
    areaPriority,
    distanceKm,
    distanceIsEstimate: true,
    estimatedTransportForSample: estimatedTransport,
    estimatedTransportSampleQtyKg: sampleQty,
    isSaved: savedIds.has(crop.id),
  };
}

function compareAreaFirst(a, b) {
  const ra = a.areaPriority?.rank ?? 4;
  const rb = b.areaPriority?.rank ?? 4;
  if (ra !== rb) return ra - rb;
  const sa = a.areaPriority?.subRank ?? 0;
  const sb = b.areaPriority?.subRank ?? 0;
  if (sa !== sb) return sa - sb;
  const ma = a.match?.score ?? 0;
  const mb = b.match?.score ?? 0;
  if (ma !== mb) return mb - ma;
  return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
}

function matchesSearchText(haystack, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const h = String(haystack || '').toLowerCase();
  if (h.includes(q)) return true;
  // Also match canonical district aliases & typo autocorrect like vizg -> visakhapatnam
  const canonQ = normalizePlace(q);
  if (canonQ && canonQ !== q && h.includes(canonQ)) return true;
  const autoQ = autocorrectCity(q);
  if (autoQ.corrected && h.includes(autoQ.corrected.toLowerCase())) return true;
  // Multi-word matching (e.g. "vizg tomatoes")
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    return tokens.every((tok) => {
      if (h.includes(tok)) return true;
      const cTok = normalizePlace(tok);
      if (cTok && h.includes(cTok)) return true;
      const aTok = autocorrectCity(tok);
      return Boolean(aTok.corrected && h.includes(aTok.corrected.toLowerCase()));
    });
  }
  return false;
}

function formatUserWithCompletion(user, db) {
  const safe = sanitizeUser(user);
  const activeCropsCount =
    user.role === 'farmer'
      ? db.cropListings.filter((c) => c.farmerId === user.id && c.status === 'active').length
      : 0;
  const activeRequirementsCount =
    user.role === 'buyer'
      ? db.buyerRequirements.filter((r) => r.buyerId === user.id && r.status === 'active').length
      : 0;
  return {
    ...safe,
    activeCropsCount,
    activeRequirementsCount,
    profileCompletion: calculateProfileCompletion(user, { activeCropsCount }),
  };
}

function validLocation(loc) {
  if (!loc) return false;
  return Boolean(
    String(loc.state || '').trim() &&
      String(loc.district || '').trim() &&
      String(loc.city || '').trim()
  );
}

function getRequestOtherPartyRole(role) {
  return role === 'farmer' ? 'buyer' : 'farmer';
}

function pushNotification(db, { userId, type, title, message, requestId = null, link = '' }) {
  if (!userId) return null;
  if (!Array.isArray(db.notifications)) db.notifications = [];
  const notif = {
    id: generateId('notif'),
    userId,
    type,
    title,
    message,
    requestId,
    link,
    read: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.push(notif);
  // Keep latest 300 notifications overall to stay lightweight
  if (db.notifications.length > 300) {
    db.notifications = db.notifications.slice(-300);
  }
  return notif;
}

// ---------- Health & Public Meta ----------
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Farm Market Connect API' });
});

app.get('/api/public/overview', (req, res) => {
  const db = loadDb();
  const samplePricesByCrop = {};
  for (const crop of CROP_LIST) {
    const entries = db.marketPrices.filter((p) => cropsMatch(p.cropName, crop));
    if (entries.length > 0) {
      const highest = entries.reduce((a, b) => (b.pricePerKg > a.pricePerKg ? b : a), entries[0]);
      samplePricesByCrop[crop] = {
        cropName: crop,
        highestPricePerKg: highest.pricePerKg,
        marketName: highest.marketName,
        city: highest.location.city,
        lastUpdated: highest.lastUpdated,
      };
    }
  }
  res.json({
    isSampleDataset: true,
    stats: {
      activeCrops: db.cropListings.filter((c) => c.status === 'active').length,
      activeRequirements: db.buyerRequirements.filter((r) => r.status === 'active').length,
      sampleMarkets: new Set(db.marketPrices.map((p) => p.marketName)).size,
      cropsTracked: CROP_LIST.length,
    },
    samplePrices: Object.values(samplePricesByCrop),
    crops: CROP_LIST,
  });
});

// ---------- Auth Endpoints ----------
app.post('/api/auth/register', (req, res) => {
  const db = loadDb();
  const {
    fullName,
    phone,
    email,
    password,
    role,
    location,
    preferredLanguage,
    companyName,
    businessCategory,
    cropsCommonlyPurchased,
    optionalCrop,
  } = req.body || {};

  if (!fullName || !String(fullName).trim()) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  if (!phone || String(phone).replace(/\D/g, '').length < 8) {
    return res.status(400).json({ error: 'Please enter a valid contact number.' });
  }
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }
  if (role !== 'farmer' && role !== 'buyer') {
    return res.status(400).json({ error: 'Please choose Farmer or Buyer role.' });
  }
  if (!validLocation(location)) {
    return res.status(400).json({ error: 'Please enter State, District, and City/Village.' });
  }
  if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const userLocation = cleanLocationWithCoords(location);

  const newUser = {
    id: generateId(role),
    role,
    fullName: String(fullName).trim(),
    email: cleanEmail,
    phone: String(phone).trim(),
    passwordHash: hashPassword(password),
    location: userLocation,
    preferredLanguage: ['en', 'hi', 'te'].includes(preferredLanguage) ? preferredLanguage : 'en',
    isSample: false,
    createdAt: new Date().toISOString(),
  };

  if (role === 'farmer') {
    newUser.bio = '';
    newUser.farmSize = '';
  } else {
    newUser.companyName = String(companyName || fullName).trim();
    newUser.businessCategory = String(businessCategory || 'Wholesale trader').trim();
    newUser.cropsCommonlyPurchased = Array.isArray(cropsCommonlyPurchased)
      ? cropsCommonlyPurchased.filter(Boolean)
      : String(cropsCommonlyPurchased || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    newUser.companyDescription = '';
  }

  db.users.push(newUser);

  // Optional initial crop listing for farmers during registration
  if (role === 'farmer' && optionalCrop && optionalCrop.cropName && String(optionalCrop.cropName).trim()) {
    const qty = Number(optionalCrop.availableQtyKg);
    const price = Number(optionalCrop.expectedPricePerKg);
    if (qty > 0 && price > 0) {
      db.cropListings.push({
        id: generateId('crop'),
        farmerId: newUser.id,
        cropName: String(optionalCrop.cropName).trim(),
        availableQtyKg: qty,
        originalQtyKg: qty,
        expectedPricePerKg: price,
        location: userLocation,
        qualityGrade: String(optionalCrop.qualityGrade || '').trim(),
        harvestDate: String(optionalCrop.harvestDate || '').trim(),
        description: String(optionalCrop.description || 'Added during registration.').trim(),
        status: 'active',
        createdAt: new Date().toISOString(),
      });
    }
  }

  const token = generateToken();
  db.sessions.push({ token, userId: newUser.id, createdAt: new Date().toISOString() });
  saveDb(db);

  res.status(201).json({
    token,
    user: formatUserWithCompletion(newUser, db),
  });
});

app.post('/api/auth/login', (req, res) => {
  const db = loadDb();
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (!cleanEmail || !password) {
    return res.status(400).json({ error: 'Please enter both email and password.' });
  }
  const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = generateToken();
  db.sessions.push({ token, userId: user.id, createdAt: new Date().toISOString() });
  saveDb(db);

  res.json({
    token,
    user: formatUserWithCompletion(user, db),
  });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  const db = loadDb();
  db.sessions = db.sessions.filter((s) => s.token !== req.token);
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const db = loadDb();
  res.json({ user: formatUserWithCompletion(req.user, db) });
});

function cleanLocationWithCoords(loc) {
  if (!loc) return null;
  const out = {
    state: String(loc.state || '').trim(),
    district: autocorrectCity(String(loc.district || '').trim()).corrected || String(loc.district || '').trim(),
    city: autocorrectCity(String(loc.city || '').trim()).corrected || String(loc.city || '').trim(),
  };
  if (Number.isFinite(Number(loc.lat)) && Number.isFinite(Number(loc.lng)) && Math.abs(Number(loc.lat)) > 0.01) {
    out.lat = Number(Number(loc.lat).toFixed(6));
    out.lng = Number(Number(loc.lng).toFixed(6));
  }
  return out;
}

app.put('/api/profile', requireAuth, (req, res) => {
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.user.id);
  const {
    fullName,
    phone,
    location,
    preferredLanguage,
    bio,
    farmSize,
    companyName,
    businessCategory,
    cropsCommonlyPurchased,
    companyDescription,
  } = req.body || {};

  if (preferredLanguage !== undefined && ['en', 'hi', 'te'].includes(preferredLanguage)) {
    user.preferredLanguage = preferredLanguage;
  }

  if (fullName !== undefined) {
    if (!String(fullName).trim()) {
      return res.status(400).json({ error: 'Name cannot be empty.' });
    }
    user.fullName = String(fullName).trim();
  }
  if (phone !== undefined) {
    if (String(phone).replace(/\D/g, '').length < 8) {
      return res.status(400).json({ error: 'Please enter a valid contact number.' });
    }
    user.phone = String(phone).trim();
  }
  if (location !== undefined) {
    if (!validLocation(location)) {
      return res.status(400).json({ error: 'State, district, and city/village are required.' });
    }
    user.location = cleanLocationWithCoords(location);
  }

  if (user.role === 'farmer') {
    if (bio !== undefined) user.bio = String(bio).trim();
    if (farmSize !== undefined) user.farmSize = String(farmSize).trim();
  } else {
    if (companyName !== undefined) {
      if (!String(companyName).trim()) {
        return res.status(400).json({ error: 'Company name cannot be empty.' });
      }
      user.companyName = String(companyName).trim();
    }
    if (businessCategory !== undefined) user.businessCategory = String(businessCategory).trim();
    if (cropsCommonlyPurchased !== undefined) {
      user.cropsCommonlyPurchased = Array.isArray(cropsCommonlyPurchased)
        ? cropsCommonlyPurchased.map((c) => String(c).trim()).filter(Boolean)
        : String(cropsCommonlyPurchased)
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean);
    }
    if (companyDescription !== undefined) user.companyDescription = String(companyDescription).trim();
  }

  saveDb(db);
  res.json({ user: formatUserWithCompletion(user, db) });
});

// ---------- Utility: Transport Cost Estimate ----------
app.post('/api/utils/estimate-transport', requireAuth, (req, res) => {
  const {
    quantityKg,
    pricePerKg,
    distanceKm,
    locationA,
    locationB,
    transportArrangement = 'buyer_pickup',
  } = req.body || {};

  const dist =
    distanceKm !== undefined && Number(distanceKm) > 0
      ? Number(distanceKm)
      : estimateDistanceKm(locationA || req.user.location, locationB || req.user.location);
  const transportCost = estimateTransportCost(quantityKg, dist);
  const breakdown = calculateDealBreakdown({
    quantityKg,
    pricePerKg,
    transportCost,
    transportArrangement,
  });

  res.json({
    distanceKm: dist,
    distanceIsEstimate: true,
    isIllustrative: true,
    ...breakdown,
  });
});

// ---------- Public Helper: City Autocorrect & Local Sample Prices ----------
app.get('/api/utils/autocorrect-city', (req, res) => {
  const q = String(req.query.q || '').trim();
  const result = autocorrectCity(q);
  const suggestions = KNOWN_CITIES.filter((c) =>
    c.toLowerCase().includes(q.toLowerCase()) ||
    c.toLowerCase().includes(result.corrected.toLowerCase())
  ).slice(0, 6);
  res.json({ ...result, suggestions, knownCities: KNOWN_CITIES });
});

app.get('/api/market-prices/local', requireAuth, (req, res) => {
  const db = loadDb();
  const crop = String(req.query.crop || '').trim();
  const rawCities = String(req.query.cities || '').trim();
  const cityList = rawCities
    ? rawCities.split(',').map((s) => s.trim()).filter(Boolean)
    : [req.user.location?.city || req.user.location?.district].filter(Boolean);

  const correctedCities = sanitizePreferredCities(cityList);
  const prices = getLocalSampleMarketPrices(crop || 'Tomatoes', correctedCities, db.marketPrices);

  res.json({
    cropName: crop || 'Tomatoes',
    cities: correctedCities,
    prices,
    isSampleData: true,
    notice: 'Local market prices.',
  });
});

// ---------- Suggest Mandis by Target Price per kg (for Farmer Crops & Buyer Demands) ----------
app.get('/api/mandis/suggest', requireAuth, (req, res) => {
  const db = loadDb();
  const crop = String(req.query.crop || '').trim();
  const targetPrice = Number(req.query.price);
  const role = req.query.role === 'buyer' ? 'buyer' : 'farmer';
  const rawCities = String(req.query.cities || '').trim();
  const preferredCityKeys = rawCities
    ? rawCities.split(',').map((s) => normalizePlace(autocorrectCity(s).corrected)).filter(Boolean)
    : [];

  if (!crop) {
    return res.json({ cropName: '', targetPrice: 0, role, mandis: [] });
  }

  let rows = db.marketPrices.filter((p) => cropsMatch(p.cropName, crop));
  // If user entered a custom crop not in seeded mandis, still build suggestions from known/preferred cities
  if (rows.length === 0) {
    const cities = rawCities
      ? rawCities.split(',').map((s) => s.trim()).filter(Boolean)
      : ['Visakhapatnam', 'Vizianagaram', 'Srikakulam'];
    const generated = getLocalSampleMarketPrices(crop, cities, db.marketPrices);
    rows = generated.map((g, idx) => ({
      id: `gen-sug-${idx}`,
      cropName: crop,
      marketName: g.marketName.replace(/\s*\(Sample Est\.\)/i, ''),
      location: { state: req.user.location?.state || 'Andhra Pradesh', district: g.city, city: g.city },
      pricePerKg: g.pricePerKg,
      lastUpdated: g.lastUpdated,
    }));
  }

  const hasValidTarget = Number.isFinite(targetPrice) && targetPrice > 0;

  const suggestions = rows.map((p) => {
    const diff = hasValidTarget ? Math.round((p.pricePerKg - targetPrice) * 100) / 100 : 0;
    const distanceKm = estimateDistanceKm(req.user.location, p.location);
    const cityKey = normalizePlace(p.location?.city || p.location?.district);
    const isPreferredCity = preferredCityKeys.includes(cityKey);

    let priceFit = 'exact';
    let priceFitLabel = 'Price Match';
    let fitScore = 0;

    if (!hasValidTarget) {
      priceFit = 'info';
      priceFitLabel = 'Market Rate';
      fitScore = 50;
    } else if (role === 'farmer') {
      // Farmer wants mandi price >= expected price (or close)
      if (diff >= 0) {
        priceFit = 'great';
        priceFitLabel = diff === 0 ? 'Exact Match' : `+₹${diff}/kg Above Target`;
        fitScore = 100 + Math.min(20, diff);
      } else if (Math.abs(diff) <= 3 || Math.abs(diff) / targetPrice <= 0.1) {
        priceFit = 'close';
        priceFitLabel = `₹${Math.abs(diff)}/kg Below Target`;
        fitScore = 70 - Math.abs(diff);
      } else {
        priceFit = 'low';
        priceFitLabel = `₹${Math.abs(diff)}/kg Below Target`;
        fitScore = 30 - Math.abs(diff);
      }
    } else {
      // Buyer wants mandi rate <= offered price (or close so their offer is competitive)
      if (diff <= 0) {
        priceFit = 'great';
        priceFitLabel = diff === 0 ? 'Exact Match' : `₹${Math.abs(diff)}/kg Below Budget`;
        fitScore = 100 + Math.min(20, Math.abs(diff));
      } else if (diff <= 3 || diff / targetPrice <= 0.1) {
        priceFit = 'close';
        priceFitLabel = `+₹${diff}/kg Above Offer`;
        fitScore = 70 - diff;
      } else {
        priceFit = 'low';
        priceFitLabel = `+₹${diff}/kg Above Offer`;
        fitScore = 30 - diff;
      }
    }

    if (isPreferredCity) fitScore += 12;
    if (distanceKm <= 100) fitScore += 8;

    return {
      id: p.id,
      marketName: p.marketName.replace(/\s*\(Sample\)/i, ''),
      rawMarketName: p.marketName,
      cropName: p.cropName,
      pricePerKg: p.pricePerKg,
      diffFromTarget: diff,
      priceFit,
      priceFitLabel,
      location: p.location,
      city: p.location?.city || p.location?.district,
      distanceKm,
      isPreferredCity,
      fitScore,
    };
  });

  suggestions.sort((a, b) => b.fitScore - a.fitScore || a.distanceKm - b.distanceKm);

  res.json({
    cropName: crop,
    targetPrice: hasValidTarget ? targetPrice : 0,
    role,
    mandis: suggestions,
  });
});

// ---------- Reverse Geocode Helper & All Mandis Map API ----------
app.get('/api/utils/nearest-city', (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: 'Valid lat and lng are required.' });
  }
  const nearest = findNearestKnownCity(lat, lng);
  res.json({ nearest, lat, lng });
});

app.get('/api/mandis', requireAuth, (req, res) => {
  const db = loadDb();
  const qty = Math.max(1, Number(req.query.qty) || 100);
  const crop = String(req.query.crop || '').trim();
  const q = String(req.query.q || '').trim();
  const originLat = Number(req.query.lat);
  const originLng = Number(req.query.lng);
  const hasOriginCoords =
    Number.isFinite(originLat) && Number.isFinite(originLng) && Math.abs(originLat) > 0.01;

  const originLoc = hasOriginCoords
    ? { ...req.user.location, lat: originLat, lng: originLng }
    : req.user.location;
  const originCoords = resolveLocationCoords(originLoc) || { lat: 17.6868, lng: 83.2185 };

  // Group all sample market price rows by marketName
  const mandiMap = new Map();
  for (const mp of db.marketPrices) {
    if (!mandiMap.has(mp.marketName)) {
      const coords = resolveLocationCoords(mp.location);
      mandiMap.set(mp.marketName, {
        id: mp.id,
        marketName: mp.marketName,
        location: mp.location,
        lat: coords?.lat ?? 16.5,
        lng: coords?.lng ?? 80.6,
        crops: [],
        lastUpdated: mp.lastUpdated,
      });
    }
    const entry = mandiMap.get(mp.marketName);
    entry.crops.push({
      cropName: mp.cropName,
      pricePerKg: mp.pricePerKg,
      lastUpdated: mp.lastUpdated,
    });
  }

  let mandis = [...mandiMap.values()].map((m) => {
    const distanceKm = estimateDistanceKm(originLoc, { ...m.location, lat: m.lat, lng: m.lng });
    const estimatedTransportCost = estimateTransportCost(qty, distanceKm);
    const matchedCropEntry =
      crop && crop.toLowerCase() !== 'all'
        ? m.crops.find((c) => cropsMatch(c.cropName, crop))
        : null;
    const areaPriority = getAreaPriority(originLoc, m.location);
    return {
      ...m,
      distanceKm,
      estimatedTransportCost,
      matchedCropPrice: matchedCropEntry?.pricePerKg ?? null,
      matchedCropName: matchedCropEntry?.cropName ?? null,
      areaPriority,
      isSampleData: true,
    };
  });

  if (crop && crop.toLowerCase() !== 'all') {
    mandis = mandis.filter((m) => m.crops.some((c) => cropsMatch(c.cropName, crop)));
  }
  if (q) {
    mandis = mandis.filter((m) => {
      const hay = [
        m.marketName,
        m.location.city,
        m.location.district,
        m.location.state,
        ...m.crops.map((c) => c.cropName),
      ].join(' ');
      return matchesSearchText(hay, q);
    });
  }

  mandis.sort((a, b) => a.distanceKm - b.distanceKm);

  // Also include active farmer/buyer pins (exact coords when saved, else district center)
  const partners = db.users
    .filter((u) => u.id !== req.user.id && u.role !== req.user.role)
    .map((u) => {
      const c = resolveLocationCoords(u.location);
      if (!c) return null;
      const distanceKm = estimateDistanceKm(originLoc, { ...u.location, lat: c.lat, lng: c.lng });
      const activeItems =
        u.role === 'farmer'
          ? db.cropListings.filter((x) => x.farmerId === u.id && x.status === 'active').map((x) => `${x.cropName} (${x.availableQtyKg} kg)`)
          : db.buyerRequirements.filter((x) => x.buyerId === u.id && x.status === 'active').map((x) => `${x.cropName} (${x.requiredQtyKg} kg)`);
      return {
        id: u.id,
        role: u.role,
        name: u.role === 'buyer' ? u.companyName || u.fullName : u.fullName,
        location: u.location,
        hasExactGps: Boolean(u.location?.lat && u.location?.lng),
        lat: c.lat,
        lng: c.lng,
        distanceKm,
        estimatedTransportCost: estimateTransportCost(qty, distanceKm),
        activeItems: activeItems.slice(0, 3),
        areaPriority: getAreaPriority(originLoc, u.location),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  res.json({
    origin: {
      location: originLoc,
      lat: originCoords.lat,
      lng: originCoords.lng,
      hasExactGps: Boolean(hasOriginCoords || (req.user.location?.lat && req.user.location?.lng)),
    },
    qtyKg: qty,
    mandis,
    partners,
    isSampleData: true,
    notice: 'Map pins and transport charges use illustrative estimates (1.18x road factor) until actual delivery is confirmed.',
  });
});

// ---------- Market Prices (Shared for Farmers & Buyers) ----------
app.get('/api/market-prices', requireAuth, (req, res) => {
  const db = loadDb();
  const { crop, location, minPrice, maxPrice } = req.query;

  let items = [...db.marketPrices];
  if (crop && String(crop).trim() && String(crop).toLowerCase() !== 'all') {
    const q = String(crop).trim().toLowerCase();
    items = items.filter(
      (p) => cropsMatch(p.cropName, q) || p.cropName.toLowerCase().includes(q)
    );
  }
  if (location && String(location).trim() && String(location).toLowerCase() !== 'all') {
    const loc = String(location).trim().toLowerCase();
    items = items.filter(
      (p) =>
        p.marketName.toLowerCase().includes(loc) ||
        p.location.state.toLowerCase().includes(loc) ||
        p.location.district.toLowerCase().includes(loc) ||
        p.location.city.toLowerCase().includes(loc)
    );
  }
  if (minPrice !== undefined && minPrice !== '') {
    items = items.filter((p) => p.pricePerKg >= Number(minPrice));
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    items = items.filter((p) => p.pricePerKg <= Number(maxPrice));
  }

  // Determine highest sample price per crop across full filtered set (or global per crop)
  const highestByCrop = {};
  for (const p of db.marketPrices) {
    const key = p.cropName.toLowerCase();
    if (!highestByCrop[key] || p.pricePerKg > highestByCrop[key]) {
      highestByCrop[key] = p.pricePerKg;
    }
  }

  const enriched = items.map((p) => ({
    ...p,
    areaPriority: getAreaPriority(req.user.location, p.location),
    isHighestSamplePrice: p.pricePerKg === highestByCrop[p.cropName.toLowerCase()],
    isSampleData: true,
  }));

  enriched.sort(
    (a, b) =>
      a.areaPriority.rank - b.areaPriority.rank ||
      a.areaPriority.subRank - b.areaPriority.subRank ||
      b.pricePerKg - a.pricePerKg
  );

  const states = [...new Set(db.marketPrices.map((p) => p.location.state))].sort();
  const crops = [...new Set(db.marketPrices.map((p) => p.cropName))].sort();

  res.json({
    isSampleData: true,
    notice: 'All market prices shown are sample demonstration data and NOT live mandi rates.',
    prices: enriched,
    highestByCrop,
    availableCrops: crops,
    availableStates: states,
  });
});

// ---------- Farmer: Dashboard ----------
app.get('/api/farmer/dashboard', requireAuth, requireRole('farmer'), (req, res) => {
  const db = loadDb();
  const farmerId = req.user.id;
  const search = String(req.query.q || '').trim().toLowerCase();

  const myCrops = db.cropListings.filter((c) => c.farmerId === farmerId);
  const activeCrops = myCrops.filter((c) => c.status === 'active');

  const myRequests = db.requests.filter((r) => r.farmerId === farmerId);
  const incomingRequests = myRequests.filter((r) => r.initiatedBy === 'buyer');
  const outgoingRequests = myRequests.filter((r) => r.initiatedBy === 'farmer');
  const pendingRequests = myRequests.filter(
    (r) => r.status === 'pending' || r.status === 'counteroffer'
  );

  const savedIds = new Set(
    db.savedItems
      .filter((s) => s.userId === farmerId && s.itemType === 'requirement')
      .map((s) => s.itemId)
  );

  let activeRequirements = db.buyerRequirements
    .filter((r) => r.status === 'active')
    .map((r) => enrichRequirementForFarmer(r, req.user, activeCrops, db, savedIds));

  if (search) {
    activeRequirements = activeRequirements.filter((r) => {
      const hay = [
        r.cropName,
        Array.isArray(r.items) ? r.items.map((it) => it.cropName).join(' ') : '',
        r.buyer?.companyName,
        r.buyer?.fullName,
        r.location?.city,
        r.location?.district,
        r.location?.state,
        r.description,
        r.qualityRequirements,
      ]
        .filter(Boolean)
        .join(' ');
      return matchesSearchText(hay, search);
    });
    activeRequirements.sort(compareAreaFirst);
  }

  const recommendedBuyers = [...activeRequirements]
    .filter((r) => r.match.label !== 'No Match')
    .sort(compareAreaFirst)
    .slice(0, 4);

  const recentRequirements = [...activeRequirements]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  const savedOpportunities = activeRequirements.filter((r) => r.isSaved).slice(0, 4);

  // Latest sample market prices (one per crop, highest sample)
  const latestSamplePrices = CROP_LIST.map((crop) => {
    const matches = db.marketPrices.filter((p) => cropsMatch(p.cropName, crop));
    if (!matches.length) return null;
    const top = matches.reduce((a, b) => (b.pricePerKg > a.pricePerKg ? b : a));
    return { ...top, isHighestSamplePrice: true, isSampleData: true };
  }).filter(Boolean);

  res.json({
    profile: formatUserWithCompletion(req.user, db),
    priorityOrder: getNeighborDistrictList(req.user.location),
    stats: {
      activeCropListings: activeCrops.length,
      incomingPurchaseRequests: incomingRequests.length,
      outgoingSellingRequests: outgoingRequests.length,
      pendingRequests: pendingRequests.length,
    },
    recommendedBuyers,
    recentRequirements,
    latestSamplePrices,
    savedOpportunities,
    searchResults: search ? activeRequirements : null,
  });
});

// ---------- Farmer: My Crops CRUD ----------
app.get('/api/farmer/crops', requireAuth, requireRole('farmer'), (req, res) => {
  const db = loadDb();
  const status = String(req.query.status || 'all').toLowerCase();
  let crops = db.cropListings.filter((c) => c.farmerId === req.user.id);
  if (status === 'active' || status === 'closed') {
    crops = crops.filter((c) => c.status === status);
  }
  crops.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const activeReqs = db.buyerRequirements.filter((r) => r.status === 'active');
  const enrichedCrops = crops.map((c) => {
    const cities = c.preferredCities?.length ? c.preferredCities : [c.location?.city || c.location?.district].filter(Boolean);
    const localMarketPrices = getLocalSampleMarketPrices(c.cropName, cities, db.marketPrices);
    const bestMatches = activeReqs
      .map((r) => {
        const m = evaluateMatch(c, r);
        if (m.label === 'No Match') return null;
        const b = db.users.find((u) => u.id === r.buyerId);
        const br = b ? getUserRatingSummary(b.id, db) : { avgRating: 0, reviewCount: 0 };
        return {
          id: r.id,
          userId: r.buyerId,
          cropName: r.cropName,
          requiredQtyKg: r.requiredQtyKg,
          offeredPricePerKg: r.offeredPricePerKg,
          location: r.location,
          buyerName: b?.companyName || b?.fullName || 'Buyer',
          avgRating: br.avgRating,
          reviewCount: br.reviewCount,
          match: m,
          areaPriority: getAreaPriority(c.location, r.location),
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.match.score - a.match.score || a.areaPriority.rank - b.areaPriority.rank)
      .slice(0, 3);
    return { ...c, localMarketPrices, bestMatches };
  });
  res.json({ crops: enrichedCrops });
});

app.post('/api/farmer/crops', requireAuth, requireRole('farmer'), (req, res) => {
  const db = loadDb();
  const {
    cropName,
    availableQtyKg,
    expectedPricePerKg,
    location,
    preferredCities,
    preferredMandis,
    qualityGrade,
    harvestDate,
    description,
  } = req.body || {};

  if (!cropName || !String(cropName).trim()) {
    return res.status(400).json({ error: 'Crop name is required.' });
  }
  const qty = Number(availableQtyKg);
  if (!Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: 'Available quantity must be greater than 0 kg.' });
  }
  const price = Number(expectedPricePerKg);
  if (!Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: 'Expected selling price must be greater than ₹0/kg.' });
  }

  const rawLoc = validLocation(location) ? location : req.user.location;
  const cropLocation = cleanLocationWithCoords(rawLoc);

  const cleanPreferred = sanitizePreferredCities(preferredCities, cropLocation.city);
  const cleanMandis = Array.isArray(preferredMandis)
    ? [...new Set(preferredMandis.map((m) => String(m || '').trim()).filter(Boolean))].slice(0, 6)
    : [];

  const newCrop = {
    id: generateId('crop'),
    farmerId: req.user.id,
    cropName: String(cropName).trim(),
    availableQtyKg: qty,
    originalQtyKg: qty,
    expectedPricePerKg: price,
    location: cropLocation,
    preferredCities: cleanPreferred,
    preferredMandis: cleanMandis,
    qualityGrade: String(qualityGrade || '').trim(),
    harvestDate: String(harvestDate || '').trim(),
    description: String(description || '').trim(),
    status: 'active',
    createdAt: new Date().toISOString(),
  };

  db.cropListings.push(newCrop);
  saveDb(db);

  const localMarketPrices = getLocalSampleMarketPrices(newCrop.cropName, cleanPreferred, db.marketPrices);
  const bestMatches = db.buyerRequirements
    .filter((r) => r.status === 'active')
    .map((r) => {
      const m = evaluateMatch(newCrop, r);
      if (m.label === 'No Match') return null;
      const b = db.users.find((u) => u.id === r.buyerId);
      return {
        id: r.id,
        cropName: r.cropName,
        requiredQtyKg: r.requiredQtyKg,
        offeredPricePerKg: r.offeredPricePerKg,
        location: r.location,
        buyerName: b?.companyName || b?.fullName || 'Buyer',
        match: m,
        areaPriority: getAreaPriority(cropLocation, r.location),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.match.score - a.match.score || a.areaPriority.rank - b.areaPriority.rank)
    .slice(0, 3);

  res.status(201).json({ crop: { ...newCrop, localMarketPrices, bestMatches } });
});

app.put('/api/farmer/crops/:id', requireAuth, requireRole('farmer'), (req, res) => {
  const db = loadDb();
  const crop = db.cropListings.find((c) => c.id === req.params.id);
  if (!crop) return res.status(404).json({ error: 'Crop listing not found.' });
  if (crop.farmerId !== req.user.id) {
    return res.status(403).json({ error: 'You can only edit your own crop listings.' });
  }

  const {
    cropName,
    availableQtyKg,
    expectedPricePerKg,
    location,
    preferredCities,
    preferredMandis,
    qualityGrade,
    harvestDate,
    description,
    status,
  } = req.body || {};

  if (cropName !== undefined) {
    if (!String(cropName).trim()) return res.status(400).json({ error: 'Crop name is required.' });
    crop.cropName = String(cropName).trim();
  }
  if (availableQtyKg !== undefined) {
    const qty = Number(availableQtyKg);
    if (!Number.isFinite(qty) || qty < 0) {
      return res.status(400).json({ error: 'Quantity cannot be negative.' });
    }
    crop.availableQtyKg = qty;
    if (qty > (crop.originalQtyKg || 0)) crop.originalQtyKg = qty;
    if (qty === 0) crop.status = 'closed';
  }
  if (expectedPricePerKg !== undefined) {
    const price = Number(expectedPricePerKg);
    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ error: 'Expected price must be greater than ₹0/kg.' });
    }
    crop.expectedPricePerKg = price;
  }
  if (location !== undefined && validLocation(location)) {
    crop.location = cleanLocationWithCoords(location);
  }
  if (preferredCities !== undefined) {
    crop.preferredCities = sanitizePreferredCities(preferredCities, crop.location?.city);
  }
  if (preferredMandis !== undefined && Array.isArray(preferredMandis)) {
    crop.preferredMandis = [...new Set(preferredMandis.map((m) => String(m || '').trim()).filter(Boolean))].slice(0, 6);
  }
  if (qualityGrade !== undefined) crop.qualityGrade = String(qualityGrade).trim();
  if (harvestDate !== undefined) crop.harvestDate = String(harvestDate).trim();
  if (description !== undefined) crop.description = String(description).trim();
  if (status === 'active' || status === 'closed') {
    if (status === 'active' && crop.availableQtyKg <= 0) {
      return res.status(400).json({ error: 'Increase available quantity above 0 kg before reopening.' });
    }
    crop.status = status;
  }

  saveDb(db);
  res.json({ crop });
});

app.patch('/api/farmer/crops/:id/close', requireAuth, requireRole('farmer'), (req, res) => {
  const db = loadDb();
  const crop = db.cropListings.find((c) => c.id === req.params.id);
  if (!crop) return res.status(404).json({ error: 'Crop listing not found.' });
  if (crop.farmerId !== req.user.id) {
    return res.status(403).json({ error: 'You can only close your own crop listings.' });
  }
  crop.status = 'closed';
  saveDb(db);
  res.json({ crop });
});

// ---------- Farmer: Find Buyers ----------
app.get('/api/farmer/buyers', requireAuth, requireRole('farmer'), (req, res) => {
  const db = loadDb();
  const { q, crop, location, minQty, maxQty, minPrice, maxPrice, maxDistance, sort } = req.query;

  const farmerCrops = db.cropListings.filter((c) => c.farmerId === req.user.id);
  const savedIds = new Set(
    db.savedItems
      .filter((s) => s.userId === req.user.id && s.itemType === 'requirement')
      .map((s) => s.itemId)
  );

  let items = db.buyerRequirements
    .filter((r) => r.status === 'active')
    .map((r) => enrichRequirementForFarmer(r, req.user, farmerCrops, db, savedIds));

  if (q && String(q).trim()) {
    const s = String(q).trim();
    items = items.filter((r) => {
      const hay = [
        r.cropName,
        Array.isArray(r.items) ? r.items.map((it) => it.cropName).join(' ') : '',
        r.buyer?.companyName,
        r.buyer?.fullName,
        r.buyer?.businessCategory,
        r.location?.city,
        r.location?.district,
        r.location?.state,
        r.description,
      ]
        .filter(Boolean)
        .join(' ');
      return matchesSearchText(hay, s);
    });
  }
  if (crop && String(crop).trim() && String(crop).toLowerCase() !== 'all') {
    items = items.filter(
      (r) =>
        cropsMatch(r.cropName, String(crop)) ||
        (Array.isArray(r.items) && r.items.some((it) => cropsMatch(it.cropName, String(crop))))
    );
  }
  if (location && String(location).trim() && String(location).toLowerCase() !== 'all') {
    const loc = String(location).trim();
    items = items.filter((r) =>
      matchesSearchText(`${r.location?.city} ${r.location?.district} ${r.location?.state}`, loc)
    );
  }
  if (minQty !== undefined && minQty !== '') items = items.filter((r) => r.requiredQtyKg >= Number(minQty));
  if (maxQty !== undefined && maxQty !== '') items = items.filter((r) => r.requiredQtyKg <= Number(maxQty));
  if (minPrice !== undefined && minPrice !== '') items = items.filter((r) => r.offeredPricePerKg >= Number(minPrice));
  if (maxPrice !== undefined && maxPrice !== '') items = items.filter((r) => r.offeredPricePerKg <= Number(maxPrice));
  if (maxDistance !== undefined && maxDistance !== '') {
    items = items.filter((r) => r.distanceKm <= Number(maxDistance));
  }

  switch (sort) {
    case 'price_desc':
      items.sort((a, b) => b.offeredPricePerKg - a.offeredPricePerKg);
      break;
    case 'price_asc':
      items.sort((a, b) => a.offeredPricePerKg - b.offeredPricePerKg);
      break;
    case 'distance_asc':
      items.sort((a, b) => a.distanceKm - b.distanceKm);
      break;
    case 'qty_desc':
      items.sort((a, b) => b.requiredQtyKg - a.requiredQtyKg);
      break;
    case 'qty_asc':
      items.sort((a, b) => a.requiredQtyKg - b.requiredQtyKg);
      break;
    case 'area':
    default:
      items.sort(compareAreaFirst);
      break;
  }

  res.json({
    requirements: items,
    myActiveCrops: farmerCrops.filter((c) => c.status === 'active'),
    priorityOrder: getNeighborDistrictList(req.user.location),
  });
});

// ---------- Buyer: Dashboard ----------
app.get('/api/buyer/dashboard', requireAuth, requireRole('buyer'), (req, res) => {
  const db = loadDb();
  const buyerId = req.user.id;
  const search = String(req.query.q || '').trim().toLowerCase();

  const myReqs = db.buyerRequirements.filter((r) => r.buyerId === buyerId);
  const activeReqs = myReqs.filter((r) => r.status === 'active');

  const myRequests = db.requests.filter((r) => r.buyerId === buyerId);
  const incomingRequests = myRequests.filter((r) => r.initiatedBy === 'farmer');
  const outgoingRequests = myRequests.filter((r) => r.initiatedBy === 'buyer');
  const pendingRequests = myRequests.filter(
    (r) => r.status === 'pending' || r.status === 'counteroffer'
  );

  const savedIds = new Set(
    db.savedItems
      .filter((s) => s.userId === buyerId && s.itemType === 'crop')
      .map((s) => s.itemId)
  );

  let activeCrops = db.cropListings
    .filter((c) => c.status === 'active' && c.availableQtyKg > 0)
    .map((c) => enrichCropForBuyer(c, req.user, activeReqs, db, savedIds));

  if (search) {
    activeCrops = activeCrops.filter((c) => {
      const hay = [
        c.cropName,
        c.farmer?.fullName,
        c.location?.city,
        c.location?.district,
        c.location?.state,
        c.availableQtyKg,
        c.expectedPricePerKg,
        c.description,
      ]
        .filter(Boolean)
        .join(' ');
      return matchesSearchText(hay, search);
    });
    activeCrops.sort(compareAreaFirst);
  }

  const recommendedFarmers = [...activeCrops]
    .filter((c) => c.match.label !== 'No Match')
    .sort(compareAreaFirst)
    .slice(0, 4);

  const recentCropListings = [...activeCrops]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  const savedFarmers = activeCrops.filter((c) => c.isSaved).slice(0, 4);

  const latestSamplePrices = CROP_LIST.map((crop) => {
    const matches = db.marketPrices.filter((p) => cropsMatch(p.cropName, crop));
    if (!matches.length) return null;
    const top = matches.reduce((a, b) => (b.pricePerKg > a.pricePerKg ? b : a));
    return { ...top, isHighestSamplePrice: true, isSampleData: true };
  }).filter(Boolean);

  res.json({
    profile: formatUserWithCompletion(req.user, db),
    priorityOrder: getNeighborDistrictList(req.user.location),
    stats: {
      activeRequirements: activeReqs.length,
      incomingFarmerInterests: incomingRequests.length,
      outgoingPurchaseRequests: outgoingRequests.length,
      pendingRequests: pendingRequests.length,
    },
    recommendedFarmers,
    recentCropListings,
    latestSamplePrices,
    savedFarmers,
    searchResults: search ? activeCrops : null,
  });
});

// ---------- Buyer: My Requirements CRUD ----------
app.get('/api/buyer/requirements', requireAuth, requireRole('buyer'), (req, res) => {
  const db = loadDb();
  const status = String(req.query.status || 'all').toLowerCase();
  let requirements = db.buyerRequirements.filter((r) => r.buyerId === req.user.id);
  if (status === 'active' || status === 'closed') {
    requirements = requirements.filter((r) => r.status === status);
  }
  requirements.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const activeCrops = db.cropListings.filter((c) => c.status === 'active' && c.availableQtyKg > 0);
  const enrichedReqs = requirements.map((r) => {
    const cities = r.preferredCities?.length ? r.preferredCities : [r.location?.city || r.location?.district].filter(Boolean);
    const localCrop = r.items && r.items.length > 0 ? r.items[0].cropName : r.cropName;
    const localMarketPrices = getLocalSampleMarketPrices(localCrop, cities, db.marketPrices);
    const bestMatches = activeCrops
      .map((c) => {
        const m = evaluateMatch(c, r);
        if (m.label === 'No Match') return null;
        const f = db.users.find((u) => u.id === c.farmerId);
        const fr = f ? getUserRatingSummary(f.id, db) : { avgRating: 0, reviewCount: 0 };
        return {
          id: c.id,
          userId: c.farmerId,
          cropName: c.cropName,
          availableQtyKg: c.availableQtyKg,
          expectedPricePerKg: c.expectedPricePerKg,
          location: c.location,
          farmerName: f?.fullName || 'Farmer',
          avgRating: fr.avgRating,
          reviewCount: fr.reviewCount,
          match: m,
          areaPriority: getAreaPriority(r.location, c.location),
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.match.score - a.match.score || a.areaPriority.rank - b.areaPriority.rank)
      .slice(0, 3);
    return { ...r, localMarketPrices, bestMatches };
  });
  res.json({ requirements: enrichedReqs });
});

app.post('/api/buyer/requirements', requireAuth, requireRole('buyer'), (req, res) => {
  const db = loadDb();
  const {
    cropName,
    requiredQtyKg,
    offeredPricePerKg,
    items,
    location,
    preferredCities,
    preferredMandis,
    qualityRequirements,
    deliveryDate,
    description,
  } = req.body || {};

  // Support multi-crop list (e.g., 50 kg Onions + 60 kg Tomatoes)
  const cleanItems = Array.isArray(items)
    ? items
        .filter((it) => it && String(it.cropName || '').trim() && Number(it.requiredQtyKg) > 0)
        .map((it) => ({
          cropName: String(it.cropName).trim(),
          requiredQtyKg: Number(it.requiredQtyKg),
          offeredPricePerKg: Number(it.offeredPricePerKg) > 0 ? Number(it.offeredPricePerKg) : 0,
        }))
    : [];

  let finalCropName = String(cropName || '').trim();
  let finalQty = Number(requiredQtyKg);
  let finalPrice = Number(offeredPricePerKg);

  if (cleanItems.length > 0) {
    finalCropName =
      cleanItems.length === 1
        ? cleanItems[0].cropName
        : 'Mixed Vegetables';
    finalQty = cleanItems.reduce((sum, it) => sum + it.requiredQtyKg, 0);
    const priced = cleanItems.filter((it) => it.offeredPricePerKg > 0);
    finalPrice =
      priced.length > 0
        ? Math.round((priced.reduce((s, it) => s + it.offeredPricePerKg, 0) / priced.length) * 100) / 100
        : finalPrice;
  }

  if (!finalCropName) {
    return res.status(400).json({ error: 'Crop name is required.' });
  }
  if (!Number.isFinite(finalQty) || finalQty <= 0) {
    return res.status(400).json({ error: 'Required quantity must be greater than 0 kg.' });
  }
  if (!Number.isFinite(finalPrice) || finalPrice <= 0) {
    return res.status(400).json({ error: 'Offered price must be greater than ₹0/kg.' });
  }

  const rawReqLoc = validLocation(location) ? location : req.user.location;
  const reqLocation = cleanLocationWithCoords(rawReqLoc);

  const cleanPreferred = sanitizePreferredCities(preferredCities, reqLocation.city);
  const cleanMandis = Array.isArray(preferredMandis)
    ? [...new Set(preferredMandis.map((m) => String(m || '').trim()).filter(Boolean))].slice(0, 6)
    : [];

  const newReq = {
    id: generateId('reqmt'),
    buyerId: req.user.id,
    cropName: finalCropName,
    requiredQtyKg: finalQty,
    originalQtyKg: finalQty,
    offeredPricePerKg: finalPrice,
    items: cleanItems.length > 1 ? cleanItems : undefined,
    location: reqLocation,
    preferredCities: cleanPreferred,
    preferredMandis: cleanMandis,
    qualityRequirements: String(qualityRequirements || '').trim(),
    deliveryDate: String(deliveryDate || '').trim(),
    description: String(description || '').trim(),
    status: 'active',
    createdAt: new Date().toISOString(),
  };

  db.buyerRequirements.push(newReq);
  saveDb(db);

  const localCrop = cleanItems.length > 0 ? cleanItems[0].cropName : newReq.cropName;
  const localMarketPrices = getLocalSampleMarketPrices(localCrop, cleanPreferred, db.marketPrices);
  const bestMatches = db.cropListings
    .filter((c) => c.status === 'active' && c.availableQtyKg > 0)
    .map((c) => {
      const m = evaluateMatch(c, newReq);
      if (m.label === 'No Match') return null;
      const f = db.users.find((u) => u.id === c.farmerId);
      return {
        id: c.id,
        cropName: c.cropName,
        availableQtyKg: c.availableQtyKg,
        expectedPricePerKg: c.expectedPricePerKg,
        location: c.location,
        farmerName: f?.fullName || 'Farmer',
        match: m,
        areaPriority: getAreaPriority(reqLocation, c.location),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.match.score - a.match.score || a.areaPriority.rank - b.areaPriority.rank)
    .slice(0, 3);

  res.status(201).json({ requirement: { ...newReq, localMarketPrices, bestMatches } });
});

app.put('/api/buyer/requirements/:id', requireAuth, requireRole('buyer'), (req, res) => {
  const db = loadDb();
  const item = db.buyerRequirements.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Requirement not found.' });
  if (item.buyerId !== req.user.id) {
    return res.status(403).json({ error: 'You can only edit your own requirements.' });
  }

  const {
    cropName,
    requiredQtyKg,
    offeredPricePerKg,
    location,
    preferredCities,
    preferredMandis,
    qualityRequirements,
    deliveryDate,
    description,
    status,
  } = req.body || {};

  if (cropName !== undefined) {
    if (!String(cropName).trim()) return res.status(400).json({ error: 'Crop name is required.' });
    item.cropName = String(cropName).trim();
  }
  if (requiredQtyKg !== undefined) {
    const qty = Number(requiredQtyKg);
    if (!Number.isFinite(qty) || qty < 0) {
      return res.status(400).json({ error: 'Quantity cannot be negative.' });
    }
    item.requiredQtyKg = qty;
    if (qty > (item.originalQtyKg || 0)) item.originalQtyKg = qty;
    if (qty === 0) item.status = 'closed';
  }
  if (offeredPricePerKg !== undefined) {
    const price = Number(offeredPricePerKg);
    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ error: 'Offered price must be greater than ₹0/kg.' });
    }
    item.offeredPricePerKg = price;
  }
  if (location !== undefined && validLocation(location)) {
    item.location = cleanLocationWithCoords(location);
  }
  if (preferredCities !== undefined) {
    item.preferredCities = sanitizePreferredCities(preferredCities, item.location?.city);
  }
  if (preferredMandis !== undefined && Array.isArray(preferredMandis)) {
    item.preferredMandis = [...new Set(preferredMandis.map((m) => String(m || '').trim()).filter(Boolean))].slice(0, 6);
  }
  if (qualityRequirements !== undefined) item.qualityRequirements = String(qualityRequirements).trim();
  if (deliveryDate !== undefined) item.deliveryDate = String(deliveryDate).trim();
  if (description !== undefined) item.description = String(description).trim();
  if (status === 'active' || status === 'closed') {
    if (status === 'active' && item.requiredQtyKg <= 0) {
      return res.status(400).json({ error: 'Increase required quantity above 0 kg before reopening.' });
    }
    item.status = status;
  }

  saveDb(db);
  res.json({ requirement: item });
});

app.patch('/api/buyer/requirements/:id/close', requireAuth, requireRole('buyer'), (req, res) => {
  const db = loadDb();
  const item = db.buyerRequirements.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Requirement not found.' });
  if (item.buyerId !== req.user.id) {
    return res.status(403).json({ error: 'You can only close your own requirements.' });
  }
  item.status = 'closed';
  saveDb(db);
  res.json({ requirement: item });
});

// ---------- Buyer: Find Farmers ----------
app.get('/api/buyer/farmers', requireAuth, requireRole('buyer'), (req, res) => {
  const db = loadDb();
  const { q, crop, location, minQty, maxQty, minPrice, maxPrice, maxDistance, sort } = req.query;

  const buyerReqs = db.buyerRequirements.filter((r) => r.buyerId === req.user.id);
  const savedIds = new Set(
    db.savedItems
      .filter((s) => s.userId === req.user.id && s.itemType === 'crop')
      .map((s) => s.itemId)
  );

  let items = db.cropListings
    .filter((c) => c.status === 'active' && c.availableQtyKg > 0)
    .map((c) => enrichCropForBuyer(c, req.user, buyerReqs, db, savedIds));

  if (q && String(q).trim()) {
    const s = String(q).trim();
    items = items.filter((c) => {
      const hay = [
        c.cropName,
        c.farmer?.fullName,
        c.location?.city,
        c.location?.district,
        c.location?.state,
        c.qualityGrade,
        c.description,
      ]
        .filter(Boolean)
        .join(' ');
      return matchesSearchText(hay, s);
    });
  }
  if (crop && String(crop).trim() && String(crop).toLowerCase() !== 'all') {
    items = items.filter((c) => cropsMatch(c.cropName, String(crop)));
  }
  if (location && String(location).trim() && String(location).toLowerCase() !== 'all') {
    const loc = String(location).trim();
    items = items.filter((c) =>
      matchesSearchText(`${c.location?.city} ${c.location?.district} ${c.location?.state}`, loc)
    );
  }
  if (minQty !== undefined && minQty !== '') items = items.filter((c) => c.availableQtyKg >= Number(minQty));
  if (maxQty !== undefined && maxQty !== '') items = items.filter((c) => c.availableQtyKg <= Number(maxQty));
  if (minPrice !== undefined && minPrice !== '') items = items.filter((c) => c.expectedPricePerKg >= Number(minPrice));
  if (maxPrice !== undefined && maxPrice !== '') items = items.filter((c) => c.expectedPricePerKg <= Number(maxPrice));
  if (maxDistance !== undefined && maxDistance !== '') {
    items = items.filter((c) => c.distanceKm <= Number(maxDistance));
  }

  switch (sort) {
    case 'price_asc':
      items.sort((a, b) => a.expectedPricePerKg - b.expectedPricePerKg);
      break;
    case 'price_desc':
      items.sort((a, b) => b.expectedPricePerKg - a.expectedPricePerKg);
      break;
    case 'distance_asc':
      items.sort((a, b) => a.distanceKm - b.distanceKm);
      break;
    case 'qty_desc':
      items.sort((a, b) => b.availableQtyKg - a.availableQtyKg);
      break;
    case 'qty_asc':
      items.sort((a, b) => a.availableQtyKg - b.availableQtyKg);
      break;
    case 'area':
    default:
      items.sort(compareAreaFirst);
      break;
  }

  res.json({
    listings: items,
    myActiveRequirements: buyerReqs.filter((r) => r.status === 'active'),
    priorityOrder: getNeighborDistrictList(req.user.location),
  });
});

// ---------- Requests (Mutual Farmer <-> Buyer Workflow) ----------
app.get('/api/requests', requireAuth, (req, res) => {
  const db = loadDb();
  const mine = db.requests.filter((r) =>
    req.user.role === 'farmer' ? r.farmerId === req.user.id : r.buyerId === req.user.id
  );
  mine.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const enriched = mine.map((r) => enrichRequest(r, db, req.user.id));

  const incoming = enriched.filter((r) => r.initiatedBy !== req.user.role);
  const outgoing = enriched.filter((r) => r.initiatedBy === req.user.role);

  res.json({ requests: enriched, incoming, outgoing });
});

app.get('/api/requests/:id', requireAuth, (req, res) => {
  const db = loadDb();
  const item = db.requests.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Request not found.' });
  if (item.farmerId !== req.user.id && item.buyerId !== req.user.id) {
    return res.status(403).json({ error: 'You do not have access to this request.' });
  }
  res.json({ request: enrichRequest(item, db, req.user.id) });
});

app.post('/api/requests', requireAuth, (req, res) => {
  const db = loadDb();
  const {
    cropListingId,
    requirementId,
    quantityKg,
    proposedPricePerKg,
    transportArrangement = 'buyer_pickup',
    note = '',
  } = req.body || {};

  if (!['farmer_delivers', 'buyer_pickup', 'shared'].includes(transportArrangement)) {
    return res.status(400).json({ error: 'Invalid transportation arrangement.' });
  }
  const qty = Number(quantityKg);
  const price = Number(proposedPricePerKg);
  if (!Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: 'Quantity must be greater than 0 kg.' });
  }
  if (!Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: 'Proposed price must be greater than ₹0/kg.' });
  }

  let farmerId, buyerId, cropListing = null, requirement = null;

  if (req.user.role === 'farmer') {
    farmerId = req.user.id;
    requirement = db.buyerRequirements.find((r) => r.id === requirementId);
    if (!requirement || requirement.status !== 'active') {
      return res.status(400).json({ error: 'Please select an active buyer requirement.' });
    }
    buyerId = requirement.buyerId;
    if (cropListingId) {
      cropListing = db.cropListings.find((c) => c.id === cropListingId && c.farmerId === farmerId);
      if (!cropListing) {
        return res.status(400).json({ error: 'Selected crop listing not found.' });
      }
      if (cropListing.status !== 'active' || cropListing.availableQtyKg <= 0) {
        return res.status(400).json({ error: 'Selected crop listing is closed or out of stock.' });
      }
      if (qty > cropListing.availableQtyKg) {
        return res.status(400).json({
          error: `Requested quantity (${qty} kg) exceeds your available stock (${cropListing.availableQtyKg} kg).`,
        });
      }
    }
  } else {
    buyerId = req.user.id;
    cropListing = db.cropListings.find((c) => c.id === cropListingId);
    if (!cropListing || cropListing.status !== 'active' || cropListing.availableQtyKg <= 0) {
      return res.status(400).json({ error: 'Please select an active farmer crop listing.' });
    }
    farmerId = cropListing.farmerId;
    if (qty > cropListing.availableQtyKg) {
      return res.status(400).json({
        error: `Requested quantity (${qty} kg) exceeds farmer's available quantity (${cropListing.availableQtyKg} kg).`,
      });
    }
    if (requirementId) {
      requirement = db.buyerRequirements.find((r) => r.id === requirementId && r.buyerId === buyerId);
    }
  }

  const cropName = cropListing ? cropListing.cropName : requirement.cropName;

  // Prevent duplicate active requests for the same farmer + buyer + crop / listings
  const duplicate = db.requests.find((r) => {
    if (!['pending', 'counteroffer', 'accepted'].includes(r.status)) return false;
    if (r.farmerId !== farmerId || r.buyerId !== buyerId) return false;
    if (cropListingId && r.cropListingId && r.cropListingId === cropListingId) {
      if (!requirementId || !r.requirementId || r.requirementId === requirementId) return true;
    }
    if (requirementId && r.requirementId && r.requirementId === requirementId && cropsMatch(r.cropName, cropName)) {
      return true;
    }
    return false;
  });

  if (duplicate) {
    return res.status(409).json({
      error: `An active request (${duplicate.code}) already exists for this crop with this party. Please manage it in My Requests.`,
    });
  }

  const farmer = db.users.find((u) => u.id === farmerId);
  const buyer = db.users.find((u) => u.id === buyerId);
  const distanceKm = estimateDistanceKm(
    cropListing?.location || farmer?.location,
    requirement?.location || buyer?.location
  );
  const estimatedTransportCost = estimateTransportCost(qty, distanceKm);
  const breakdown = calculateDealBreakdown({
    quantityKg: qty,
    pricePerKg: price,
    transportCost: estimatedTransportCost,
    transportArrangement,
  });

  const now = new Date().toISOString();
  const actorName =
    req.user.role === 'buyer' ? req.user.companyName || req.user.fullName : req.user.fullName;

  const newRequest = {
    id: generateId('req'),
    code: generateRequestCode(db.requests.length),
    initiatedBy: req.user.role,
    lastActionBy: req.user.role,
    farmerId,
    buyerId,
    cropListingId: cropListing?.id || null,
    requirementId: requirement?.id || null,
    cropName,
    quantityKg: qty,
    proposedPricePerKg: price,
    transportArrangement,
    distanceKm,
    estimatedTransportCost,
    breakdown,
    note: String(note || '').trim(),
    status: 'pending',
    createdAt: now,
    updatedAt: now,
    history: [
      {
        action: 'created',
        byRole: req.user.role,
        byName: actorName,
        pricePerKg: price,
        quantityKg: qty,
        transportArrangement,
        note: String(note || '').trim() || `Initial ${req.user.role === 'farmer' ? 'selling' : 'purchase'} request sent.`,
        at: now,
      },
    ],
  };

  db.requests.push(newRequest);

  // If the sender added a note, start the linked conversation thread automatically
  if (String(note || '').trim()) {
    db.messages.push({
      id: generateId('msg'),
      requestId: newRequest.id,
      senderId: req.user.id,
      senderRole: req.user.role,
      senderName: actorName,
      text: String(note).trim(),
      createdAt: now,
    });
  }

  // Notify the other party immediately about the new request
  const recipientId = req.user.role === 'farmer' ? buyerId : farmerId;
  const recipientPortal = req.user.role === 'farmer' ? 'buyer' : 'farmer';
  const reqKind = req.user.role === 'farmer' ? 'selling request' : 'purchase request';
  pushNotification(db, {
    userId: recipientId,
    type: 'request_new',
    title: req.user.role === 'farmer' ? 'New Selling Request' : 'New Purchase Request',
    message: `${actorName} sent you a ${reqKind} for ${qty} kg ${cropName} at ₹${price}/kg (${newRequest.code}).`,
    requestId: newRequest.id,
    link: `/${recipientPortal}/requests`,
  });

  saveDb(db);
  res.status(201).json({ request: enrichRequest(newRequest, db) });
});

app.patch('/api/requests/:id/action', requireAuth, (req, res) => {
  const db = loadDb();
  const item = db.requests.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Request not found.' });
  if (item.farmerId !== req.user.id && item.buyerId !== req.user.id) {
    return res.status(403).json({ error: 'You are not part of this request.' });
  }

  const { action, proposedPricePerKg, quantityKg, transportArrangement, note = '' } = req.body || {};
  const actorRole = req.user.role;
  const actorName =
    actorRole === 'buyer' ? req.user.companyName || req.user.fullName : req.user.fullName;
  const now = new Date().toISOString();

  if (['completed', 'rejected', 'cancelled'].includes(item.status)) {
    return res.status(400).json({ error: `This request is already ${item.status} and cannot be changed.` });
  }

  if (action === 'cancel') {
    if (item.status !== 'pending' && item.status !== 'counteroffer' && item.status !== 'accepted') {
      return res.status(400).json({ error: 'This request cannot be cancelled now.' });
    }
    if (item.status === 'pending' && item.initiatedBy !== actorRole) {
      return res.status(400).json({ error: 'Use Reject to decline an incoming request.' });
    }
    // Restore reserved stock if it was already deducted on accept
    if (item.stockDeducted) {
      if (item.cropListingId) {
        const crop = db.cropListings.find((c) => c.id === item.cropListingId);
        if (crop) {
          crop.availableQtyKg = Math.max(0, (Number(crop.availableQtyKg) || 0) + item.quantityKg);
          if (crop.status === 'closed' && crop.availableQtyKg > 0) crop.status = 'active';
        }
      }
      if (item.requirementId) {
        const reqmt = db.buyerRequirements.find((r) => r.id === item.requirementId);
        if (reqmt) {
          reqmt.requiredQtyKg = Math.max(0, (Number(reqmt.requiredQtyKg) || 0) + item.quantityKg);
          if (reqmt.status === 'closed' && reqmt.requiredQtyKg > 0) reqmt.status = 'active';
        }
      }
      item.stockDeducted = false;
    }
    item.status = 'cancelled';
    item.lastActionBy = actorRole;
  } else if (action === 'reject') {
    if (!['pending', 'counteroffer'].includes(item.status)) {
      return res.status(400).json({ error: 'Only pending or counteroffer requests can be rejected.' });
    }
    if (item.lastActionBy === actorRole) {
      return res.status(400).json({ error: 'Waiting for the other party to respond.' });
    }
    item.status = 'rejected';
    item.lastActionBy = actorRole;
  } else if (action === 'accept') {
    if (!['pending', 'counteroffer'].includes(item.status)) {
      return res.status(400).json({ error: 'Only pending or counteroffer requests can be accepted.' });
    }
    if (item.lastActionBy === actorRole) {
      return res.status(400).json({ error: 'You cannot accept your own offer. Wait for the other party.' });
    }
    // Verify crop listing still has stock if linked, then deduct immediately on accept
    if (item.cropListingId) {
      const crop = db.cropListings.find((c) => c.id === item.cropListingId);
      if (!crop || crop.status !== 'active' || crop.availableQtyKg < item.quantityKg) {
        return res.status(400).json({
          error: `Insufficient crop quantity available (${crop?.availableQtyKg ?? 0} kg left). Send a counteroffer with a smaller quantity.`,
        });
      }
      crop.availableQtyKg = Math.max(0, crop.availableQtyKg - item.quantityKg);
      if (crop.availableQtyKg === 0) {
        crop.status = 'closed';
      }
    }
    if (item.requirementId) {
      const reqmt = db.buyerRequirements.find((r) => r.id === item.requirementId);
      if (reqmt) {
        reqmt.requiredQtyKg = Math.max(0, reqmt.requiredQtyKg - item.quantityKg);
        if (reqmt.requiredQtyKg === 0) {
          reqmt.status = 'closed';
        }
      }
    }
    item.stockDeducted = true;
    item.status = 'accepted';
    item.lastActionBy = actorRole;
  } else if (action === 'counteroffer') {
    if (!['pending', 'counteroffer'].includes(item.status)) {
      return res.status(400).json({ error: 'Counteroffers are allowed only on pending or counteroffer requests.' });
    }
    const newPrice = Number(proposedPricePerKg ?? item.proposedPricePerKg);
    const newQty = Number(quantityKg ?? item.quantityKg);
    const newTransport = transportArrangement || item.transportArrangement;
    if (!Number.isFinite(newPrice) || newPrice <= 0) {
      return res.status(400).json({ error: 'Counteroffer price must be greater than ₹0/kg.' });
    }
    if (!Number.isFinite(newQty) || newQty <= 0) {
      return res.status(400).json({ error: 'Counteroffer quantity must be greater than 0 kg.' });
    }
    if (!['farmer_delivers', 'buyer_pickup', 'shared'].includes(newTransport)) {
      return res.status(400).json({ error: 'Invalid transportation arrangement.' });
    }
    if (item.cropListingId) {
      const crop = db.cropListings.find((c) => c.id === item.cropListingId);
      if (crop && newQty > crop.availableQtyKg) {
        return res.status(400).json({
          error: `Quantity cannot exceed available crop stock (${crop.availableQtyKg} kg).`,
        });
      }
    }
    item.proposedPricePerKg = newPrice;
    item.quantityKg = newQty;
    item.transportArrangement = newTransport;
    item.estimatedTransportCost = estimateTransportCost(newQty, item.distanceKm);
    item.breakdown = calculateDealBreakdown({
      quantityKg: newQty,
      pricePerKg: newPrice,
      transportCost: item.estimatedTransportCost,
      transportArrangement: newTransport,
    });
    item.status = 'counteroffer';
    item.lastActionBy = actorRole;
  } else if (action === 'complete') {
    if (item.status !== 'accepted') {
      return res.status(400).json({
        error: 'A request must be accepted before marking the transaction completed.',
      });
    }
    // Only deduct here if it wasn't already deducted when accepted (prevents double deduction)
    if (!item.stockDeducted) {
      if (item.cropListingId) {
        const crop = db.cropListings.find((c) => c.id === item.cropListingId);
        if (!crop) {
          return res.status(400).json({ error: 'Linked crop listing no longer exists.' });
        }
        if (crop.availableQtyKg < item.quantityKg) {
          return res.status(400).json({
            error: `Cannot complete: only ${crop.availableQtyKg} kg left in this crop listing (needs ${item.quantityKg} kg).`,
          });
        }
        crop.availableQtyKg = Math.max(0, crop.availableQtyKg - item.quantityKg);
        if (crop.availableQtyKg === 0) {
          crop.status = 'closed';
        }
      }

      if (item.requirementId) {
        const reqmt = db.buyerRequirements.find((r) => r.id === item.requirementId);
        if (reqmt) {
          reqmt.requiredQtyKg = Math.max(0, reqmt.requiredQtyKg - item.quantityKg);
          if (reqmt.requiredQtyKg === 0) {
            reqmt.status = 'closed';
          }
        }
      }
      item.stockDeducted = true;
    }

    item.status = 'completed';
    item.completedAt = now;
    item.lastActionBy = actorRole;
  } else {
    return res.status(400).json({ error: 'Unsupported request action.' });
  }

  item.updatedAt = now;
  item.history = item.history || [];
  item.history.push({
    action,
    byRole: actorRole,
    byName: actorName,
    pricePerKg: item.proposedPricePerKg,
    quantityKg: item.quantityKg,
    transportArrangement: item.transportArrangement,
    note: String(note || '').trim(),
    at: now,
  });

  // Send clear status alert to the other party
  const recipientId = actorRole === 'farmer' ? item.buyerId : item.farmerId;
  const recipientPortal = actorRole === 'farmer' ? 'buyer' : 'farmer';
  const roleWord = actorRole === 'farmer' ? 'Farmer' : 'Buyer';
  const notifMap = {
    accept: {
      type: 'request_accepted',
      title: `${roleWord} Accepted Your Request`,
      message: `${actorName} accepted your request for ${item.quantityKg} kg ${item.cropName} at ₹${item.proposedPricePerKg}/kg (${item.code}). Remaining quantities have been updated automatically.`,
    },
    reject: {
      type: 'request_rejected',
      title: `${roleWord} Rejected Request`,
      message: `${actorName} declined the request for ${item.quantityKg} kg ${item.cropName} (${item.code}).`,
    },
    counteroffer: {
      type: 'request_counteroffer',
      title: `New Counteroffer from ${roleWord}`,
      message: `${actorName} sent a counteroffer of ₹${item.proposedPricePerKg}/kg for ${item.quantityKg} kg ${item.cropName} (${item.code}).`,
    },
    cancel: {
      type: 'request_cancelled',
      title: 'Request Cancelled',
      message: `${actorName} cancelled the request for ${item.quantityKg} kg ${item.cropName} (${item.code}).`,
    },
    complete: {
      type: 'request_completed',
      title: 'Transaction Completed',
      message: `${actorName} marked ${item.quantityKg} kg ${item.cropName} (${item.code}) as completed. Remaining quantities have been updated.`,
    },
  };
  const nMeta = notifMap[action];
  if (nMeta) {
    pushNotification(db, {
      userId: recipientId,
      type: nMeta.type,
      title: nMeta.title,
      message: nMeta.message,
      requestId: item.id,
      link: `/${recipientPortal}/requests`,
    });
  }

  saveDb(db);
  res.json({ request: enrichRequest(item, db, req.user.id) });
});

// ---------- Messages (Request-linked only) ----------
app.get('/api/messages/threads', requireAuth, (req, res) => {
  const db = loadDb();
  const mine = db.requests.filter((r) =>
    req.user.role === 'farmer' ? r.farmerId === req.user.id : r.buyerId === req.user.id
  );
  const threads = mine
    .map((r) => {
      const msgs = db.messages
        .filter((m) => m.requestId === r.id)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      const lastMessage = msgs[msgs.length - 1] || null;
      return {
        request: enrichRequest(r, db),
        lastMessage,
        messageCount: msgs.length,
        lastActivityAt: lastMessage?.createdAt || r.updatedAt,
      };
    })
    .sort((a, b) => new Date(b.lastActivityAt) - new Date(a.lastActivityAt));

  res.json({ threads });
});

app.get('/api/messages/:requestId', requireAuth, (req, res) => {
  const db = loadDb();
  const requestItem = db.requests.find((r) => r.id === req.params.requestId);
  if (!requestItem) return res.status(404).json({ error: 'Request conversation not found.' });
  if (requestItem.farmerId !== req.user.id && requestItem.buyerId !== req.user.id) {
    return res.status(403).json({ error: 'Messaging is restricted to request participants.' });
  }
  const messages = db.messages
    .filter((m) => m.requestId === requestItem.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  res.json({
    request: enrichRequest(requestItem, db),
    messages,
  });
});

app.post('/api/messages/:requestId', requireAuth, (req, res) => {
  const db = loadDb();
  const requestItem = db.requests.find((r) => r.id === req.params.requestId);
  if (!requestItem) return res.status(404).json({ error: 'Request conversation not found.' });
  if (requestItem.farmerId !== req.user.id && requestItem.buyerId !== req.user.id) {
    return res.status(403).json({ error: 'Messaging is restricted to request participants.' });
  }
  const text = String(req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Message text cannot be empty.' });
  if (text.length > 1000) return res.status(400).json({ error: 'Message is too long (max 1000 characters).' });

  const senderName =
    req.user.role === 'buyer' ? req.user.companyName || req.user.fullName : req.user.fullName;

  const newMsg = {
    id: generateId('msg'),
    requestId: requestItem.id,
    senderId: req.user.id,
    senderRole: req.user.role,
    senderName,
    text,
    createdAt: new Date().toISOString(),
  };

  db.messages.push(newMsg);
  requestItem.updatedAt = newMsg.createdAt;

  // Alert the other participant about the new message
  const recipientId = req.user.role === 'farmer' ? requestItem.buyerId : requestItem.farmerId;
  const recipientPortal = req.user.role === 'farmer' ? 'buyer' : 'farmer';
  const snippet = text.length > 90 ? `${text.slice(0, 90)}…` : text;
  pushNotification(db, {
    userId: recipientId,
    type: 'message',
    title: `New Message from ${req.user.role === 'farmer' ? 'Farmer' : 'Buyer'}`,
    message: `${senderName}: "${snippet}" (${requestItem.code})`,
    requestId: requestItem.id,
    link: `/${recipientPortal}/messages?requestId=${requestItem.id}`,
  });

  saveDb(db);
  res.status(201).json({ message: newMsg });
});

// ---------- Notifications & Live Alerts ----------
app.get('/api/notifications', requireAuth, (req, res) => {
  const db = loadDb();
  if (!Array.isArray(db.notifications)) db.notifications = [];
  const items = db.notifications
    .filter((n) => n.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 40);
  const unreadCount = items.filter((n) => !n.read).length;
  res.json({ notifications: items, unreadCount });
});

app.patch('/api/notifications/read-all', requireAuth, (req, res) => {
  const db = loadDb();
  if (!Array.isArray(db.notifications)) db.notifications = [];
  let changed = 0;
  for (const n of db.notifications) {
    if (n.userId === req.user.id && !n.read) {
      n.read = true;
      changed++;
    }
  }
  if (changed > 0) saveDb(db);
  res.json({ ok: true, marked: changed });
});

app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
  const db = loadDb();
  if (!Array.isArray(db.notifications)) db.notifications = [];
  const item = db.notifications.find((n) => n.id === req.params.id && n.userId === req.user.id);
  if (!item) return res.status(404).json({ error: 'Notification not found.' });
  item.read = true;
  saveDb(db);
  res.json({ notification: item });
});

// ---------- AI Marketplace Assistant (Grounded in App Data + Area Priority) ----------
app.post('/api/assistant/chat', requireAuth, (req, res) => {
  const db = loadDb();
  const rawMessage = String(req.body?.message || '').trim();
  const lang = ['en', 'hi', 'te'].includes(req.body?.lang)
    ? req.body.lang
    : req.user.preferredLanguage || 'en';

  if (!rawMessage) {
    return res.status(400).json({ error: 'Please enter or speak a question.' });
  }

  const q = rawMessage.toLowerCase();
  const isFarmer = req.user.role === 'farmer';
  const userLoc = req.user.location || {};
  const neighbors = getNeighborDistrictList(userLoc);
  const districtDisplay = userLoc.district || userLoc.city || 'your area';

  // Detect crop mentioned (supports English, Hindi & Telugu crop keywords)
  const CROP_KEYWORDS = [
    { crop: 'Tomatoes', words: ['tomato', 'tomatoes', 'टमाटर', 'టమోటా', 'టమోటాలు'] },
    { crop: 'Onions', words: ['onion', 'onions', 'प्याज', 'ఉల్లిపాయ', 'ఉల్లిపాయలు'] },
    { crop: 'Potatoes', words: ['potato', 'potatoes', 'आलू', 'బంగాళాదుంప'] },
    { crop: 'Rice', words: ['rice', 'paddy', 'चावल', 'धान', 'బియ్యం', 'వరి'] },
    { crop: 'Maize', words: ['maize', 'corn', 'मक्का', 'మొక్కజొన్న'] },
    { crop: 'Chillies', words: ['chilli', 'chillies', 'chilly', 'chili', 'मिर्च', 'మిరప'] },
    { crop: 'Groundnuts', words: ['groundnut', 'groundnuts', 'peanut', 'मूंगफली', 'వేరుశనగ'] },
  ];
  const detectedCrop = CROP_KEYWORDS.find((c) => c.words.some((w) => q.includes(w)))?.crop || null;

  // Detect intent
  const asksTransport =
    /transport|delivery|pickup|truck|freight|किराया|परिवहन|డెలివరీ|రవాణా/.test(q);
  const asksPrice =
    !asksTransport && /price|rate|mandi|cost|market|भाव|दाम|कीमत|మండి|ధర|రేటు/.test(q);
  const asksRequests =
    /request|pending|offer|order|deal|status|अनुरोध|अभ्यावेदन|అభ్యర్థన|పెండింగ్/.test(q);
  const asksArea =
    /near|nearby|area|district|vizag|visakhapatnam|vizianagaram|vizanagaram|srikakulam|srikakulum|local|पास|नजदीक|क्षेत्र|దగ్గర|ప్రాంతం|జిల్లా/.test(q);
  const asksFind =
    /find|search|buyer|farmer|sell|buy|who|list|match|खरीदार|किसान|बेच|खरीद|కొనుగోలుదారు|రైతు|అమ్మ/.test(q);

  const formatPriorityChain = () => {
    const nice = [districtDisplay, ...neighbors.slice(0, 3).map((n) => n.replace(/\b\w/g, (c) => c.toUpperCase()))];
    return nice.join(' → ');
  };

  let reply = '';
  const suggestions = [];
  const actions = [];

  if (asksPrice) {
    const pool = detectedCrop
      ? db.marketPrices.filter((p) => cropsMatch(p.cropName, detectedCrop))
      : db.marketPrices;
    const withArea = pool
      .map((p) => ({ ...p, areaPriority: getAreaPriority(userLoc, p.location) }))
      .sort(
        (a, b) =>
          a.areaPriority.rank - b.areaPriority.rank ||
          a.areaPriority.subRank - b.areaPriority.subRank ||
          b.pricePerKg - a.pricePerKg
      );
    const highest = [...pool].sort((a, b) => b.pricePerKg - a.pricePerKg)[0];
    const topNearby = withArea.slice(0, 3);

    if (detectedCrop && topNearby.length) {
      const lines = topNearby
        .map(
          (p) =>
            `• ${p.marketName} (${p.location.city}, ${p.areaPriority.shortLabel}): ₹${p.pricePerKg}/kg`
        )
        .join('\n');
      if (lang === 'hi') {
        reply = `नमस्ते दोस्त! ${detectedCrop} के ताज़ा मंडी भाव (${formatPriorityChain()} से):\n${lines}\n\nसबसे अच्छा भाव: ₹${highest.pricePerKg}/kg (${highest.marketName})।`;
      } else if (lang === 'te') {
        reply = `నమస్కారం మిత్రమా! ${detectedCrop} మార్కెట్ ధరలు (${formatPriorityChain()}):\n${lines}\n\nఅత్యధిక ధర: ₹${highest.pricePerKg}/kg (${highest.marketName}).`;
      } else {
        reply = `Here are the latest ${detectedCrop} market prices for your area (${formatPriorityChain()}):\n${lines}\n\nBest price right now: ₹${highest.pricePerKg}/kg at ${highest.marketName}.`;
      }
    } else {
      const summary = CROP_LIST.map((c) => {
        const list = db.marketPrices.filter((p) => cropsMatch(p.cropName, c));
        const top = list.sort((a, b) => b.pricePerKg - a.pricePerKg)[0];
        return top ? `• ${c}: up to ₹${top.pricePerKg}/kg (${top.location.city})` : null;
      })
        .filter(Boolean)
        .join('\n');
      reply =
        lang === 'hi'
          ? `सभी फसलों के बढ़िया मंडी भाव:\n${summary}\n\nकिसी भी फसल का नाम पूछें, मैं आपके पास के भाव बता दूँगा!`
          : lang === 'te'
          ? `అన్ని పంటల మార్కెట్ ధరలు:\n${summary}\n\nఏదైనా పంట పేరు అడగండి, నేను దగ్గరలో ఉన్న ధరలు చెబుతాను!`
          : `Here are the top market prices right now:\n${summary}\n\nAsk me about any specific crop to see nearby prices!`;
    }
    actions.push({
      label: lang === 'hi' ? 'मंडी भाव खोलें' : lang === 'te' ? 'మార్కెట్ ధరలు తెరవండి' : 'Open Market Prices',
      to: isFarmer ? '/farmer/market-prices' : '/buyer/market-prices',
    });
    suggestions.push(
      isFarmer ? `Find ${detectedCrop || 'Tomatoes'} buyers near me` : `Find ${detectedCrop || 'Tomatoes'} farmers near me`,
      'How does transport cost work?'
    );
  } else if (asksTransport) {
    const qtyMatch = q.match(/(\d+)\s*kg/);
    const qty = qtyMatch ? Number(qtyMatch[1]) : 100;
    const estLocal = estimateTransportCost(qty, 35);
    const estNearby = estimateTransportCost(qty, 100);
    if (lang === 'hi') {
      reply = `${qty} किग्रा फसल के लिए अनुमानित ट्रांसपोर्ट:\n• स्थानीय जिला (~35 किमी): ≈ ₹${estLocal}\n• पास का जिला (~100 किमी): ≈ ₹${estNearby}\n\nतीन विकल्प उपलब्ध हैं:\n1. किसान डिलीवरी — किसान ट्रांसपोर्ट देता है\n2. खरीदार पिकअप — खरीदार ट्रांसपोर्ट देता है\n3. साझा ट्रांसपोर्ट — दोनों 50% / 50% बाँटते हैं\n*ये केवल अनुमानित लागत हैं।*`;
    } else if (lang === 'te') {
      reply = `${qty} కిలోల పంటకు అంచనా రవాణా ఖర్చు:\n• మీ జిల్లా (~35 కి.మీ): ≈ ₹${estLocal}\n• పక్క జిల్లా (~100 కి.మీ): ≈ ₹${estNearby}\n\nమూడు విధానాలు ఉన్నాయి:\n1. రైతు డెలివరీ — రైతు చెల్లిస్తారు\n2. కొనుగోలుదారు పికప్ — కొనుగోలుదారు చెల్లిస్తారు\n3. ఉమ్మడి రవాణా — 50% / 50% పంచుకోవడం\n*ఇవి అంచనా ఖర్చులు మాత్రమే.*`;
    } else {
      reply = `Illustrative transport estimate for ${qty} kg:\n• Local district (~35 km est.): ≈ ₹${estLocal}\n• Nearby district (~100 km est.): ≈ ₹${estNearby}\n\nThree arrangements are supported:\n1. Farmer delivers — farmer pays transport\n2. Buyer pickup — buyer pays transport\n3. Shared transportation — split 50% / 50%\n*Actual costs apply only after delivery arrangements are confirmed.*`;
    }
    actions.push({
      label: isFarmer ? 'Find Buyers' : 'Find Farmers',
      to: isFarmer ? '/farmer/find-buyers' : '/buyer/find-farmers',
    });
    suggestions.push('What are Tomato prices today?', 'Show my pending requests');
  } else if (asksRequests) {
    const mine = db.requests.filter((r) =>
      isFarmer ? r.farmerId === req.user.id : r.buyerId === req.user.id
    );
    const pending = mine.filter((r) => ['pending', 'counteroffer'].includes(r.status));
    const accepted = mine.filter((r) => r.status === 'accepted');
    if (lang === 'hi') {
      reply = `आपके अनुरोधों की स्थिति:\n• कुल अनुरोध: ${mine.length}\n• लंबित / काउंटर ऑफ़र: ${pending.length}\n• स्वीकृत: ${accepted.length}\n\nजैसे ही आप किसी अनुरोध को स्वीकार करते हैं, बची हुई मात्रा अपने आप अपडेट हो जाती है!`;
    } else if (lang === 'te') {
      reply = `మీ అభ్యర్థనల స్థితి:\n• మొత్తం అభ్యర్థనలు: ${mine.length}\n• పెండింగ్ / కౌంటర్ ఆఫర్లు: ${pending.length}\n• అంగీకరించినవి: ${accepted.length}\n\nఅభ్యర్థనను అంగీకరించిన వెంటనే మిగిలిన కిలోల స్టాక్ ఆటోమేటిక్‌గా అప్‌డేట్ అవుతుంది!`;
    } else {
      reply = `Here is your request summary:\n• Total requests: ${mine.length}\n• Pending / Counteroffer: ${pending.length}\n• Accepted: ${accepted.length}\n\nGood news: When you accept a request, your remaining crop quantity updates automatically!`;
    }
    actions.push({
      label: lang === 'hi' ? 'मेरे अनुरोध खोलें' : lang === 'te' ? 'నా అభ్యర్థనలు తెరవండి' : 'Open My Requests',
      to: isFarmer ? '/farmer/requests' : '/buyer/requests',
    });
    suggestions.push('Check sample market prices', 'Find matches near my area');
  } else if (asksFind || asksArea || detectedCrop) {
    if (isFarmer) {
      let pool = db.buyerRequirements.filter((r) => r.status === 'active');
      if (detectedCrop) {
        pool = pool.filter(
          (r) =>
            cropsMatch(r.cropName, detectedCrop) ||
            (Array.isArray(r.items) && r.items.some((it) => cropsMatch(it.cropName, detectedCrop)))
        );
      }
      const farmerCrops = db.cropListings.filter((c) => c.farmerId === req.user.id);
      const ranked = pool
        .map((r) => enrichRequirementForFarmer(r, req.user, farmerCrops, db, new Set()))
        .sort(compareAreaFirst)
        .slice(0, 4);

      if (ranked.length === 0) {
        reply = `No active buyers were found for ${detectedCrop || 'that search'}. Try viewing all buyers in **Find Buyers**.`;
      } else {
        const listText = ranked
          .map(
            (r) =>
              `• ${r.buyer?.companyName} — ${r.cropName} (${r.requiredQtyKg} kg @ ₹${r.offeredPricePerKg}/kg) • ${r.location.district} [${r.areaPriority.shortLabel}]`
          )
          .join('\n');
        reply =
          lang === 'hi'
            ? `आपके क्षेत्र प्राथमिकता (${formatPriorityChain()}) के अनुसार शीर्ष खरीदार:\n${listText}`
            : lang === 'te'
            ? `మీ ప్రాంత ప్రాధాన్యత (${formatPriorityChain()}) ప్రకారం టాప్ కొనుగోలుదారులు:\n${listText}`
            : `Top matching buyers prioritized by your area (${formatPriorityChain()}):\n${listText}`;
      }
      actions.push({
        label: lang === 'hi' ? 'खरीदार खोजें' : lang === 'te' ? 'కొనుగోలుదారులను కనుగొనండి' : 'Open Find Buyers',
        to: detectedCrop
          ? `/farmer/find-buyers?q=${encodeURIComponent(detectedCrop)}`
          : '/farmer/find-buyers',
      });
    } else {
      let pool = db.cropListings.filter((c) => c.status === 'active' && c.availableQtyKg > 0);
      if (detectedCrop) {
        pool = pool.filter((c) => cropsMatch(c.cropName, detectedCrop));
      }
      const buyerReqs = db.buyerRequirements.filter((r) => r.buyerId === req.user.id);
      const ranked = pool
        .map((c) => enrichCropForBuyer(c, req.user, buyerReqs, db, new Set()))
        .sort(compareAreaFirst)
        .slice(0, 4);

      if (ranked.length === 0) {
        reply = `No active farmer listings found for ${detectedCrop || 'that search'}.`;
      } else {
        const listText = ranked
          .map(
            (c) =>
              `• ${c.farmer?.fullName} — ${c.cropName} (${c.availableQtyKg} kg @ ₹${c.expectedPricePerKg}/kg) • ${c.location.district} [${c.areaPriority.shortLabel}]`
          )
          .join('\n');
        reply =
          lang === 'hi'
            ? `आपके क्षेत्र प्राथमिकता (${formatPriorityChain()}) के अनुसार शीर्ष किसान:\n${listText}`
            : lang === 'te'
            ? `మీ ప్రాంత ప్రాధాన్యత (${formatPriorityChain()}) ప్రకారం టాప్ రైతులు:\n${listText}`
            : `Top available farmers prioritized by your area (${formatPriorityChain()}):\n${listText}`;
      }
      actions.push({
        label: lang === 'hi' ? 'किसान खोजें' : lang === 'te' ? 'రైతులను కనుగొనండి' : 'Open Find Farmers',
        to: detectedCrop
          ? `/buyer/find-farmers?q=${encodeURIComponent(detectedCrop)}`
          : '/buyer/find-farmers',
      });
    }
    suggestions.push(
      `${detectedCrop || 'Tomatoes'} market price`,
      'Show my pending requests',
      'Transport estimate for 200 kg'
    );
  } else {
    // Helpful default introduction grounded in user's area priority
    if (lang === 'hi') {
      reply = `नमस्ते ${req.user.fullName}! मैं आपका Farm Market Connect AI सहायक हूँ।\n\nमैं आपकी क्षेत्र प्राथमिकता (${formatPriorityChain()}) के अनुसार मदद कर सकता हूँ:\n• पास के खरीदार या किसान खोजना\n• सैंपल मंडी भाव की तुलना\n• ट्रांसपोर्ट लागत का अनुमान\n• लंबित अनुरोधों की स्थिति बताना\n\nआप टाइप या आवाज़ (माइक) से पूछ सकते हैं!`;
    } else if (lang === 'te') {
      reply = `నమస్కారం ${req.user.fullName}! నేను మీ Farm Market Connect AI సహాయకుడిని.\n\nమీ ప్రాంత ప్రాధాన్యత (${formatPriorityChain()}) ఆధారంగా నేను సహాయం చేయగలను:\n• మీ దగ్గర కొనుగోలుదారులు లేదా రైతులను కనుగొనడం\n• నమూనా మార్కెట్ ధరల పోలిక\n• రవాణా ఖర్చు అంచనా\n• పెండింగ్ అభ్యర్థనల స్థితి\n\nమీరు టైప్ చేసి లేదా వాయిస్ (మైక్) ద్వారా అడగవచ్చు!`;
    } else {
      reply = `Hello ${req.user.fullName}! I'm your **Farm Market Connect AI Assistant**.\n\nYour area search priority is set to:\n**${formatPriorityChain()}**\n\nYou can ask me by typing or using the microphone button to:\n• Find nearby ${isFarmer ? 'buyers' : 'farmers'} for any crop\n• Compare sample market prices\n• Estimate transport costs (e.g., "transport for 200 kg")\n• Check your pending requests`;
    }
    suggestions.push(
      isFarmer ? 'Find Tomato buyers near me' : 'Find Tomato farmers near me',
      'Onion market prices',
      'Transport cost for 100 kg',
      'Show my pending requests'
    );
  }

  res.json({
    reply,
    suggestions,
    actions,
    priorityOrder: [districtDisplay, ...neighbors.slice(0, 3)],
  });
});

// ---------- Public User Profile & Reviews / Ratings ----------
app.get('/api/users/:id/profile', requireAuth, (req, res) => {
  const db = loadDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: 'Profile not found.' });
  }
  const { passwordHash, ...safe } = target;
  const ratingSummary = getUserRatingSummary(target.id, db);
  const reviews = (Array.isArray(db.reviews) ? db.reviews : [])
    .filter((rv) => rv.revieweeId === target.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const distanceKm = estimateDistanceKm(req.user.location, target.location);
  const activeListings =
    target.role === 'farmer'
      ? db.cropListings
          .filter((c) => c.farmerId === target.id && c.status === 'active')
          .map((c) => ({
            id: c.id,
            cropName: c.cropName,
            availableQtyKg: c.availableQtyKg,
            expectedPricePerKg: c.expectedPricePerKg,
            qualityGrade: c.qualityGrade,
            preferredCities: c.preferredCities || [],
            preferredMandis: c.preferredMandis || [],
          }))
      : db.buyerRequirements
          .filter((r) => r.buyerId === target.id && r.status === 'active')
          .map((r) => ({
            id: r.id,
            cropName: r.cropName,
            requiredQtyKg: r.requiredQtyKg,
            offeredPricePerKg: r.offeredPricePerKg,
            qualityRequirements: r.qualityRequirements,
            items: r.items || [],
            preferredCities: r.preferredCities || [],
            preferredMandis: r.preferredMandis || [],
          }));

  const completedDealsCount = db.requests.filter(
    (r) =>
      r.status === 'completed' &&
      (r.farmerId === target.id || r.buyerId === target.id)
  ).length;

  res.json({
    profile: {
      ...safe,
      distanceKm,
      avgRating: ratingSummary.avgRating,
      reviewCount: ratingSummary.reviewCount,
      completedDealsCount,
      activeListings,
    },
    reviews,
  });
});

app.post('/api/reviews', requireAuth, (req, res) => {
  const db = loadDb();
  if (!Array.isArray(db.reviews)) db.reviews = [];

  const { requestId, rating, comment = '' } = req.body || {};
  const numRating = Number(rating);

  if (!requestId) {
    return res.status(400).json({ error: 'Request ID is required.' });
  }
  if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
    return res.status(400).json({ error: 'Please choose a star rating from 1 to 5.' });
  }

  const deal = db.requests.find((r) => r.id === requestId);
  if (!deal) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }
  if (deal.farmerId !== req.user.id && deal.buyerId !== req.user.id) {
    return res.status(403).json({ error: 'Only transaction participants can leave a review.' });
  }
  if (deal.status !== 'completed') {
    return res.status(400).json({
      error: 'Reviews can only be submitted after the transaction is marked Completed.',
    });
  }

  const existing = db.reviews.find(
    (rv) => rv.requestId === requestId && rv.reviewerId === req.user.id
  );
  if (existing) {
    return res.status(409).json({ error: 'You have already reviewed this transaction.' });
  }

  const revieweeId = req.user.id === deal.farmerId ? deal.buyerId : deal.farmerId;
  const revieweePortal = req.user.role === 'farmer' ? 'buyer' : 'farmer';
  const reviewerName =
    req.user.role === 'buyer'
      ? req.user.companyName || req.user.fullName
      : req.user.fullName;

  const cleanComment = String(comment || '').trim().slice(0, 600);
  const newReview = {
    id: generateId('rev'),
    requestId,
    reviewerId: req.user.id,
    reviewerName,
    reviewerRole: req.user.role,
    revieweeId,
    cropName: deal.cropName,
    rating: Math.round(numRating),
    comment: cleanComment,
    createdAt: new Date().toISOString(),
  };

  db.reviews.push(newReview);

  // Alert the reviewed farmer/buyer
  pushNotification(db, {
    userId: revieweeId,
    type: 'review',
    title: `New ${newReview.rating}★ Review Received`,
    message: `${reviewerName} rated you ${newReview.rating}/5 for ${deal.cropName} (${deal.code})${cleanComment ? `: "${cleanComment.slice(0, 80)}"` : '.'}`,
    requestId: deal.id,
    link: `/${revieweePortal}/profile`,
  });

  saveDb(db);
  res.status(201).json({
    review: newReview,
    summary: getUserRatingSummary(revieweeId, db),
  });
});

// ---------- Saved Opportunities / Saved Farmers ----------
app.get('/api/saved', requireAuth, (req, res) => {
  const db = loadDb();
  const mySaved = db.savedItems.filter((s) => s.userId === req.user.id);

  if (req.user.role === 'farmer') {
    const farmerCrops = db.cropListings.filter((c) => c.farmerId === req.user.id);
    const savedIds = new Set(mySaved.map((s) => s.itemId));
    const items = mySaved
      .filter((s) => s.itemType === 'requirement')
      .map((s) => {
        const reqmt = db.buyerRequirements.find((r) => r.id === s.itemId);
        if (!reqmt) return null;
        return {
          savedId: s.id,
          savedAt: s.createdAt,
          requirement: enrichRequirementForFarmer(reqmt, req.user, farmerCrops, db, savedIds),
        };
      })
      .filter(Boolean);
    return res.json({ items, myActiveCrops: farmerCrops.filter((c) => c.status === 'active') });
  } else {
    const buyerReqs = db.buyerRequirements.filter((r) => r.buyerId === req.user.id);
    const savedIds = new Set(mySaved.map((s) => s.itemId));
    const items = mySaved
      .filter((s) => s.itemType === 'crop')
      .map((s) => {
        const crop = db.cropListings.find((c) => c.id === s.itemId);
        if (!crop) return null;
        return {
          savedId: s.id,
          savedAt: s.createdAt,
          listing: enrichCropForBuyer(crop, req.user, buyerReqs, db, savedIds),
        };
      })
      .filter(Boolean);
    return res.json({ items, myActiveRequirements: buyerReqs.filter((r) => r.status === 'active') });
  }
});

app.post('/api/saved/toggle', requireAuth, (req, res) => {
  const db = loadDb();
  const { itemType, itemId } = req.body || {};

  const expectedType = req.user.role === 'farmer' ? 'requirement' : 'crop';
  if (itemType !== expectedType || !itemId) {
    return res.status(400).json({ error: 'Invalid bookmark request.' });
  }

  const existingIdx = db.savedItems.findIndex(
    (s) => s.userId === req.user.id && s.itemType === itemType && s.itemId === itemId
  );

  if (existingIdx >= 0) {
    db.savedItems.splice(existingIdx, 1);
    saveDb(db);
    return res.json({ saved: false });
  }

  db.savedItems.push({
    id: generateId('save'),
    userId: req.user.id,
    itemType,
    itemId,
    createdAt: new Date().toISOString(),
  });
  saveDb(db);
  res.json({ saved: true });
});

// ---------- Serve Built Frontend in Production ----------
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// ---------- Fallback Error Handler ----------
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
});

connectDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Farm Market Connect server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Unable to start AgriGrow:', error);
    process.exit(1);
  });
