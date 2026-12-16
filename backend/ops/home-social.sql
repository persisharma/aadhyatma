-- Bound parameters: inclusive first and last YYYY-MM-DD, reporting time zone.
-- Prisma stores eventAt as UTC timestamp without time zone. Return aggregates only.
WITH events AS (
  SELECT COALESCE("androidAlias", "installId") AS "installId", params->>'action' AS action,
         (("eventAt" AT TIME ZONE 'UTC') AT TIME ZONE $3)::date AS day
  FROM "AppEvent"
  LEFT JOIN "AnalyticsInstall" USING ("installId", "platform")
  WHERE "eventName" = 'home_social' AND "screen" = 'Home'
    AND "eventAt" >= ($1::date::timestamp AT TIME ZONE $3) AT TIME ZONE 'UTC'
    AND "eventAt" < (($2::date + 1)::timestamp AT TIME ZONE $3) AT TIME ZONE 'UTC'
), installs AS (
  SELECT day, "installId", array_agg(DISTINCT action) AS actions
  FROM events
  GROUP BY GROUPING SETS ((day, "installId"), ("installId"))
)
SELECT coalesce(to_char(day, 'YYYY-MM-DD'), 'Total') AS day,
       count(*) FILTER (WHERE actions && ARRAY['banner_view','instagram_view','facebook_view',
          'media_tap','instagram_tap','facebook_tap','dismiss'])::int AS viewers,
       count(*) FILTER (WHERE 'media_tap' = ANY(actions))::int AS media_taps,
       count(*) FILTER (WHERE 'media_opened' = ANY(actions))::int AS media_opens,
       count(*) FILTER (WHERE 'dismiss' = ANY(actions))::int AS dismissals,
       count(*) FILTER (WHERE actions && ARRAY['instagram_tap','facebook_tap'])::int AS either_taps,
       count(*) FILTER (WHERE actions && ARRAY['instagram_view','instagram_tap'])::int AS instagram_views,
       count(*) FILTER (WHERE 'instagram_tap' = ANY(actions))::int AS instagram_taps,
       count(*) FILTER (WHERE 'instagram_opened' = ANY(actions))::int AS instagram_opens,
       count(*) FILTER (WHERE 'instagram_failed' = ANY(actions))::int AS instagram_failures,
       count(*) FILTER (WHERE actions && ARRAY['facebook_view','facebook_tap'])::int AS facebook_views,
       count(*) FILTER (WHERE 'facebook_tap' = ANY(actions))::int AS facebook_taps,
       count(*) FILTER (WHERE 'facebook_opened' = ANY(actions))::int AS facebook_opens,
       count(*) FILTER (WHERE 'facebook_failed' = ANY(actions))::int AS facebook_failures
FROM installs
GROUP BY day
ORDER BY installs.day NULLS FIRST
