-- CreateTable
CREATE TABLE "DeviceHeartbeat" (
    "installId" TEXT NOT NULL,
    "dayKey" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "appVersion" TEXT NOT NULL,
    "notifPermission" TEXT NOT NULL,
    "notifCanAskAgain" BOOLEAN NOT NULL,
    "alarmEnabled" BOOLEAN NOT NULL,
    "alarmCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeviceHeartbeat_pkey" PRIMARY KEY ("installId", "dayKey")
);

-- CreateIndex
CREATE INDEX "DeviceHeartbeat_dayKey_idx" ON "DeviceHeartbeat"("dayKey");
