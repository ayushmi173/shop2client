-- AlterTable
ALTER TABLE "service_requests" ADD COLUMN "sitePhotos" TEXT[] DEFAULT ARRAY[]::TEXT[];
