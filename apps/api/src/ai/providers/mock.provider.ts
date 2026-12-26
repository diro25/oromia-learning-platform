import type { AiProvider, StreamTutorParams } from "./types.js";

export class MockAiProvider implements AiProvider {
  async streamTutorReply(
    params: StreamTutorParams,
    onChunk: (delta: string) => void
  ): Promise<{ fullText: string; tokenUsage: number }> {
    const firstCitation = params.citations[0];
    const sourceLine = firstCitation
      ? `[Source: ${firstCitation.title}${firstCitation.pageOrSlide ? `, Page/Slide ${firstCitation.pageOrSlide}` : ""}]`
      : null;

    let reply = "";
    if (params.language === "OM") {
      reply = [
        `**Mata-duree (Kutaa ${params.grade}):** ${params.userMessage}`,
        "",
        `**Ibsa:** Mee yaada kana suuta suutaan waliin haa ilaallu. ${
          firstCitation
            ? `Akka barruu kee keessatti ibsametti ${sourceLine}: "${firstCitation.excerpt.slice(0, 180)}..."`
            : "Gaaffii kanaaf barruun olkaa'ame waan hin argamneef, ibsa waliigalaa irratti hundaa'ee si gargaara."
        }`,
        "",
        `**Qophii hubannoo:** Yaada kana jecha keetiin gabaabsitee natti himuu dandeessaa?`,
        "",
        `*(Hub: Deebiin kun Mock AI mode keessatti hojjetame — yoo AI_PROVIDER=gemini ykn openai fi AI_API_KEY galchite, AI dhugaan ni hojjeta.)*`,
      ].join("\n");
    } else if (params.language === "AM") {
      reply = [
        `**ርዕስ (ክፍል ${params.grade}):** ${params.userMessage}`,
        "",
        `**ማብራሪያ:** ይህንን ሃሳብ ደረጃ በደረጃ እንመልከት። ${
          firstCitation
            ? `በተጫነው ሰነድ መሠረት ${sourceLine}: "${firstCitation.excerpt.slice(0, 180)}..."`
            : "ለዚህ ጥያቄ የተገኘ የመማሪያ ሰነድ ክፍል ስለሌለ በአጠቃላይ ማብራሪያ እረዳዎታለሁ።"
        }`,
        "",
        `**ግንዛቤዎን ያረጋግጡ:** ይህንን በራስዎ ቃላት በአጭሩ መግለጽ ይችላሉ?`,
      ].join("\n");
    } else {
      reply = [
        `**Topic (Grade ${params.grade}):** ${params.userMessage}`,
        "",
        `**Explanation:** Let's break this down step by step. ${
          firstCitation
            ? `Based on your uploaded material ${sourceLine}: "${firstCitation.excerpt.slice(0, 180)}..."`
            : "No uploaded document excerpt matched directly, so here is a general explanation."
        }`,
        "",
        `**Check your understanding:** Can you explain the main idea in one sentence in your own words?`,
      ].join("\n");
    }

    // Stream smoothly in small chunks
    const parts = reply.match(/.{1,30}(\s|$)/gs) ?? [reply];
    for (const part of parts) {
      onChunk(part);
    }

    return {
      fullText: reply,
      tokenUsage: Math.ceil((params.userMessage.length + reply.length) / 4),
    };
  }
}