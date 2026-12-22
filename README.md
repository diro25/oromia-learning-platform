# Oromia Learning Platform

The project is an npm-workspaces monorepo:

- `apps/web` — React, TypeScript, Vite, and Tailwind CSS frontend.
- `apps/api` — Express and TypeScript backend.

## Getting started

```sh
npm install
```

Run each app in its own terminal:

```sh
npm run dev:api
npm run dev:web
```

The frontend runs on Vite's local development server and proxies `/api` requests
to the backend. The backend currently exposes `GET /api/health` as a foundation
check; product features will be added in later steps. Build both workspaces with
`npm run build`.

The API's Prisma schema is in `apps/api/prisma/schema.prisma`. Copy
`apps/api/.env.example` to `apps/api/.env` and set `DATABASE_URL` before running
database migrations with `npm run db:migrate --workspace @oromia/api`.
