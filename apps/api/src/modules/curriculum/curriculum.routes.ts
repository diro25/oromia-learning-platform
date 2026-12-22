import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/db.js";
import { TopicProgressStatus } from "../../generated/prisma/client.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { validateBody } from "../../middleware/validate.js";

export const curriculumRouter = Router();
curriculumRouter.use(requireAuth);

const progressSchema = z.object({
  status: z.nativeEnum(TopicProgressStatus),
  durationMinutes: z.number().int().min(1).max(120).default(10),
});

curriculumRouter.get("/subjects", async (req, res, next) => {
  try {
    const profile = await prisma.studentProfile.findUnique({
      where: { userId: req.auth!.userId },
    });
    const grade = req.query.grade
      ? Number(req.query.grade)
      : (profile?.grade ?? 7);

    const subjects = await prisma.subject.findMany({
      where: { grade },
      orderBy: { sortOrder: "asc" },
      include: {
        units: {
          include: {
            topics: {
              include: {
                progresses: { where: { userId: req.auth!.userId } },
              },
            },
          },
        },
      },
    });

    const formatted = subjects.map((subject) => {
      const topics = subject.units.flatMap((unit) => unit.topics);
      const completed = topics.filter(
        (topic) =>
          topic.progresses[0]?.status === TopicProgressStatus.COMPLETED,
      ).length;

      return {
        id: subject.id,
        code: subject.code,
        grade: subject.grade,
        nameOm: subject.nameOm,
        nameEn: subject.nameEn,
        nameAm: subject.nameAm,
        isVerifiedOeb: subject.isVerifiedOeb,
        unitCount: subject.units.length,
        topicCount: topics.length,
        completedTopics: completed,
      };
    });

    res.json({ grade, subjects: formatted });
  } catch (error) {
    next(error);
  }
});

curriculumRouter.get("/subjects/:subjectId", async (req, res, next) => {
  try {
    const subject = await prisma.subject.findUnique({
      where: { id: String(req.params.subjectId) },
      include: {
        units: {
          orderBy: { unitNumber: "asc" },
          include: {
            topics: {
              orderBy: { orderIndex: "asc" },
              include: {
                progresses: { where: { userId: req.auth!.userId } },
              },
            },
          },
        },
      },
    });

    if (!subject) {
      throw new AppError(404, "SUBJECT_NOT_FOUND", "Subject not found");
    }

    res.json({ subject });
  } catch (error) {
    next(error);
  }
});

curriculumRouter.post(
  "/topics/:topicId/progress",
  validateBody(progressSchema),
  async (req, res, next) => {
    try {
      const topicId = String(req.params.topicId);
      const topic = await prisma.curriculumTopic.findUnique({
        where: { id: topicId },
        include: { unit: true },
      });

      if (!topic) {
        throw new AppError(404, "TOPIC_NOT_FOUND", "Topic not found");
      }

      const now = new Date();
      const { status, durationMinutes } = req.body as z.infer<
        typeof progressSchema
      >;

      const progress = await prisma.$transaction(async (tx) => {
        const upserted = await tx.studentTopicProgress.upsert({
          where: { userId_topicId: { userId: req.auth!.userId, topicId } },
          update: {
            status,
            lastVisitedAt: now,
            ...(status === TopicProgressStatus.COMPLETED
              ? { completedAt: now }
              : {}),
          },
          create: {
            userId: req.auth!.userId,
            topicId,
            status,
            lastVisitedAt: now,
            completedAt: status === TopicProgressStatus.COMPLETED ? now : null,
          },
        });

        await tx.studyActivityLog.create({
          data: {
            userId: req.auth!.userId,
            subjectId: topic.unit.subjectId,
            topicId,
            activityType:
              status === TopicProgressStatus.COMPLETED
                ? "topic_completed"
                : "topic_studied",
            durationMinutes,
          },
        });

        return upserted;
      });

      res.json({ progress });
    } catch (error) {
      next(error);
    }
  },
);
