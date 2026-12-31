# Farm Market Connect

**Grow Better. Compare Smarter. Sell Better.**

A responsive, two-sided agricultural marketplace connecting farmers who sell crops with companies, food processors, wholesalers, retailers, supermarkets, and exporters looking to buy crops.

## Key Features

- **Role-based Authentication**: Separate Farmer and Buyer registration, login, profile editing, and strict frontend + backend access control.
- **Farmer Portal (8 pages)**: Dashboard (universal search, overview stats, recommended buyers, latest sample prices, saved opportunities), My Profile, My Crops (multi-crop CRUD + partial selling), Find Buyers (filters, sort, rule-based match badge & reasons), Market Prices, My Requests, Messages, Saved Opportunities.
- **Buyer Portal (8 pages)**: Dashboard (universal search, stats, recommended farmers, recent crop listings table, latest sample prices, saved farmers), Company Profile, Find Farmers (filters, sort, match badge & reasons), My Requirements (CRUD + fulfillment tracking), Market Prices, My Requests, Messages, Saved Farmers.
- **Rule-Based Matching Engine**: Evaluates crop compatibility, quantity satisfaction (mandatory for complete match labels), illustrative distance, price gap, and quality grade — displaying **Excellent Match**, **Good Match**, or **Partial Match** with transparent reasons and gaps.
- **Transportation Cost Estimator**: Supports **Buyer pickup**, **Farmer delivers**, and **Shared transportation** (50/50) with estimated crop value, transport cost, farmer proceeds, and buyer total cost.
- **Mutual Requests & Partial Selling**: Incoming/outgoing requests, Pending / Accepted / Rejected / Counteroffer / Completed / Cancelled workflow, duplicate-request prevention, separate Completed action that automatically deducts remaining crop quantity and requirement quantity.
- **Request-Linked Messaging**: Keeps conversations tied directly to active/past requests.
- **Persistent Storage**: File-backed JSON database (`server/data/db.json`) with atomic writes and hashed passwords (`scrypt`).

## Sample Demonstration Accounts

- **Farmer**: `ramesh.farmer@demo.local` / `demo123`
- **Buyer**: `buyer@demo.local` / `demo123`

*(You can also click **Demo Farmer** / **Demo Buyer** directly on the Sign In page, or register a brand-new account.)*

> **Sample Data Notice**: Preloaded crops, buyer requirements, mandi prices, distances, and transport estimates are fictional sample data created for demonstration only — not live market prices or exact logistics quotes.

## Running Locally

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend API (Express): `http://localhost:3001`

### Production Build & Start (Single Server)

```bash
npm run build
npm start
```

Open `http://localhost:3001`.

### Reset Sample Database

```bash
npm run reset-db
```

## Deploying Online

A `render.yaml` file is included for one-click deployment on Render (or any Node.js host):
- Build command: `npm install && npm run build`
- Start command: `npm start`
