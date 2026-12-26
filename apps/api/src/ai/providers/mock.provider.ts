import type { AiProvider, StreamTutorParams } from "./types.js";

function pickBestSentences(text: string, query: string): string {
  const words = query.toLowerCase().split(/[\s,?.!;:"'()]+/).filter((word) => word.length >= 3);
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 15);
  if (sentences.length === 0) return text.slice(0, 350);
  return sentences
    .map((sentence) => ({
      sentence,
      hits: words.reduce((count, word) => count + (sentence.toLowerCase().includes(word) ? 1 : 0), 0),
    }))
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 3)
    .map((item) => item.sentence)
    .join(" ");
}

export class MockAiProvider implements AiProvider {
  async streamTutorReply(
    params: StreamTutorParams,
    onChunk: (delta: string) => void,
  ): Promise<{ fullText: string; tokenUsage: number }> {
    const first = params.citations[0];
    const second = params.citations[1];
    const firstExcerpt = first ? pickBestSentences(first.excerpt, params.userMessage) : "";
    const source1 = first
      ? `[Source: ${first.title}${first.pageOrSlide ? `, Page/Slide ${first.pageOrSlide}` : ""}]`
      : null;
    const source2 = second
      ? `[Source: ${second.title}${second.pageOrSlide ? `, Page/Slide ${second.pageOrSlide}` : ""}]`
      : null;
    let reply: string;

    if (params.language === "OM") {
      reply = first
        ? [
            `**Mata-duree (Kutaa ${params.grade}):** ${params.userMessage}`,
            "",
            `**Deebii Barruu Kee Irraa ${source1}:**`,
            firstExcerpt,
            second ? `\n**Dabalataan ${source2}:** ${pickBestSentences(second.excerpt, params.userMessage)}` : "",
            "",
            params.mode === "homework_help"
              ? "**Tarkaanfii Itti Aanu:** Qabxii kana fayyadamuun yaalii kee jalqabaa natti agarsiisi—sirrii ta’uu isaa waliin ilaalla!"
              : "**Qophii Qormaataa:** Yaada kana jecha keetiin himuu ykn shaakala gaaffii irratti gochuu barbaaddaa?",
          ].filter(Boolean).join("\n")
        : [
            `**Kutaa ${params.grade} — Hubachiisa:** Gaaffii "${params.userMessage}" irratti barruun/kitaabni olkaa’ame hin argamne.`,
            "",
            "**Gorsa:** Deebii kitaaba Sirna Barnootaa Oromiyaa irraa argachuuf, dura **Gosa Barnootaa** ykn **Kitaaba (PDF/PPTX)** olkaa’ame filadhu ykn kitaaba kee **Kitaabota fi Barruulee** keessatti olkaa’i.",
          ].join("\n");
    } else if (params.language === "AM") {
      reply = first
        ? `**ርዕስ (ክፍል ${params.grade}):** ${params.userMessage}\n\n**ከተጫነው መጽሐፍ ${source1}:**\n${firstExcerpt}\n\n**የግንዛቤ ጥያቄ:** ይህንን ሃሳብ በራስዎ ቃላት ማብራራት ይችላሉ?`
        : `**ክፍል ${params.grade}:** ለዚህ ጥያቄ የተገኘ የመጽሐፍ ክፍል የለም። እባክዎ ትምህርቱን ወይም የPDF መጽሐፉን በቅድሚያ ይምረጡ።`;
    } else {
      reply = first
        ? `**Topic (Grade ${params.grade}):** ${params.userMessage}\n\n**From your study material ${source1}:**\n${firstExcerpt}${
            second ? `\n\n**Related section ${source2}:** ${pickBestSentences(second.excerpt, params.userMessage)}` : ""
          }\n\n**Check your understanding:** Can you explain this idea in your own words or try a practice quiz?`
        : `**Grade ${params.grade}:** No matching textbook section was found for "${params.userMessage}". Select a subject or upload your Grade ${params.grade} PDF/PPTX in Learning Materials so I can ground answers in your exact book.`;
    }

    for (const part of reply.match(/.{1,40}(\s|$)/gs) ?? [reply]) onChunk(part);
    return { fullText: reply, tokenUsage: Math.ceil((params.userMessage.length + reply.length) / 4) };
  }
}
