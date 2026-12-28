# ShopPK - Full-Stack E-Commerce Marketplace

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2d3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169e1?logo=postgresql&logoColor=white)
![CI](https://github.com/Sohail-AI-Architect/shoppk/actions/workflows/ci.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

ShopPK is a full-stack Pakistani e-commerce marketplace demo built with Next.js App Router, TypeScript, Prisma/PostgreSQL, and Better Auth. It includes a customer storefront (catalog, cart, checkout, wishlist, account/orders), a real admin dashboard, and optional Stripe/Cloudinary/Google Maps integrations - with a polished light/dark UI.

## What to try

Start with the local catalog and follow a sample product into the cart. Review the demo account restrictions before trying admin operations.

[Inspect CI runs](https://github.com/Sohail-AI-Architect/shoppk/actions)

## Highlights

| Area | What it includes |
|---|---|
| Storefront | Home, category/catalog browsing, search suggestions, product detail, wishlist, cart drawer, checkout, account/orders/addresses |
| Commerce flows | Pricing/coupons, shipping rules, COD checkout, optional Stripe checkout, order lifecycle and tracking |
| Admin dashboard | Overview, products/categories, inventory, orders, customers, coupons, analytics (role-protected) |
| Auth & roles | Better Auth email/password sign-in/sign-up, session-based admin access control |
| Integrations | PostgreSQL + Prisma, Stripe (optional), Cloudinary uploads (optional), Google Maps/Leaflet address picker (optional) |
| UI/UX | ShopPK orange brand, responsive layout, dark/light theme toggle (no-flash), accessible form controls |
| Quality | ESLint + TypeScript + production build CI workflow, env template, screenshots |

## Architecture

```mermaid
flowchart TD
    U[Customer / Admin Browser] --> UI[Next.js App Router UI]
    UI --> THEME[Theme Provider\nDark / Light]
    UI --> STORE[Storefront Pages]
    UI --> ADMIN[Admin Dashboard]

    STORE --> SA[Server Actions / Queries]
    ADMIN --> SA
    STORE --> API[Route Handlers / API]
    ADMIN --> API

    SA --> AUTH[Better Auth Session / Role Checks]
    API --> AUTH
    SA --> PRISMA[Prisma Client]
    API --> PRISMA
    PRISMA --> DB[(PostgreSQL)]

    API --> STRIPE[Stripe\noptional]
    API --> CLOUD[Cloudinary\noptional]
    STORE --> MAPS[Google Maps / Leaflet\noptional]
```

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Backend:** Next.js server actions/route handlers, Prisma ORM
- **Database:** PostgreSQL
- **Auth:** Better Auth (email/password, Prisma adapter)
- **State/UI:** Zustand (cart), next-themes (dark/light), Lucide icons
- **Payments/Uploads/Maps (optional):** Stripe, Cloudinary, Google Maps + Leaflet
- **Tooling:** ESLint, TypeScript, GitHub Actions CI

<details>
<summary>Blank configuration checklist</summary>

Copy only the settings you need into local environment files. Keep credentials outside Git.

| Template | Variable | Local value |
| --- | --- | --- |
| [.env.example](.env.example) | `DATABASE_URL` | |
| [.env.example](.env.example) | `NEXT_PUBLIC_APP_URL` | |
| [.env.example](.env.example) | `AUTH_SECRET` | |

</details>

## Local Setup (npm)

### 1) Install dependencies
```bash
npm ci
```

### 2) Configure environment
Create a local env file from the template:
```bash
cp .env.example .env
```
Fill at least:
- `DATABASE_URL` (PostgreSQL connection string)
- `AUTH_SECRET` (long random secret)
- `NEXT_PUBLIC_APP_URL` (e.g. `http://localhost:3000`)

Optional integrations:
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`

### 3) Set up database
```bash
npx prisma generate
npm run db:migrate
npm run db:seed
```

### 4) Run the app
```bash
npm run dev
```
Open `http://localhost:3000`.

## Demo / Admin Notes

- The seed script creates demo catalog data and an admin user (defaults: `admin@shoppk.pk` / `Admin@1234`, or values from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `.env`).
- Customer flows (cart/checkout/orders) require a configured PostgreSQL database.
- Stripe and Cloudinary are optional; COD and core storefront flows work without them when configured locally.

## Scripts

```bash
npm run dev         # Start Next.js dev server
npm run lint        # ESLint
npm run typecheck   # TypeScript (tsc --noEmit)
npm run build       # Production build
npm run start       # Start production server
npm run db:migrate  # Prisma migrate dev
npm run db:deploy   # Prisma migrate deploy
npm run db:seed     # Seed demo data
```

## Quality Checks

```bash
npx prisma generate
npm run lint
npm run build
npm run typecheck
```

> CI runs the same checks in a build-safe order (`prisma generate` -> `lint` -> `build` -> `typecheck`) with placeholder env values for build only.

## Screenshots

| Cart (Light Mode) | Cart (Dark Mode) |
|---|---|
| ![Cart light](docs/screenshots/home-light.png) | ![Cart dark](docs/screenshots/home-dark.png) |

| Sign Up | Login |
|---|---|
| ![Signup](docs/screenshots/product-catalog.png) | ![Login](docs/screenshots/login.png) |

> Screenshots were captured from static/auth/cart routes in a local production run without a PostgreSQL instance. DB-backed catalog/product/admin pages require a configured `DATABASE_URL`.

## Limitations

- This is a portfolio/demo marketplace, not a production-hardened commerce platform.
- Most data-backed pages require a reachable PostgreSQL database (`DATABASE_URL`).
- Stripe/Cloudinary/Google Maps features depend on valid external credentials.
- No automated end-to-end CI test suite is wired yet (lint/typecheck/build are enforced).

## License

MIT - see [LICENSE](./LICENSE).
