import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import { buildSeedData } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.join(__dirname, 'data', 'db.json');
const DATABASE_NAME = process.env.MONGODB_DB_NAME || 'agrigrow';
const COLLECTION_NAME = 'app_state';

let memoryDb = null;
let client = null;
let stateCollection = null;
let writeQueue = Promise.resolve();

function getStarterReviews() {
  return [
    { id:'rev-1', requestId:'seed-done-1', reviewerId:'buyer-1', reviewerName:'FreshHarvest Foods Pvt Ltd (Sample)', reviewerRole:'buyer', revieweeId:'farmer-1', cropName:'Tomatoes', rating:5, comment:'Very fresh Grade A tomatoes, neatly packed in crates and accurate weight at farm gate.', createdAt:'2026-12-20T10:00:00.000Z' },
    { id:'rev-2', requestId:'seed-done-2', reviewerId:'buyer-3', reviewerName:'Deccan Agro Traders (Sample)', reviewerRole:'buyer', revieweeId:'farmer-1', cropName:'Groundnuts', rating:4, comment:'Good dry pods with low moisture. Smooth loading and polite communication.', createdAt:'2026-12-22T12:30:00.000Z' },
    { id:'rev-3', requestId:'seed-done-3', reviewerId:'farmer-1', reviewerName:'Ramesh Reddy', reviewerRole:'farmer', revieweeId:'buyer-1', cropName:'Tomatoes', rating:5, comment:'Prompt pickup and quick payment after weighing. Very transparent buyer.', createdAt:'2026-12-21T09:15:00.000Z' },
    { id:'rev-4', requestId:'seed-done-4', reviewerId:'farmer-2', reviewerName:'Lakshmi Devi', reviewerRole:'farmer', revieweeId:'buyer-3', cropName:'Rice', rating:4, comment:'Fair pricing and clear transport coordination. Good experience.', createdAt:'2026-12-23T14:00:00.000Z' },
    { id:'rev-5', requestId:'seed-done-5', reviewerId:'buyer-7', reviewerName:'Vizag Fresh Produce Hub (Sample)', reviewerRole:'buyer', revieweeId:'farmer-7', cropName:'Tomatoes', rating:5, comment:'Delivered on time in Visakhapatnam. Uniform bright red tomatoes, zero spoilage.', createdAt:'2026-12-27T08:45:00.000Z' },
    { id:'rev-6', requestId:'seed-done-6', reviewerId:'farmer-7', reviewerName:'Venkatesh Naidu', reviewerRole:'farmer', revieweeId:'buyer-7', cropName:'Tomatoes', rating:5, comment:'Trusted local Vizag buyer! Paid full amount immediately at pickup.', createdAt:'2026-12-27T11:20:00.000Z' },
    { id:'rev-7', requestId:'seed-done-7', reviewerId:'farmer-8', reviewerName:'Padma Kumari', reviewerRole:'farmer', revieweeId:'buyer-8', cropName:'Onions', rating:4, comment:'Good communication and easy delivery in Vizianagaram.', createdAt:'2026-12-26T16:10:00.000Z' },
    { id:'rev-8', requestId:'seed-done-8', reviewerId:'buyer-8', reviewerName:'Uttarandhra Agro Foods (Sample)', reviewerRole:'buyer', revieweeId:'farmer-8', cropName:'Onions', rating:5, comment:'Clean cured red onions packed well. Will buy again.', createdAt:'2026-12-26T17:00:00.000Z' }
  ];
}

export async function connectDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is missing. Add it to your hosting environment variables.');
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const database = client.db(DATABASE_NAME);
  stateCollection = database.collection(COLLECTION_NAME);

  // Import the existing local JSON dataset only when the Atlas state document is absent.
  const existing = await stateCollection.findOne({ _id: 'primary' });
  if (existing?.data) {
    memoryDb = existing.data;
  } else {
    let initialData;
    if (fs.existsSync(DB_FILE)) {
      initialData = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } else {
      initialData = buildSeedData();
    }
    if (!Array.isArray(initialData.reviews)) initialData.reviews = getStarterReviews();
    memoryDb = initialData;
    await stateCollection.replaceOne(
      { _id: 'primary' },
      { _id: 'primary', data: memoryDb, updatedAt: new Date() },
      { upsert: true }
    );
  }
  console.log(`MongoDB connected: ${DATABASE_NAME}.${COLLECTION_NAME}`);
  return memoryDb;
}

export function loadDb() {
  if (!memoryDb) throw new Error('Database is not initialized. Wait for MongoDB connection before accepting requests.');
  return memoryDb;
}

// Existing routes mutate the in-memory state and call saveDb(db). Queue snapshots
// so writes are serialized and do not race each other.
export function saveDb(db = memoryDb) {
  if (!stateCollection) throw new Error('MongoDB is not connected.');
  memoryDb = db;
  const snapshot = structuredClone(db);
  writeQueue = writeQueue
    .then(() => stateCollection.replaceOne(
      { _id: 'primary' },
      { _id: 'primary', data: snapshot, updatedAt: new Date() },
      { upsert: true }
    ))
    .catch((error) => console.error('MongoDB save failed:', error));
  return writeQueue;
}

export async function resetDb() {
  memoryDb = buildSeedData();
  if (!Array.isArray(memoryDb.reviews)) memoryDb.reviews = getStarterReviews();
  await saveDb(memoryDb);
  return memoryDb;
}
