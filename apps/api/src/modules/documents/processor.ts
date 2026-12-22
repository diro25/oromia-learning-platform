import { prisma } from "../../config/db.js";
import { LearningDocumentStatus } from "../../generated/prisma/client.js";
import { chunkSections } from "./chunker.js";
import { extractDocument } from "./extractor.js";
import type { SupportedDocumentType } from "./validator.js";

export async function processDocument(
  documentId: string,
  buffer: Buffer,
  type: SupportedDocumentType,
) {
  await prisma.learningDocument.update({
    where: { id: documentId },
    data: { status: LearningDocumentStatus.PROCESSING, errorMessage: null },
  });

  try {
    const sections = await extractDocument(buffer, type);

    await prisma.$transaction(async (tx) => {
      await tx.documentChunk.deleteMany({ where: { documentId } });
      await tx.documentSection.deleteMany({ where: { documentId } });

      const sectionRows = [];
      for (const section of sections) {
        const row = await tx.documentSection.create({
          data: {
            documentId,
            orderIndex: section.orderIndex,
            heading: section.heading,
            pageStart: section.pageStart ?? null,
            pageEnd: section.pageEnd ?? null,
            slideStart: section.slideStart ?? null,
            slideEnd: section.slideEnd ?? null,
          },
        });
        sectionRows.push(row);
      }

      const chunks = chunkSections(sections);
      for (let index = 0; index < chunks.length; index += 1) {
        const chunk = chunks[index];
        await tx.documentChunk.create({
          data: {
            documentId,
            sectionId: sectionRows[chunk.sectionIndex]?.id ?? null,
            chunkIndex: index,
            text: chunk.text,
            charStart: chunk.charStart,
            charEnd: chunk.charEnd,
            pageNumber: chunk.pageNumber,
            slideNumber: chunk.slideNumber,
          },
        });
      }

      await tx.learningDocument.update({
        where: { id: documentId },
        data: { status: LearningDocumentStatus.READY, errorMessage: null },
      });
    });

    return prisma.learningDocument.findUnique({
      where: { id: documentId },
      include: {
        sections: { orderBy: { orderIndex: "asc" } },
        chunks: { orderBy: { chunkIndex: "asc" } },
      },
    });
  } catch (error) {
    await prisma.learningDocument.update({
      where: { id: documentId },
      data: {
        status: LearningDocumentStatus.FAILED,
        errorMessage:
          error instanceof Error ? error.message : "Document processing failed",
      },
    });
    throw error;
  }
}
