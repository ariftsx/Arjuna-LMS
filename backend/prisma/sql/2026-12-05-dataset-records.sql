-- 2026-12-05: Dataset riset ARJUNA (dataset_records) + users.sus_score. Idempoten, additive.
BEGIN;
-- AlterTable
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "sus_score" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE IF NOT EXISTS "dataset_records" (
    "id" TEXT NOT NULL,
    "thread_id" TEXT NOT NULL,
    "row_index" INTEGER NOT NULL,
    "answer_message_id" TEXT,
    "feedback_message_id" TEXT,
    "reaction_message_id" TEXT,
    "log" TEXT NOT NULL,
    "course_code" TEXT NOT NULL,
    "lecturer_name" TEXT NOT NULL,
    "student_name" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "feedback" TEXT NOT NULL,
    "reaction" TEXT NOT NULL,
    "lecturer_opinion" TEXT NOT NULL,
    "student_opinion" TEXT NOT NULL,
    "qa_relevance" DOUBLE PRECISION,
    "af_relevance" DOUBLE PRECISION,
    "feedback_novelty" DOUBLE PRECISION,
    "lecturer_sentiment" TEXT NOT NULL,
    "student_sentiment" TEXT NOT NULL,
    "lecturer_emotion" TEXT NOT NULL,
    "student_emotion" TEXT NOT NULL,
    "lecturer_sus" DOUBLE PRECISION,
    "student_sus" DOUBLE PRECISION,
    "interaction_quality" DOUBLE PRECISION,
    "emotion_recognition" TEXT,
    "fr_relevance" DOUBLE PRECISION,
    "sbert_qa" DOUBLE PRECISION,
    "sbert_af" DOUBLE PRECISION,
    "sbert_fr" DOUBLE PRECISION,
    "sbert_predicted" DOUBLE PRECISION,
    "notebook_derived" JSONB,
    "import_batch" TEXT NOT NULL,
    "imported_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dataset_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "dataset_records_thread_id_idx" ON "dataset_records"("thread_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "dataset_records_row_index_idx" ON "dataset_records"("row_index");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "dataset_records" ADD CONSTRAINT "dataset_records_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

COMMIT;
