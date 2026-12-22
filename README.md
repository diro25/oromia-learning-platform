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
PostgreSQL connection string and replace `JWT_ACCESS_SECRET` with a random
secret of at least 32 bytes. Generate the Prisma client, apply migrations, and
seed the confirmed Grade 7–8 subjects before starting the API:

```sh
npm run db:generate --workspace @oromia/api
npm run db:migrate --workspace @oromia/api
npm run db:seed --workspace @oromia/api
npm run dev:api
```

`GET /api/health` checks both the API process and its database connection.

Student registration is available at `POST /api/auth/register`. It accepts a
username, password, grade, optional language (`om`, `en`, or `am`), and guardian
email for Grades 1–6. Language codes are case-insensitive. Those younger
students remain pending guardian consent and receive no access token; active
Grade 7–8 students receive a short-lived access token on registration.

Students can sign in at `POST /api/v1/auth/login`. Curriculum and dashboard
endpoints require an access token: `GET /api/v1/curriculum/subjects`,
`GET /api/v1/curriculum/subjects/:subjectId`,
`POST /api/v1/curriculum/topics/:topicId/progress`, and
`GET /api/v1/dashboard`. Grade 1–6 accounts cannot use full-access APIs before
guardian consent is verified.

The database supports profile grades 1–12 for future expansion; only verified
Grade 7–8 subjects are seeded at this stage. Run the API test suite with
`npm test --workspace @oromia/api`.
