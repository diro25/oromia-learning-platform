import express, { type ErrorRequestHandler } from "express";
import { createRegistrationRouter } from "./auth/register-route.js";
import type { RegistrationHandler } from "./auth/register-route.js";

type AppDependencies = {
  registerStudent: RegistrationHandler;
  checkDatabase: () => Promise<void>;
};

export function createApp({
  registerStudent,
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

  app.use("/api/auth", createRegistrationRouter(registerStudent));

  const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
    console.error("Unhandled API error:", error);
    response.status(500).json({ error: "INTERNAL_SERVER_ERROR" });
  };

  app.use(errorHandler);

  return app;
}
