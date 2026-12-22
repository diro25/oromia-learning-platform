import express, { type ErrorRequestHandler } from "express";
import { createAuthRouter } from "./auth/register-route.js";
import type {
  LoginHandler,
  RegistrationHandler
} from "./auth/register-route.js";
import type { AccessTokenService } from "./auth/access-token.js";
import {
  createRequireAuth,
  type AuthenticatedAccountStatus
} from "./auth/require-auth.js";
import { createCurriculumRouter } from "./modules/curriculum/curriculum.routes.js";
import { createDashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import type { LearningRepository } from "./modules/learning/learning.repository.js";

type AppDependencies = {
  registerStudent: RegistrationHandler;
  loginStudent: LoginHandler;
  accessTokens: AccessTokenService;
  getAccountStatus: (
    userId: string
  ) => Promise<AuthenticatedAccountStatus | null>;
  learningRepository: LearningRepository;
  checkDatabase: () => Promise<void>;
};

export function createApp({
  registerStudent,
  loginStudent,
  accessTokens,
  getAccountStatus,
  learningRepository,
  checkDatabase
}: AppDependencies) {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));

  app.get("/api/health", async (_request, response) => {
    try {
      await checkDatabase();
      response.json({ status: "ok", database: "connected" });
    } catch (error) {
      console.error("Database health check failed:", error);
      response.status(503).json({ status: "error", database: "unavailable" });
    }
  });

  const authRouter = createAuthRouter(
    registerStudent,
    loginStudent,
    accessTokens.issue
  );
  app.use("/api/auth", authRouter);
  app.use("/api/v1/auth", authRouter);

  const requireAuth = createRequireAuth({
    verifyToken: accessTokens.verify,
    getAccountStatus
  });
  app.use(
    "/api/v1/curriculum",
    createCurriculumRouter(requireAuth, learningRepository)
  );
  app.use(
    "/api/v1/dashboard",
    createDashboardRouter(requireAuth, learningRepository)
  );

  const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
    console.error("Unhandled API error:", error);
    response.status(500).json({ error: "INTERNAL_SERVER_ERROR" });
  };

  app.use(errorHandler);

  return app;
}
