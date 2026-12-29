// One clean line at the top (Nik, 29 December): nothing dims, fades or blurs because he scrolls. The page goes under a thin line and is simply
// gone above it, and the line is there only when something is under it. Words, tabs and buttons above it always stay as they are.
import SwiftUI

@Observable final class Edge {
    static let shared = Edge()
    /** The parts of the window he has scrolled away from their top. */
    private var down: Set<String> = []
    /** The window fills the screen, so it has no buttons of its own at the left. */
    var full = false
    /** A window under 800 high: Sundial stands 20 higher. */
    var low = false
    func scrolled(_ part: String, _ y: Bool) { if y != down.contains(part) { if y { down.insert(part) } else { down.remove(part) } } }
    /** Where the line is, from the top of the window. */
    var y: CGFloat? {
        let a = AppState.shared.at
        if a.co != nil { return down.contains("company") ? Dist.bar : nil }; if a.calls { return down.contains("calls") ? Dist.bar : nil }
        if a.tab != .sundial { return down.contains("\(a.tab)") ? Dist.bar : nil }
        if a.view == .today { return down.contains("today") || down.contains("list") ? Dist.top(low) + Dist.today : nil }
        let r = Ride.shared.y; return r > (low ? 80 : 100) ? Dist.web : r > (low ? 16 : 36) ? Dist.bar : nil   // first under the toolbar, and once the tabs have come to rest, under them
    }
}
/** How far the page of Sundial is scrolled, a little further than where its tabs stay: the name and whose numbers ride up with it. */
@Observable final class Ride {
    static let shared = Ride()
    private(set) var y: CGFloat = 0
    func to(_ v: CGFloat) { let v = max(0, min(140, v)); if v != y { y = v } }
    /** Another tab: everything is back. */
    func back() { if y != 0 { withAnimation(Move.go(Move.ease(0.3))) { y = 0 } } }
}
extension View {
    /** This list or page tells the line when he has scrolled it. */
    func tells(_ part: String) -> some View { onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > 12 } action: { _, y in Edge.shared.scrolled(part, y) } }
}
struct TopLine: View {
    @State private var e = Edge.shared
    var body: some View { Rectangle().fill(.white.opacity(0.1)).frame(height: 1).offset(y: (e.y ?? 0) - 1).opacity(e.y == nil ? 0 : 1).transaction { $0.animation = nil }.allowsHitTesting(false).accessibilityHidden(true) }
}
/** The window's own ground behind the toolbar: a page that goes up ends here. */
struct Ground: View { var body: some View { Room().frame(height: Dist.bar, alignment: .top).clipped().allowsHitTesting(false).accessibilityHidden(true) } }
