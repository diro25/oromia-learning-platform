import type { AiProvider, StreamTutorParams } from "./types.js";

export class OllamaProvider implements AiProvider {
  constructor(
    private readonly baseUrl: string,
    private readonly model: string
  ) {}

  async streamTutorReply(
    params: StreamTutorParams,
    onChunk: (delta: string) => void
  ): Promise<{ fullText: string; tokenUsage: number }> {
    const messages = [
      { role: "system", content: params.systemPrompt },
      ...params.history.map((m) => ({
        role: m.role === "student" ? "user" : "assistant",
        content: m.content,
      })),
      { role: "user", content: params.userMessage },
    ];

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(45000),
        body: JSON.stringify({
          model: this.model || "qwen2.5:1.5b",
          messages,
          stream: false,
          options: { temperature: 0.35, num_predict: 380 },
        }),
      });
    } catch {
      throw new Error("Local AI (Ollama) is not running or timed out. Run 'ollama serve' and try again.");
    }

    if (!res.ok) throw new Error(`Ollama error (${res.status})`);
    const json = (await res.json()) as { message?: { content?: string } };
    const fullText = json.message?.content?.trim() || "No response generated.";
    onChunk(fullText);

    return {
      fullText,
      tokenUsage: Math.ceil((params.systemPrompt.length + fullText.length) / 4),
    };
  }
}
