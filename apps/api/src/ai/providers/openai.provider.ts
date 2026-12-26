import type { AiProvider, StreamTutorParams } from "./types.js";

export class OpenAiProvider implements AiProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly baseUrl = "https://api.openai.com/v1",
  ) {}

  async streamTutorReply(
    params: StreamTutorParams,
    onChunk: (delta: string) => void,
  ): Promise<{ fullText: string; tokenUsage: number }> {
    const messages = [
      { role: "system", content: params.systemPrompt },
      ...params.history.map((m) => ({
        role: m.role === "student" ? "user" : "assistant",
        content: m.content,
      })),
      { role: "user", content: params.userMessage },
    ];

    const endpoint = `${this.baseUrl.replace(/\/$/, "")}/chat/completions`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.model || "gpt-4o-mini",
        messages,
        stream: true,
        temperature: 0.4,
      }),
    });

    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => "");
      throw new Error(
        `AI provider error (${res.status}): ${text.slice(0, 200)}`,
      );
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:") || trimmed === "data: [DONE]")
          continue;
        const json = JSON.parse(trimmed.slice(5)) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) {
          fullText += delta;
          onChunk(delta);
        }
      }
    }

    return {
      fullText,
      tokenUsage: Math.ceil((params.systemPrompt.length + fullText.length) / 4),
    };
  }
}
