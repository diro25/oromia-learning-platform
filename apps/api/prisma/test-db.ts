import { spawnSync } from "node:child_process";
import dotenv from "dotenv";
import pg from "pg";

const parsed = dotenv.config({ path: ".env" }).parsed ?? {};
const baseUrl = process.env.DATABASE_URL || parsed.DATABASE_URL;

if (!baseUrl) {
  throw new Error("DATABASE_URL is required for test database setup");
}

const testUrl = new URL(baseUrl);
testUrl.pathname = "/oromia_learning_test";

const adminUrl = new URL(testUrl);
adminUrl.pathname = "/postgres";

const admin = new pg.Client({ connectionString: adminUrl.toString() });
await admin.connect();
await admin
  .query('CREATE DATABASE "oromia_learning_test"')
  .catch((error: { code?: string }) => {
    if (error.code !== "42P04") throw error;
  });
await admin.end();

const migrate = spawnSync(
  "npx",
  ["prisma", "migrate", "deploy", "--schema", "prisma/schema.prisma"],
  {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    stdio: "inherit",
  },
);

if (migrate.status !== 0) {
  process.exit(migrate.status ?? 1);
}
