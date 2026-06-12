# ClearSpend — Finance Tracker

A finance tracker with features you won't find on every other app.

## What makes it different

| Feature | What it does |
|---|---|
| **True Cost** | Enter your hourly rate and every purchase shows as "2h 30m of work" |
| **Impulse Guard** | Adds a 48-hour cooling period before any impulse buy; tracks money saved from resisted urges |
| **Regret Meter** | Rate past purchases 1–5 stars; see which spending *categories* you consistently regret |
| **Subscription Radar** | Track subscriptions with a usage rating; surfaces a "Subscription Guilt Score" |
| **Financial Personality** | Data-driven badge computed from your real patterns ("Weekend Splurger", "Subscription Hoarder", etc.) |

## Stack

- **Backend:** Node.js + Express + TypeScript + `node:sqlite` (built-in, no install)
- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS + TanStack Query + Recharts
- **Tests:** Playwright (E2E)

## Getting started

```bash
# Install all dependencies
npm install

# Run server + client in parallel (two terminals or one with concurrently)
npm run dev
```

- API: http://localhost:3001
- App: http://localhost:5173

Set your hourly rate at http://localhost:5173/settings to unlock True Cost badges everywhere.

## Running E2E tests

```bash
# From the repo root
npm test

# Or from the tests directory with interactive UI
cd tests
npx playwright test --ui
```

Tests start the server and client automatically (separate test database `tests/test.db`).

## Project structure

```
.
├── server/         Express API + SQLite (node:sqlite, zero compilation)
│   └── src/
│       ├── db.ts                  Schema init + seeders
│       └── routes/                One file per resource
├── client/         React + Vite SPA
│   └── src/
│       ├── pages/                 Dashboard, Transactions, ImpulseGuard, RegretMeter, Subscriptions, Insights, Settings
│       ├── components/            Layout, TrueCostBadge, TransactionForm
│       ├── hooks/useSettings.ts   Reads hourly_rate globally
│       └── api.ts                 Typed fetch wrappers
└── tests/          Playwright E2E
    └── e2e/
        ├── transactions.spec.ts   CRUD + filtering + balance math
        ├── true-cost.spec.ts      Hours calculation at specific rates
        ├── impulse-guard.spec.ts  Cooling period + resist/convert flows
        ├── regret-meter.spec.ts   Rating + category score math
        └── dashboard.spec.ts      Budget warnings + subscription guilt + personality
```
