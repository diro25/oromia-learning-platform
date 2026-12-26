import type { AiProvider, StreamTutorParams } from "./types.js";

export class OllamaProvider implements AiProvider {
  constructor(
    private readonly baseUrl: string,
    private readonly model: string,
  ) {}

  async streamTutorReply(
    params: StreamTutorParams,
    onChunk: (delta: string) => void,
  ): Promise<{ fullText: string; tokenUsage: number }> {
    const messages = [
      { role: "system", content: params.systemPrompt },
      ...params.history.map((turn) => ({
        role: turn.role === "student" ? "user" : "assistant",
        content: turn.content,
      })),
      { role: "user", content: params.userMessage },
    ];
    const response = await fetch(`${this.baseUrl.replace(/\/$/, "")}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: this.model || "qwen2.5:3b", messages, stream: false }),
    });
    if (!response.ok) throw new Error(`Ollama error (${response.status})`);
    const body = await response.json() as { message?: { content?: string } };
    const fullText = body.message?.content ?? "";
    onChunk(fullText);
    return {
      fullText,
      tokenUsage: Math.ceil((params.systemPrompt.length + fullText.length) / 4),
    };
  }
}
