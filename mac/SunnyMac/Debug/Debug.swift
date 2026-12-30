// Only for testing: a pretend server with saved packages, a clock that starts at a fixed time, and a driver that clicks, drags and takes
// pictures of the app's own window. Compiled out of the app he uses.
import SwiftUI

nonisolated enum Debug {
    #if DEBUG
    private static func arg(_ k: String) -> String? { let a = ProcessInfo.processInfo.arguments; guard let i = a.firstIndex(of: k), i + 1 < a.count else { return nil }; return a[i + 1] }
    /** -url http://127.0.0.1:8131 talks to the pretend server, without a sign-in and without the Keychain */
    static let url: String? = arg("-url")
    /** -at 2026-12-28T16:20:00Z, and the clock goes on from there */
    private static let at: Date? = arg("-at").flatMap { ISO8601DateFormatter().date(from: $0) }
    private static let began = Date(), speed = Double(arg("-speed") ?? "") ?? 1
    static func now() -> Date { at.map { $0.addingTimeInterval(Date().timeIntervalSince(began) * speed) } ?? Date() }
    static let hide: Bool = ProcessInfo.processInfo.arguments.contains("-hideAmounts")
    static let login: String? = arg("-login")
    static let drive: String? = arg("-drive")
    /** -notes asks the pretend server for messages and writes them down, no banner of macOS */
    static let notes = ProcessInfo.processInfo.arguments.contains("-notes")
    static let lock: Bool = ProcessInfo.processInfo.arguments.contains("-lock")
    static let less: Bool = ProcessInfo.processInfo.arguments.contains("-less")
    /** The test camera cannot draw glass, so tests get a plain color in its place. */
    static let flat: Bool = url != nil && !ProcessInfo.processInfo.arguments.contains("-glass")
    #else
    static let url: String? = nil
    static func now() -> Date { Date() }
    static let hide = false
    static let login: String? = nil
    static let drive: String? = nil
    static let notes = false
    static let lock = false
    static let less = false
    static let flat = false
    #endif
}
