# Progress Tracker

A daily progress calendar web application where each day can be marked **green** (progressive) or **red** (not progressive) with an optional reflection note of up to **200 words**. Unedited and future days remain **grey**, and past days lock automatically after a **3:00 AM** late-night grace cutoff.

---

## Table of Contents
1. [Product Rules & UX](#product-rules--ux)
2. [Architecture & Design Decisions](#architecture--design-decisions)
3. [Project Structure](#project-structure)
4. [Database & Prisma 7 Setup](#database--prisma-7-setup)
5. [Backend Implementation Details](#backend-implementation-details)
6. [Frontend Implementation Details](#frontend-implementation-details)
7. [Time Tracking & 3:00 AM Edit Window](#time-tracking--300-am-edit-window)
8. [Local Setup (WSL Ubuntu)](#local-setup-wsl-ubuntu)
9. [Tests](#tests)
10. [Deployment (Vercel + Render + Neon)](#deployment-vercel--render--neon)

---

## Product Rules & UX

* **Target Audience & Scale:** Built as a personal tool for up to ~100 users (friends/personal use), optimizing for simplicity, low maintenance, and free-tier hosting.
* **Day States:**
  * **Grey:** Unedited days and future days (cannot be logged in advance).
  * **Green (`GREEN`):** Progressive day.
  * **Red (`RED`):** Not progressive day.
* **Daily Note:** Up to **200 words** (validated via whitespace-delimited word count on both frontend and backend). Calendar tiles show a 2-line clamped preview (`-webkit-line-clamp: 2` + standard `line-clamp: 2`); clicking a day opens a **centered popup modal** (not full-screen) to read or edit the full note.
* **Edit Window (3:00 AM Grace Rule):**
  * **Today** is always editable.
  * Between **`00:00` and `02:59` local time**, **both yesterday and today** are editable so late-night updates before sleep still count for yesterday.
  * At **`03:00` local time**, yesterday locks and becomes read-only.
  * Editable entries can also be reset back to **grey** (`DELETE /api/entries/:date`).
* **Calendar Views:**
  * **Month View:** Classic Monday–Sunday monthly grid with note previews, today highlight, and 3 AM grace badge.
  * **Year View:** 12-month mini-calendar grid showing all months at a glance with per-month `G / R` counts, note indicator dots, click-to-open day popup, and click-month-title to jump directly into that month.
* **Stats Bar:** Current consecutive green-day streak (computed across month boundaries), progressive count, not-progressive count, and Month/Year rate percentage.

---

## Architecture & Design Decisions

### 1. Why SQL (PostgreSQL on Neon + Prisma) instead of NoSQL
* **Initial idea:** A NoSQL key-value layout (`date -> { colour, note }`) or one MongoDB document per user.
* **Why we switched to SQL:**
  * With authentication, entries must be scoped per user (`userId`), not just `date`.
  * A calendar loads **date ranges** (a month or an entire year at once), which fits SQL range queries (`date >= from AND date <= to`) cleanly.
  * Storing one giant document per user pulls all years of history on every load; a normalized `entries` table with a composite unique constraint `@@unique([userId, date])` is simpler and faster.
  * You do **not** need separate `day`, `month`, and `year` columns—a single `YYYY-MM-DD` `date` column handles sorting, uniqueness, and month/year range filtering directly.
* **Why Neon:** Persistent free-tier PostgreSQL without ephemeral disk resets (unlike SQLite on Render's free tier).

### 2. Storing Dates as `"YYYY-MM-DD"` Strings & Semantic Statuses
* Dates are stored as plain `"YYYY-MM-DD"` strings (e.g. `"2026-12-08"`) rather than UTC `DateTime` timestamps (`2026-12-08T00:00:00Z`) so timezone offsets never cause off-by-one-day shifts.
* Statuses are stored semantically (`DayStatus` enum: `GREEN` / `RED` in Postgres, `"green"` / `"red"` in JSON) rather than UI hex color strings.

### 3. Single Repository, Self-Contained `client/` & `server/`
* `client/` and `server/` live in the same Git repository (`progressTracker`) for convenience, **without** importing shared files across each other's folders.
* Keeping each folder self-contained (with its own `package.json` and `tsconfig.json`) lets **Vercel** (`Root Directory: client`) and **Render** (`Root Directory: server`) build and deploy independently with zero monorepo tooling.

### 4. Authentication with Clerk (Core 3)
* Uses Clerk **Core 3** packages: `@clerk/react` (`^6.20.1`) on the frontend and `@clerk/express` (`^2.1.105`) on the backend.
* *(Upgrade note: Clerk Core 3 deprecated `@clerk/clerk-react` in favor of `@clerk/react`, and replaced `<SignedIn>` / `<SignedOut>` with `<Show when="signed-in">` / `<Show when="signed-out">`.)*
* **Why keys appear in both `.env` files:**
  * `VITE_CLERK_PUBLISHABLE_KEY` (`pk_...`) in `client/.env` is public and prefixed with `VITE_` so Vite exposes it to browser code (`<ClerkProvider>`), allowing users to sign in and receive a session JWT.
  * `CLERK_SECRET_KEY` (`sk_...`) + `CLERK_PUBLISHABLE_KEY` (`pk_...`) in `server/.env` are used by `@clerk/express` (`clerkMiddleware()`) to verify the `Authorization: Bearer <token>` JWT and validate requests against your Clerk Frontend API instance. `userId` is always read from `getAuth(req)` on the server—never trusted from the request body.

### 5. Validation Without Extra Libraries
* Rather than adding Zod as an extra dependency, input validation (valid `YYYY-MM-DD` calendar dates, `"green" | "red"` status check, and 200-word limit) is written directly in TypeScript in `server/src/utils/dateWindow.ts` and `server/src/routes/entries.ts`.

---

## Project Structure

```text
progressTracker/
├── .gitignore
├── README.md
├── client/                         # React + Vite + TypeScript frontend
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts              # Dev proxy: /api -> http://localhost:4000
│   └── src/
│       ├── App.tsx                 # Workspace state, Month/Year toggle, Clerk <Show>
│       ├── index.css               # Dark theme, vivid green/red palette, popup & year grid styles
│       ├── main.tsx                # ClerkProvider bootstrap + missing-key setup guard
│       ├── types.ts                # Entry, DayStatus, EditableWindow, EntriesResponse
│       ├── vite-env.d.ts           # Vite import.meta.env types
│       ├── api/
│       │   └── entries.ts          # fetchEntries, saveEntry, deleteEntry (+ X-Timezone & Bearer token)
│       ├── components/
│       │   ├── CalendarGrid.tsx    # Classic 7-column monthly grid
│       │   ├── DayPopup.tsx        # Centered popup modal (edit mode vs read-only mode)
│       │   ├── StatsBar.tsx        # Streak, progressive/not-progressive counts, Month/Year rate
│       │   └── YearGrid.tsx        # 12-month mini-calendar grid for Year view
│       └── utils/
│           └── dateWindow.ts       # Calendar grid builder, 3 AM window, word counter, formatters
└── server/                         # Express + TypeScript + Prisma 7 backend
    ├── .env.example
    ├── package.json                # Includes engines: { node: ">=20.19.0" } for Prisma 7
    ├── prisma.config.ts            # Prisma 7 CLI datasource & migration config
    ├── tsconfig.json
    ├── prisma/
    │   └── schema.prisma           # PostgreSQL Entry model & DayStatus enum
    └── src/
        ├── db.ts                   # PrismaClient singleton using @prisma/adapter-pg (PrismaPg)
        ├── index.ts                # Express app, CORS, /api/health, clerkMiddleware, error handler
        ├── routes/
        │   └── entries.ts          # GET /api/entries, PUT /api/entries/:date, DELETE /api/entries/:date
        └── utils/
            ├── dateWindow.ts       # Date validation, timezone resolution, 3 AM lock, streak calc
            └── dateWindow.test.ts  # Node test suite for dateWindow helpers
```

---

## Database & Prisma 7 Setup

Prisma 7 separates CLI schema/migration configuration from runtime database connections:

1. **`server/prisma/schema.prisma`** defines the `Entry` model mapped to table `entries` (`id`, `user_id`, `date`, `status`, `note`, `created_at`, `updated_at`) with `@@unique([userId, date])` and `@@index([userId, date])`. It intentionally omits `url` from `datasource db` and outputs the generated client to `../src/generated/prisma` (gitignored).
2. **`server/prisma.config.ts`** supplies `datasource.url` (`process.env.DATABASE_URL ?? ""`) for Prisma CLI commands (`prisma generate`, `prisma db push`, `prisma migrate`).
3. **`server/src/db.ts`** instantiates `PrismaClient` using the `@prisma/adapter-pg` driver adapter (`new PrismaPg({ connectionString })`).

---

## Backend Implementation Details

### API Endpoints (`server/src/routes/entries.ts`)

| Method | Path | Auth | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns `{ ok: true }` for health checks (Render). |
| `GET` | `/api/entries?from=YYYY-MM-DD&to=YYYY-MM-DD` | Clerk JWT | Validates `from <= to` (defaults to current month in user's timezone), returns matching entries, active `window`, and `stats.currentStreak`. |
| `PUT` | `/api/entries/:date` | Clerk JWT | Enforces `isDateEditable`, validates `status` (`"green" \| "red"`) and `note` (`<= 200` words), upserts `(userId, date)`. Returns `403` if locked. |
| `DELETE` | `/api/entries/:date` | Clerk JWT | Enforces `isDateEditable`, deletes `(userId, date)` so the day returns to grey/unedited. Returns `403` if locked. |

### Streak Calculation (`calculateCurrentStreak`)
* `GET /api/entries` queries up to the user's most recent 400 `GREEN` dates `<= today` in descending order, so streaks remain accurate across month and year boundaries.
* If `today` is green, the streak counts backwards from `today`; if `today` is still unedited (grey), the streak counts backwards from `yesterday` so an active streak isn't prematurely shown as `0` before the user logs today.

---

## Frontend Implementation Details

* **Calendar Generation (`buildMonthGrid`):** Uses JavaScript's built-in `Date.UTC(...)` rather than any external calendar library or DB date table:
  * `new Date(Date.UTC(year, month - 1, 1)).getUTCDay()` determines the Monday-first leading offset (`(getUTCDay() + 6) % 7`).
  * `new Date(Date.UTC(year, month, 0)).getUTCDate()` returns the exact number of days in any month (handling 28/29/30/31-day months and leap years automatically).
  * `shiftDateString` steps cleanly across month and year boundaries using UTC arithmetic.
* **Vite Proxy & Env Vars:**
  * In `client/.env`, Vite only exposes variables prefixed with `VITE_` to browser code.
  * Leaving `VITE_API_URL` blank in local dev uses `client/vite.config.ts` to proxy `/api/*` to `http://localhost:4000`. In production (Vercel), set `VITE_API_URL` to your Render backend URL.
* **Setup Guard (`client/src/main.tsx`):** Checks whether `VITE_CLERK_PUBLISHABLE_KEY` is configured before mounting `<ClerkProvider>`, displaying a helpful setup notice if `.env` hasn't been filled yet.

---

## Time Tracking & 3:00 AM Edit Window

1. **Timezone Detection:** On every API request, `client/src/api/entries.ts` sends the browser's IANA timezone via the `X-Timezone` header (`Intl.DateTimeFormat().resolvedOptions().timeZone`, e.g. `"Asia/Kolkata"`).
2. **Server-Side Evaluation:** `server/src/utils/dateWindow.ts` validates the timezone (`resolveTimeZone`, falling back to `"UTC"` if invalid) and computes the user's local `today` (`YYYY-MM-DD`) and 24-hour `hour` (`0–23`) from the **server's** `new Date()` via `Intl.DateTimeFormat("en-CA", { ..., hourCycle: "h23" })`.
3. **Grace Window Logic (`getEditableWindow`):**
   * `gracePeriodActive = hour < 3` (`00:00` through `02:59` local time).
   * When active, `graceDate = shiftDateString(today, -1)` and `editableDates = [graceDate, today]`.
   * At `03:00` (`hour >= 3`), `editableDates = [today]` and yesterday locks on both the UI and backend (`403 Forbidden` on `PUT`/`DELETE`).
4. **Live Browser Sync:** `client/src/App.tsx` refreshes `getEditableWindow()` every 60 seconds (`setInterval`) and on `window` `focus` so leaving the tab open past midnight or 3:00 AM updates editable states automatically.

*(Design tradeoff: Reading `X-Timezone` from the request header keeps the schema free of a `users` table and works well for personal/friends usage, though a determined user crafting raw HTTP requests could shift the window by forging `X-Timezone`. Storing a fixed user timezone in Postgres would close that if ever needed.)*

---

## Local Setup (WSL Ubuntu)

> **Important WSL Note:** Because this workspace lives on the WSL filesystem (`~/progressTracker`, accessed from Windows as `\\wsl.localhost\Ubuntu\...`), run `npm` commands inside a **WSL Ubuntu terminal** (not Windows PowerShell) so `node_modules/.bin` permissions, Linux `esbuild` binaries, Vite path resolution, and Prisma 7 (`Node >= 20.19`) work cleanly.

### 1. Prerequisites
* Node.js **`>= 20.19.0`** (e.g., WSL Ubuntu Node `20.20+` or `22 LTS`)
* A [Clerk](https://clerk.com/) application (Core 3 publishable & secret keys)
* A [Neon](https://neon.tech/) PostgreSQL database URL

### 2. Server Setup
```bash
cd ~/progressTracker/server
cp .env.example .env
# Fill in DATABASE_URL, CLERK_PUBLISHABLE_KEY, and CLERK_SECRET_KEY in server/.env

npm install
npm run prisma:generate
npm run prisma:push
npm run dev
```
The API server starts on `http://localhost:4000`.

### 3. Client Setup (Second Terminal Tab)
```bash
cd ~/progressTracker/client
cp .env.example .env
# Fill in VITE_CLERK_PUBLISHABLE_KEY in client/.env (leave VITE_API_URL empty for local dev)

npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Tests

The backend includes unit tests covering strict calendar validation, leap-year/month-boundary shifting, the 3:00 AM grace window across timezones, word counting, and streak calculation:

```bash
cd ~/progressTracker/server
npm test
```

---

## Deployment (Vercel + Render + Neon)

### 1. Database (Neon)
* Create a Neon PostgreSQL project and copy the pooled/direct connection string (`?sslmode=require`) for `DATABASE_URL`.

### 2. Backend (Render Web Service)
* Connect this repository and set **Root Directory** to `server`.
* **Build Command:** `npm install && npm run build` *(runs `prisma generate && tsc`)*
* **Start Command:** `npx prisma db push && npm start`
* **Environment Variables:**
  * `DATABASE_URL` — Neon PostgreSQL connection string
  * `CLERK_PUBLISHABLE_KEY` — Clerk publishable key (`pk_live_...` or `pk_test_...`)
  * `CLERK_SECRET_KEY` — Clerk secret key (`sk_live_...` or `sk_test_...`)
  * `CLIENT_URL` — Your deployed Vercel URL (e.g., `https://progress-tracker.vercel.app`; supports comma-separated origins)

### 3. Frontend (Vercel)
* Import the same repository and set **Root Directory** to `client`.
* **Framework Preset:** Vite (`npm run build`, output directory `dist`).
* **Environment Variables:**
  * `VITE_CLERK_PUBLISHABLE_KEY` — Clerk publishable key (`pk_live_...` or `pk_test_...`)
  * `VITE_API_URL` — Your deployed Render backend URL (e.g., `https://your-api.onrender.com`)
