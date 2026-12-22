import type { ExtractedSection } from "./extractor.js";

export interface DocumentChunkInput {
  sectionIndex: number;
  text: string;
  charStart: number;
  charEnd: number;
  pageNumber: number | null;
  slideNumber: number | null;
}

const CHUNK_SIZE = 1200;
const CHUNK_OVERLAP = 150;

export function chunkSections(
  sections: ExtractedSection[],
): DocumentChunkInput[] {
  const chunks: DocumentChunkInput[] = [];
  let chunkIndex = 0;

  for (const [sectionIndex, section] of sections.entries()) {
    const text = section.text.trim();
    if (!text) continue;

    let start = 0;
    while (start < text.length) {
      const end = Math.min(start + CHUNK_SIZE, text.length);
      chunks.push({
        sectionIndex,
        text: text.slice(start, end).trim(),
        charStart: start,
        charEnd: end,
        pageNumber: section.pageStart ?? null,
        slideNumber: section.slideStart ?? null,
      });
      chunkIndex += 1;
      if (end === text.length) break;
      start = end - CHUNK_OVERLAP;
    }
  }

  return chunks;
}
