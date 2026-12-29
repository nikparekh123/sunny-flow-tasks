// The icon on the Dock: the sun stands where the market day stands, and the red number counts steps that were reached and are not done.
import SwiftUI

final class DockIcon {
    static let shared = DockIcon()
    private var was = "", n = -1
    static func when(_ t: Date = Days.now()) -> String {
        let q = Days.D(t), m = Days.since(t); if Days.shut(q) { return "night" }; let z = Days.length(q)
        return m < -330 || m >= z + 240 ? "night" : m < 0 ? "before" : m < z * 0.33 ? "open" : m < z * 0.7 ? "noon" : "close"
    }
    func start() { tick() }
    func tick() {
        let w = Self.when(); if w != was { was = w; if let i = Bundle.main.image(forResource: "dock-\(w)") { NSApp.applicationIconImage = i } }
        let c = Prefs.shared.badge && Session.shared.step == .on ? Book.reached(AppState.shared.every).count : 0
        if c != n { n = c; NSApp.dockTile.badgeLabel = c > 0 ? "\(c)" : nil }
    }
}
