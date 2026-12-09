package __APP_PACKAGE__.widgets

import java.io.File
import java.time.Instant
import org.json.JSONObject

/** Run with WidgetPayloadContract.kt and the Ujjain snapshot beside this file. */
fun main(args: Array<String>) {
    val raw = File(args.single()).readText()
    val atTwo = Instant.parse("2026-12-08T20:30:00Z").toEpochMilli()
    val ready = WidgetPayloadContract.decode(raw, atTwo) as WidgetPayloadContract.State.Ready
    val slice = ready.root.getJSONObject("panchang")
    val day = slice.getJSONArray("days").getJSONObject(0)
    val early = day.getJSONObject("beforeSunriseTithi")
    val end = Instant.parse(early.getString("endsAt")).toEpochMilli()
    fun label(at: Long) = WidgetPayloadContract.runningTithi(day, at).first.getString("en")
    check(label(atTwo) == "Amavasya" && label(end) == "Amavasya" && label(end + 1) == "Pratipada")
    check(WidgetPayloadContract.runningTithi(day, atTwo).second!!.getString("en") == "till 06:21")
    check(WidgetPayloadContract.nextBoundaryMs(slice, "Asia/Kolkata", true, atTwo) == end + 1000)
    early.put("endsAt", day.getString("sunsetAt"))
    check(WidgetPayloadContract.decode(ready.root.toString(), atTwo) == WidgetPayloadContract.State.Invalid)
    day.remove("beforeSunriseTithi")
    check(WidgetPayloadContract.decode(ready.root.toString(), atTwo) is WidgetPayloadContract.State.Ready)
    check(label(atTwo) == "Pratipada")
    println("Kotlin pre-sunrise widget checks passed")
}
