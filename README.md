# ShopPK — Daraz-style E-commerce Marketplace

A full-stack e-commerce marketplace built with Next.js (App Router), TypeScript, Prisma/PostgreSQL and Better Auth. It includes a complete customer storefront, a real business backend (pricing, coupons, inventory, order lifecycle) and an admin dashboard.

## Features

### Customer storefront
- Home page: hero banner, category rail, flash deals with countdown, featured products
- Catalog: category pages, product listing with brand/price filters, sorting, pagination
- Product detail: image gallery, reviews & ratings, related products, quantity selector
- Search with live suggestions (products + categories)
- Cart (persistent, Zustand + localStorage), cart drawer, wishlist
- Checkout: addresses, coupon validation, shipping rules (free above Rs 3,000), COD or Stripe
- Auth: email/password sign-up, sign-in, account pages (orders, order detail with tracking timeline & cancel, addresses)
- Coupons with usage limits, per-user caps and expiry

### Admin dashboard (`/admin`)
- Overview stats, low stock alerts, recent orders
- Product CRUD with image uploads (Cloudinary signed uploads + manual URL fallback)
- Category manager, inventory adjustments
- Order management: status transitions, payment marking, order detail
- Customers list, coupon management
- Analytics: revenue, orders, top products

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack) + React 19 + TypeScript |
| Styling | Tailwind CSS v4 (`@theme` tokens, `@tailwindcss/postcss`) |
| Database | PostgreSQL via Prisma ORM |
| Auth | Better Auth (credentials, Prisma adapter) |
| State | Zustand (cart, wishlist, UI) |
| Validation | Zod |
| Payments | Stripe (optional) + Cash on Delivery |
| Maps | Google Maps JavaScript API (`@react-google-maps/api`) with Places search + Geocoder; Leaflet/OpenStreetMap fallback when no API key is set |
| Images | Cloudinary upload API, picsum.photos for seed data |

## Getting started

### Prerequisites
- Node.js 20+
- A PostgreSQL database (local, or a free [Neon](https://neon.tech) instance)

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# then fill in DATABASE_URL, AUTH_SECRET (openssl rand -base64 32)
# and NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (Maps JavaScript API + Places enabled,
# used by the interactive address-picker map and its Geocoder)

# 3. Create schema and push migrations
npm run db:migrate   # or: npm run db:deploy for production DBs

# 4. Seed categories, products, coupons, demo users and sample orders
npm run db:seed

# 5. Start the dev server
npm run dev
```

Open http://localhost:3000.

### Demo accounts (created by the seed script)

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@shoppk.pk | Admin@1234 |
| Customer | customer@shoppk.pk | Customer@123 |
| Customer | sara@shoppk.pk | Customer@123 |

Admin dashboard: http://localhost:3000/admin

### Coupons seeded
- `WELCOME10` — 10% off (max Rs 1,500 off), min order Rs 1,500
- `SAVE500` — Rs 500 off, min order Rs 4,000
- `BIGSAVE` — Rs 2,000 off, min order Rs 15,000 (usable twice per user)

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js dev server |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Run Prisma migrations (dev) |
| `npm run db:deploy` | Apply migrations to a production DB |
| `npm run db:seed` | Seed demo data from `prisma/seed.ts` |

## Deployment (Vercel + Neon)

1. Create a Postgres database on [Neon](https://neon.tech) and copy both connection strings (pooled for runtime, direct for migrations).
2. Push the repo to GitHub and import it into [Vercel](https://vercel.com/new).
3. Add the environment variables from `.env.example` in Vercel → Project → Settings → Environment Variables:
   - `DATABASE_URL` / `DATABASE_URL_POOLED`
   - `AUTH_SECRET` (generate a fresh one)
   - `NEXT_PUBLIC_APP_URL` set to your deployed domain
   - Cloudinary keys (optional, needed for admin image uploads)
   - Stripe keys + webhook secret (optional)
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (address-picker map + search + Geocoder)
4. Apply the schema once from your machine against the production URL:
   ```bash
   DATABASE_URL="<prod-url>" npx prisma migrate deploy
   DATABASE_URL="<prod-url>" npm run db:seed   # optional demo data
   ```
5. Deploy. For Stripe, add a webhook endpoint pointing at `https://<your-domain>/api/webhooks/stripe`.

## Project structure

```
src/
  app/
    (store)/            # Customer storefront routes (cart, checkout, wishlist, account…)
    admin/              # Admin dashboard (protected)
    login/ signup/      # Auth pages
    api/                # Route handlers (auth, search, upload signature, Stripe webhook)
  components/
    store/              # Storefront components
    admin/              # Admin components
    ui/                 # Reusable UI primitives (button, dialog, form, select…)
  lib/                  # money, validators, session, auth, prisma clients
  server/
    actions/            # Server actions (auth, cart, checkout, admin, review)
    queries/            # Data-access queries (products, orders, admin analytics)
    orders.ts           # Order placement, cancellation, status timeline
    pricing.ts          # Totals, shipping, coupon logic
prisma/
  schema.prisma
  seed.ts
  migrations/
```
