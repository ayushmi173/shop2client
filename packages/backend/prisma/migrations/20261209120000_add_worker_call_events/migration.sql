CREATE TABLE "worker_call_events" (
    "id" TEXT NOT NULL,
    "workerId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "worker_call_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "worker_call_events_workerId_createdAt_idx"
ON "worker_call_events"("workerId", "createdAt");

CREATE INDEX "worker_call_events_requestId_idx"
ON "worker_call_events"("requestId");

ALTER TABLE "worker_call_events"
ADD CONSTRAINT "worker_call_events_workerId_fkey"
FOREIGN KEY ("workerId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "worker_call_events"
ADD CONSTRAINT "worker_call_events_requestId_fkey"
FOREIGN KEY ("requestId") REFERENCES "service_requests"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
