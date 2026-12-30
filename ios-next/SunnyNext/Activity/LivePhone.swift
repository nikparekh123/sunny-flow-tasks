// The day, live on this phone. The server starts it, changes it and ends it; the phone only tells it where. Apple gives two kinds of addresses: one to start a
// live line on this phone, and one for the line that is there now. Both go to the server with the widgets' key, so it also works while the phone is locked.
import ActivityKit
import SwiftUI

final class LivePhone {
    static let shared = LivePhone()
    private typealias Line = Activity<LiveDay>
    private var on = false, begin: String?, now: String?, seen: Set<String> = [], dead: Set<String> = [], told = "", at = Date.distantPast, busy = false
    /** This phone, by a name that says nothing: with two phones each one keeps its own line. */
    private static var me: String { if let m = UserDefaults.standard.string(forKey: "live.me") { return m }; let m = String(UUID().uuidString.prefix(8)).lowercased(); UserDefaults.standard.set(m, forKey: "live.me"); return m }
    private static func hex(_ d: Data) -> String { d.map { String(format: "%02x", $0) }.joined() }

    /** From the moment the app runs, also when iOS wakes it for a moment in the background. */
    func listen() {
        guard !on, Debug.fx == nil || Debug.url != nil else { return }; on = true
        Task { for await d in Line.pushToStartTokenUpdates { begin = Self.hex(d); await tell() } }
        Task { for await a in Line.activityUpdates { follow(a) } }
        Line.activities.forEach(follow)
    }
    private func follow(_ a: Line) {
        guard seen.insert(a.id).inserted else { return }
        // never two at once: the newest stays
        for o in Line.activities where o.id != a.id && o.activityState == .active { Task { await o.end(nil, dismissalPolicy: .immediate) } }
        Task { for await d in a.pushTokenUpdates { let t = Self.hex(d); if let n = now, n != t { dead.insert(n) }; now = t; await tell() } }
        Task { for await s in a.activityStateUpdates where s == .dismissed || s == .ended { if let t = a.pushToken.map(Self.hex) { dead.insert(t); if now == t { now = nil } }; await tell(); if s == .dismissed { break } } }
    }
    /** What the server does not know yet. When it cannot be reached, the next time the app is awake says it again. */
    func tell() async {
        guard !busy, begin != nil || now != nil || !dead.isEmpty else { return }; busy = true; defer { busy = false }
        for _ in 0 ..< 3 {
            let k = "\(begin ?? "")|\(now ?? "")|\(dead.sorted().joined())"; if k == told, Date().timeIntervalSince(at) < 6 * 3600 { return }
            #if DEBUG
            let env = "sandbox"
            #else
            let env = "production"
            #endif
            var b: [String: any Sendable] = ["do": "live", "env": env, "phone": Self.me]; if let begin { b["start"] = begin }; if let now { b["token"] = now }; let D = dead; if !D.isEmpty { b["gone"] = Array(D) }
            guard await Widgets.ask(b) else { return }; dead.subtract(D); told = "\(begin ?? "")|\(now ?? "")|\(dead.sorted().joined())"; at = Date()
        }
    }
    /** Off in the settings, or signing out: the line leaves at once. */
    func end() { for a in Line.activities { Task { await a.end(nil, dismissalPolicy: .immediate) } } }
    /** Before he signs out: this phone gets no line any more. */
    func forget() async {
        end(); let L = [begin, now].compactMap { $0 } + dead; if !L.isEmpty { _ = await Widgets.ask(["do": "live", "phone": Self.me, "gone": L]) }; now = nil; dead = []; told = ""; at = .distantPast
    }
    #if DEBUG
    /** A test line from a file, on this simulator only: nothing goes through Apple. */
    func test(_ path: String) {
        guard let d = FileManager.default.contents(atPath: path), let s = try? JSONDecoder().decode(LiveDay.ContentState.self, from: d) else { print("live: no such day"); return }
        let c = ActivityContent(state: s, staleDate: nil); if let a = Line.activities.first { Task { await a.update(c) } } else { do { _ = try Line.request(attributes: LiveDay(day: s.d.day), content: c) } catch { print("live:", error) } }
    }
    #endif
}
