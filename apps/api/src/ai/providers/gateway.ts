import { env } from "../../config/env.js";
import { GeminiProvider } from "./gemini.provider.js";
import { MockAiProvider } from "./mock.provider.js";
import { OpenAiProvider } from "./openai.provider.js";
import type { AiProvider } from "./types.js";

export function getAiProvider(): AiProvider {
  if (env.AI_PROVIDER === "gemini" && env.AI_API_KEY) {
    return new GeminiProvider(env.AI_API_KEY, env.AI_MODEL);
  }
  if (env.AI_PROVIDER === "openai" && env.AI_API_KEY) {
    return new OpenAiProvider(env.AI_API_KEY, env.AI_MODEL);
  }
  return new MockAiProvider();
}
