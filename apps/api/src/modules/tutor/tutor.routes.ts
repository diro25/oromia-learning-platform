import { Router } from "express";
import { z } from "zod";
import { retrieveRelevantChunks } from "../../ai/retriever.js";
import { buildTutorSystemPrompt } from "../../ai/promptBuilder.js";
import { getAiProvider } from "../../ai/gateway.js";
import {
  getSafetyRedirectMessage,
  isUnsafeForMinor,
  scrubPii,
} from "../../ai/safety.js";
import type { ChatTurn } from "../../ai/providers/types.js";
import { prisma } from "../../config/db.js";
import { env } from "../../config/env.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";

const chatSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  conversationId: z.string().uuid().optional(),
  subjectId: z.string().uuid().optional(),
  documentId: z.string().uuid().optional(),
  mode: z.enum(["learn", "homework_help", "hint", "example"]).default("learn"),
});

export const tutorRouter = Router();
tutorRouter.use(requireAuth);

tutorRouter.get("/quota", async (req, res, next) => {
  try {
    const { userId } = req.auth!;
    const usageDate = new Date();
    usageDate.setUTCHours(0, 0, 0, 0);
    const usage = await prisma.aiUsageDaily.findUnique({
      where: { userId_usageDate: { userId, usageDate } },
      select: { tutorMessages: true, tokensConsumed: true },
    });
    const used = usage?.tutorMessages ?? 0;
    res.json({
      used,
      limit: env.DAILY_FREE_TUTOR_LIMIT,
      remaining: Math.max(0, env.DAILY_FREE_TUTOR_LIMIT - used),
      tokensConsumed: usage?.tokensConsumed ?? 0,
      resetsAt: new Date(
        usageDate.getTime() + 24 * 60 * 60 * 1000,
      ).toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

tutorRouter.get("/conversations", async (req, res, next) => {
  try {
    const conversations = await prisma.tutorConversation.findMany({
      where: { studentId: req.auth!.userId },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true,
        title: true,
        language: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { messages: true } },
        messages: {
          take: 1,
          orderBy: { createdAt: "desc" },
          select: { content: true, role: true, createdAt: true },
        },
      },
    });
    res.json({ conversations });
  } catch (error) {
    next(error);
  }
});

tutorRouter.get("/conversations/:conversationId", async (req, res, next) => {
  try {
    const conversation = await prisma.tutorConversation.findFirst({
      where: {
        id: String(req.params.conversationId),
        studentId: req.auth!.userId,
      },
      select: {
        id: true,
        title: true,
        language: true,
        createdAt: true,
        updatedAt: true,
        messages: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            role: true,
            content: true,
            citations: true,
            createdAt: true,
          },
        },
      },
    });
    if (!conversation) {
      throw new AppError(
        404,
        "CONVERSATION_NOT_FOUND",
        "Conversation not found",
      );
    }
    res.json({ conversation });
  } catch (error) {
    next(error);
  }
});

tutorRouter.post("/chat", async (req, res, next) => {
  try {
    const input = chatSchema.parse(req.body);
    const { userId } = req.auth!;
    const student = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        status: true,
        studentProfile: {
          select: { grade: true, preferredLanguage: true },
        },
      },
    });
    if (!student?.studentProfile) {
      throw new AppError(404, "STUDENT_NOT_FOUND", "Student profile not found");
    }
    if (student.status !== "ACTIVE") {
      throw new AppError(
        403,
        "ACCOUNT_NOT_ACTIVE",
        "Student account is not active",
      );
    }

    const language = student.studentProfile.preferredLanguage;
    const safeMessage = scrubPii(input.message);
    if (isUnsafeForMinor(safeMessage)) {
      return res.json({
        blocked: true,
        reply: getSafetyRedirectMessage(language),
        citations: [],
      });
    }

    const [subject, document] = await Promise.all([
      input.subjectId
        ? prisma.subject.findFirst({
            where: { id: input.subjectId, grade: student.studentProfile.grade },
          })
        : Promise.resolve(null),
      input.documentId
        ? prisma.learningDocument.findFirst({
            where: {
              id: input.documentId,
              status: "READY",
              subject: { grade: student.studentProfile.grade },
              OR: [
                { uploadedById: userId },
                { subject: { isVerifiedOeb: true } },
              ],
            },
          })
        : Promise.resolve(null),
    ]);
    if (input.subjectId && !subject) {
      throw new AppError(
        404,
        "SUBJECT_NOT_FOUND",
        "Subject not found for this grade",
      );
    }
    if (input.documentId && !document) {
      throw new AppError(404, "DOCUMENT_NOT_FOUND", "Document not found");
    }

    const existingConversation = input.conversationId
      ? await prisma.tutorConversation.findFirst({
          where: { id: input.conversationId, studentId: userId },
          include: {
            messages: {
              orderBy: { createdAt: "desc" },
              take: 10,
            },
          },
        })
      : null;
    if (input.conversationId && !existingConversation) {
      throw new AppError(
        404,
        "CONVERSATION_NOT_FOUND",
        "Conversation not found",
      );
    }

    const effectiveSubjectId =
      input.subjectId ?? existingConversation?.subjectId;
    const effectiveDocumentId =
      input.documentId ?? existingConversation?.documentId;
    const history: ChatTurn[] = (existingConversation?.messages ?? [])
      .slice()
      .reverse()
      .filter(
        (message) => message.role === "student" || message.role === "tutor",
      )
      .map((message) => ({
        role: message.role as ChatTurn["role"],
        content: scrubPii(message.content),
      }));

    const citations = await retrieveRelevantChunks({
      userId,
      grade: student.studentProfile.grade,
      query: safeMessage,
      subjectId: effectiveSubjectId,
      documentId: effectiveDocumentId,
    });
    const promptCitations = citations.map((citation) => ({
      ...citation,
      title: scrubPii(citation.title),
      excerpt: scrubPii(citation.excerpt),
    }));
    const subjectName = subject
      ? language === "OM"
        ? subject.nameOm
        : language === "AM"
          ? subject.nameAm
          : subject.nameEn
      : undefined;
    const [gradeSubjects, gradeBooks] = await Promise.all([
      prisma.subject.findMany({
        where: { grade: student.studentProfile.grade },
        orderBy: { sortOrder: "asc" },
        select: { nameOm: true, nameEn: true, nameAm: true },
      }),
      prisma.learningDocument.findMany({
        where: {
          status: "READY",
          subject: { grade: student.studentProfile.grade },
          OR: [{ uploadedById: userId }, { subject: { isVerifiedOeb: true } }],
        },
        orderBy: { title: "asc" },
        select: { title: true },
        take: 15,
      }),
    ]);
    const verifiedSubjects = gradeSubjects.map((s) =>
      language === "OM" ? s.nameOm : language === "AM" ? s.nameAm : s.nameEn,
    );
    const availableBooks = gradeBooks.map((book) => book.title);
    const systemPrompt = buildTutorSystemPrompt({
      grade: student.studentProfile.grade,
      language,
      subjectName,
      verifiedSubjects,
      availableBooks,
      mode: input.mode,
      citations: promptCitations,
    });

    const usageDate = new Date();
    usageDate.setUTCHours(0, 0, 0, 0);
    await prisma.$transaction(async (tx) => {
      await tx.aiUsageDaily.upsert({
        where: { userId_usageDate: { userId, usageDate } },
        create: { userId, usageDate },
        update: {},
      });
      const reserved = await tx.aiUsageDaily.updateMany({
        where: {
          userId,
          usageDate,
          tutorMessages: { lt: env.DAILY_FREE_TUTOR_LIMIT },
        },
        data: { tutorMessages: { increment: 1 } },
      });
      if (reserved.count !== 1) {
        throw new AppError(
          429,
          "DAILY_LIMIT_REACHED",
          "Daily tutor message limit reached",
        );
      }
    });

    let conversationId = existingConversation?.id;
    try {
      if (!conversationId) {
        const conversation = await prisma.tutorConversation.create({
          data: {
            studentId: userId,
            subjectId: effectiveSubjectId,
            documentId: effectiveDocumentId,
            language,
            title: safeMessage.slice(0, 200),
          },
        });
        conversationId = conversation.id;
      }

      const result = await getAiProvider().streamTutorReply(
        {
          systemPrompt,
          history,
          userMessage: safeMessage,
          language,
          grade: student.studentProfile.grade,
          mode: input.mode,
          citations: promptCitations,
        },
        () => undefined,
      );
      const reply = isUnsafeForMinor(result.fullText)
        ? getSafetyRedirectMessage(language)
        : result.fullText;

      await prisma.$transaction([
        prisma.tutorMessage.create({
          data: {
            conversationId,
            role: "student",
            content: safeMessage,
          },
        }),
        prisma.tutorMessage.create({
          data: {
            conversationId,
            role: "tutor",
            content: reply,
            citations: promptCitations,
            tokenUsage: result.tokenUsage,
            flaggedSafety: reply !== result.fullText,
          },
        }),
        prisma.tutorConversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() },
        }),
        prisma.aiUsageDaily.update({
          where: { userId_usageDate: { userId, usageDate } },
          data: { tokensConsumed: { increment: result.tokenUsage } },
        }),
      ]);

      return res.json({
        conversationId,
        reply,
        citations,
        usage: { tokenUsage: result.tokenUsage },
      });
    } catch (error) {
      await prisma
        .$transaction([
          prisma.aiUsageDaily.updateMany({
            where: { userId, usageDate, tutorMessages: { gt: 0 } },
            data: { tutorMessages: { decrement: 1 } },
          }),
          ...(existingConversation
            ? []
            : conversationId
              ? [
                  prisma.tutorConversation.delete({
                    where: { id: conversationId },
                  }),
                ]
              : []),
        ])
        .catch(() => undefined);
      throw error;
    }
  } catch (error) {
    next(error);
  }
});
