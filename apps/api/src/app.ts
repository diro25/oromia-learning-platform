import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import compression from "compression";
import { rateLimit } from "express-rate-limit";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { curriculumRouter } from "./modules/curriculum/curriculum.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { documentsRouter } from "./modules/documents/documents.routes.js";
import { studentsRouter } from "./modules/students/students.routes.js";
import { tutorRouter } from "./modules/tutor/tutor.routes.js";
import { assessmentsRouter } from "./modules/assessments/assessments.routes.js";
import { flashcardsRouter } from "./modules/flashcards/flashcards.routes.js";
import { learningPathRouter } from "./modules/learning-path/learningPath.routes.js";
import { analyticsRouter } from "./modules/analytics/analytics.routes.js";
import { plannerRouter } from "./modules/planner/planner.routes.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(compression());
  app.use(
    "/api/v1",
    rateLimit({
      windowMs: 60 * 1000,
      max: env.NODE_ENV === "test" ? 1000 : 120,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: "16kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/students", studentsRouter);
  app.use("/api/v1/curriculum", curriculumRouter);
  app.use("/api/v1/dashboard", dashboardRouter);
  app.use("/api/v1/documents", documentsRouter);
  app.use("/api/v1/tutor", tutorRouter);
  app.use("/api/v1/quizzes", assessmentsRouter);
  app.use("/api/v1/learning-path", learningPathRouter);
  app.use("/api/v1/flashcards", flashcardsRouter);
  app.use("/api/v1/analytics", analyticsRouter);
  app.use("/api/v1/planner", plannerRouter);
  app.use(errorHandler);

  return app;
}
