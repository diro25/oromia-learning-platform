import dotenv from "dotenv";
import { defineConfig } from "vitest/config";

const parsed = dotenv.config({ path: ".env" }).parsed ?? {};
const baseUrl = process.env.DATABASE_URL || parsed.DATABASE_URL;

if (!baseUrl) {
  throw new Error("DATABASE_URL is required for API tests");
}

const testUrl = new URL(baseUrl);
testUrl.pathname = "/oromia_learning_test";

export default defineConfig({
  test: {
    fileParallelism: false,
    hookTimeout: 30000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: testUrl.toString(),
    },
  },
});
