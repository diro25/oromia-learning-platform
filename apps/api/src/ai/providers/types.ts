import type { Language } from "../../generated/prisma/client.js";
import type { RetrievedCitation } from "../retriever.js";

export interface ChatTurn {
  role: "student" | "tutor";
  content: string;
}

export interface StreamTutorParams {
  systemPrompt: string;
  history: ChatTurn[];
  userMessage: string;
  language: Language;
  grade: number;
  mode: "learn" | "homework_help" | "hint" | "example";
  citations: RetrievedCitation[];
}

export interface AiProvider {
  streamTutorReply(
    params: StreamTutorParams,
    onChunk: (delta: string) => void
  ): Promise<{ fullText: string; tokenUsage: number }>;
}