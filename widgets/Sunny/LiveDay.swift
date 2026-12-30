// The day, live: one Live Activity on the iPhone (30 Dec 2026). What it says comes from Sunny's server, in percents, times and names only, so it may stand on a
// locked screen. The app and its widgets both know this shape: the app hands over the addresses, the widgets draw it.
#if os(iOS)
import ActivityKit
import Foundation

nonisolated struct LiveDay: ActivityAttributes {
    /** `what` and `to`: something that comes within fifteen minutes, and when. The minutes count down by themselves. */
    struct ContentState: Codable, Hashable, Sendable { let d: Day; var what: String?; var to: Double?; var coming: Date? { to.map { Date(timeIntervalSince1970: $0) } } }
    let day: String
}
#endif
