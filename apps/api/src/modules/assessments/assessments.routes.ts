import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/db.js";
import { LearningDocumentStatus, QuizType } from "../../generated/prisma/client.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { validateBody } from "../../middleware/validate.js";
import { gradeAnswer } from "./grader.js";
import { ensureStarterBankForSubject, generateQuestionsFromDocument } from "./questionBank.js";
import { recordQuizMastery } from "../learning-path/mastery.js";

export const assessmentsRouter = Router();
assessmentsRouter.use(requireAuth);

const generateQuizSchema = z.object({
  subjectId: z.string().uuid(),
  topicId: z.string().uuid().optional(),
  documentId: z.string().uuid().optional(),
  quizType: z.nativeEnum(QuizType).default(QuizType.PRACTICE),
  questionCount: z.number().int().min(1).max(20).default(5),
  title: z.string().trim().min(2).max(200).optional(),
});

const submitQuizSchema = z.object({
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    answer: z.union([z.string(), z.boolean(), z.number()]),
  })).min(1),
});

assessmentsRouter.post("/generate", validateBody(generateQuizSchema), async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const input = req.body as z.infer<typeof generateQuizSchema>;
    const [profile, subject] = await Promise.all([
      prisma.studentProfile.findUnique({ where: { userId } }),
      prisma.subject.findUnique({ where: { id: input.subjectId } }),
    ]);
    if (!profile) throw new AppError(404, "PROFILE_NOT_FOUND", "Student profile not found");
    if (!subject || subject.grade !== profile.grade) {
      throw new AppError(404, "SUBJECT_NOT_FOUND", "Subject not found for your grade");
    }

    if (input.topicId) {
      const topic = await prisma.curriculumTopic.findFirst({ where: { id: input.topicId, unit: { subjectId: subject.id } } });
      if (!topic) throw new AppError(404, "TOPIC_NOT_FOUND", "Topic not found for this subject");
    }
    if (input.documentId) {
      const document = await prisma.learningDocument.findFirst({
        where: {
          id: input.documentId,
          subjectId: subject.id,
          status: LearningDocumentStatus.READY,
          OR: [{ uploadedById: userId }, { subject: { isVerifiedOeb: true } }],
        },
      });
      if (!document) throw new AppError(404, "DOCUMENT_NOT_FOUND", "Ready document not found for this subject");
    }

    await ensureStarterBankForSubject(subject.id, subject.grade, subject.code);
    const bankQuestions = await prisma.question.findMany({
      where: {
        subjectId: subject.id,
        grade: profile.grade,
        ...(input.topicId ? { topicId: input.topicId } : {}),
        ...(input.documentId ? { documentId: input.documentId } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: input.questionCount,
    });
    const selectedIds = bankQuestions.map((question) => question.id);
    if (selectedIds.length < input.questionCount && input.documentId) {
      selectedIds.push(...await generateQuestionsFromDocument({
        userId,
        subjectId: subject.id,
        documentId: input.documentId,
        grade: profile.grade,
        language: profile.preferredLanguage,
        needed: input.questionCount - selectedIds.length,
      }));
    }
    if (!selectedIds.length) {
      throw new AppError(400, "NO_QUESTIONS_AVAILABLE", "No questions are available for this selection yet. Try uploading a ready document or choosing Mathematics / General Science.");
    }

    const quiz = await prisma.quiz.create({
      data: {
        studentId: userId,
        subjectId: subject.id,
        topicId: input.topicId ?? null,
        documentId: input.documentId ?? null,
        title: input.title ?? `${subject.nameOm} — ${input.quizType.replace(/_/g, " ")}`,
        grade: profile.grade,
        language: profile.preferredLanguage,
        quizType: input.quizType,
        questionIds: selectedIds,
      },
    });
    res.status(201).json({ quiz });
  } catch (error) {
    next(error);
  }
});

assessmentsRouter.get("/attempts/me", async (req, res, next) => {
  try {
    const attempts = await prisma.quizAttempt.findMany({
      where: { studentId: req.auth!.userId },
      orderBy: { completedAt: "desc" },
      take: 25,
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            quizType: true,
            subject: { select: { nameOm: true, nameEn: true, nameAm: true } },
          },
        },
      },
    });
    res.json({ attempts });
  } catch (error) {
    next(error);
  }
});

assessmentsRouter.get("/", async (req, res, next) => {
  try {
    const quizzes = await prisma.quiz.findMany({
      where: { studentId: req.auth!.userId },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        subject: { select: { id: true, nameOm: true, nameEn: true, nameAm: true } },
        attempts: { orderBy: { completedAt: "desc" }, take: 1, select: { id: true, scorePct: true, completedAt: true } },
      },
    });
    res.json({ quizzes });
  } catch (error) {
    next(error);
  }
});

assessmentsRouter.get("/:id", async (req, res, next) => {
  try {
    const quiz = await prisma.quiz.findFirst({
      where: { id: String(req.params.id), studentId: req.auth!.userId },
      include: { subject: { select: { id: true, nameOm: true, nameEn: true, nameAm: true } } },
    });
    if (!quiz) throw new AppError(404, "QUIZ_NOT_FOUND", "Quiz not found");
    const questions = await prisma.question.findMany({
      where: { id: { in: quiz.questionIds } },
      select: { id: true, type: true, difficulty: true, prompt: true, options: true, verificationStatus: true },
    });
    const byId = new Map(questions.map((question) => [question.id, question]));
    res.json({ quiz, questions: quiz.questionIds.map((id) => byId.get(id)).filter(Boolean) });
  } catch (error) {
    next(error);
  }
});

assessmentsRouter.post("/:id/submit", validateBody(submitQuizSchema), async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const quiz = await prisma.quiz.findFirst({ where: { id: String(req.params.id), studentId: userId } });
    if (!quiz) throw new AppError(404, "QUIZ_NOT_FOUND", "Quiz not found");
    const questions = await prisma.question.findMany({ where: { id: { in: quiz.questionIds } } });
    const questionMap = new Map(questions.map((question) => [question.id, question]));
    const { answers } = req.body as z.infer<typeof submitQuizSchema>;
    const answerMap = new Map(answers.map((answer) => [answer.questionId, answer.answer]));
    const results = quiz.questionIds.map((questionId) => {
      const question = questionMap.get(questionId);
      if (!question) return null;
      const studentAnswer = answerMap.get(questionId) ?? "";
      return {
        questionId: question.id,
        prompt: question.prompt,
        studentAnswer,
        ...gradeAnswer({
          type: question.type,
          correctAnswer: question.correctAnswer,
          studentAnswer,
          explanation: question.explanation,
          misconceptionNotes: question.misconceptionNotes,
        }),
      };
    }).filter((result): result is NonNullable<typeof result> => result !== null);
    const totalQuestions = results.length;
    const correctCount = results.filter((result) => result.isCorrect).length;
    const scorePct = totalQuestions ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const attempt = await prisma.$transaction(async (tx) => {
      const saved = await tx.quizAttempt.create({
        data: {
          quizId: quiz.id,
          studentId: userId,
          scorePct,
          correctCount,
          totalQuestions,
          answers: results as unknown as object,
        },
      });
      await tx.studyActivityLog.create({
        data: {
          userId,
          subjectId: quiz.subjectId,
          topicId: quiz.topicId,
          activityType: "quiz_completed",
          durationMinutes: Math.max(5, totalQuestions * 2),
        },
      });
      await recordQuizMastery(tx, { userId, subjectId: quiz.subjectId, topicId: quiz.topicId, scorePct });
      return saved;
    });
    res.json({ attempt, results });
  } catch (error) {
    next(error);
  }
});
