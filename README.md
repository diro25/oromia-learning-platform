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
`apps/api/.env.example` to `apps/api/.env` and set `DATABASE_URL` to your
PostgreSQL connection string. Generate the Prisma client and apply migrations
before starting the API:

```sh
npm run db:generate --workspace @oromia/api
npm run db:deploy --workspace @oromia/api
npm run dev:api
```

`GET /api/health` checks both the API process and its database connection.

Student registration is available at `POST /api/auth/register`. It accepts a
username, password, grade, optional language (`om`, `en`, or `am`), and guardian
email for Grades 1–6. Those younger students remain pending guardian consent;
registration does not sign them in or issue tokens.

Run the API test suite with `npm test --workspace @oromia/api`.
