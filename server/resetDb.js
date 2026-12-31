import 'dotenv/config';
import { connectDb, resetDb } from './store.js';

await connectDb();
await resetDb();
console.log('AgriGrow sample database has been reset in MongoDB.');
process.exit(0);
