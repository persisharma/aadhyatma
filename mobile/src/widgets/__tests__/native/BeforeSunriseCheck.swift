import Foundation

/// Compile with WidgetPayloadContract.swift and pass the adjacent Ujjain snapshot.
@main struct BeforeSunriseCheck {
  static func main() throws {
    let data = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
    let atTwo = widgetInstant("2026-12-08T20:30:00.000Z")!
    guard case .ready(let payload) = decodeWidgetPayload(data, now: atTwo) else { fatalError("Invalid fixture") }
    let day = payload.panchang.days[0]
    let end = widgetInstant(day.beforeSunriseTithi!.endsAt!)!
    precondition(runningTithi(day, at: atTwo).name.en == "Amavasya")
    precondition(runningTithi(day, at: atTwo).till?.en == "till 06:21")
    precondition(runningTithi(day, at: end).name.en == "Amavasya")
    precondition(runningTithi(day, at: end.addingTimeInterval(0.001)).name.en == "Pratipada")
    precondition(day.liveTithiSegments.first?.endsAt == day.beforeSunriseTithi?.endsAt)
    print("Swift pre-sunrise widget checks passed")
  }
}
