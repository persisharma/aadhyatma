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


-- ════════════════════════════════════════════════════════════════════════════
-- Product analytics (AppEvent). All anonymous (installId only). Keep outputs
-- aggregate — never select raw installId lists into a shared report.
-- ════════════════════════════════════════════════════════════════════════════

-- Most-visited sections (screen_view count + distinct installs), last 28 days.
SELECT "screen", COUNT(*) AS views, COUNT(DISTINCT "installId") AS installs
FROM "AppEvent"
WHERE "eventName" = 'screen_view' AND "dayKey" >= to_char(CURRENT_DATE - 28, 'YYYY-MM-DD')
GROUP BY "screen"
ORDER BY views DESC;

-- Active installs across platforms, by device-local dayKey. CURRENT_DATE is
-- the reporting session's as-of date. A cold open/start pair and repeated
-- foregrounds still count once per install in each window.
SELECT
  COUNT(DISTINCT "installId") FILTER (WHERE "dayKey" = to_char(CURRENT_DATE, 'YYYY-MM-DD')) AS dau,
  COUNT(DISTINCT "installId") FILTER (WHERE "dayKey" >= to_char(CURRENT_DATE - 6, 'YYYY-MM-DD')) AS wau,
  COUNT(DISTINCT "installId") FILTER (WHERE "dayKey" >= to_char(CURRENT_DATE - 29, 'YYYY-MM-DD')) AS mau
FROM "AppEvent"
WHERE "eventName" IN ('app_open', 'app_start', 'app_foreground')
  AND "dayKey" <= to_char(CURRENT_DATE, 'YYYY-MM-DD');

-- Generic funnel helper: distinct installs that reached each step (edit the step
-- list per funnel). Example = widget-add funnel.
SELECT "eventName", COUNT(DISTINCT "installId") AS installs
FROM "AppEvent"
WHERE "eventName" IN ('widget_promo_seen', 'widget_add_tap', 'widget_setup_opened')
GROUP BY "eventName"
ORDER BY installs DESC;

-- Notification-prompt funnel by app version (segment the opt-in gap).
SELECT "appVersion",
       COUNT(DISTINCT "installId") FILTER (WHERE "eventName" = 'notif_prompt_seen') AS prompted,
       COUNT(DISTINCT "installId") FILTER (WHERE "eventName" = 'notif_prompt_result' AND params->>'result' = 'granted') AS granted
FROM "AppEvent"
WHERE "eventName" IN ('notif_prompt_seen', 'notif_prompt_result')
GROUP BY "appVersion"
ORDER BY prompted DESC;

-- Rating funnel.
SELECT "eventName", COUNT(DISTINCT "installId") AS installs
FROM "AppEvent"
WHERE "eventName" IN ('rating_trigger_eligible', 'rating_prompt_shown', 'in_app_sentiment', 'store_review_requested')
GROUP BY "eventName"
ORDER BY installs DESC;

-- Reliability: error / ANR-proxy rate by screen + version (crashless/ANR bar).
SELECT "appVersion", "screen",
       COUNT(*) FILTER (WHERE "eventName" IN ('js_error', 'unhandled_rejection')) AS errors,
       COUNT(*) FILTER (WHERE "eventName" = 'slow_frame') AS slow_frames
FROM "AppEvent"
WHERE "eventName" IN ('js_error', 'unhandled_rejection', 'slow_frame')
GROUP BY "appVersion", "screen"
ORDER BY errors DESC;

-- D1/D7 retention by first observed active day in the available AppEvent
-- history. Missing or expired events can make that day later than acquisition.
WITH activity AS (
  SELECT DISTINCT "installId", "dayKey"
  FROM "AppEvent"
  WHERE "eventName" IN ('app_open', 'app_start', 'app_foreground')
),
first_seen AS (
  SELECT "installId", MIN("dayKey") AS cohort
  FROM activity
  GROUP BY "installId"
)
SELECT f.cohort,
       COUNT(DISTINCT f."installId") AS cohort_size,
       COUNT(DISTINCT a1."installId") AS day1,
       COUNT(DISTINCT a7."installId") AS day7
FROM first_seen f
LEFT JOIN activity a1 ON a1."installId" = f."installId"
  AND a1."dayKey" = to_char(to_date(f.cohort, 'YYYY-MM-DD') + 1, 'YYYY-MM-DD')
LEFT JOIN activity a7 ON a7."installId" = f."installId"
  AND a7."dayKey" = to_char(to_date(f.cohort, 'YYYY-MM-DD') + 7, 'YYYY-MM-DD')
GROUP BY f.cohort
ORDER BY f.cohort DESC;

-- Retention: delete AppEvent rows older than the raw-retention window (own table
-- only). Run on a schedule. Adjust the window as needed.
DELETE FROM "AppEvent"
WHERE "dayKey" < to_char(CURRENT_DATE - 180, 'YYYY-MM-DD');
