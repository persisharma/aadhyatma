-- Daily active anonymous installs. dayKey is each device's local calendar day.
SELECT
  "dayKey",
  COUNT(DISTINCT COALESCE("androidAlias", "installId")) AS daily_active_installs
FROM "DeviceHeartbeat"
LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
GROUP BY "dayKey"
ORDER BY "dayKey" DESC;

-- Earliest known day, including observations archived before the raw cutoff.
WITH history AS (
  SELECT "installId", "platform", "firstDay" AS day FROM "AnalyticsInstall"
  UNION ALL
  SELECT "installId", "platform", "dayKey" FROM "DeviceHeartbeat"
  UNION ALL
  SELECT "installId", "platform", "dayKey" FROM "AppEvent"
), first_seen AS (
  SELECT COALESCE("androidAlias", "installId") AS identity_key, "platform", MIN(day) AS cohort
  FROM history
  LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
  GROUP BY identity_key, "platform"
)
SELECT cohort AS "dayKey", "platform", COUNT(*) AS first_seen_installs
FROM first_seen
GROUP BY cohort, "platform"
ORDER BY cohort DESC, "platform";

-- Latest notification permission per install.
WITH latest AS (
  SELECT DISTINCT ON (COALESCE("androidAlias", "installId"))
    "installId",
    "notifPermission",
    "notifCanAskAgain",
    "platform",
    "appVersion",
    "dayKey",
    "updatedAt"
  FROM "DeviceHeartbeat"
  LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
  ORDER BY COALESCE("androidAlias", "installId"), "dayKey" DESC, "updatedAt" DESC
)
SELECT "notifPermission", COUNT(*) AS installs
FROM latest
GROUP BY "notifPermission"
ORDER BY "notifPermission";

