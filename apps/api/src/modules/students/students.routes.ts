// apps/api/src/modules/students/students.routes.ts
import { Router } from "express";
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