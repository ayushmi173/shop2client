-- AlterTable
ALTER TABLE "service_requests" ADD COLUMN     "cancellationFee" DECIMAL(10,2),
ADD COLUMN     "completionPhotos" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "customerConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "priceConfirmedAt" TIMESTAMP(3);
