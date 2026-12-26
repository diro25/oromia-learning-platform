import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errorHandler.js";
import { validateBody } from "../../middleware/validate.js";

export const plannerRouter = Router();
plannerRouter.use(requireAuth);

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  subjectId: z.string().uuid().optional(),
  taskType: z.enum(["lesson", "quiz", "flashcards", "reading"]).default("lesson"),
  scheduledFor: z.coerce.date(),
  durationMin: z.number().int().min(5).max(180).default(20),
});

const updateTaskSchema = z.object({
  isCompleted: z.boolean(),
});

plannerRouter.get("/tasks", async (req, res, next) => {
  try {
    const tasks = await prisma.studyTask.findMany({
      where: { studentId: req.auth!.userId },
      orderBy: [{ isCompleted: "asc" }, { scheduledFor: "asc" }],
      take: 60,
      include: {
        subject: { select: { id: true, nameOm: true, nameEn: true, nameAm: true } },
      },
    });
    res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

plannerRouter.post("/tasks", validateBody(createTaskSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof createTaskSchema>;
    if (input.subjectId) {
      const subject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
      if (!subject) throw new AppError(404, "SUBJECT_NOT_FOUND", "Subject not found");
    }

    const task = await prisma.studyTask.create({
      data: {
        studentId: req.auth!.userId,
        subjectId: input.subjectId ?? null,
        title: input.title,
        taskType: input.taskType,
        scheduledFor: input.scheduledFor,
        durationMin: input.durationMin,
      },
      include: {
        subject: { select: { id: true, nameOm: true, nameEn: true, nameAm: true } },
      },
    });

    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

plannerRouter.patch("/tasks/:id", validateBody(updateTaskSchema), async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const taskId = String(req.params.id);
    const { isCompleted } = req.body as z.infer<typeof updateTaskSchema>;

    const existing = await prisma.studyTask.findFirst({
      where: { id: taskId, studentId: userId },
    });
    if (!existing) throw new AppError(404, "TASK_NOT_FOUND", "Study task not found");

    const task = await prisma.$transaction(async (tx) => {
      const updated = await tx.studyTask.update({
        where: { id: taskId },
        data: {
          isCompleted,
          completedAt: isCompleted ? new Date() : null,
        },
        include: {
          subject: { select: { id: true, nameOm: true, nameEn: true, nameAm: true } },
        },
      });

      if (isCompleted && !existing.isCompleted && updated.subjectId) {
        await tx.studyActivityLog.create({
          data: {
            userId,
            subjectId: updated.subjectId,
            activityType: `planner_${updated.taskType}`,
            durationMinutes: updated.durationMin,
          },
        });
      }

      return updated;
    });

    res.json({ task });
  } catch (err) {
    next(err);
  }
});

plannerRouter.delete("/tasks/:id", async (req, res, next) => {
  try {
    const existing = await prisma.studyTask.findFirst({
      where: { id: String(req.params.id), studentId: req.auth!.userId },
    });
    if (!existing) throw new AppError(404, "TASK_NOT_FOUND", "Study task not found");

    await prisma.studyTask.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
