import { Router } from "express";
import { z } from "zod";
import { TopicProgressStatus } from "../../generated/prisma/enums.js";
import type { RequestHandler } from "express";
import type { LearningRepository } from "../learning/learning.repository.js";

const gradeSchema = z.coerce.number().int().min(1).max(12);
const subjectIdSchema = z.string().uuid();
const progressParamsSchema = z.object({ topicId: z.string().uuid() });
const progressBodySchema = z
  .object({
    status: z.enum(["IN_PROGRESS", "COMPLETED", "NEEDS_REVIEW"]),
    durationMinutes: z.number().int().min(1).max(120).default(10)
  })
  .strict();

export function createCurriculumRouter(
  requireAuth: RequestHandler,
  repository: LearningRepository
) {
  const router = Router();
  router.use(requireAuth);

  router.get("/subjects", async (request, response, next) => {
    const requestedGrade =
      request.query.grade === undefined
        ? undefined
        : gradeSchema.safeParse(request.query.grade);

    if (requestedGrade && !requestedGrade.success) {
      response.status(400).json({ error: "INVALID_GRADE" });
      return;
    }

    const userId = request.auth?.userId;
    if (!userId) {
      response.status(401).json({ error: "AUTHENTICATION_REQUIRED" });
      return;
    }

    try {
      const grade =
        requestedGrade?.data ?? (await repository.getStudentGrade(userId));

      if (grade === null || grade === undefined) {
        response.status(404).json({ error: "STUDENT_PROFILE_NOT_FOUND" });
        return;
      }

      const subjects = await repository.listSubjects(userId, grade);
      response.json({ grade, subjects });
    } catch (error) {
      next(error);
    }
  });

  router.get("/subjects/:subjectId", async (request, response, next) => {
    const parsedId = subjectIdSchema.safeParse(request.params.subjectId);
    const userId = request.auth?.userId;

    if (!parsedId.success) {
      response.status(400).json({ error: "INVALID_SUBJECT_ID" });
      return;
    }

    if (!userId) {
      response.status(401).json({ error: "AUTHENTICATION_REQUIRED" });
      return;
    }

    try {
      const subject = await repository.getSubject(userId, parsedId.data);
      if (!subject) {
        response.status(404).json({ error: "SUBJECT_NOT_FOUND" });
        return;
      }

      response.json({ subject });
    } catch (error) {
      next(error);
    }
  });

  router.post("/topics/:topicId/progress", async (request, response, next) => {
    const parsedParams = progressParamsSchema.safeParse(request.params);
    const parsedBody = progressBodySchema.safeParse(request.body);
    const userId = request.auth?.userId;

    if (!parsedParams.success) {
      response.status(400).json({ error: "INVALID_TOPIC_ID" });
      return;
    }

    if (!parsedBody.success) {
      response.status(400).json({
        error: "INVALID_PROGRESS",
        details: parsedBody.error.issues.map(({ path, message }) => ({
          field: path.join("."),
          message
        }))
      });
      return;
    }

    if (!userId) {
      response.status(401).json({ error: "AUTHENTICATION_REQUIRED" });
      return;
    }

    try {
      const progress = await repository.recordTopicProgress(
        userId,
        parsedParams.data.topicId,
        TopicProgressStatus[parsedBody.data.status],
        parsedBody.data.durationMinutes
      );

      if (!progress) {
        response.status(404).json({ error: "TOPIC_NOT_FOUND" });
        return;
      }

      response.json({ progress });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
