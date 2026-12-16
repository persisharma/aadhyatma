CREATE TABLE "AnalyticsInstall" (
    "installId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "firstDay" TEXT NOT NULL,
    "androidAlias" TEXT,
    CONSTRAINT "AnalyticsInstall_pkey" PRIMARY KEY ("installId", "platform")
);
