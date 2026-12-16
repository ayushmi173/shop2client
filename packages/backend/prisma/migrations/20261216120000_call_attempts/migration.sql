-- Voice-call confirmation attempts (Exotel IVR press-1/press-2 booking confirmation)
CREATE TABLE "call_attempts" (
    "id" TEXT NOT NULL,
    "serviceRequestId" TEXT NOT NULL,
    "workerId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'exotel',
    "providerCallSid" TEXT,
    "status" TEXT NOT NULL DEFAULT 'INITIATED',
    "digitPressed" TEXT,
    "attemptNumber" INTEGER NOT NULL DEFAULT 1,
    "recordingUrl" TEXT,
    "durationSec" INTEGER,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "call_attempts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "call_attempts_providerCallSid_key" ON "call_attempts"("providerCallSid");
CREATE INDEX "call_attempts_serviceRequestId_idx" ON "call_attempts"("serviceRequestId");
CREATE INDEX "call_attempts_createdAt_idx" ON "call_attempts"("createdAt");

ALTER TABLE "call_attempts" ADD CONSTRAINT "call_attempts_serviceRequestId_fkey"
    FOREIGN KEY ("serviceRequestId") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
