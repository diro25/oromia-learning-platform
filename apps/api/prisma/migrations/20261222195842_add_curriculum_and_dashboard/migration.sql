-- CreateEnum
CREATE TYPE "TopicProgressStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'NEEDS_REVIEW');

-- CreateEnum
CREATE TYPE "StudyActivityType" AS ENUM ('TOPIC_STUDIED', 'TOPIC_COMPLETED');

-- AlterTable
ALTER TABLE "student_profiles" ADD COLUMN     "daily_goal_minutes" INTEGER NOT NULL DEFAULT 30;

-- Extend profile-grade support for future Grades 9–12.
ALTER TABLE "student_profiles" DROP CONSTRAINT IF EXISTS "student_profiles_grade_check";
ALTER TABLE "student_profiles"
    ADD CONSTRAINT "student_profiles_grade_check" CHECK ("grade" BETWEEN 1 AND 12),
    ADD CONSTRAINT "student_profiles_daily_goal_minutes_check" CHECK ("daily_goal_minutes" > 0);

-- CreateTable
CREATE TABLE "subjects" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "grade" INTEGER NOT NULL,
    "name_om" VARCHAR(160) NOT NULL,
    "name_en" VARCHAR(160) NOT NULL,
    "name_am" VARCHAR(160) NOT NULL,
    "is_verified_oeb" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "subjects"
    ADD CONSTRAINT "subjects_grade_check" CHECK ("grade" BETWEEN 1 AND 12),
    ADD CONSTRAINT "subjects_sort_order_check" CHECK ("sort_order" > 0);

-- CreateTable
CREATE TABLE "curriculum_units" (
    "id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "unit_number" INTEGER NOT NULL,
    "title_om" VARCHAR(240),
    "title_en" VARCHAR(240) NOT NULL,
    "title_am" VARCHAR(240),
    "source_book_title" VARCHAR(240),

    CONSTRAINT "curriculum_units_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "curriculum_units"
    ADD CONSTRAINT "curriculum_units_unit_number_check" CHECK ("unit_number" > 0);

-- CreateTable
CREATE TABLE "curriculum_topics" (
    "id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "order_index" INTEGER NOT NULL,
    "title_om" VARCHAR(240),
    "title_en" VARCHAR(240) NOT NULL,
    "title_am" VARCHAR(240),

    CONSTRAINT "curriculum_topics_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "curriculum_topics"
    ADD CONSTRAINT "curriculum_topics_order_index_check" CHECK ("order_index" > 0);

-- CreateTable
CREATE TABLE "student_topic_progress" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "status" "TopicProgressStatus" NOT NULL,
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
    "activity_type" "StudyActivityType" NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "study_activity_logs_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "study_activity_logs"
    ADD CONSTRAINT "study_activity_logs_duration_minutes_check" CHECK ("duration_minutes" > 0);

-- CreateIndex
CREATE UNIQUE INDEX "subjects_code_key" ON "subjects"("code");

-- CreateIndex
CREATE INDEX "subjects_grade_is_verified_oeb_sort_order_idx" ON "subjects"("grade", "is_verified_oeb", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "curriculum_units_subject_id_unit_number_key" ON "curriculum_units"("subject_id", "unit_number");

-- CreateIndex
CREATE UNIQUE INDEX "curriculum_topics_unit_id_order_index_key" ON "curriculum_topics"("unit_id", "order_index");

-- CreateIndex
CREATE INDEX "student_topic_progress_user_id_last_visited_at_idx" ON "student_topic_progress"("user_id", "last_visited_at");

-- CreateIndex
CREATE UNIQUE INDEX "student_topic_progress_user_id_topic_id_key" ON "student_topic_progress"("user_id", "topic_id");

-- CreateIndex
CREATE INDEX "study_activity_logs_user_id_created_at_idx" ON "study_activity_logs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "study_activity_logs_subject_id_created_at_idx" ON "study_activity_logs"("subject_id", "created_at");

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
ALTER TABLE "study_activity_logs" ADD CONSTRAINT "study_activity_logs_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_activity_logs" ADD CONSTRAINT "study_activity_logs_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "curriculum_topics"("id") ON DELETE SET NULL ON UPDATE CASCADE;
