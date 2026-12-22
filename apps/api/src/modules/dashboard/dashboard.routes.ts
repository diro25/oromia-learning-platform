import { Router } from "express";
import type { RequestHandler } from "express";
import type { LearningRepository } from "../learning/learning.repository.js";

export function createDashboardRouter(
  requireAuth: RequestHandler,
  repository: LearningRepository
) {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (request, response, next) => {
    const userId = request.auth?.userId;
    if (!userId) {
      response.status(401).json({ error: "AUTHENTICATION_REQUIRED" });
      return;
    }

    try {
      const dashboard = await repository.getDashboard(userId);

      if (!dashboard) {
        response.status(404).json({ error: "STUDENT_PROFILE_NOT_FOUND" });
        return;
      }

      response.json(dashboard);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
