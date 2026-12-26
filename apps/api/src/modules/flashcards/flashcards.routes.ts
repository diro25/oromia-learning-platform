import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/db.js";
import { Language, LearningDocumentStatus } from "../../generated/prisma/client.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { validateBody } from "../../middleware/validate.js";
import { scheduleReview } from "./sm2.js";

export const flashcardsRouter = Router();
flashcardsRouter.use(requireAuth);

const createSchema = z.object({
  subjectId: z.string().uuid(), topicId: z.string().uuid().optional(),
  frontText: z.string().trim().min(2).max(5000), backText: z.string().trim().min(1).max(10000),
  hint: z.string().trim().max(300).optional(), language: z.nativeEnum(Language).default(Language.OM),
});
const reviewSchema = z.object({ quality: z.number().int().min(0).max(5) });
const generateSchema = z.object({ documentId: z.string().uuid(), topicId: z.string().uuid().optional(), limit: z.number().int().min(1).max(50).default(20) });

flashcardsRouter.get("/", async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const subjectId = typeof req.query.subjectId === "string" ? req.query.subjectId : undefined;
    const dueOnly = req.query.due === "true";
    const now = new Date();
    const cards = await prisma.flashcard.findMany({
      where: { ...(subjectId ? { subjectId } : {}), OR: [{ ownerId: userId }, { ownerId: null }] },
      orderBy: { createdAt: "desc" }, take: 100,
      include: { reviewStates: { where: { studentId: userId }, take: 1 } },
    });
    const visible = cards.filter((card) => !dueOnly || !card.reviewStates[0] || card.reviewStates[0].nextReviewAt <= now);
    res.json({ flashcards: visible });
  } catch (error) { next(error); }
});

flashcardsRouter.post("/", validateBody(createSchema), async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const input = req.body as z.infer<typeof createSchema>;
    const profile = await prisma.studentProfile.findUnique({ where: { userId } });
    const subject = await prisma.subject.findFirst({ where: { id: input.subjectId, ...(profile ? { grade: profile.grade } : {}) } });
    if (!subject) throw new AppError(404, "SUBJECT_NOT_FOUND", "Subject not found for your grade");
    if (input.topicId) {
      const topic = await prisma.curriculumTopic.findFirst({ where: { id: input.topicId, unit: { subjectId: subject.id } } });
      if (!topic) throw new AppError(404, "TOPIC_NOT_FOUND", "Topic not found for this subject");
    }
    const flashcard = await prisma.flashcard.create({ data: { ...input, ownerId: userId, grade: subject.grade } });
    res.status(201).json({ flashcard });
  } catch (error) { next(error); }
});

flashcardsRouter.post("/generate", validateBody(generateSchema), async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const { documentId, topicId, limit } = req.body as z.infer<typeof generateSchema>;
    const document = await prisma.learningDocument.findFirst({
      where: { id: documentId, status: LearningDocumentStatus.READY, OR: [{ uploadedById: userId }, { subject: { isVerifiedOeb: true } }] },
      include: { subject: true, chunks: { orderBy: { chunkIndex: "asc" } } },
    });
    if (!document) throw new AppError(404, "DOCUMENT_NOT_FOUND", "Ready document not found or unavailable");
    if (topicId) {
      const topic = await prisma.curriculumTopic.findFirst({ where: { id: topicId, unit: { subjectId: document.subjectId } } });
      if (!topic) throw new AppError(404, "TOPIC_NOT_FOUND", "Topic not found for this subject");
    }
    const sentences = document.chunks.flatMap((chunk) => chunk.text.split(/(?<=[.!?])\s+/u))
      .map((text) => text.replace(/\s+/g, " ").trim()).filter((text) => text.length >= 35 && text.length <= 1500);
    const existing = await prisma.flashcard.findMany({ where: { documentId, ...(topicId ? { topicId } : {}) }, select: { backText: true } });
    const seen = new Set(existing.map((card) => card.backText));
    const candidates = sentences.filter((sentence) => !seen.has(sentence)).slice(0, limit);
    const flashcards = await prisma.$transaction(candidates.map((sentence) => {
      const lead = sentence.split(/\s+/).slice(0, 8).join(" ").replace(/[,:;.]$/, "");
      return prisma.flashcard.create({ data: {
        ownerId: userId, subjectId: document.subjectId, topicId: topicId ?? null, documentId,
        grade: document.subject.grade, frontText: `Recall the key idea about: ${lead}?`, backText: sentence,
      } });
    }));
    res.status(201).json({ createdCount: flashcards.length, flashcards });
  } catch (error) { next(error); }
});

flashcardsRouter.post("/:id/review", validateBody(reviewSchema), async (req, res, next) => {
  try {
    const studentId = req.auth!.userId;
    const flashcardId = String(req.params.id);
    const flashcard = await prisma.flashcard.findFirst({ where: { id: flashcardId, OR: [{ ownerId: studentId }, { ownerId: null }] }, select: { id: true } });
    if (!flashcard) throw new AppError(404, "FLASHCARD_NOT_FOUND", "Flashcard not found");
    const { quality } = req.body as z.infer<typeof reviewSchema>;
    const current = await prisma.flashcardReviewState.findUnique({ where: { studentId_flashcardId: { studentId, flashcardId } } });
    const schedule = scheduleReview(current ?? { easeFactor: 2.5, intervalDays: 0, repetitions: 0 }, quality);
    const state = await prisma.flashcardReviewState.upsert({
      where: { studentId_flashcardId: { studentId, flashcardId } },
      create: { studentId, flashcardId, ...schedule }, update: schedule,
    });
    res.json({ review: state });
  } catch (error) { next(error); }
});
