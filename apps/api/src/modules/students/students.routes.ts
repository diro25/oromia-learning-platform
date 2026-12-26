// apps/api/src/modules/students/students.routes.ts
import { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "../../config/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { validateBody } from "../../middleware/validate.js";
import { updateProfileSchema } from "./students.schema.js";

export const studentsRouter = Router();

studentsRouter.use(requireAuth);

studentsRouter.get("/me", async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      select: {
        id: true,
        username: true,
        status: true,
        studentProfile: true,
      },
    });
    if (!user) throw new AppError(404, "USER_NOT_FOUND", "Student not found");
    res.json({ user: { id: user.id, username: user.username, status: user.status, profile: user.studentProfile } });
  } catch (err) {
    next(err);
  }
});

studentsRouter.patch("/me", validateBody(updateProfileSchema), async (req, res, next) => {
  try {
    const profile = await prisma.studentProfile.update({
      where: { userId: req.auth!.userId },
      data: req.body,
    });
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

studentsRouter.delete("/me", async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const docs = await prisma.learningDocument.findMany({
      where: { uploadedById: userId },
      select: { storagePath: true },
    });

    await prisma.user.delete({ where: { id: userId } });

    const storageRoot = path.resolve(process.cwd(), "storage");
    for (const storagePath of new Set(docs.map((doc) => doc.storagePath))) {
      const fullPath = path.resolve(storagePath);
      const isStoredFile = fullPath.startsWith(`${storageRoot}${path.sep}`);
      if (!isStoredFile) continue;
      const stillReferenced = await prisma.learningDocument.findFirst({
        where: { storagePath: fullPath },
        select: { id: true },
      });
      if (!stillReferenced) await fs.rm(fullPath, { force: true }).catch(() => undefined);
    }

    res.clearCookie("refreshToken", { path: "/api/v1/auth" });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
