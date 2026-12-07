-- Daily active anonymous installs. dayKey is each device's local calendar day.
SELECT
  "dayKey",
  COUNT(DISTINCT "installId") AS daily_active_installs
FROM "DeviceHeartbeat"
GROUP BY "dayKey"
ORDER BY "dayKey" DESC;

-- First-seen installs by day and platform (closest heartbeat equivalent to
-- store acquisition, but requires the app to be opened successfully).
WITH first_seen AS (
  SELECT "installId", MIN("dayKey") AS first_day
  FROM "DeviceHeartbeat"
  GROUP BY "installId"
)
SELECT
  h."dayKey",
  h."platform",
  COUNT(DISTINCT h."installId") AS first_seen_installs
FROM "DeviceHeartbeat" h
JOIN first_seen f
  ON f."installId" = h."installId"
 AND f.first_day = h."dayKey"
GROUP BY h."dayKey", h."platform"
ORDER BY h."dayKey" DESC, h."platform";

-- Latest notification permission per install.
WITH latest AS (
  SELECT DISTINCT ON ("installId")
    "installId",
    "notifPermission",
    "notifCanAskAgain",
    "platform",
    "appVersion",
    "dayKey",
    "updatedAt"
  FROM "DeviceHeartbeat"
  ORDER BY "installId", "dayKey" DESC, "updatedAt" DESC
)
SELECT "notifPermission", COUNT(*) AS installs
FROM latest
GROUP BY "notifPermission"
ORDER BY "notifPermission";

-- Latest alarm adoption per install.
WITH latest AS (
  SELECT DISTINCT ON ("installId")
    "installId",
    "alarmEnabled",
    "alarmCount",
    "dayKey",
    "updatedAt"
  FROM "DeviceHeartbeat"
  ORDER BY "installId", "dayKey" DESC, "updatedAt" DESC
)
SELECT
  COUNT(*) FILTER (WHERE "alarmEnabled") AS installs_with_alarm,
  SUM("alarmCount") FILTER (WHERE "alarmEnabled") AS enabled_alarm_count,
  COUNT(*) AS total_latest_installs
FROM latest;

-- Reconciliation summary for source and target databases.
SELECT
  COUNT(*) AS rows,
  COUNT(DISTINCT "installId") AS installs,
  MIN("dayKey") AS first_day,
  MAX("dayKey") AS last_day,
  MIN("createdAt") AS first_created_at,
  MAX("updatedAt") AS last_updated_at
FROM "DeviceHeartbeat";

-- Remove only the documented cutover probe.
DELETE FROM "DeviceHeartbeat"
WHERE "installId" = 'vd-cutover-probe';
