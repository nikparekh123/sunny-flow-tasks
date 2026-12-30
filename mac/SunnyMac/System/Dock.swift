// The icon on the Dock: the sun by day and the moon at night, and the red number counts steps that were reached and are not done.
import SwiftUI

final class DockIcon {
    static let shared = DockIcon()
    private var was: Bool?, n = -1
    func start() { tick() }
    func tick() {
        // the sun is the icon of the app itself, so it is also there while Sunny is closed
        let w = Sky.shared.night; if w != was { was = w; NSApp.applicationIconImage = w ? Bundle.main.image(forResource: "Sunny-moon") : nil }
        let c = Prefs.shared.badge && Session.shared.step == .on ? Book.reached(AppState.shared.every).count : 0
        if c != n { n = c; NSApp.dockTile.badgeLabel = c > 0 ? "\(c)" : nil }
    }
}
