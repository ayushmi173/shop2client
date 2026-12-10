-- CreateTable
CREATE TABLE "service_quotes" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "workerId" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "estimatedHours" INTEGER NOT NULL DEFAULT 2,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_quotes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_quotes_requestId_idx" ON "service_quotes"("requestId");

-- CreateIndex
CREATE INDEX "service_quotes_workerId_idx" ON "service_quotes"("workerId");

-- CreateIndex
CREATE UNIQUE INDEX "service_quotes_requestId_workerId_key" ON "service_quotes"("requestId", "workerId");

-- AddForeignKey
ALTER TABLE "service_quotes" ADD CONSTRAINT "service_quotes_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_quotes" ADD CONSTRAINT "service_quotes_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
