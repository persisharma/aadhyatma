package __APP_PACKAGE__.widgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.util.concurrent.Executors
import org.json.JSONObject

/**
 * One content type per provider (design.md §59), so the launcher's widget picker —
 * not a hard-coded width threshold — decides what the user places and at what size.
 * The verse provider defaults to the wide 4x2 cell it needs to show a shloka, the
 * Panchang provider to the 2x2 glance; both stay fully resizable.
 */
abstract class VedanshWidgetProvider(private val surface: Surface) : AppWidgetProvider() {
    enum class Surface { PANCHANG, VERSE }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = ids.forEach { render(context, manager, it, surface) }
    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) = render(context, manager, id, surface)

    /**
     * Every broadcast (APPWIDGET_UPDATE, options-changed, and our [ACTION_BOUNDARY]
     * wake-up) renders off the main thread. render() loads SharedPreferences,
     * decodes the full multi-locale payload, builds RemoteViews and makes the
     * updateAppWidget/AlarmManager binder calls; on a slow device doing that on the
     * broadcast's main thread can exceed the broadcast timeout and ANR (Android
     * vitals: "Broadcast of Intent APPWIDGET_UPDATE", main thread at
     * nativePollOnce). goAsync() hands the main thread back at once and a single
     * background thread finishes the work — serialized, so two updates never race
     * on updateAppWidget.
     *
     * Our own boundary wake-up uses an explicit-component PendingIntent on a
     * private action, keeping it off the APPWIDGET_UPDATE path — that one carries
     * EXTRA_APPWIDGET_IDS, which a stored alarm cannot keep fresh.
     */
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        WIDGET_EXECUTOR.execute {
            try {
                dispatch(context, intent)
            } catch (_: Exception) {
                // A failed render must never take the broadcast process down.
            } finally {
                pending.finish()
            }
        }
    }

    private fun dispatch(context: Context, intent: Intent) {
        if (intent.action != ACTION_BOUNDARY) return super.onReceive(context, intent)
        val manager = AppWidgetManager.getInstance(context) ?: return
        manager.getAppWidgetIds(ComponentName(context, providerFor(surface))).forEach { render(context, manager, it, surface) }
    }

    /** The last widget of this kind is gone: stop waking the device for it. */
    override fun onDisabled(context: Context) {
        (context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager)?.cancel(boundaryIntent(context, surface))
    }

    companion object {
        const val PREFS = "vedansh_widgets"
        const val PAYLOAD_KEY = "vedansh_widget_payload_v1"
        // One serial worker for all widget broadcasts: ordered updates, no races
        // on updateAppWidget, and the broadcast's main thread is never blocked.
        private val WIDGET_EXECUTOR = Executors.newSingleThreadExecutor()
        private const val ACTION_BOUNDARY = "__APP_PACKAGE__.widgets.BOUNDARY"
        /** Above the per-widget-id request codes, which are `id * surfaces + ordinal`. */
        private const val BOUNDARY_REQUEST_BASE = 1_000_000

        fun providerFor(surface: Surface): Class<out VedanshWidgetProvider> = when (surface) {
            Surface.PANCHANG -> VedanshPanchangWidgetProvider::class.java
            Surface.VERSE -> VedanshVerseWidgetProvider::class.java
        }

        fun updateAll(context: Context) {
            // Null without FEATURE_APP_WIDGETS: there is nothing placed to update.
            val manager: AppWidgetManager = AppWidgetManager.getInstance(context) ?: return
            for (surface in Surface.values()) {
                val component = ComponentName(context, providerFor(surface))
                manager.getAppWidgetIds(component).forEach { render(context, manager, it, surface) }
            }
        }

        private fun layoutFor(surface: Surface) = when (surface) {
            Surface.PANCHANG -> __APP_PACKAGE__.R.layout.vedansh_widget_panchang
            Surface.VERSE -> __APP_PACKAGE__.R.layout.vedansh_widget_verse
        }

        // Section eyebrows are the one piece of widget copy the payload does not
        // carry; localized here in the same four languages the iOS extension uses.
        private fun verseKicker(locale: String) = when (locale) {
            "en" -> "TODAY'S VERSE"
            "gu" -> "આજનો શ્લોક"
            "kn" -> "ಇಂದಿನ ಶ್ಲೋಕ"
            else -> "आज का श्लोक"
        }

        private fun recovery(context: Context, manager: AppWidgetManager, id: Int, surface: Surface, expired: Boolean) {
            val views = RemoteViews(context.packageName, layoutFor(surface))
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_kicker, "वेदांश़ · VEDANSH")
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_title, if (expired) "ताज़ा करने हेतु वेदांश़ खोलें" else "विजेट तैयार करने हेतु वेदांश़ खोलें")
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_subtitle, if (expired) "Open Vedansh to refresh" else "Open Vedansh to prepare widgets")
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_subtitle, View.VISIBLE)
            // A reapplied RemoteViews only carries the actions it declares, so a view
            // that a previous (tall) render stretched to 8 lines keeps that state
            // unless this card sets it back.
            views.setInt(__APP_PACKAGE__.R.id.widget_title, "setMaxLines", 3)
            // The till row exists on the Panchang layout only.
            if (surface == Surface.PANCHANG) views.setViewVisibility(__APP_PACKAGE__.R.id.widget_till, View.GONE)
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_meta, View.GONE)
            // Recovery is the plain card on both layouts: no rule, the mark in the
            // footer, and the title back at its XML size after a tall render grew it.
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_rule, View.GONE)
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_brand, View.VISIBLE)
            if (surface == Surface.VERSE) views.setViewVisibility(__APP_PACKAGE__.R.id.widget_brand_header, View.GONE)
            views.setTextViewTextSize(__APP_PACKAGE__.R.id.widget_title, TypedValue.COMPLEX_UNIT_SP, if (surface == Surface.PANCHANG) 24f else 15f)
            // Recovery is always the plain parchment card, and it must say so: the
            // launcher keeps a previous render's art visible unless this hides it.
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_art, View.GONE)
            applyAppearance(views, surface, false)
            contentPadding(context, views)
            views.setViewPadding(__APP_PACKAGE__.R.id.widget_kicker, 0, 0, 0, 0)
            val today = WidgetPayloadContract.currentDateKey("Asia/Kolkata")
            views.setOnClickPendingIntent(__APP_PACKAGE__.R.id.widget_root, link(context, "vedansh://widget/panchang?date=$today", requestCode(id, surface)))
            manager.updateAppWidget(id, views)
        }

        /**
         * The faded sketch plate for this surface at this cell size (design.md §59),
         * cut per size by `scripts/build-widget-backgrounds.mts` so `centerCrop` never
         * has to turn a square into a wide card. Same size classes as the text:
         * narrow (<180 dp) is the small square, tall (>=180 dp) the large card.
         */
        private fun artFor(surface: Surface, width: Int, height: Int): Int {
            val small = width < 180
            val large = !small && height >= 180
            return when (surface) {
                Surface.PANCHANG -> when {
                    small -> __APP_PACKAGE__.R.drawable.vedansh_widget_bg_panchang_small
                    large -> __APP_PACKAGE__.R.drawable.vedansh_widget_bg_panchang_large
                    else -> __APP_PACKAGE__.R.drawable.vedansh_widget_bg_panchang_medium
                }
                Surface.VERSE -> when {
                    small -> __APP_PACKAGE__.R.drawable.vedansh_widget_bg_verse_small
                    large -> __APP_PACKAGE__.R.drawable.vedansh_widget_bg_verse_large
                    else -> __APP_PACKAGE__.R.drawable.vedansh_widget_bg_verse_medium
                }
            }
        }

        /**
         * Show the art, or leave the plain parchment card on any doubt. Below API 31
         * the root cannot clip to its rounded outline, so the plate's square corners
         * would poke past the card's — those devices keep the flat card.
         */
        private fun applyAppearance(views: RemoteViews, surface: Surface, night: Boolean, pill: Boolean = false) {
            val ink = Color.parseColor(if (night) "#FFF4DC" else "#511B19")
            val muted = Color.parseColor(if (night) "#E8D6B4" else "#4A3420")
            val accent = Color.parseColor(if (night) "#EBC784" else "#6B2E05")
            val gold = Color.parseColor(if (night) "#D9B66E" else "#7E5A1E")
            views.setInt(__APP_PACKAGE__.R.id.widget_root, "setBackgroundResource", if (night) __APP_PACKAGE__.R.drawable.vedansh_widget_background_night else __APP_PACKAGE__.R.drawable.vedansh_widget_background)
            views.setTextColor(__APP_PACKAGE__.R.id.widget_kicker, accent)
            // The verse eyebrow capsule (iOS `saffronDeep.opacity(0.10)` Capsule) on the
            // wide/large verse only; 0 clears it for Panchang, small and recovery cards,
            // which a reapplied RemoteViews would otherwise inherit from a previous render.
            views.setInt(__APP_PACKAGE__.R.id.widget_kicker, "setBackgroundResource",
                if (!pill) 0 else if (night) __APP_PACKAGE__.R.drawable.vedansh_widget_pill_night else __APP_PACKAGE__.R.drawable.vedansh_widget_pill)
            views.setTextColor(__APP_PACKAGE__.R.id.widget_title, ink)
            for (id in listOf(__APP_PACKAGE__.R.id.widget_subtitle, __APP_PACKAGE__.R.id.widget_meta)) views.setTextColor(id, muted)
            if (surface == Surface.PANCHANG) views.setTextColor(__APP_PACKAGE__.R.id.widget_till, muted)
            views.setTextColor(__APP_PACKAGE__.R.id.widget_brand, gold)
            if (surface == Surface.VERSE) views.setTextColor(__APP_PACKAGE__.R.id.widget_brand_header, gold)
            // The gold rule: 42% on the verse, 50% under the Panchang, as on iOS.
            val ruleAlpha = if (surface == Surface.VERSE) 0x6B else 0x80
            views.setInt(__APP_PACKAGE__.R.id.widget_rule, "setBackgroundColor", (ruleAlpha shl 24) or (gold and 0x00FFFFFF))
        }

        private fun contentPadding(context: Context, views: RemoteViews, right: Int = 16) {
            val d = context.resources.displayMetrics.density
            views.setViewPadding(__APP_PACKAGE__.R.id.widget_content, (16*d).toInt(), (12*d).toInt(), (right*d).toInt(), (12*d).toInt())
        }

        private fun applyArt(context: Context, views: RemoteViews, root: JSONObject, surface: Surface, width: Int, height: Int, night: Boolean): Boolean {
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_art, View.GONE)
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return false
            if (surface == Surface.VERSE && width < 180) return false
            val size = if (width < 180) "small" else if (height >= 180) "large" else "medium"
            val mode = if (night) "night" else "day"
            val verses = root.getJSONObject("verses")
            val today = WidgetPayloadContract.currentDateKey(verses.getString("timeZone"))
            val days = verses.getJSONArray("days")
            val verse = (0 until days.length()).map { days.getJSONObject(it) }.firstOrNull { it.getString("dateKey") == today }
            val subject = if (surface == Surface.PANCHANG) "panchang" else verse?.optString("artKey", "prayer") ?: "prayer"
            try {
                for (key in listOf(subject, "prayer")) {
                    val resource = context.resources.getIdentifier("vedansh_widget_bg_heritage_${key}_${size}_${mode}", "drawable", context.packageName)
                    if (resource == 0) continue
                    views.setImageViewResource(__APP_PACKAGE__.R.id.widget_art, resource)
                    views.setViewVisibility(__APP_PACKAGE__.R.id.widget_art, View.VISIBLE)
                    return true
                }
            } catch (_: Exception) { views.setViewVisibility(__APP_PACKAGE__.R.id.widget_art, View.GONE) }
            return false
        }

        private fun boundaryIntent(context: Context, surface: Surface): PendingIntent {
            val intent = Intent(context, providerFor(surface)).setAction(ACTION_BOUNDARY)
            return PendingIntent.getBroadcast(context, BOUNDARY_REQUEST_BASE + surface.ordinal, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        }

        /**
         * Re-render ON the next instant this card stops being true — the next
         * tithi handover or the next civil-day rollover, whichever lands first.
         *
         * `updatePeriodMillis` is floored at 30 minutes and does not wake a
         * dozing device, so it can neither turn the day over at midnight nor
         * follow a tithi that ends at 10:48. `setAndAllowWhileIdle` fires
         * through Doze and — unlike an exact alarm — needs no user-granted
         * SCHEDULE_EXACT_ALARM (JapamAlarmModule's own fallback). A handover is
         * a minute-level fact, not an alarm clock, so its slack is acceptable
         * and the 30-minute period stays as the backstop if the alarm is lost.
         */
        private fun scheduleNextRender(context: Context, surface: Surface, atMs: Long) {
            val alarms = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            try {
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, boundaryIntent(context, surface))
            } catch (_: Exception) {
                // A denied or throttled alarm must never cost the render that
                // already succeeded; the update period still backstops it.
            }
        }

        private fun render(context: Context, manager: AppWidgetManager, id: Int, surface: Surface) {
            val raw = context.getSharedPreferences(PREFS, 0).getString(PAYLOAD_KEY, null) ?: return recovery(context, manager, id, surface, false)
            try {
                val decoded = WidgetPayloadContract.decode(raw)
                if (decoded is WidgetPayloadContract.State.Expired) return recovery(context, manager, id, surface, true)
                val root = (decoded as? WidgetPayloadContract.State.Ready)?.root ?: return recovery(context, manager, id, surface, false)
                val locale = root.getString("locale")
                val options = manager.getAppWidgetOptions(id)
                val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)
                val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110)
                val views = RemoteViews(context.packageName, layoutFor(surface))
                when (surface) {
                    Surface.PANCHANG -> renderPanchang(context, views, root, locale, id, width, height)
                    Surface.VERSE -> renderVerse(context, views, root, locale, id, width, height)
                } ?: return recovery(context, manager, id, surface, true)
                val nowMs = System.currentTimeMillis()
                val night = WidgetPayloadContract.isNight(root, nowMs)
                val pill = surface == Surface.VERSE && width >= 180
                applyAppearance(views, surface, night, pill)
                val hasArt = applyArt(context, views, root, surface, width, height, night)
                contentPadding(context, views, if (hasArt && surface == Surface.VERSE) 16 + (width * 0.29).toInt() else 16)
                val density = context.resources.displayMetrics.density
                if (pill) {
                    views.setViewPadding(__APP_PACKAGE__.R.id.widget_kicker, (7 * density).toInt(), (3 * density).toInt(), (7 * density).toInt(), (3 * density).toInt())
                } else {
                    val cameoInset = if (hasArt && surface == Surface.PANCHANG) (width * 0.24 * density).toInt() else 0
                    views.setViewPadding(__APP_PACKAGE__.R.id.widget_kicker, 0, 0, cameoInset, 0)
                }
                manager.updateAppWidget(id, views)
                val slice = root.getJSONObject(if (surface == Surface.PANCHANG) "panchang" else "verses")
                scheduleNextRender(context, surface, minOf(WidgetPayloadContract.nextBoundaryMs(
                    slice, slice.getString("timeZone"), surface == Surface.PANCHANG, nowMs), WidgetPayloadContract.nextSolarBoundaryMs(root, nowMs)))
            } catch (_: Exception) { recovery(context, manager, id, surface, false) }
        }

        /** Returns null when today's dated entry is absent, so the caller falls back to the refresh card. */
        private fun renderPanchang(context: Context, views: RemoteViews, root: JSONObject, locale: String, id: Int, width: Int, height: Int): Unit? {
            val panchang = root.getJSONObject("panchang")
            val today = WidgetPayloadContract.currentDateKey("Asia/Kolkata")
            val days = panchang.getJSONArray("days")
            val pd = (0 until days.length()).map { days.getJSONObject(it) }.firstOrNull { it.getString("dateKey") == today } ?: return null
            val compact = width < 180
            // Same size classes as iOS: small (compact) is the glance with a divided
            // sunrise row, wide puts Rahu Kaal on that line, tall (large) gives
            // sunrise / Rahu Kaal / Abhijit a row each under a 32sp headline.
            val tall = !compact && height >= 180
            val represented = pd.getJSONObject("representedDate").getString(locale)
            val city = panchang.getJSONObject("cityLabel").getString(locale)
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_kicker, if (compact) represented else "$represented · $city")
            // The tithi running NOW, not the day's sunrise tithi: a tithi hands
            // over mid-day, and drawing the sunrise one till midnight is what
            // made this card disagree with the app's own Panchang glance.
            val (tithi, till) = WidgetPayloadContract.runningTithi(pd, System.currentTimeMillis())
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_title, tithi.getString(locale))
            views.setTextViewTextSize(__APP_PACKAGE__.R.id.widget_title, TypedValue.COMPLEX_UNIT_SP, if (tall) 32f else 24f)
            views.setTextViewTextSize(__APP_PACKAGE__.R.id.widget_till, TypedValue.COMPLEX_UNIT_SP, if (tall) 13f else 11f)
            // "तक 10:48" — absent only when this day's solve does not know the
            // end (the successor's belongs to tomorrow's), as in the app.
            val tillText = till?.getString(locale)
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_till, tillText ?: "")
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_till, if (tillText == null) View.GONE else View.VISIBLE)
            val vrat = pd.optJSONObject("vrat")?.getString(locale)
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_subtitle, vrat ?: "")
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_subtitle, if (vrat == null) View.GONE else View.VISIBLE)
            val sunrise = pd.getJSONObject("sunrise").getString(locale)
            val rahuKaal = pd.getJSONObject("rahuKaal").getString(locale)
            val abhijit = pd.optJSONObject("abhijit")?.getString(locale)
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_meta, when {
                compact -> sunrise
                tall -> listOfNotNull(sunrise, rahuKaal, abhijit).joinToString("\n")
                else -> "$sunrise · $rahuKaal"
            })
            views.setTextViewTextSize(__APP_PACKAGE__.R.id.widget_meta, TypedValue.COMPLEX_UNIT_SP, if (tall) 13f else 11f)
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_meta, View.VISIBLE)
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_rule, if (compact) View.VISIBLE else View.GONE)
            views.setOnClickPendingIntent(__APP_PACKAGE__.R.id.widget_root, link(context, pd.getString("deepLink"), requestCode(id, Surface.PANCHANG)))
            return Unit
        }

        private fun renderVerse(context: Context, views: RemoteViews, root: JSONObject, locale: String, id: Int, width: Int, height: Int): Unit? {
            val verses = root.getJSONObject("verses")
            val today = WidgetPayloadContract.currentDateKey(verses.getString("timeZone"))
            val days = verses.getJSONArray("days")
            val vd = (0 until days.length()).map { days.getJSONObject(it) }.firstOrNull { it.getString("dateKey") == today } ?: return null
            // Tall and wide cells preserve the authored boundaries from `lines`.
            // Individual padas can wrap within their available width. Only a
            // narrow cell falls back to the planner's excerpt, whose character cap
            // is sized for that square — handing it to the default 4x2 cell was
            // the "shloka cut with space still on the card" bug: an 88-character
            // cap ellipsized a ~90-character two-line shloka while the third line
            // sat empty. The full verse has always been in the payload.
            val lines = vd.getJSONObject("lines").getJSONArray(locale)
            val padas = (0 until lines.length()).map { lines.getString(it).trim() }.filter { it.isNotEmpty() }
            val tall = height >= 180
            val narrow = width < 180
            val body = when {
                tall -> padas.joinToString("\n")
                narrow -> vd.getJSONObject("excerpt").getString(locale)
                else -> padas.joinToString("\n")
            }
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_kicker, verseKicker(locale))
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_title, body)
            views.setInt(__APP_PACKAGE__.R.id.widget_title, "setMaxLines", if (tall) 8 else if (narrow) 4 else if (height >= 140) 4 else 3)
            views.setTextViewText(__APP_PACKAGE__.R.id.widget_subtitle, vd.getJSONObject("source").getString(locale))
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_subtitle, if (narrow) View.GONE else View.VISIBLE)
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_meta, View.GONE)
            // iOS composition: wide/large carry the ॐ mark in the header beside the
            // eyebrow capsule and a gold rule above the source; the small cell has
            // neither rule nor source and keeps the mark in its footer.
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_brand_header, if (narrow) View.GONE else View.VISIBLE)
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_brand, if (narrow) View.VISIBLE else View.GONE)
            views.setViewVisibility(__APP_PACKAGE__.R.id.widget_rule, if (narrow) View.GONE else View.VISIBLE)
            views.setContentDescription(__APP_PACKAGE__.R.id.widget_root, vd.getJSONObject("accessibilityLabel").getString(locale))
            views.setOnClickPendingIntent(__APP_PACKAGE__.R.id.widget_root, link(context, vd.getString("deepLink"), requestCode(id, Surface.VERSE)))
            return Unit
        }

        /** Each surface owns its own PendingIntent request-code space, so two placed widgets never share one. */
        private fun requestCode(id: Int, surface: Surface) = id * Surface.values().size + surface.ordinal

        private fun link(context: Context, value: String, requestCode: Int): PendingIntent {
            val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
            launch.action = Intent.ACTION_VIEW
            launch.data = Uri.parse(value)
            launch.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            return PendingIntent.getActivity(context, requestCode, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        }
    }
}

class VedanshPanchangWidgetProvider : VedanshWidgetProvider(VedanshWidgetProvider.Surface.PANCHANG)
class VedanshVerseWidgetProvider : VedanshWidgetProvider(VedanshWidgetProvider.Surface.VERSE)

