import { Router } from "express";
import multer from "multer";
import { prisma } from "../../config/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { processDocument } from "./processor.js";
import { deleteDocument, saveDocument } from "./storage.js";
import {
  detectDocumentType,
  mimeTypeFor,
  validateFileSize,
  validateZipStructure,
} from "./validator.js";

export const documentsRouter = Router();

documentsRouter.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

documentsRouter.post(
  "/upload",
  upload.single("file"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw new AppError(400, "UPLOAD_ERROR", "A document file is required");
      }

      const subjectId = String(req.body.subjectId ?? "");
      const title = String(req.body.title ?? req.file.originalname).trim();
      if (!subjectId) {
        throw new AppError(400, "VALIDATION_ERROR", "subjectId is required");
      }
      if (!title) {
        throw new AppError(400, "VALIDATION_ERROR", "title is required");
      }

      const subject = await prisma.subject.findUnique({
        where: { id: subjectId },
      });
      if (!subject) {
        throw new AppError(404, "SUBJECT_NOT_FOUND", "Subject not found");
      }

      validateFileSize(req.file.size);
      const type = detectDocumentType(req.file.originalname, req.file.buffer);
      if (type === "docx") await validateZipStructure(req.file.buffer, "word");
      if (type === "pptx") await validateZipStructure(req.file.buffer, "ppt");

      const { storagePath, sha256 } = await saveDocument(
        req.file.buffer,
        mimeTypeFor(type),
      );
      const existing = await prisma.learningDocument.findUnique({
        where: { sha256 },
      });
      if (existing) {
        const reused = await prisma.learningDocument.update({
          where: { id: existing.id },
          data: {
            subjectId,
            uploadedById: req.auth!.userId,
            title,
          },
        });
        return res
          .status(reused.status === "READY" ? 200 : 202)
          .json({ document: reused });
      }

      const document = await prisma.learningDocument.create({
        data: {
          subjectId,
          uploadedById: req.auth!.userId,
          title,
          originalFilename: req.file.originalname,
          mimeType: mimeTypeFor(type),
          sizeBytes: req.file.size,
          sha256,
          storagePath,
        },
      });

      try {
        const processed = await processDocument(
          document.id,
          req.file.buffer,
          type,
        );
        return res.status(201).json({ document: processed });
      } catch (error) {
        await deleteDocument(storagePath);
        throw error;
      }
    } catch (error) {
      next(error);
    }
  },
);

documentsRouter.get("/", async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const subjectId = req.query.subjectId
      ? String(req.query.subjectId)
      : undefined;
    const documents = await prisma.learningDocument.findMany({
      where: {
        ...(subjectId ? { subjectId } : {}),
        OR: [{ uploadedById: userId }, { subject: { isVerifiedOeb: true } }],
      },
      orderBy: { createdAt: "desc" },
      include: {
        subject: true,
        _count: { select: { chunks: true, sections: true } },
      },
    });
    res.json({ documents });
  } catch (error) {
    next(error);
  }
});

documentsRouter.get("/:documentId", async (req, res, next) => {
  try {
    const document = await prisma.learningDocument.findFirst({
      where: {
        id: String(req.params.documentId),
        OR: [
          { uploadedById: req.auth!.userId },
          { subject: { isVerifiedOeb: true } },
        ],
      },
      include: {
        subject: true,
        sections: { orderBy: { orderIndex: "asc" } },
        chunks: { orderBy: { chunkIndex: "asc" } },
      },
    });
    if (!document) {
      throw new AppError(404, "DOCUMENT_NOT_FOUND", "Document not found");
    }
    res.json({ document });
  } catch (error) {
    next(error);
  }
});

documentsRouter.post("/:documentId/sync-units", async (req, res, next) => {
  try {
    const document = await prisma.learningDocument.findFirst({
      where: {
        id: String(req.params.documentId),
        status: "READY",
        OR: [
          { uploadedById: req.auth!.userId },
          { subject: { isVerifiedOeb: true } },
        ],
      },
      include: { sections: { orderBy: { orderIndex: "asc" } } },
    });
    if (!document) {
      throw new AppError(404, "DOCUMENT_NOT_FOUND", "Ready document not found");
    }

    const sections = document.sections.slice(0, 20);
    for (let index = 0; index < sections.length; index++) {
      const heading = sections[index].heading.trim().slice(0, 200);
      if (!heading) continue;
      const unit = await prisma.curriculumUnit.upsert({
        where: {
          subjectId_unitNumber: {
            subjectId: document.subjectId,
            unitNumber: index + 1,
          },
        },
        update: {
          titleOm: heading,
          titleEn: heading,
          titleAm: heading,
          sourceBookTitle: document.title.slice(0, 250),
        },
        create: {
          subjectId: document.subjectId,
          unitNumber: index + 1,
          titleOm: heading,
          titleEn: heading,
          titleAm: heading,
          sourceBookTitle: document.title.slice(0, 250),
        },
      });
      await prisma.curriculumTopic.upsert({
        where: { unitId_orderIndex: { unitId: unit.id, orderIndex: 1 } },
        update: {
          titleOm: heading,
          titleEn: heading,
          titleAm: heading,
        },
        create: {
          unitId: unit.id,
          orderIndex: 1,
          titleOm: heading,
          titleEn: heading,
          titleAm: heading,
        },
      });
    }
    res.json({ syncedUnits: sections.length, subjectId: document.subjectId });
  } catch (error) {
    next(error);
  }
});

documentsRouter.delete("/:documentId", async (req, res, next) => {
  try {
    const document = await prisma.learningDocument.findFirst({
      where: {
        id: String(req.params.documentId),
        uploadedById: req.auth!.userId,
      },
    });
    if (!document) {
      throw new AppError(404, "DOCUMENT_NOT_FOUND", "Document not found");
    }

    await prisma.learningDocument.delete({ where: { id: document.id } });
    await deleteDocument(document.storagePath);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
