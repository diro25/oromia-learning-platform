import { Router } from "express";
import { prisma } from "../../config/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";

export const learningPathRouter = Router();
learningPathRouter.use(requireAuth);

learningPathRouter.get("/subjects/:subjectId", async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const profile = await prisma.studentProfile.findUnique({ where: { userId } });
    const subject = await prisma.subject.findFirst({
      where: { id: String(req.params.subjectId), ...(profile ? { grade: profile.grade } : {}) },
      include: { units: { orderBy: { unitNumber: "asc" }, include: { topics: { orderBy: { orderIndex: "asc" } } } } },
    });
    if (!subject) throw new AppError(404, "SUBJECT_NOT_FOUND", "Subject not found for your grade");
    const topics = subject.units.flatMap((unit) => unit.topics.map((topic) => ({ ...topic, unitNumber: unit.unitNumber })));
    const ids = topics.map((topic) => topic.id);
    const [masteries, progress] = await Promise.all([
      prisma.topicMastery.findMany({ where: { studentId: userId, topicId: { in: ids } } }),
      prisma.studentTopicProgress.findMany({ where: { userId, topicId: { in: ids } } }),
    ]);
    const masteryById = new Map(masteries.map((item) => [item.topicId, item]));
    const progressById = new Map(progress.map((item) => [item.topicId, item]));
    const path = topics.map((topic) => {
      const mastery = masteryById.get(topic.id) ?? null;
      const prerequisites = topic.prerequisiteIds.map((id) => masteryById.get(id));
      const unlocked = prerequisites.every((item) => (item?.masteryScore ?? 0) >= 75);
      return { ...topic, mastery, progress: progressById.get(topic.id) ?? null, unlocked,
        prerequisiteIds: topic.prerequisiteIds };
    });
    res.json({ subject: { id: subject.id, code: subject.code, nameOm: subject.nameOm, nameEn: subject.nameEn, nameAm: subject.nameAm }, path });
  } catch (error) { next(error); }
});
