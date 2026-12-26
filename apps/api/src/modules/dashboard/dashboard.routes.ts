import { Router } from "express";
import { prisma } from "../../config/db.js";
import { LearningDocumentStatus } from "../../generated/prisma/client.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get("/", async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { studentProfile: true },
    });
    if (!user?.studentProfile) {
      throw new AppError(404, "STUDENT_NOT_FOUND", "Student profile not found");
    }

    const grade = user.studentProfile.grade;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const [subjects, todayLogs, recentActivities, lastProgress, booksBank, recentAttempts] =
      await Promise.all([
        prisma.subject.findMany({
          where: { grade },
          orderBy: { sortOrder: "asc" },
          include: {
            units: {
              include: {
                topics: { include: { progresses: { where: { userId } } } },
              },
            },
            _count: { select: { documents: true, quizzes: true, questions: true } },
          },
        }),
        prisma.studyActivityLog.aggregate({
          where: { userId, createdAt: { gte: startOfToday } },
          _sum: { durationMinutes: true },
        }),
        prisma.studyActivityLog.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            subject: { select: { nameOm: true, nameEn: true, nameAm: true } },
            topic: { select: { titleOm: true, titleEn: true, titleAm: true } },
          },
        }),
        prisma.studentTopicProgress.findFirst({
          where: { userId },
          orderBy: { lastVisitedAt: "desc" },
          include: { topic: { include: { unit: { include: { subject: true } } } } },
        }),
        prisma.learningDocument.findMany({
          where: {
            subject: { grade },
            OR: [{ uploadedById: userId }, { subject: { isVerifiedOeb: true } }],
          },
          orderBy: { createdAt: "desc" },
          take: 12,
          include: {
            subject: { select: { id: true, nameOm: true, nameEn: true, nameAm: true } },
            _count: { select: { chunks: true } },
          },
        }),
        prisma.quizAttempt.findMany({
          where: { studentId: userId },
          orderBy: { completedAt: "desc" },
          take: 5,
          include: {
            quiz: {
              select: {
                id: true,
                subjectId: true,
                title: true,
                subject: { select: { nameOm: true, nameEn: true, nameAm: true } },
              },
            },
          },
        }),
      ]);

    const suggestions: Array<{
      id: string;
      kind: "upload_book" | "take_quiz" | "review_weak_quiz" | "ask_tutor";
      subjectId?: string;
      documentId?: string;
      titleOm: string;
      titleEn: string;
      titleAm: string;
      actionPath: string;
    }> = [];

    const weakAttempt = recentAttempts.find((attempt) => attempt.scorePct < 70);
    if (weakAttempt) {
      suggestions.push({
        id: `weak-${weakAttempt.id}`,
        kind: "review_weak_quiz",
        subjectId: weakAttempt.quiz.subjectId,
        titleOm: `Qabxii ${weakAttempt.scorePct}% fooyyessi: ${weakAttempt.quiz.subject.nameOm} irratti Barsiisaa AI gaafadhu`,
        titleEn: `Boost your ${weakAttempt.scorePct}% score: review ${weakAttempt.quiz.subject.nameEn} with AI Tutor`,
        titleAm: `${weakAttempt.scorePct}% ውጤትዎን ያሻሽሉ፡ ${weakAttempt.quiz.subject.nameAm} ከAI አስጠኚ ጋር ይከልሱ`,
        actionPath: `/tutor?subjectId=${weakAttempt.quiz.subjectId}`,
      });
    }

    const readyBook = booksBank.find((book) => book.status === LearningDocumentStatus.READY);
    if (readyBook) {
      suggestions.push({
        id: `book-${readyBook.id}`,
        kind: "ask_tutor",
        subjectId: readyBook.subjectId,
        documentId: readyBook.id,
        titleOm: `Kitaaba "${readyBook.title}" dubbisi ykn gaaffii irraa qopheessi`,
        titleEn: `Study "${readyBook.title}" or practice questions directly from it`,
        titleAm: `"${readyBook.title}" መጽሐፍን ያንብቡ ወይም ጥያቄዎችን ይለማመዱ`,
        actionPath: `/tutor?subjectId=${readyBook.subjectId}&documentId=${readyBook.id}`,
      });
    }

    const examSubject = subjects.find((subject) =>
      subject._count.questions > 0 || subject.code.endsWith("_MATH") || subject.code.endsWith("_GENERAL_SCIENCE"),
    );
    if (examSubject) {
      suggestions.push({
        id: `quiz-${examSubject.id}`,
        kind: "take_quiz",
        subjectId: examSubject.id,
        titleOm: `Qophii Qorumsa Kutaa ${grade}: Shaakala ${examSubject.nameOm} hojjedhu`,
        titleEn: `Grade ${grade} Exam Prep: Practice ${examSubject.nameEn} questions`,
        titleAm: `የ${grade}ኛ ክፍል ፈተና ዝግጅት፡ የ${examSubject.nameAm} ጥያቄዎችን ይለማመዱ`,
        actionPath: "/quizzes",
      });
    }

    if (booksBank.length === 0) {
      const firstSubject = subjects[0];
      suggestions.push({
        id: "upload-first",
        kind: "upload_book",
        ...(firstSubject ? { subjectId: firstSubject.id } : {}),
        titleOm: `Kitaaba Kutaa ${grade} (PDF/PPTX) olkaa’ii yeroo hunda itti fayyadami`,
        titleEn: `Upload your Grade ${grade} textbook (PDF/PPTX) once to unlock AI Tutor & Quizzes`,
        titleAm: `የ${grade}ኛ ክፍል መጽሐፍዎን (PDF/PPTX) ይጫኑ እና ሁልጊዜ ይጠቀሙበት`,
        actionPath: firstSubject ? `/materials?subjectId=${firstSubject.id}` : "/materials",
      });
    }

    res.json({
      student: {
        username: user.username,
        status: user.status,
        grade,
        preferredLanguage: user.studentProfile.preferredLanguage,
      },
      dailyGoal: {
        targetMinutes: user.studentProfile.dailyGoalMinutes,
        completedMinutesToday: todayLogs._sum.durationMinutes ?? 0,
      },
      continueLearning: lastProgress
        ? {
            subjectId: lastProgress.topic.unit.subject.id,
            subjectNameOm: lastProgress.topic.unit.subject.nameOm,
            subjectNameEn: lastProgress.topic.unit.subject.nameEn,
            topicId: lastProgress.topic.id,
            topicTitleEn: lastProgress.topic.titleEn,
            status: lastProgress.status,
          }
        : null,
      subjects: subjects.map((subject) => {
        const topics = subject.units.flatMap((unit) => unit.topics);
        const completed = topics.filter((topic) => topic.progresses[0]?.status === "COMPLETED").length;
        return {
          id: subject.id,
          code: subject.code,
          grade: subject.grade,
          nameOm: subject.nameOm,
          nameEn: subject.nameEn,
          nameAm: subject.nameAm,
          unitCount: subject.units.length,
          topicCount: topics.length,
          completedTopics: completed,
          documentCount: subject._count.documents,
          questionCount: subject._count.questions,
        };
      }),
      booksBank: booksBank.map((book) => ({
        id: book.id,
        title: book.title,
        status: book.status,
        subjectId: book.subjectId,
        subject: book.subject,
        chunkCount: book._count.chunks,
      })),
      suggestions,
      recentActivities,
    });
  } catch (error) {
    next(error);
  }
});
