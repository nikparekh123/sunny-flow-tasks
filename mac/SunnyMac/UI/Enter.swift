// How things come in (Nik's package of 29 December 2026, part 8). Another page: the old one fades out, the new one is built while nothing shows, then it
// fades in and rises a little. What comes into view for the first time draws itself once: a line from the left, a bar from its middle, a box rises.
// Nothing is hidden while it waits, so nothing can stay invisible. With Reduce Motion everything is simply there.
import SwiftUI

/** A page of the window. All of them stay alive, only one is seen. */
struct Place<V: View>: View {
    let on: Bool, key: String, web: WebPage?, page: () -> V
    /** How much of it is there, and how far under its place it stands. */
    @State private var p: Double
    @State private var y: CGFloat = 0
    @State private var turn: Task<Void, Never>?
    @State private var been = false
    @Environment(\.showing) private var outer
    /** `web`: this page belongs to the web, so it is waited for until it has drawn itself. */
    init(on: Bool, key: String = "", web: WebPage? = nil, @ViewBuilder page: @escaping () -> V) { self.on = on; self.key = key; self.web = web; self.page = page; _p = State(initialValue: on ? 1 : 0) }
    static var out: Double { 0.13 }
    var body: some View {
        page().environment(\.showing, on && outer).opacity(p).offset(y: y).allowsHitTesting(on).accessibilityHidden(!on)
            .onChange(of: on ? key + "1" : "", initial: true) { a, k in
                turn?.cancel(); turn = nil
                guard on else { withAnimation(Move.go(.easeOut(duration: Self.out))) { p = 0 }; return }
                let first = a == k && !been; been = true
                if first || Move.less { still { p = 1; y = 0 }; return }
                let was = p; if was > 0.01 { withAnimation(.easeOut(duration: Self.out)) { p = 0 } }   // another company on the same page
                let t0 = ProcessInfo.processInfo.systemUptime
                turn = Task {
                    try? await Task.sleep(for: .seconds(Self.out)); if let web { await Webs.shared.drawn(web) }; guard !Task.isCancelled else { return }
                    still { p = 0; y = 8 }; await Task.yield(); guard !Task.isCancelled else { return }
                    withAnimation(Move.page) { p = 1; y = 0 }
                    if Debug.drive != nil { print("PLACE", k, Int((ProcessInfo.processInfo.systemUptime - t0) * 1000), "ms"); fflush(stdout) }
                }
            }
    }
    private func still(_ f: () -> Void) { var t = Transaction(); t.disablesAnimations = true; withTransaction(t, f) }
}

/** Runs once, the first time this part is really seen: its page is on screen and it is not below the edge. */
private struct Seen: ViewModifier {
    let go: () -> Void
    @Environment(\.showing) private var showing
    @State private var near = false
    @State private var done = false
    func body(content: Content) -> some View {
        content.onScrollVisibilityChange(threshold: 0.12) { near = $0 }
            .onChange(of: near && showing, initial: true) { _, v in if v, !done { done = true; if !Move.less { go() } } }
    }
}
extension View { func seen(_ go: @escaping () -> Void) -> some View { modifier(Seen(go: go)) } }

/** A picture that draws itself from the left. */
struct Draws: ViewModifier {
    @State private var p: CGFloat = 1
    func body(content: Content) -> some View {
        content.mask(alignment: .leading) { Rectangle().padding(-30).scaleEffect(x: p, anchor: .leading) }
            .seen { var t = Transaction(); t.disablesAnimations = true; withTransaction(t) { p = 0.02 }; withAnimation(Move.ease(0.9).delay(0.12)) { p = 1 } }
    }
}
/** A bar grows from where it starts. */
struct Grows: ViewModifier {
    let from: UnitPoint; var wait = 0.0
    @State private var p: CGFloat = 1
    func body(content: Content) -> some View { content.scaleEffect(x: p, anchor: from).seen { var t = Transaction(); t.disablesAnimations = true; withTransaction(t) { p = 0.001 }; withAnimation(Move.ease(0.64).delay(wait)) { p = 1 } } }
}
/** One of a row of steps: it fades in after the line has grown, each a little later than the one before. */
struct OneByOne: ViewModifier {
    let i: Int, on: Bool
    func body(content: Content) -> some View { content.opacity(on ? 1 : 0).animation(on ? Move.ease(0.26).delay(0.26 + Double(i) * 0.034) : nil, value: on) }
}
/** A box that comes up from below while he scrolls. The ones he sees at once come with their page. */
struct Rises: ViewModifier {
    @State private var p = 1.0
    @State private var born = Date()
    func body(content: Content) -> some View {
        content.opacity(p).offset(y: 14 * (1 - p)).seen { guard Date().timeIntervalSince(born) > 0.5 else { return }; var t = Transaction(); t.disablesAnimations = true; withTransaction(t) { p = 0.001 }; withAnimation(Move.ease(0.52)) { p = 1 } }
    }
}
/** A number that changes by itself: only the digits that are new roll. Never while his hand goes back in time, nor when amounts are hidden or shown. */
struct Rolls: ViewModifier {
    let v: String; var by = 0.0, on = true
    func body(content: Content) -> some View {
        let r = on && !Move.less && !v.contains("\u{2022}")
        content.contentTransition(r ? .numericText(value: by) : .identity).animation(r ? Move.ease(0.62) : nil, value: v).id(AppState.shared.hidden)
    }
}
extension View {
    func draws() -> some View { modifier(Draws()) }
    func grows(_ from: UnitPoint = .center, wait: Double = 0) -> some View { modifier(Grows(from: from, wait: wait)) }
    func rises() -> some View { modifier(Rises()) }
    func rolls(_ v: String, by: Double = 0, on: Bool = true) -> some View { modifier(Rolls(v: v, by: by, on: on)) }
}
