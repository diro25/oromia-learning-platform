-- CreateEnum
CREATE TYPE "LearningDocumentStatus" AS ENUM ('UPLOADED', 'PROCESSING', 'READY', 'FAILED');

-- CreateTable
CREATE TABLE "learning_documents" (
    "id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "title" VARCHAR(240) NOT NULL,
    "original_filename" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "storage_path" VARCHAR(500) NOT NULL,
    "status" "LearningDocumentStatus" NOT NULL DEFAULT 'UPLOADED',
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "learning_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_sections" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "order_index" INTEGER NOT NULL,
    "heading" VARCHAR(300) NOT NULL,
    "page_start" INTEGER,
    "page_end" INTEGER,
    "slide_start" INTEGER,
    "slide_end" INTEGER,

    CONSTRAINT "document_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_chunks" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "section_id" UUID,
    "chunk_index" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "char_start" INTEGER NOT NULL,
    "char_end" INTEGER NOT NULL,
    "page_number" INTEGER,
    "slide_number" INTEGER,

    CONSTRAINT "document_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "learning_documents_sha256_key" ON "learning_documents"("sha256");

-- CreateIndex
CREATE INDEX "learning_documents_subject_id_status_idx" ON "learning_documents"("subject_id", "status");

-- CreateIndex
CREATE INDEX "learning_documents_uploaded_by_id_idx" ON "learning_documents"("uploaded_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "document_sections_document_id_order_index_key" ON "document_sections"("document_id", "order_index");

-- CreateIndex
CREATE INDEX "document_chunks_document_id_idx" ON "document_chunks"("document_id");

-- CreateIndex
CREATE UNIQUE INDEX "document_chunks_document_id_chunk_index_key" ON "document_chunks"("document_id", "chunk_index");

-- AddForeignKey
ALTER TABLE "learning_documents" ADD CONSTRAINT "learning_documents_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_documents" ADD CONSTRAINT "learning_documents_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_sections" ADD CONSTRAINT "document_sections_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "learning_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_chunks" ADD CONSTRAINT "document_chunks_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "learning_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_chunks" ADD CONSTRAINT "document_chunks_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "document_sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
