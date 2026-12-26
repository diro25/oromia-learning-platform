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
  "the", "and", "for", "what", "how", "why", "is", "are", "in", "of", "to", "a", "an",
  "explain", "tell", "me", "about", "define", "maali", "maal", "akkam", "fi", "kan",
  "itti", "irra", "keessa", "ibsi", "natti", "himi", "waan", "yoo",
]);

function stemToken(word: string): string {
  const cleaned = word.replace(/[^a-z0-9\u1200-\u137f’']/gi, "").toLowerCase();
  if (cleaned.length <= 4) return cleaned;
  return cleaned.replace(/(wwan|oota|otaan|tiin|irra|dha|tti|ing|tion|s|aa|ii|oo)$/i, "");
}

function extractTerms(query: string): string[] {
  const raw = query
    .toLowerCase()
    .split(/[\s,?.!;:"'()]+/)
    .map((word) => word.trim())
    .filter((word) => word.length >= 2 && !STOP_WORDS.has(word));
  const expanded = new Set<string>();
  for (const word of raw) {
    expanded.add(word);
    const stem = stemToken(word);
    if (stem.length >= 3) expanded.add(stem);
  }
  return [...expanded].slice(0, 12);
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
  const documentFilter = {
    status: LearningDocumentStatus.READY,
    subject: { grade: params.grade },
    OR: [{ uploadedById: params.userId }, { subject: { isVerifiedOeb: true } }],
    ...(params.documentId ? { id: params.documentId } : {}),
    ...(params.subjectId ? { subjectId: params.subjectId } : {}),
  };

  const include = {
    document: { select: { id: true, title: true, uploadedById: true, subjectId: true } },
    section: { select: { heading: true } },
  } as const;
  let candidates = await prisma.documentChunk.findMany({
    where: {
      document: documentFilter,
      ...(terms.length > 0
        ? { OR: terms.map((term) => ({ text: { contains: term, mode: "insensitive" as const } })) }
        : {}),
    },
    take: 40,
    orderBy: { chunkIndex: "asc" },
    include,
  });

  if (candidates.length === 0 && (params.documentId || params.subjectId)) {
    candidates = await prisma.documentChunk.findMany({
      where: { document: documentFilter },
      take: limit,
      orderBy: { chunkIndex: "asc" },
      include,
    });
  }
  if (candidates.length === 0) return [];

  return candidates
    .map((chunk) => {
      const lower = chunk.text.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (lower.includes(term)) score += term.length >= 5 ? 2 : 1;
      }
      if (chunk.document.uploadedById !== params.userId) score += 0.5;
      return { chunk, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ chunk }) => ({
      documentId: chunk.document.id,
      title: chunk.document.title,
      pageOrSlide: chunk.pageNumber ?? chunk.slideNumber,
      headingPath: chunk.section?.heading ?? null,
      verificationStatus: chunk.document.uploadedById === params.userId ? "STUDENT_UPLOAD" : "CURRICULUM",
      excerpt: chunk.text.slice(0, 900),
    }));
}
