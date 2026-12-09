-- CreateEnum
CREATE TYPE "SafetyVerificationMode" AS ENUM ('VERIFIED', 'QUICK');

-- AlterTable
ALTER TABLE "service_requests" ADD COLUMN     "checkInOtpCiphertext" TEXT,
ADD COLUMN     "checkInOtpVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "checkOutOtpCiphertext" TEXT,
ADD COLUMN     "checkOutOtpVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "checkedInAt" TIMESTAMP(3),
ADD COLUMN     "checkedOutAt" TIMESTAMP(3),
ADD COLUMN     "serviceDurationMinutes" INTEGER,
ADD COLUMN     "verificationMode" "SafetyVerificationMode" NOT NULL DEFAULT 'VERIFIED';

-- CreateTable
CREATE TABLE "service_safety_incidents" (
    "id" TEXT NOT NULL,
    "serviceRequestId" TEXT NOT NULL,
    "reportedByUserId" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "locationAccuracy" DOUBLE PRECISION,
    "locationAddress" TEXT,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "actions" JSONB NOT NULL DEFAULT '[]',
    "acknowledgedById" TEXT,
    "acknowledgedAt" TIMESTAMP(3),
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_safety_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_safety_incidents_status_createdAt_idx" ON "service_safety_incidents"("status", "createdAt");

-- CreateIndex
CREATE INDEX "service_safety_incidents_serviceRequestId_idx" ON "service_safety_incidents"("serviceRequestId");

-- AddForeignKey
ALTER TABLE "service_safety_incidents" ADD CONSTRAINT "service_safety_incidents_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_safety_incidents" ADD CONSTRAINT "service_safety_incidents_reportedByUserId_fkey" FOREIGN KEY ("reportedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
