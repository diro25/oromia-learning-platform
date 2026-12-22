import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/db.js";

const app = createApp();

describe("Phase 1A: Auth & Student Profile", () => {
  beforeEach(async () => {
    await prisma.guardianConsentToken.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.studentProfile.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("returns ok on /api/health", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("rejects Grade 1-6 registration without guardianEmail", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      username: "caaltuu_g4",
      password: "Password123",
      grade: 4,
      preferredLanguage: "OM",
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("registers Grade 4 student as PENDING_GUARDIAN_CONSENT and activates on consent", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send({
      username: "caaltuu_g4",
      password: "Password123",
      grade: 4,
      preferredLanguage: "OM",
      guardianEmail: "parent@example.com",
    });

    expect(reg.status).toBe(201);
    expect(reg.body.user.status).toBe("PENDING_GUARDIAN_CONSENT");
    expect(reg.body.devConsentToken).toBeDefined();

    const verify = await request(app).post(
      `/api/v1/auth/guardian-consent/${reg.body.devConsentToken}`,
    );
    expect(verify.status).toBe(200);
    expect(verify.body.verified).toBe(true);

    const me = await request(app)
      .get("/api/v1/students/me")
      .set("Authorization", `Bearer ${reg.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.status).toBe("ACTIVE");
    expect(me.body.user.profile.guardianConsentVerifiedAt).not.toBeNull();
  });

  it("rotates refresh token and invalidates on logout", async () => {
    const agent = request.agent(app);

    const reg = await agent.post("/api/v1/auth/register").send({
      username: "tolasa_g8",
      password: "Password123",
      grade: 8,
      preferredLanguage: "OM",
    });
    expect(reg.status).toBe(201);
    expect(reg.body.user.status).toBe("ACTIVE");

    const refreshed = await agent.post("/api/v1/auth/refresh");
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.accessToken).toBeDefined();

    const logout = await agent.post("/api/v1/auth/logout");
    expect(logout.status).toBe(204);

    const afterLogout = await agent.post("/api/v1/auth/refresh");
    expect(afterLogout.status).toBe(401);
  });
});
