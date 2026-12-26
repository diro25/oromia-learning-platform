CREATE TABLE "study_tasks" (
  "id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "subject_id" UUID,
  "title" VARCHAR(200) NOT NULL,
  "task_type" VARCHAR(32) NOT NULL,
  "scheduled_for" TIMESTAMPTZ(6) NOT NULL,
  "duration_min" INTEGER NOT NULL DEFAULT 20,
  "is_completed" BOOLEAN NOT NULL DEFAULT false,
  "completed_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "study_tasks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "study_tasks_student_id_scheduled_for_idx" ON "study_tasks"("student_id", "scheduled_for");
ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
