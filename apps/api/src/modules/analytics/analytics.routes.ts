import { Router } from "express";
import { prisma } from "../../config/db.js";
import { requireAuth } from "../../middleware/auth.js";

export const analyticsRouter = Router();
analyticsRouter.use(requireAuth);

analyticsRouter.get("/summary", async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const days = Math.min(90, Math.max(1, Number(req.query.days ?? 14)));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const now = new Date();

    const profile = await prisma.studentProfile.findUnique({ where: { userId } });
    const grade = profile?.grade ?? 8;

    const [subjects, logs, attempts, flashcards] = await Promise.all([
      prisma.subject.findMany({
        where: { grade },
        orderBy: { sortOrder: "asc" },
        include: {
          units: {
            include: {
              topics: { include: { progresses: { where: { userId } } } },
            },
          },
        },
      }),
      prisma.studyActivityLog.findMany({
        where: { userId, createdAt: { gte: since } },
        select: { subjectId: true, durationMinutes: true, createdAt: true },
      }),
      prisma.quizAttempt.findMany({
        where: { studentId: userId, completedAt: { gte: since } },
        orderBy: { completedAt: "desc" },
        include: { quiz: { select: { subjectId: true, title: true } } },
      }),
      prisma.flashcard.findMany({
        where: { grade, OR: [{ ownerId: userId }, { ownerId: null }] },
        include: { reviewStates: { where: { studentId: userId }, take: 1 } },
      }),
    ]);

    const studyTimeMinutes = logs.reduce((sum, l) => sum + l.durationMinutes, 0);
    const daysStudied = new Set(logs.map((l) => l.createdAt.toISOString().slice(0, 10))).size;

    const totalAttempts = attempts.length;
    const averageScorePct =
      totalAttempts > 0
        ? Math.round(attempts.reduce((sum, a) => sum + a.scorePct, 0) / totalAttempts)
        : 0;
    const bestScorePct =
      totalAttempts > 0 ? Math.max(...attempts.map((a) => Math.round(a.scorePct))) : 0;

    const flashcardsDue = flashcards.filter(
      (c) => !c.reviewStates[0] || c.reviewStates[0].nextReviewAt <= now
    ).length;

    const subjectPerformance = subjects.map((s) => {
      const sLogs = logs.filter((l) => l.subjectId === s.id);
      const sAttempts = attempts.filter((a) => a.quiz.subjectId === s.id);
      const topics = s.units.flatMap((u) => u.topics);
      const topicsCompleted = topics.filter((t) => t.progresses[0]?.status === "COMPLETED").length;

      const avgScorePct =
        sAttempts.length > 0
          ? Math.round(sAttempts.reduce((sum, a) => sum + a.scorePct, 0) / sAttempts.length)
          : null;

      return {
        subjectId: s.id,
        nameOm: s.nameOm,
        nameEn: s.nameEn,
        nameAm: s.nameAm,
        studyMinutes: sLogs.reduce((sum, l) => sum + l.durationMinutes, 0),
        quizAttempts: sAttempts.length,
        avgScorePct,
        topicsCompleted,
        totalTopics: topics.length,
        needsImprovement: avgScorePct !== null && avgScorePct < 70,
      };
    });

    const weakAreas = subjectPerformance.filter((s) => s.needsImprovement);

    res.json({
      grade,
      days,
      studyTimeMinutes,
      daysStudied,
      quizStats: { totalAttempts, averageScorePct, bestScorePct },
      flashcardsDue,
      subjectPerformance,
      weakAreas,
    });
  } catch (err) {
    next(err);
  }
});
