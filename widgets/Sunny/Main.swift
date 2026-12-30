// Which widgets there are, and when each takes new numbers. The server says when to ask again: every 15 minutes while the market is open, not outside of it.
import SwiftUI
import WidgetKit

nonisolated struct Feed: TimelineProvider {
    /** Coming up counts down by the minute. */
    var counts = false
    func placeholder(in c: Context) -> Stand { Stand(date: Date(), d: Own.last(), out: false) }
    func getSnapshot(in c: Context, completion: @escaping @Sendable (Stand) -> Void) { Task { completion(await stand()) } }
    func getTimeline(in c: Context, completion: @escaping @Sendable (Timeline<Stand>) -> Void) {
        Task {
            let s = await stand(), n = s.date; guard let d = s.d else { completion(Timeline(entries: [s], policy: .after(n.addingTimeInterval(s.out ? 6 * 3600 : 900)))); return }
            var again = max(Day.date(d.again) ?? n.addingTimeInterval(900), n.addingTimeInterval(300)), L = [s]
            if let a = Day.date(d.at), d.mode == .open { let x = a.addingTimeInterval(1801); if x > n { L.append(Stand(date: x, d: d, out: false)) } }   // nothing new since half an hour: it turns gray by itself
            if counts {
                let soon = d.ahead(n).first { $0.today }?.date; L = [s]
                if let t = soon { let first = n.addingTimeInterval(60 - n.timeIntervalSince1970.truncatingRemainder(dividingBy: 60)); for i in 0 ..< 60 { let x = first.addingTimeInterval(Double(i) * 60); if x > t.addingTimeInterval(60) { break }; L.append(Stand(date: x, d: d, out: false)) }; again = min(max(again, n.addingTimeInterval(3600)), t.addingTimeInterval(60)) }
                else { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "America/New_York")!; L.append(Stand(date: c.startOfDay(for: n.addingTimeInterval(86400)), d: d, out: false)) }
            }
            completion(Timeline(entries: L, policy: .after(again)))
        }
    }
    private func stand() async -> Stand { switch await Own.ask() { case .day(let d): Stand(date: Date(), d: d, out: false); case .out: Stand(date: Date(), d: nil, out: true); case .none: Stand(date: Date(), d: nil, out: false) } }
}
struct Sized<V: View>: View {
    @Environment(\.widgetFamily) private var f
    @Environment(\.widgetRenderingMode) private var mode
    @ViewBuilder let v: (WidgetFamily, Bool) -> V
    var body: some View { v(f, mode != .fullColor).containerBackground(K.page, for: .widget) }
}
struct RightNow: Widget {
    var body: some WidgetConfiguration { StaticConfiguration(kind: "now", provider: Feed()) { e in Sized { f, m in NowView(e: e, f: f, mono: m) } }.configurationDisplayName("Right now").description("The day as one line.").supportedFamilies([.systemSmall, .systemMedium, .systemLarge]).contentMarginsDisabled() }
}
struct ComingUp: Widget {
    var body: some WidgetConfiguration { StaticConfiguration(kind: "next", provider: Feed(counts: true)) { e in Sized { f, _ in NextView(e: e, f: f) } }.configurationDisplayName("Coming up").description("What comes next, and when.").supportedFamilies([.systemSmall, .systemMedium]).contentMarginsDisabled() }
}
struct NextStep: Widget {
    var body: some WidgetConfiguration { StaticConfiguration(kind: "step", provider: Feed()) { e in Sized { _, _ in StepView(e: e) } }.configurationDisplayName("Next step").description("A step that is ready.").supportedFamilies([.systemSmall]).contentMarginsDisabled() }
}
#if os(iOS)
struct Percent: Widget {
    var body: some WidgetConfiguration { StaticConfiguration(kind: "pct", provider: Feed()) { e in Sized { _, _ in PctView(e: e) } }.configurationDisplayName("Today in percent").description("The day on your lock screen.").supportedFamilies([.accessoryRectangular]) }
}
#endif
@main struct SunnyWidgets: WidgetBundle {
    var body: some Widget {
        RightNow(); ComingUp(); NextStep()
        #if os(iOS)
        Percent(); DayLive()
        #endif
    }
}
