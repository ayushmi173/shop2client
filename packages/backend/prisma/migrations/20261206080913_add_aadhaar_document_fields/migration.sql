/*
  Warnings:

  - Changed the type of `documentType` on the `worker_documents` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('SELFIE', 'AADHAAR_FRONT', 'AADHAAR_BACK', 'PAN_CARD', 'DRIVING_LICENSE', 'VOTER_ID', 'PASSPORT', 'SKILL_CERTIFICATE', 'OTHER');

-- CreateEnum
CREATE TYPE "DocumentCategory" AS ENUM ('IDENTITY', 'ADDRESS', 'SKILL_CERTIFICATE', 'OTHER');

-- AlterTable
ALTER TABLE "worker_documents" ADD COLUMN     "aadhaarNumber" TEXT,
ADD COLUMN     "documentCategory" "DocumentCategory" NOT NULL DEFAULT 'IDENTITY',
ADD COLUMN     "lastVerificationAt" TIMESTAMP(3),
ADD COLUMN     "ocrData" JSONB,
ADD COLUMN     "verificationAttempts" INTEGER NOT NULL DEFAULT 0,
DROP COLUMN "documentType",
ADD COLUMN     "documentType" "DocumentType" NOT NULL;

-- CreateIndex
CREATE INDEX "worker_documents_documentType_idx" ON "worker_documents"("documentType");

-- CreateIndex
CREATE INDEX "worker_documents_documentCategory_idx" ON "worker_documents"("documentCategory");

-- CreateIndex
CREATE INDEX "worker_documents_isVerified_idx" ON "worker_documents"("isVerified");

-- CreateIndex
CREATE INDEX "worker_documents_aadhaarNumber_idx" ON "worker_documents"("aadhaarNumber");
