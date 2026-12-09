-- Additive only: creates two NEW tables. Touches no existing table.

-- CreateTable
CREATE TABLE "AppEvent" (
    "id" BIGSERIAL NOT NULL,
    "installId" TEXT NOT NULL,
    "eventName" TEXT NOT NULL,
    "screen" TEXT,
    "tab" TEXT,
    "params" JSONB,
    "appVersion" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "dayKey" TEXT NOT NULL,
    "eventAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AppEvent_eventName_dayKey_idx" ON "AppEvent"("eventName", "dayKey");

-- CreateIndex
CREATE INDEX "AppEvent_dayKey_idx" ON "AppEvent"("dayKey");

-- CreateIndex
CREATE INDEX "AppEvent_installId_eventAt_idx" ON "AppEvent"("installId", "eventAt");

-- CreateTable
CREATE TABLE "Install" (
    "installId" TEXT NOT NULL,
    "pushToken" TEXT,
    "platform" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Install_pkey" PRIMARY KEY ("installId")
);
