-- Repeat jobs: remind the customer or book the same job again at an interval.

CREATE TABLE "recurring_bookings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workerId" TEXT,
    "professionId" TEXT NOT NULL,
    "sourceRequestId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "intervalDays" INTEGER NOT NULL DEFAULT 90,
    "autoBook" BOOLEAN NOT NULL DEFAULT false,
    "paymentMethod" TEXT DEFAULT 'LATER',
    "verificationMode" "SafetyVerificationMode" NOT NULL DEFAULT 'VERIFIED',
    "serviceAddress" TEXT,
    "serviceLatitude" DOUBLE PRECISION,
    "serviceLongitude" DOUBLE PRECISION,
    "nextRunAt" TIMESTAMP(3) NOT NULL,
    "lastRunAt" TIMESTAMP(3),
    "lastRequestId" TEXT,
    "runsCount" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recurring_bookings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "recurring_bookings_userId_idx" ON "recurring_bookings"("userId");
CREATE INDEX "recurring_bookings_isActive_nextRunAt_idx" ON "recurring_bookings"("isActive", "nextRunAt");

ALTER TABLE "recurring_bookings" ADD CONSTRAINT "recurring_bookings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "recurring_bookings" ADD CONSTRAINT "recurring_bookings_professionId_fkey" FOREIGN KEY ("professionId") REFERENCES "professions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
