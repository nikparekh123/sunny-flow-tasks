// What a widget knows of the day: percents, times and names, never an amount of his. It asks Sunny's server with a key of its own that the app gave it
// when he signed in, so a widget never holds or touches his sign-in. The same code stands in the widgets of the iPhone and of the Mac.
import Foundation

nonisolated struct Day: Codable, Sendable, Hashable {
    struct Top: Codable, Sendable, Hashable { let n: String, p: Double }
    struct Next: Codable, Sendable, Hashable { let w: String, t: String, s: String, at: String?, today: Bool, to: String
        var date: Date? { at.flatMap(Day.date) } }
    struct Step: Codable, Sendable, Hashable { let n: String, q: Double }
    struct Ring: Codable, Sendable, Hashable { let m: Double, c: String }
    enum Mode: String, Codable, Sendable { case open, pre, done }
    let mode: Mode, at: String, day: String, when: String, say: String, pct: Double?, len: Double, now: Double, L: [[Double]], E: [[Double]], R: [Ring], top: [Top], next: [Next], step: Step?, again: String

    static func date(_ s: String) -> Date? {
        let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; if let d = f.date(from: s) { return d }; f.formatOptions = [.withInternetDateTime]
        return f.date(from: s.replacingOccurrences(of: #"\.\d+"#, with: "", options: .regularExpression))
    }
    /** Numbers older than half an hour while the market is open: the line turns gray, the time stays. */
    func old(_ now: Date) -> Bool { mode == .open && (Day.date(at).map { now.timeIntervalSince($0) > 1800 } ?? true) }
    /** "−0.1%" and "+6.1%" */
    static func pc(_ v: Double) -> String { let r = (v * 10).rounded() / 10; return "\(r < 0 ? "\u{2212}" : r > 0 ? "+" : "")\(String(format: "%.1f", abs(r)))%" }
    /** What still stands ahead at this minute. */
    func ahead(_ now: Date) -> [Next] { next.filter { guard let d = $0.date else { return !$0.today }; return $0.today ? d > now : Day.days(now, d) >= 0 } }
    private static var ny: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "America/New_York")!; return c }
    private static func days(_ a: Date, _ b: Date) -> Int { let c = ny; return c.dateComponents([.day], from: c.startOfDay(for: a), to: c.startOfDay(for: b)).day ?? 0 }
    /** The day in words, seen from this minute: after midnight "Tomorrow" is "Today". */
    static func word(_ x: Next, _ now: Date) -> String {
        guard !x.today, let d = x.date else { return x.w }; let k = days(now, d); return k == 0 ? "Today" : k == 1 ? "Tomorrow" : x.w
    }
    /** "In 1 h 40 min", "In 9 days". For tomorrow what the page says about it. */
    static func until(_ x: Next, _ now: Date) -> String {
        guard let d = x.date else { return x.s }; if x.today { let m = max(1, Int((d.timeIntervalSince(now) / 60).rounded(.up))), h = m / 60, r = m % 60; return "In " + [h > 0 ? "\(h) h" : "", r > 0 || h == 0 ? "\(r) min" : ""].filter { !$0.isEmpty }.joined(separator: " ") }
        let k = days(now, d); return k > 1 ? "In \(k) days" : x.s
    }
}
