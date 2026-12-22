const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF\u0000]/g;
const DELIMITER_TAGS_REGEX =
  /<\/?(system|assistant|retrieved_context|instructions?)[^>]*>|<\|[^|]+\|>/gi;

export function sanitizeExtractedText(raw: string): string {
  return raw
    .replace(ZERO_WIDTH_REGEX, "")
    .replace(DELIMITER_TAGS_REGEX, "[removed-tag]")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
