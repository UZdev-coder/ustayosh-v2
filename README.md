# UstaYosh

Mobile-first Telegram Mini-App marketplace for finding and offering local work in Uzbekistan. Built with Next.js 15 (App Router), TypeScript, Tailwind CSS v4, tRPC v11, Drizzle ORM, next-intl, and Vitest.

## Features

- Multilingual UI: Uzbek Latin (`uz-Latn`, default), Uzbek Cyrillic (`uz-Cyrl`), and Russian (`ru`)
- Warm glass light theme and system dark theme (no white theme)
- Listings feed with search, category, region, price filters, and PRO author priority
- Job applications, escrow orders, work submission, release, reviews, and disputes
- Server-side 5-10% commission with idempotent escrow and session versioning
- PRO benefits: feed priority, applicant priority, per-listing view analytics, and profile perks
- Admin panel at `/[locale]/admin` with orders, users, listings, and audit log tabs

## Getting started

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000/uz-Latn`.

## Demo accounts

- User: `jasur@ustayosh.uz` / `demo1234`
- Admin: `admin@ustayosh.uz` / `demo1234`

## Scripts

- `pnpm dev` - start the development server
- `pnpm build` - create a production build
- `pnpm start` - start the production server
- `pnpm typecheck` - run TypeScript checks
- `pnpm lint` - run ESLint
- `pnpm test` - run Vitest tests

## Environment variables

The app uses an in-memory seeded store by default. Optional production integrations:

- `DATABASE_URL` - PostgreSQL connection string for the Drizzle schema in `src/server/db/schema.ts`
- `AUTH_SECRET` - secret used to sign session tokens (set in production)
- `TELEGRAM_WEBHOOK_SECRET` - secret token for the Telegram webhook
- `PAYME_SECRET_KEY` - Payme webhook secret
- `CLICK_SECRET_KEY` - Click webhook secret
