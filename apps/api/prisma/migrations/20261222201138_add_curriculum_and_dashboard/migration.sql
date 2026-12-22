-- CreateEnum
CREATE TYPE "TopicProgressStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');

-- AlterTable
ALTER TABLE "student_profiles" ADD COLUMN     "daily_goal_minutes" INTEGER NOT NULL DEFAULT 30;

-- CreateTable
CREATE TABLE "subjects" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "grade" INTEGER NOT NULL,
    "name_om" VARCHAR(120) NOT NULL,
    "name_en" VARCHAR(120) NOT NULL,
    "name_am" VARCHAR(120) NOT NULL,
    "is_verified_oeb" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curriculum_units" (
    "id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "unit_number" INTEGER NOT NULL,
    "title_om" VARCHAR(200) NOT NULL,
    "title_en" VARCHAR(200) NOT NULL,
    "title_am" VARCHAR(200) NOT NULL,
    "source_book_title" VARCHAR(250),

    CONSTRAINT "curriculum_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curriculum_topics" (
    "id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "order_index" INTEGER NOT NULL,
    "title_om" VARCHAR(240) NOT NULL,
    "title_en" VARCHAR(240) NOT NULL,
    "title_am" VARCHAR(240) NOT NULL,

    CONSTRAINT "curriculum_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_topic_progress" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "status" "TopicProgressStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "last_visited_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_topic_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "study_activity_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "topic_id" UUID,
    "activity_type" VARCHAR(32) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "study_activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subjects_code_key" ON "subjects"("code");

-- CreateIndex
CREATE INDEX "subjects_grade_sort_order_idx" ON "subjects"("grade", "sort_order");

-- CreateIndex
CREATE INDEX "curriculum_units_subject_id_idx" ON "curriculum_units"("subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "curriculum_units_subject_id_unit_number_key" ON "curriculum_units"("subject_id", "unit_number");

-- CreateIndex
CREATE INDEX "curriculum_topics_unit_id_idx" ON "curriculum_topics"("unit_id");

-- CreateIndex
CREATE UNIQUE INDEX "curriculum_topics_unit_id_order_index_key" ON "curriculum_topics"("unit_id", "order_index");

-- CreateIndex
CREATE INDEX "student_topic_progress_user_id_status_idx" ON "student_topic_progress"("user_id", "status");

-- CreateIndex
CREATE INDEX "student_topic_progress_topic_id_idx" ON "student_topic_progress"("topic_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_topic_progress_user_id_topic_id_key" ON "student_topic_progress"("user_id", "topic_id");

-- CreateIndex
CREATE INDEX "study_activity_logs_user_id_created_at_idx" ON "study_activity_logs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "study_activity_logs_subject_id_idx" ON "study_activity_logs"("subject_id");

-- CreateIndex
CREATE INDEX "study_activity_logs_topic_id_idx" ON "study_activity_logs"("topic_id");

-- AddForeignKey
ALTER TABLE "curriculum_units" ADD CONSTRAINT "curriculum_units_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_topics" ADD CONSTRAINT "curriculum_topics_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "curriculum_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_topic_progress" ADD CONSTRAINT "student_topic_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_topic_progress" ADD CONSTRAINT "student_topic_progress_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "curriculum_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_activity_logs" ADD CONSTRAINT "study_activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_activity_logs" ADD CONSTRAINT "study_activity_logs_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_activity_logs" ADD CONSTRAINT "study_activity_logs_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "curriculum_topics"("id") ON DELETE SET NULL ON UPDATE CASCADE;
