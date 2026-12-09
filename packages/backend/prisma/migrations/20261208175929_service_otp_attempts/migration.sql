-- AlterTable
ALTER TABLE "service_requests" ADD COLUMN     "checkInOtpAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "checkOutOtpAttempts" INTEGER NOT NULL DEFAULT 0;
