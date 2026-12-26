import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(3001),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  AI_PROVIDER: z.enum(["mock", "gemini", "openai", "ollama"]).default("mock"),
  OLLAMA_URL: z.string().url().default("http://127.0.0.1:11434"),
  AI_API_KEY: z.string().optional().default(""),
  AI_MODEL: z.string().optional().default(""),
  AI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
  DAILY_FREE_TUTOR_LIMIT: z.coerce.number().int().min(1).default(30),
});

export const env = envSchema.parse(process.env);
