# Groomboard

A tablet-friendly web app that replaces the daily "credits" spreadsheet for grooming salons.

- **Daily board**: add each pet with its time, lead groomer and service codes (`r3`, `bo2`, `r1` + `L2-1`, …). Credits split automatically across precut, bath, dry, clipper and scissor.
- **Check-in**: one tap when the pet arrives.
- **Step sign-off**: staff tap a step and pick their name when they finish it. Different people can do different steps on the same dog.
- **Ready for pickup**: a dog turns green once every step that carries credits has a name on it. "Picked up" records the time out.
- **Shop tasks**: cleaning jobs that earn credits (0.5 by default).
- **Totals**: credits per employee and per step, by day and by week.
- **Multi-shop**: every record belongs to a shop. Each shop has its own staff, service codes and credits. Postgres row-level security keeps shops apart, and an owner of several shops can switch between them.
- **Live**: every tablet and phone on the same shop updates within a second (Supabase Realtime).

Stack: Next.js (App Router, React, Tailwind) · Supabase (Postgres, Auth, Realtime) · Vercel.

## Mockup screens (placeholder data)

These screens work, but the hours, goals and pay settings behind them are made up until we have the shop's real hours and know how it pays from credits. Each one shows a purple "Mockup" note. The placeholder numbers live in `src/lib/mock/plan.ts`.

- **Front desk** (`/desk`): arriving, being groomed and ready-for-pickup columns with one-tap check-in and pickup.
- **My day** (`/me`): phone view where a groomer picks their name and signs off their own steps.
- **Reports** (`/reports/*`): credit totals, hours & goals (on pace / behind / overworked), booking capacity (book to 80%, keep 20% open) and a pay draft with three example pay models.
- **All shops** (`/shops`): owner overview of every location.

## Clickable demo

`demo.html` is a single-file build of the whole app with sample data and a fake in-browser backend. Open it in any browser, no setup needed. Rebuild it with `npm run demo` (output: `demo-dist/index.html`).

## Not in this version yet

- Real tables for shifts, credit goals and pay settings (replacing `src/lib/mock/plan.ts`).
- Client and pet records, booking calendar, pickup texts, payroll export.

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com) (free tier is fine). Save the database password somewhere safe.
2. In the project, open **SQL Editor**, and run these two files in order (paste each, then **Run**):
   1. `supabase/migrations/20261204000000_init.sql`
   2. `supabase/migrations/20261204000100_default_service_codes.sql`
3. **Authentication → Sign In / Providers → Email**: leave Email on. For a quick start you can turn **Confirm email** off; otherwise new users must click the link in their email before signing in.
4. **Authentication → URL Configuration**: set **Site URL** to your Vercel URL once you have it (step 2), and add it under **Redirect URLs**.
5. **Project Settings → API Keys**: copy the **Publishable key**. The **Project URL** is on the project's home page (or **Project Settings → Data API**).

### 2. Vercel

1. At [vercel.com](https://vercel.com), **Add New → Project**, and import this GitHub repo. The framework is detected as Next.js.
2. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the Publishable key
3. **Deploy**. Then put the deployed URL into Supabase (step 1.4).

### 3. First shop

1. Open the app, **Create an account**, and sign in.
2. Create a shop in the app. It starts with the default price list and no staff; add staff under **Settings → Staff**.

### 4. Install on a tablet

Open the site in Chrome (Android) or Safari (iPad) and choose **Add to Home screen** / **Install app**.

## Local development

```bash
cp .env.example .env.local   # fill in the two values
npm install
npm run dev
```

Tests:

```bash
npm test                      # credit maths and status rules
# Database isolation tests need a local Postgres 15+:
psql -f supabase/tests/auth_stub.sql -f supabase/migrations/20261204000000_init.sql \
     -f supabase/migrations/20261204000100_default_service_codes.sql -f supabase/tests/rls_test.sql
```

## How credits work

Each service code has credits for each of the five steps; its total is the sum. When a code is added to a pet, its credits are copied onto that pet, so changing a code later doesn't rewrite past days. A step's credits go to whoever signed it off. A step worth 0 credits doesn't need a sign-off.

Default codes come from the client's "credits spread" sheet: `r1–r9`, `bo1–bo10`, `bp1–bp10`, `ss1–ss9` (super shed / perimeter trim), `L2-1…L2-9` and `L3-1…L3-9` (by weight band, 1–19 lbs to 90+), `nt`, `cb`, `cbc`.

Open question: `bo1` is 0.5 in the sheet but 1 in a later walkthrough. The app uses 0.5; change it under **Settings → Service codes**.
