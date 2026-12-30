// The message while Sunny is open: it drops in from the top, stays 7 seconds (not while the finger is on it) and leaves. A swipe up puts it away, a
// tap opens what it is about. What comes, and when, the server decides (Push.swift); nothing is chosen here. It also keeps the bell's red dot.
import SwiftUI

struct NoticeHost: View {
    @State private var app = AppState.shared
    @State private var seen = Seen.shared
    @State private var cards = Push.shared.card
    @State private var n: Told?
    @State private var on = false
    /** How far the finger on it has moved, nothing when there is none. It lets go by itself, also when the phone takes the touch away. */
    @GestureState(resetTransaction: Transaction(animation: Move.fold)) private var pull: CGFloat?
    @Environment(\.scenePhase) private var phase
    private static let STAY = 7.0
    var body: some View {
        let a = app.every, m = Pages.shared.slot(a, "activity", ActivityModel.self)
        VStack { if let n { card(n).offset(y: on ? min(0, pull ?? 0) : -200).opacity(on ? 1 : 0).allowsHitTesting(on).accessibilityHidden(!on) }; Spacer(minLength: 0) }
            .padding(.horizontal, 12).padding(.top, 54).ignoresSafeArea()
            .keeps(a, "activity", ActivityModel.self)
            .task(id: "\(app.uid ?? "")\(phase == .active)") { if phase == .active { await seen.pull() } }
            .onChange(of: "\(m.at?.timeIntervalSince1970 ?? 0)|\(seen.at?.timeIntervalSince1970 ?? 0)", initial: true) { let k = m.m?.days.flatMap(\.g).filter { seen.new($0.t) }.reduce(0) { $0 + $1.n } ?? 0; if News.shared.unread != k { News.shared.unread = k } }
            .onChange(of: cards.next, initial: true) {
                guard let x = cards.next else { return }; let was = on; if was { shut() }
                Task { if was { try? await Task.sleep(for: .milliseconds(450)) }; n = x; cards.done(x); try? await Task.sleep(for: .milliseconds(30)); withAnimation(Move.less ? .easeOut(duration: 0.2) : .timingCurve(0.2, 0.8, 0.2, 1, duration: 0.5)) { on = true }; AccessibilityNotification.Announcement(x.b.isEmpty ? x.t : "\(x.t). \(x.b)").post() }
            }
            .task(id: "\(on)|\(pull == nil)") { guard on, pull == nil else { return }; try? await Task.sleep(for: .seconds(Debug.stay ?? Self.STAY)); if !Task.isCancelled { shut() } }
    }
    private func shut() { withAnimation(Move.less ? .easeOut(duration: 0.2) : .timingCurve(0.2, 0.8, 0.2, 1, duration: 0.5)) { on = false } }
    private func go(_ n: Told) { shut(); Push.shared.press(n) }
    private func card(_ n: Told) -> some View {
        let shape = RoundedRectangle(cornerRadius: 22)
        return HStack(spacing: 12) {
            LogoTile(size: 40)
            VStack(alignment: .leading, spacing: 1) { Text(n.t).f(.name); if !n.b.isEmpty { Text(n.b).f(.text, C.icon) } }.wraps().frame(maxWidth: .infinity, alignment: .leading)
        }.padding(.horizontal, 16).padding(.vertical, 14).background { shape.fill(.ultraThinMaterial).overlay(shape.fill(Color(0x38393E, 0.86))) }.contentShape(shape)
        .opacity(pull == nil ? 1 : 0.85).shadow(color: .black.opacity(0.5), radius: 24, y: 18)
        // one touch is either a tap or a swipe, never both
        .gesture(DragGesture(minimumDistance: 0).updating($pull) { v, p, _ in p = v.translation.height }.onEnded { v in
            if abs(v.translation.width) < 10, abs(v.translation.height) < 10 { go(n) } else if v.translation.height < -24 || v.predictedEndTranslation.height < -80 { shut() }
        })
        .accessibilityElement(children: .combine).accessibilityAddTraits(.isButton).accessibilityAction { go(n) }
        .accessibilityAction(named: "Close") { shut() }
    }
}
