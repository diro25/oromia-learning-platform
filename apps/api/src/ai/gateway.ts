import { env } from "../config/env.js";
import { GeminiProvider } from "./providers/gemini.provider.js";
import { MockAiProvider } from "./providers/mock.provider.js";
import { OllamaProvider } from "./providers/ollama.provider.js";
import { OpenAiProvider } from "./providers/openai.provider.js";
import type { AiProvider } from "./providers/types.js";

export function getAiProvider(): AiProvider {
  if (env.AI_PROVIDER === "gemini" && env.AI_API_KEY) {
    return new GeminiProvider(env.AI_API_KEY, env.AI_MODEL);
  }
  if (env.AI_PROVIDER === "openai" && env.AI_API_KEY) {
    return new OpenAiProvider(env.AI_API_KEY, env.AI_MODEL, env.AI_BASE_URL);
  }
  if (env.AI_PROVIDER === "ollama") {
    return new OllamaProvider(env.OLLAMA_URL, env.AI_MODEL);
  }
  return new MockAiProvider();
}
