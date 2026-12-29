// The pop-ups of the app (Nik, 29 December 2026). One is on a dot of a timeline, when the mouse has rested on the dot itself for a second. It fades in
// and away slowly, and the next dot waits a full second again. The other is on four rows of Today's summary (Moved.swift). Nothing else ever opens one.
import SwiftUI

/** What the mouse is on: the dot (its number in the race), and whether its card is up. */
@Observable final class DotWait {
    static let wait = 1.0
    /** The step that is lit, on the line and in the list. */
    private(set) var lit: Int?
    private(set) var card: Int?
    @ObservationIgnored private var soon: Task<Void, Never>?
    /** The mouse is on this dot, or on none. */
    func on(_ n: Int?) {
        guard n != lit || (n != nil && soon == nil && card == nil) else { return }
        off(); lit = n; guard let n else { return }
        soon = Task { [weak self] in try? await Task.sleep(for: .seconds(Self.wait)); guard !Task.isCancelled, let self else { return }; withAnimation(Move.go(.timingCurve(0.25, 0.1, 0.25, 1, duration: 0.4))) { self.card = n } }
    }
    /** The mouse is on its row in the list: the dot on the line lights up, without a card. */
    func row(_ n: Int, _ on: Bool) { if on { off(); lit = n } else if lit == n { lit = nil } }
    func off() { soon?.cancel(); soon = nil; if card != nil { withAnimation(Move.go(.timingCurve(0.25, 0.1, 0.25, 1, duration: 0.55))) { card = nil } }; if lit != nil { lit = nil } }
}
/** Where the mouse is in a part, or nil when it left. Presses and scrolls go on to what is under it. */
struct MouseAt: NSViewRepresentable {
    let say: (CGPoint?) -> Void
    /** A press here is its own, with the hand as the pointer. */
    var press: ((CGPoint) -> Void)? = nil
    func makeNSView(context: Context) -> V { let v = V(); v.say = say; v.press = press; return v }
    func updateNSView(_ v: V, context: Context) { v.say = say; v.press = press }
    final class V: NSView {
        var say: (CGPoint?) -> Void = { _ in }, press: ((CGPoint) -> Void)?
        override var mouseDownCanMoveWindow: Bool { press == nil }
        override func acceptsFirstMouse(for e: NSEvent?) -> Bool { press != nil }
        override var isFlipped: Bool { true }
        override func updateTrackingAreas() { trackingAreas.forEach(removeTrackingArea); addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseMoved, .mouseEnteredAndExited, .activeInActiveApp, .inVisibleRect], owner: self)); super.updateTrackingAreas() }
        override func mouseEntered(with e: NSEvent) { say(convert(e.locationInWindow, from: nil)) }
        override func mouseMoved(with e: NSEvent) { if press != nil { NSCursor.pointingHand.set() }; say(convert(e.locationInWindow, from: nil)) }
        override func mouseExited(with e: NSEvent) { if press != nil { NSCursor.arrow.set() }; say(nil) }
        override func mouseDown(with e: NSEvent) { say(nil); if press == nil { super.mouseDown(with: e) } }
        override func mouseUp(with e: NSEvent) { let p = convert(e.locationInWindow, from: nil); if let press, bounds.contains(p) { press(p) } else { super.mouseUp(with: e) } }
        override func isAccessibilityElement() -> Bool { false }
    }
}
/** Two short lines: the price with what the shares cost, and for which calls. */
struct DotCard: View {
    let x: Step
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 24) { Text(S1.pr(x.p)).f(.note, C.ink, .s); Text(Fmt.usd(x.p * x.q) + " of shares").f(.note, C.ink2) }
            Text("For the calls at \(S1.pr(x.k))").f(.note, C.ink2)
        }.oneLine().padding(EdgeInsets(top: 13, leading: 16, bottom: 14, trailing: 16)).modifier(CardGlass()).shadow(color: .black.opacity(0.42), radius: 17, y: 10).allowsHitTesting(false).accessibilityHidden(true)
    }
}
/** The ground of both. */
struct CardGlass: ViewModifier { func body(content: Content) -> some View { let f = RoundedRectangle(cornerRadius: 16, style: .continuous); if Debug.flat { content.background(Color(0x26282D, 0.97), in: f).overlay(f.strokeBorder(.white.opacity(0.1), lineWidth: 0.5)) } else { content.glassEffect(.regular.tint(Color(0x26282D, 0.72)), in: f) } } }
