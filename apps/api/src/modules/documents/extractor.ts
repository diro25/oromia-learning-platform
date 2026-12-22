import mammoth from "mammoth";
import JSZip from "jszip";
import { extractText } from "unpdf";
import { sanitizeExtractedText } from "./sanitizer.js";
import type { SupportedDocumentType } from "./validator.js";

export interface ExtractedSection {
  heading: string;
  text: string;
  pageStart?: number;
  pageEnd?: number;
  slideStart?: number;
  slideEnd?: number;
  orderIndex: number;
}

export async function extractDocument(
  buffer: Buffer,
  type: SupportedDocumentType,
): Promise<ExtractedSection[]> {
  if (type === "pdf") {
    const extracted = await extractText(buffer, { mergePages: false });
    const pages = Array.isArray(extracted.text)
      ? extracted.text
      : [extracted.text];
    return pages
      .map((text, index) => ({
        heading: `Page ${index + 1}`,
        text: sanitizeExtractedText(text),
        pageStart: index + 1,
        pageEnd: index + 1,
        orderIndex: index,
      }))
      .filter((section) => section.text.length > 0);
  }

  if (type === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    const text = sanitizeExtractedText(result.value);
    return text ? [{ heading: "Document", text, orderIndex: 0 }] : [];
  }

  if (type === "pptx") {
    const zip = await JSZip.loadAsync(buffer);
    const slides = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .sort(
        (a, b) =>
          Number(a.match(/slide(\d+)\.xml$/)?.[1] ?? 0) -
          Number(b.match(/slide(\d+)\.xml$/)?.[1] ?? 0),
      );

    const sections: ExtractedSection[] = [];
    for (let index = 0; index < slides.length; index += 1) {
      const xml = await zip.file(slides[index])!.async("text");
      const text = sanitizeExtractedText(
        [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)]
          .map((match) => match[1])
          .join("\n"),
      );
      if (text) {
        sections.push({
          heading: `Slide ${index + 1}`,
          text,
          slideStart: index + 1,
          slideEnd: index + 1,
          orderIndex: index,
        });
      }
    }
    return sections;
  }

  return [
    {
      heading: "Document",
      text: sanitizeExtractedText(buffer.toString("utf8")),
      orderIndex: 0,
    },
  ];
}
