import { prisma } from "../config/db.js";
import { LearningDocumentStatus } from "../generated/prisma/client.js";

export interface RetrievedCitation {
  documentId: string;
  title: string;
  pageOrSlide: number | null;
  headingPath: string | null;
  verificationStatus: "CURRICULUM" | "STUDENT_UPLOAD";
  excerpt: string;
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "what",
  "how",
  "why",
  "is",
  "are",
  "in",
  "of",
  "to",
  "a",
  "an",
  "maali",
  "akkam",
  "fi",
  "kan",
  "itti",
  "irra",
  "keessa",
  "maal",
]);

function extractTerms(query: string): string[] {
  return [
    ...new Set(
      query
        .toLowerCase()
        .split(/[\s,?.!;:"'()]+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 2 && !STOP_WORDS.has(w)),
    ),
  ].slice(0, 8);
}

export async function retrieveRelevantChunks(params: {
  userId: string;
  grade: number;
  query: string;
  subjectId?: string | null;
  documentId?: string | null;
  limit?: number;
}): Promise<RetrievedCitation[]> {
  const terms = extractTerms(params.query);
  const limit = params.limit ?? 4;

  const docFilter = {
    status: LearningDocumentStatus.READY,
    subject: { grade: params.grade },
    OR: [{ uploadedById: params.userId }, { subject: { isVerifiedOeb: true } }],
    ...(params.documentId ? { id: params.documentId } : {}),
    ...(params.subjectId ? { subjectId: params.subjectId } : {}),
  };

  // Fetch candidate chunks matching any query term, or fallback to first chunks of a scoped doc
  const candidates = await prisma.documentChunk.findMany({
    where: {
      document: docFilter,
      ...(terms.length > 0
        ? {
            OR: terms.map((term) => ({
              text: { contains: term, mode: "insensitive" as const },
            })),
          }
        : {}),
    },
    take: 40,
    orderBy: { chunkIndex: "asc" },
    include: {
      document: {
        select: { id: true, title: true, uploadedById: true, subjectId: true },
      },
      section: {
        select: { heading: true },
      },
    },
  });

  if (candidates.length === 0) return [];

  const scored = candidates
    .map((chunk) => {
      const lower = chunk.text.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (lower.includes(term)) score += 1;
      }
      if (chunk.document.uploadedById !== params.userId) {
        score += 0.5;
      }
      return { chunk, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({ chunk }) => ({
    documentId: chunk.document.id,
    title: chunk.document.title,
    pageOrSlide: chunk.pageNumber ?? chunk.slideNumber,
    headingPath: chunk.section?.heading ?? null,
    verificationStatus:
      chunk.document.uploadedById === params.userId
        ? "STUDENT_UPLOAD"
        : "CURRICULUM",
    excerpt: chunk.text.slice(0, 700),
  }));
}
