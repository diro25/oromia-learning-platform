import { Router } from "express";
import { prisma } from "../../config/db.js";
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

    if (!user || !user.studentProfile) {
      throw new AppError(404, "STUDENT_NOT_FOUND", "Student profile not found");
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [subjects, todayLogs, recentActivities, lastProgress] =
      await Promise.all([
        prisma.subject.findMany({
          where: { grade: user.studentProfile.grade },
          orderBy: { sortOrder: "asc" },
          include: {
            units: {
              include: {
                topics: {
                  include: { progresses: { where: { userId } } },
                },
              },
            },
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
          include: {
            topic: {
              include: {
                unit: { include: { subject: true } },
              },
            },
          },
        }),
      ]);

    res.json({
      student: {
        username: user.username,
        status: user.status,
        grade: user.studentProfile.grade,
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
        const completed = topics.filter(
          (topic) => topic.progresses[0]?.status === "COMPLETED",
        ).length;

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
        };
      }),
      recentActivities,
    });
  } catch (error) {
    next(error);
  }
});