-- Latest alarm adoption per install.
WITH latest AS (
  SELECT DISTINCT ON (COALESCE("androidAlias", "installId"))
    "installId",
    "alarmEnabled",
    "alarmCount",
    "dayKey",
    "updatedAt"
  FROM "DeviceHeartbeat"
  LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
  ORDER BY COALESCE("androidAlias", "installId"), "dayKey" DESC, "updatedAt" DESC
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

-- ════════════════════════════════════════════════════════════════════════════
-- Product analytics (AppEvent). All anonymous (installId only). Keep outputs
-- aggregate — never select raw installId lists into a shared report.
-- ════════════════════════════════════════════════════════════════════════════

-- Most-visited sections (screen_view count + distinct installs), last 28 days.
SELECT "screen", COUNT(*) AS views, COUNT(DISTINCT COALESCE("androidAlias", "installId")) AS installs
FROM "AppEvent"
LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
WHERE "eventName" = 'screen_view' AND "dayKey" >= to_char(CURRENT_DATE - 28, 'YYYY-MM-DD')
GROUP BY "screen"
ORDER BY views DESC;

-- Active installs across platforms, by device-local dayKey. CURRENT_DATE is
-- the reporting session's as-of date. A cold open/start pair and repeated
-- foregrounds still count once per install in each window.
SELECT
  COUNT(DISTINCT COALESCE("androidAlias", "installId")) FILTER (WHERE "dayKey" = to_char(CURRENT_DATE, 'YYYY-MM-DD')) AS dau,
  COUNT(DISTINCT COALESCE("androidAlias", "installId")) FILTER (WHERE "dayKey" >= to_char(CURRENT_DATE - 6, 'YYYY-MM-DD')) AS wau,
  COUNT(DISTINCT COALESCE("androidAlias", "installId")) FILTER (WHERE "dayKey" >= to_char(CURRENT_DATE - 29, 'YYYY-MM-DD')) AS mau
FROM "AppEvent"
LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
WHERE "eventName" IN ('app_open', 'app_start', 'app_foreground')
  AND "dayKey" <= to_char(CURRENT_DATE, 'YYYY-MM-DD');

-- Generic funnel helper: distinct installs that reached each step (edit the step
-- list per funnel). Example = widget-add funnel.
SELECT "eventName", COUNT(DISTINCT COALESCE("androidAlias", "installId")) AS installs
FROM "AppEvent"
LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
WHERE "eventName" IN ('widget_promo_seen', 'widget_add_tap', 'widget_setup_opened')
GROUP BY "eventName"
ORDER BY installs DESC;

-- Notification-prompt funnel by app version (segment the opt-in gap).
SELECT "appVersion",
       COUNT(DISTINCT COALESCE("androidAlias", "installId")) FILTER (WHERE "eventName" = 'notif_prompt_seen') AS prompted,
       COUNT(DISTINCT COALESCE("androidAlias", "installId")) FILTER (WHERE "eventName" = 'notif_prompt_result' AND params->>'result' = 'granted') AS granted
FROM "AppEvent"
LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
WHERE "eventName" IN ('notif_prompt_seen', 'notif_prompt_result')
GROUP BY "appVersion"
ORDER BY prompted DESC;

-- Rating funnel.
SELECT "eventName", COUNT(DISTINCT COALESCE("androidAlias", "installId")) AS installs
FROM "AppEvent"
LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
WHERE "eventName" IN ('rating_trigger_eligible', 'rating_prompt_shown', 'in_app_sentiment', 'rating_feedback', 'store_review_requested')
GROUP BY "eventName"
ORDER BY installs DESC;

-- Submitted scores and low-rating reasons. Older builds lack the default indicator.
SELECT "eventName", params->>'stars' AS stars, params->>'value' AS sentiment,
       params->>'reason' AS reason, params->>'used_default' AS used_default,
       COUNT(DISTINCT COALESCE("androidAlias", "installId")) AS installs
FROM "AppEvent"
LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
WHERE "eventName" IN ('in_app_sentiment', 'rating_feedback')
GROUP BY "eventName", params->>'stars', params->>'value', params->>'reason', params->>'used_default'
ORDER BY "eventName", stars, installs DESC;

-- Reliability: error / ANR-proxy rate by screen + version (crashless/ANR bar).
SELECT "appVersion", "screen",
       COUNT(*) FILTER (WHERE "eventName" IN ('js_error', 'unhandled_rejection')) AS errors,
       COUNT(*) FILTER (WHERE "eventName" = 'slow_frame') AS slow_frames
FROM "AppEvent"
WHERE "eventName" IN ('js_error', 'unhandled_rejection', 'slow_frame')
GROUP BY "appVersion", "screen"
ORDER BY errors DESC;

-- D1/D7 only for cohorts whose activity is still retained. NULL = not mature.
WITH history AS (
  SELECT "installId", "platform", "firstDay" AS day FROM "AnalyticsInstall"
  UNION ALL
  SELECT "installId", "platform", "dayKey" FROM "DeviceHeartbeat"
  UNION ALL
  SELECT "installId", "platform", "dayKey" FROM "AppEvent"
), first_seen AS (
  SELECT COALESCE("androidAlias", "installId") AS identity_key, "platform", MIN(day) AS cohort
  FROM history
  LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
  GROUP BY identity_key, "platform"
), activity AS (
  SELECT DISTINCT COALESCE("androidAlias", "installId") AS identity_key, "platform", "dayKey"
  FROM "AppEvent"
  LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
  WHERE "eventName" IN ('app_open', 'app_start', 'app_foreground')
)
SELECT cohort, COUNT(*) AS cohort_size,
       CASE WHEN cohort < to_char(CURRENT_DATE - 1, 'YYYY-MM-DD') THEN COUNT(day_one."dayKey") END AS day1,
       CASE WHEN cohort < to_char(CURRENT_DATE - 7, 'YYYY-MM-DD') THEN COUNT(day_seven."dayKey") END AS day7
FROM first_seen
LEFT JOIN activity day_one ON day_one.identity_key = first_seen.identity_key
  AND day_one."platform" = first_seen."platform"
  AND day_one."dayKey" = to_char(to_date(cohort, 'YYYY-MM-DD') + 1, 'YYYY-MM-DD')
LEFT JOIN activity day_seven ON day_seven.identity_key = first_seen.identity_key
  AND day_seven."platform" = first_seen."platform"
  AND day_seven."dayKey" = to_char(to_date(cohort, 'YYYY-MM-DD') + 7, 'YYYY-MM-DD')
WHERE cohort BETWEEN to_char(CURRENT_DATE - 29, 'YYYY-MM-DD') AND to_char(CURRENT_DATE, 'YYYY-MM-DD')
GROUP BY cohort
ORDER BY cohort DESC;
