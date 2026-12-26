import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/db.js";

const app = createApp();

describe("Phase 8: Security, Headers & Student Data Deletion", () => {
  beforeEach(async () => {
    await prisma.refreshToken.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("blocks unauthenticated access to all private routes and sets Helmet headers", async () => {
    const health = await request(app).get("/api/health");
    expect(health.status).toBe(200);
    expect(health.headers["x-powered-by"]).toBeUndefined();
    expect(health.headers["x-content-type-options"]).toBe("nosniff");

    const protectedPaths = [
      "/api/v1/dashboard",
      "/api/v1/documents",
      "/api/v1/quizzes",
      "/api/v1/flashcards",
      "/api/v1/analytics/summary",
      "/api/v1/planner/tasks",
    ];

    for (const path of protectedPaths) {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
    }
  });

  it("allows student to delete their account and learning records (privacy deletion)", async () => {
    const agent = request.agent(app);
    const reg = await agent.post("/api/v1/auth/register").send({
      username: "delete_me_g7",
      password: "Password123",
      grade: 7,
      preferredLanguage: "OM",
    });

    const del = await agent
      .delete("/api/v1/students/me")
      .set("Authorization", `Bearer ${reg.body.accessToken}`);
    expect(del.status).toBe(204);

    const refreshAfterDelete = await agent.post("/api/v1/auth/refresh");
    expect(refreshAfterDelete.status).toBe(401);
  });
});
