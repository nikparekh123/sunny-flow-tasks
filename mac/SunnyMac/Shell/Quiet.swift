// What he does not need right now steps back. The toolbar and Sundial's tabs go to 14% as soon as he has scrolled, and come back at the top of
// the page or when the mouse comes up to them.
import SwiftUI

@Observable final class Quiet {
    static let shared = Quiet()
    /** The parts of the window he has scrolled away from their top. */
    private var down: Set<String> = []
    /** The mouse is up at the toolbar. */
    var near = false
    /** He is in the toolbar with the keyboard. */
    var keys = false
    /** The window fills the screen, so it has no buttons of its own at the left. */
    var full = false
    func scrolled(_ part: String, _ y: Bool) { if y != down.contains(part) { if y { down.insert(part) } else { down.remove(part) } } }
    private static var part: String { let a = AppState.shared.at; return a.co != nil ? "company" : a.calls ? "calls" : a.tab != .sundial ? "\(a.tab)" : a.view == .today ? "today" : "sundial" }
    /** How much of the toolbar there is. */
    var a: Double { near || keys ? 1 : down.contains(Self.part) ? 0.14 : 0.82 }
    /** From the top edge down to here the mouse brings it back; on Sundial that is down to the end of its tabs. */
    static let reach: CGFloat = 96
    static var zone: CGFloat { let a = AppState.shared.at; return a.co == nil && a.tab == .sundial ? Dist.near : reach }
}
/** How far the page of Sundial is scrolled, up to where its tabs stay: the name and whose numbers ride up with it. */
@Observable final class Ride {
    static let shared = Ride()
    private(set) var y: CGFloat = 0
    func to(_ v: CGFloat) { let v = max(0, min(90, v)); if v != y { y = v } }
    /** Another tab: everything is back. */
    func back() { if y != 0 { withAnimation(Move.go(Move.ease(0.3))) { y = 0 } } }
}
/** A part of the toolbar that steps back. */
struct StepsBack: ViewModifier {
    var stays = false
    @State private var q = Quiet.shared
    @FocusState private var here: Bool
    func body(content: Content) -> some View { let a = stays ? 1 : q.a; content.focused($here).onChange(of: here) { _, h in q.keys = h }.opacity(a).animation(Move.less ? nil : .easeInOut(duration: 0.4), value: a) }
}
extension View {
    /** This list or page tells the toolbar when he has scrolled it. */
    func tells(_ part: String) -> some View { onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > 12 } action: { _, y in Quiet.shared.scrolled(part, y) } }
}
/** The page runs under the toolbar and fades out there: the window's own ground over it, whole down to `a` and gone at `b`. It is one still
    picture, so nothing has to be worked out while he scrolls. */
struct Veil: View {
    var top: CGFloat = 0; let a: CGFloat, b: CGFloat
    var body: some View {
        Room().offset(y: -top).frame(height: b, alignment: .top).clipped().mask { VStack(spacing: 0) { Color.black.frame(height: a); LinearGradient(colors: [.black, .clear], startPoint: .top, endPoint: .bottom) } }.allowsHitTesting(false).accessibilityHidden(true)
    }
}
