-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'PAID');

-- AlterTable
ALTER TABLE "service_requests" ADD COLUMN "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID';
ALTER TABLE "service_requests" ADD COLUMN "paymentMethod" TEXT;
ALTER TABLE "service_requests" ADD COLUMN "paidAt" TIMESTAMP(3);
ALTER TABLE "service_requests" ADD COLUMN "paymentReference" TEXT;