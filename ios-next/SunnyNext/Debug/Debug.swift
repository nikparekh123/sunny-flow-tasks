// Only for testing in the simulator: saved real packages from a folder on the Mac, a fixed time, a page to open. Compiled out of the app he installs.
import SwiftUI

nonisolated enum Debug {
    #if DEBUG
    private static func arg(_ k: String) -> String? { let a = ProcessInfo.processInfo.arguments; guard let i = a.firstIndex(of: k), i + 1 < a.count else { return nil }; return a[i + 1] }
    static let fx: String? = arg("-fx")
    /** -at 2026-12-29T21:37:30Z stands still; with -run 1 the clock goes on from there */
    static let at: Date? = arg("-at").flatMap { ISO8601DateFormatter().date(from: $0) }
    private static let began = Date(), run = Double(arg("-run") ?? "") ?? 0
    static func now() -> Date { at.map { $0.addingTimeInterval(Date().timeIntervalSince(began) * run) } ?? Date() }
    static let open: String? = arg("-open")
    static let hide: Bool = ProcessInfo.processInfo.arguments.contains("-hideAmounts")
    static let login: String? = arg("-login")
    /** -ask 47 shows a web sign-in that waits; -url http://127.0.0.1:8124 talks to a pretend server */
    static let ask: String? = arg("-ask")
    static let url: String? = arg("-url")
    static let y: CGFloat = CGFloat(Double(arg("-y") ?? "") ?? 0)
    /** -pop BABA opens that position, -pop filter the filter panel */
    static let pop: String? = arg("-pop")
    /** -story y:RIOT starts Home with that story, its lines already there */
    static let story: String? = arg("-story")
    /** -drv all picks what moves in What if; -plan AMZN,KO puts companies in the Planner */
    static let drv: String = arg("-drv") ?? ""
    static let plan: [String] = (arg("-plan") ?? "").split(separator: ",").map(String.init)
    /** -stay 60 keeps a notice on screen for a minute, long enough to test a tap on it */
    static let stay: Double? = arg("-stay").flatMap { Double($0) }
    /** -push asks iOS for messages in a test too, so one can be given to the simulator */
    /** A test day for the live line, from a file. */
    static let live: String? = arg("-live")
    static let push = ProcessInfo.processInfo.arguments.contains("-push")
    /** -open now, row:book, sundial:steps, perf:calls, company:AVGO, activity, alerts */
    @MainActor static func go() {
        guard let o = open else { return }; let p = o.split(separator: ":").map(String.init), a = AppState.shared, x = p.count > 1 ? p[1] : ""
        switch p[0] {
        case "row": if let r = Row(rawValue: x) { Nav.shared.open(.row(r)) }
        case "company": Nav.shared.open(.company(x))
        case "activity": Nav.shared.open(.activity)
        case "alerts": Nav.shared.open(.alerts)
        case "now": a.go(.now)
        case "sundial": a.go(.sundial); a.sundial = SundialTab.allCases.first { $0.name.lowercased() == x } ?? .today
        case "perf": a.go(.performance); a.perf = PerfTab.allCases.first { $0.name.lowercased() == x } ?? .book
        default: break
        }
    }
    static let books: [String] = (arg("-books") ?? "SN").map(String.init)
    /** -tour 3 presses Sundial, its four pages, the arrow back and Performance, three times, and prints how long the screen stood still at each press */
    @MainActor static func tour() async {
        guard let n = arg("-tour").flatMap({ Int($0) }) else { return }; let a = AppState.shared, w = Watch(); w.start(); try? await Task.sleep(for: .seconds(6))
        let L: [(String, () -> Void)] = [("sundial", { a.go(.sundial) }), ("forecast", { a.sundial = .forecast }), ("planner", { a.sundial = .planner }), ("coverage", { a.sundial = .coverage }), ("today", { a.sundial = .today }), ("back", { a.leave() }), ("performance", { a.go(.performance) }), ("hedge", { a.perf = .hedge }), ("book", { a.perf = .book }), ("back", { a.leave() }), ("home", { a.go(.home) })]
        if arg("-first") != nil { w.start(); a.go(.performance); try? await Task.sleep(for: .seconds(0.9)); print("TOUR 0 performance still \(w.worst) ms, frames over 25 ms: \(w.late)"); w.start(); a.go(.home); try? await Task.sleep(for: .seconds(0.9)); print("TOUR 0 home still \(w.worst) ms, frames over 25 ms: \(w.late)") }
        for i in 1...n { for (k, f) in L { w.start(); f(); try? await Task.sleep(for: .seconds(arg("-pace").flatMap(Double.init) ?? 0.9)); print("TOUR \(i) \(k) still \(w.worst) ms, frames over 25 ms: \(w.late)") } }
        print("TOUR done")
    }
    @MainActor private final class Watch: NSObject {
        private var last = 0.0, link: CADisplayLink?; var worst = 0, late = 0
        func start() { if link == nil { link = CADisplayLink(target: self, selector: #selector(tick)); link?.add(to: .main, forMode: .common) }; last = CACurrentMediaTime(); worst = 0; late = 0 }
        @objc private func tick() { let t = CACurrentMediaTime(), d = Int(((t - last) * 1000).rounded()); last = t; if d > worst { worst = d }; if d > 25 { late += 1 } }
    }
    #else
    static let fx: String? = nil
    static let at: Date? = nil
    static func now() -> Date { Date() }
    static let open: String? = nil
    static let hide = false
    static let login: String? = nil
    static let ask: String? = nil
    static let url: String? = nil
    static let books: [String] = []
    static let y: CGFloat = 0
    static let pop: String? = nil
    static let story: String? = nil
    static let drv = ""
    static let plan: [String] = []
    static let stay: Double? = nil
    static let push = false, live: String? = nil
    @MainActor static func go() {}
    @MainActor static func tour() async {}
    #endif
}
