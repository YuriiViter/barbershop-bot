# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Barbershop Telegram Bot + Admin Panel.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Telegram Bot**: Telegraf (Node.js)
- **Frontend**: React + Vite + Tailwind (admin panel)

## Features

### Telegram Bot (`@workspace/api-server` — bot module)
- `/start` command — service selection (Haircut, Beard, Combo)
- Barber selection from active barbers in DB
- Date selection (next 7 days)
- Time slot selection (09:00–19:00, skips booked slots)
- Booking confirmation stored in PostgreSQL
- `/mybookings` command — view your bookings

### Admin Panel (`@workspace/admin`)
- Dashboard with booking stats (today, this week, pending/confirmed/cancelled)
- Bookings table with status management (confirm / cancel)
- Barbers management (add, toggle active/inactive)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server + Telegraf bot
│   │   └── src/bot/        # Telegram bot logic
│   └── admin/              # React admin panel
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
│       └── src/schema/
│           ├── barbers.ts  # Barbers table
│           └── bookings.ts # Bookings table
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Environment Variables

- `BOT_TOKEN` — Telegram bot token from @BotFather
- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned by Replit)
- `PORT` — Server port (auto-assigned)

## API Routes

- `GET /api/healthz` — health check
- `GET /api/barbers` — list barbers
- `POST /api/barbers` — create barber
- `PATCH /api/barbers/:id` — update barber
- `DELETE /api/barbers/:id` — deactivate barber
- `GET /api/bookings` — list all bookings (with barber name joined)
- `PATCH /api/bookings/:id/status` — update booking status

## Development

- `pnpm --filter @workspace/api-server run dev` — API server + bot
- `pnpm --filter @workspace/admin run dev` — admin panel
- `pnpm --filter @workspace/db run push` — apply DB schema changes
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API types
