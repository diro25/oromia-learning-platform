CREATE TYPE "MasteryLevel" AS ENUM ('NOT_STARTED', 'DEVELOPING', 'APPROACHING', 'PROFICIENT', 'MASTERED');

ALTER TABLE "curriculum_topics" ADD COLUMN "prerequisite_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];

CREATE TABLE "subject_masteries" (
  "id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "attempts_count" INTEGER NOT NULL DEFAULT 0,
  "accuracy_ewma" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "mastery_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "level" "MasteryLevel" NOT NULL DEFAULT 'NOT_STARTED',
  "last_practiced_at" TIMESTAMPTZ(6),
  CONSTRAINT "subject_masteries_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "topic_masteries" (
  "id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "topic_id" UUID NOT NULL,
  "attempts_count" INTEGER NOT NULL DEFAULT 0,
  "accuracy_ewma" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "mastery_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "level" "MasteryLevel" NOT NULL DEFAULT 'NOT_STARTED',
  "last_practiced_at" TIMESTAMPTZ(6),
  CONSTRAINT "topic_masteries_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "flashcards" (
  "id" UUID NOT NULL,
  "owner_id" UUID,
  "subject_id" UUID NOT NULL,
  "topic_id" UUID,
  "document_id" UUID,
  "grade" INTEGER NOT NULL,
  "language" "Language" NOT NULL DEFAULT 'OM',
  "front_text" TEXT NOT NULL,
  "back_text" TEXT NOT NULL,
  "hint" VARCHAR(300),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "flashcards_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "flashcard_review_states" (
  "id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "flashcard_id" UUID NOT NULL,
  "ease_factor" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
  "interval_days" INTEGER NOT NULL DEFAULT 0,
  "repetitions" INTEGER NOT NULL DEFAULT 0,
  "next_review_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_reviewed_at" TIMESTAMPTZ(6),
  CONSTRAINT "flashcard_review_states_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "subject_masteries_student_id_subject_id_key" ON "subject_masteries"("student_id", "subject_id");
CREATE UNIQUE INDEX "topic_masteries_student_id_topic_id_key" ON "topic_masteries"("student_id", "topic_id");
CREATE INDEX "flashcards_owner_id_subject_id_idx" ON "flashcards"("owner_id", "subject_id");
CREATE UNIQUE INDEX "flashcard_review_states_student_id_flashcard_id_key" ON "flashcard_review_states"("student_id", "flashcard_id");
CREATE INDEX "flashcard_review_states_student_id_next_review_at_idx" ON "flashcard_review_states"("student_id", "next_review_at");

ALTER TABLE "subject_masteries" ADD CONSTRAINT "subject_masteries_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "subject_masteries" ADD CONSTRAINT "subject_masteries_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "topic_masteries" ADD CONSTRAINT "topic_masteries_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "topic_masteries" ADD CONSTRAINT "topic_masteries_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "curriculum_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "curriculum_topics"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "learning_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "flashcard_review_states" ADD CONSTRAINT "flashcard_review_states_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "flashcard_review_states" ADD CONSTRAINT "flashcard_review_states_flashcard_id_fkey" FOREIGN KEY ("flashcard_id") REFERENCES "flashcards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
