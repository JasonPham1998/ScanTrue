# ScanTrue

Scan a barcode in a Canadian store, compare reviews with AI, and get a clear Buy / Skip verdict.

ScanTrue is a mobile app that identifies a product from its barcode, then (in progress) gathers reviews from multiple sources, uses AI to compare them, and shows pros, cons, where sources disagree, possible fake-review flags, and a Buy / Skip / Consider verdict — so you can decide in the aisle, not after reading 200 reviews at home.

**Live API:** https://scantrue-api.onrender.com  
Try it: https://scantrue-api.onrender.com/products/065656913500  
Summary endpoint: https://scantrue-api.onrender.com/products/065656913500/summary

> Note: the API runs on Render Free, so the first request after 15 minutes idle can take 30–60 seconds to wake up. Later requests are fast.

## Current status

Working end-to-end, deployed and shareable:

- Phone scans a barcode with the camera (Expo Go, iOS/Android)
- App calls the public Render API — no local server needed, PC can be off
- API looks the barcode up in cloud PostgreSQL and returns the product
- 201 products seeded: 200 verified daily-use Canadian products + Q-tips test product (`065656913500`)
- `GET /products/:barcode` — product lookup
- `GET /products/:barcode/summary` — cached AI summary, currently returns `summary: null` until summaries are generated
- `reviews` and `summaries` tables created, ready for review fetching and AI generation

In progress / next:

- Fetch reviews from free sources (YouTube / Google / Amazon via free-tier APIs)
- Generate AI summaries with Gemini free tier (Groq fallback), cached in PostgreSQL so a normal scan makes zero AI calls
- Show pros / cons / disagreement / fake-review flag / verdict in the app
- Accounts, scan history, polish

Scope is intentionally small for v1: Canada only, English only, daily-use / electronics products first. No Facebook/TikTok reviews, no translation, no market broadening.

## Tech stack

- **App:** Expo, React Native, TypeScript, `expo-camera` for on-device barcode scanning
- **API:** Node.js, Express, `pg` (node-postgres), `cors`, `dotenv`
- **Database:** PostgreSQL — local for development, Render Postgres in production
- **Hosting:** Render Free web service + Render Postgres, auto-deploy from GitHub `main`
- **AI (planned):** Gemini free tier primary, Groq fallback, summaries cached in PostgreSQL

## Architecture

Clean / layered architecture on both sides, repository pattern on both sides.

App (`app/`):

```text
src/
  domain/
    entities/Product.ts
    repositories/ProductRepository.ts      interface, no framework imports
    usecases/GetProductByBarcode.ts
  data/
    api/apiClient.ts                       API base URL, one place
    repositories/ProductRepositoryImpl.ts  fetch, 60s timeout for Render cold start
  App.tsx                                  camera, scan, lookup, result UI
```

Domain depends on nothing — no React, fetch, or camera imports. Data and presentation depend on domain.

API (`api/`):

```text
server.js                                  entry point, PORT from env
src/
  routes/productRoutes.js                  URL -> controller
  controllers/productController.js         HTTP only: status codes, JSON
  services/productService.js               business logic
  repositories/productRepository.js        SQL only, parameterized queries
  db/pool.js                               shared pg Pool, env config, close on shutdown
db/
  002_reviews_summaries.sql                reviews + summaries schema
```

Request flow: `GET /products/:barcode` → route → controller → service → repository → PostgreSQL → JSON back to the app.

Database:

- `products(barcode, name, brand, category)` — 201 seeded products
- `reviews(id, barcode, source, title, author, rating, review_text, url, external_id, fetched_at)` — one row per fetched review, unique per source
- `summaries(barcode, pros, cons, disagreement, fake_review_flag, verdict, summary_text, model, created_at, updated_at)` — one cached AI summary per product, verdict is `Buy`, `Skip`, or `Consider`

## Run locally

Prerequisites: Node.js, PostgreSQL, Expo Go on your phone.

API:

```powershell
cd api
npm.cmd install
# create api/.env with DB_PASSWORD=<your local Postgres password>
node server.js
# http://localhost:3000/products/065656913500
```

Database setup: create database `scantrue`, create the `products` table, load the 200-product seed SQL in `api/scantrue-200-products-seed.sql/`, then run `api/db/002_reviews_summaries.sql`.

App:

```powershell
cd app
npm.cmd install
npx.cmd expo start --tunnel
```

Scan the QR code with Expo Go, then scan a product barcode. By default the app points at the deployed Render API in `app/src/data/api/apiClient.ts`, so no local API server is needed for the phone test. Change that URL to your PC's LAN address only if you want to test against a local API — note that some home routers block phone-to-PC traffic, which is why the deployed API is the default.

On Windows PowerShell, use `npm.cmd` / `npx.cmd` — plain `npm` / `npx` can be blocked by PowerShell execution policy.

## Deployment

- Render web service, root directory `api`, build `npm install`, start `node server.js`, Free instance
- Render Postgres, Free instance — note: free Postgres expires after 30 days, recreate and re-seed, or move to a non-expiring free database
- Environment variables on Render: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
- `pool.js` reads DB config from env vars with localhost defaults, so the same code runs locally and on Render
- `server.js` reads `PORT` from env, as Render assigns its own port
- Secrets live only in local `.env` (gitignored) and Render env vars — never in code or GitHub

## Roadmap

1. ✅ Scan barcode → product lookup, local API + PostgreSQL, 201 products
2. ✅ Deploy API + database to Render, phone scan works anywhere, shareable via Expo Go
3. ✅ `reviews` + `summaries` tables, summary endpoint with cached-summary response
4. ⏳ Fetch reviews from a free source, store in `reviews`
5. ⏳ Generate AI summaries with Gemini, cache in `summaries`
6. ⏳ App UI for pros / cons / verdict
7. ⏳ Accounts, scan history, polish

## Author

Jason Pham — [github.com/JasonPham1998](https://github.com/JasonPham1998)
