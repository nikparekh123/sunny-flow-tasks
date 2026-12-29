// The window: the glow at the top, the toolbar over it, and the page. Every page stays alive behind the one on screen, so going back is instant.
import SwiftUI

struct Root: View {
    @State private var app = AppState.shared
    @State private var ses = Session.shared
    @State private var lock = Lock.shared
    @Environment(\.openWindow) private var openWindow
    @Namespace private var ns
    private var on: Bool { ses.step == .on && !lock.shut }
    var body: some View {
        ZStack(alignment: .top) {
            Room()
            if ses.step == .on { Pages5().opacity(lock.shut ? 0 : 1).allowsHitTesting(!lock.shut).accessibilityHidden(lock.shut) }
            if on { if app.at.co != nil || app.at.tab != .sundial { Veil(a: 44, b: 96) }; Header(ns: ns) }
            if ses.step == .out { SignIn().transition(.opacity) }
            if ses.step == .on, lock.shut { LockView().transition(.opacity) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top).ignoresSafeArea()
        .frame(minWidth: 1100, minHeight: 668)   // with macOS's own strip of 32 this is the small window, 1100 by 700
        .overlay { if on { Panels() } }
        .background(WindowSetup(at: app.at))
        .sheet(item: Binding { app.sheet } set: { app.sheet = $0 }) { if $0 == .hedge { HedgeWindow() } else { SheetView(s: $0) } }
        .onChange(of: ses.step, initial: true) { _, s in if s == .on { Heart.shared.on(); Webs.shared.warm() } else if s == .out { Heart.shared.off() } }
        .onAppear { Door.opener = { openWindow(id: "main") } }
        .preferredColorScheme(.dark).tint(C.ink)
    }
}
/** One round button of the group at the right. Lighter under the pointer, it never grows. */
enum Tooth { static let line = StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round) }
struct Tool<I: View>: View {
    let help: String, say: String; var dot = false; let go: () -> Void; @ViewBuilder let icon: () -> I
    @State private var over = false
    var body: some View {
        Button(action: go) { icon().frame(width: 34, height: 30).background(Capsule().fill(.white.opacity(over ? 0.1 : 0))).overlay(alignment: .topTrailing) { if dot { Circle().fill(C.yellow).frame(width: 6, height: 6).offset(x: -8, y: 7) } }.contentShape(Capsule()) }
            .buttonStyle(Press()).onHover { over = $0 }.animation(.easeOut(duration: 0.12), value: over).accessibilityLabel(say).accessibilityHint(help)
    }
}
struct EyeIcon: View {
    let off: Bool
    var body: some View {
        Canvas { g, _ in
            var p = Path(); p.move(to: CGPoint(x: 1.5, y: 8)); p.addQuadCurve(to: CGPoint(x: 9, y: 2.8), control: CGPoint(x: 4.5, y: 2.8)); p.addQuadCurve(to: CGPoint(x: 16.5, y: 8), control: CGPoint(x: 13.5, y: 2.8)); p.addQuadCurve(to: CGPoint(x: 9, y: 13.2), control: CGPoint(x: 13.5, y: 13.2)); p.addQuadCurve(to: CGPoint(x: 1.5, y: 8), control: CGPoint(x: 4.5, y: 13.2)); p.closeSubpath()
            g.stroke(p, with: .color(C.icon), style: Tooth.line); g.stroke(Path(ellipseIn: CGRect(x: 6.7, y: 5.7, width: 4.6, height: 4.6)), with: .color(C.icon), style: Tooth.line)
            if off { var s = Path(); s.move(to: CGPoint(x: 3, y: 14.5)); s.addLine(to: CGPoint(x: 15, y: 1.5)); g.stroke(s, with: .color(C.icon), style: Tooth.line) }
        }.frame(width: 18, height: 16).accessibilityHidden(true)
    }
}
struct BellIcon: View {
    var body: some View {
        Canvas { g, _ in
            var p = Path(); p.move(to: CGPoint(x: 8, y: 1.5)); p.addCurve(to: CGPoint(x: 3.4, y: 6.3), control1: CGPoint(x: 5.3, y: 1.5), control2: CGPoint(x: 3.4, y: 3.6)); p.addCurve(to: CGPoint(x: 1.7, y: 12.3), control1: CGPoint(x: 3.4, y: 9.8), control2: CGPoint(x: 2.6, y: 11)); p.addLine(to: CGPoint(x: 14.3, y: 12.3)); p.addCurve(to: CGPoint(x: 12.6, y: 6.3), control1: CGPoint(x: 13.4, y: 11), control2: CGPoint(x: 12.6, y: 9.8)); p.addCurve(to: CGPoint(x: 8, y: 1.5), control1: CGPoint(x: 12.6, y: 3.6), control2: CGPoint(x: 10.7, y: 1.5)); p.closeSubpath()
            p.move(to: CGPoint(x: 6.3, y: 14.7)); p.addQuadCurve(to: CGPoint(x: 9.7, y: 14.7), control: CGPoint(x: 8, y: 16.2)); g.stroke(p, with: .color(C.icon), style: Tooth.line)
        }.frame(width: 16, height: 17).accessibilityHidden(true)
    }
}
/** The sun of the logo, as wide as asked. */
struct SunMark: View {
    var size: CGFloat = 34, w: CGFloat = 4.6, color = C.ink
    var body: some View {
        Canvas { g, z in
            g.scaleBy(x: z.width / 72, y: z.width / 72); g.translateBy(x: -14, y: -22)
            g.fill(SVG.path("M28,62 A22,22 0 0 1 72,62 Z"), with: .color(color))
            g.stroke(SVG.path("M50 33V25M35.500 36.890L31.500 29.960M64.500 36.890L68.500 29.960M24.890 47.500L17.960 43.500M75.110 47.500L82.040 43.500"), with: .color(color), style: StrokeStyle(lineWidth: w, lineCap: .round))
        }.frame(width: size, height: size * 42 / 72).accessibilityHidden(true)
    }
}
/** Home, Sundial, Performance, Research. A light glides to the picked one. */
struct Tabs: View {
    let ns: Namespace.ID
    @State private var app = AppState.shared
    var body: some View {
        HStack(spacing: 2) { ForEach(Tab.allCases, id: \.self) { t in One(t: t, on: app.tab == t, ns: ns) } }.padding(3).animation(Move.go(Move.glide), value: app.tab)
    }
    private struct One: View {
        let t: Tab, on: Bool, ns: Namespace.ID
        @State private var over = false
        var body: some View {
            Button { AppState.shared.go(t) } label: { Text(t.name).f(.note, on ? .white : over ? C.ink : C.mute, .m).oneLine().padding(.horizontal, 15).frame(height: 28).background { if on { Capsule().fill(C.light).matchedGeometryEffect(id: "light", in: ns) } }.contentShape(Capsule()) }
                .buttonStyle(Press(to: 1)).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).accessibilityAddTraits(on ? .isSelected : [])
        }
    }
}
/** A dot and the time. Words only when something is not as usual: no internet, numbers that are not new, or a market that is not open. */
struct Status: View {
    @State private var app = AppState.shared
    @State private var pg = Pages.shared
    @State private var live = Live.shared
    private struct Say { var a: String, b = "", dot = C.mute, loud = false, why = "" }
    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { _ in
            let s = said
            HStack(spacing: 8) { Circle().fill(s.dot).frame(width: 7, height: 7); Text(s.a).f(.note, s.loud ? C.ink : C.mute, .m); if !s.b.isEmpty { Text(s.b).f(.note, C.mute) } }.oneLine().frame(height: 28)
                .accessibilityElement(children: .combine).accessibilityHint(s.why).modifier(StepsBack(stays: !pg.online))
        }
    }
    private var said: Say {
        let now = Days.now(), f = pg.fresh.map { $0 > now ? now : $0 }, at = f.map { Days.clock($0) } ?? "", c = Days.clock(now)
        if !pg.online { return Say(a: "No internet", b: at.isEmpty ? "" : "numbers from \(at)", dot: C.yellow, loud: true, why: at.isEmpty ? "New numbers come by themselves." : "The last numbers are from \(at). New ones come by themselves.") }
        let m = app.moment
        // market hours and the package on screen is older than three minutes: the last known numbers are there and the new ones are on their way
        if m == .open, let f, now.timeIntervalSince(f) > 180, !live.from { return Say(a: "From \(at)", loud: true, why: "Getting new numbers.") }
        switch m {
        case .open: return Say(a: c, dot: C.green, why: "Market hours. The market closes at \(Days.early(Days.D(now)) ? "1:00" : "4:00") PM.")
        case .pre: return Say(a: "Pre-Market", b: c, dot: C.yellow, why: "The market opens at 9:30 AM.")
        case .post: return Say(a: "After Hours", b: c)
        case .weekend: return Say(a: Days.odd(.weekend).flatMap { if case .holiday(_, let s, _, _) = $0 { s } else { nil } } ?? "Weekend", b: c)
        }
    }
}
/** The clear glass of macOS under a group of buttons. It lightens the window by itself, more than the design wants, so a little black in it leaves
    4% white (measured: #191A1B on #101113). The quick camera of the tests cannot draw glass, there it is the plain color of it. */
private struct BarGlass<F: InsettableShape>: ViewModifier { let f: F; func body(content: Content) -> some View { if Debug.flat { content.background(.white.opacity(0.035), in: f).overlay(f.strokeBorder(.white.opacity(0.055), lineWidth: 0.5)) } else { content.glassEffect(.clear.tint(.black.opacity(0.3)), in: f) } } }
/** The toolbar: the sun and the way back, the four pages, how fresh the numbers are, and three tools. It is ours only because macOS keeps its
    own one 52 high; the glass is macOS's. Anywhere between the buttons it moves the window, as a toolbar does. */
struct Header: View {
    let ns: Namespace.ID
    @State private var app = AppState.shared
    @State private var quiet = Quiet.shared
    var body: some View {
        ZStack {
            Color.clear.contentShape(Rectangle()).gesture(WindowDragGesture()).accessibilityHidden(true)
            Tabs(ns: ns).modifier(BarGlass(f: Capsule())).modifier(StepsBack())
            HStack(spacing: 0) {
                HStack(spacing: 18) {
                    Button { app.go(.home) } label: { SunMark(size: 34).frame(width: 34, height: 34).contentShape(Rectangle()) }.buttonStyle(Press()).accessibilityLabel("Sunny, Home")
                    if !app.past.isEmpty {
                        Tool(help: "Back  \u{2318}[", say: "Back") { app.back() } icon: { Glyph(d: "M8.500 1.500L2 8l6.500 6.500", box: 16).stroke(C.ink, style: StrokeStyle(lineWidth: 1.9, lineCap: .round, lineJoin: .round)).frame(width: 16, height: 16).offset(x: 2) }.modifier(BarGlass(f: Capsule()))
                    }
                }.modifier(StepsBack())
                Spacer(minLength: 0)
                Status().padding(.trailing, 16)
                HStack(spacing: 0) {
                    Tool(help: "Find  \u{2318}K", say: "Find a company or a page") { app.search() } icon: { Glyph(d: "M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM10.800 10.800L14.500 14.500", box: 16).stroke(C.icon, style: Tooth.line).frame(width: 16, height: 16) }
                    Tool(help: (app.hide ? "Show" : "Hide") + " amounts  \u{2318}\u{21E7}H", say: app.hide ? "Show amounts" : "Hide amounts") { app.hide.toggle() } icon: { EyeIcon(off: app.hidden) }
                    Tool(help: "Activity", say: "Activity", dot: Notices.shared.unread) { app.bell() } icon: { BellIcon() }
                }.padding(2).modifier(BarGlass(f: Capsule())).modifier(StepsBack())
            }.padding(.leading, quiet.full ? 24 : 102).padding(.trailing, 20)   // the window's own three buttons stand before the sun
        }.frame(height: Dist.bar)
    }
}

/** The five places. Only one is drawn, the others wait hidden with everything in them. */
struct Pages5: View {
    @State private var app = AppState.shared
    var body: some View {
        ZStack(alignment: .top) {
            Place(on: app.at.co == nil && app.at.tab == .home) { HomeScreen() }
            Place(on: app.at.co == nil && app.at.tab == .sundial) { SundialScreen() }
            Place(on: app.at.co == nil && app.at.tab == .performance) { PerformanceScreen() }
            Place(on: app.at.co == nil && app.at.tab == .research) { WebBox(p: .research) }
            Place(on: app.at.co != nil, key: app.at.co ?? "") { WebBox(p: .company) }
        }.frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
private struct Showing: EnvironmentKey { static let defaultValue = true }
extension EnvironmentValues { /** Is this page the one on screen? */ var showing: Bool { get { self[Showing.self] } set { self[Showing.self] = newValue } } }
/** A page comes in from the side of its tab and fades in. The one before is simply gone. */
struct Place<V: View>: View {
    let on: Bool; var key = ""; @ViewBuilder let page: () -> V
    @State private var p = 1.0
    @State private var dx: CGFloat = 0
    @State private var was = false
    var body: some View {
        page().environment(\.showing, on).opacity(on ? p : 0).offset(x: on ? dx * (1 - p) : 0).allowsHitTesting(on).accessibilityHidden(!on)
            .onChange(of: on ? key + "1" : "", initial: true) { _, k in
                guard on else { was = false; return }
                if !was, dx == 0, AppState.shared.from == 0 { was = true; return }   // the very first page is simply there
                was = true; dx = AppState.shared.from; var t = Transaction(); t.disablesAnimations = true; withTransaction(t) { p = 0 }
                DispatchQueue.main.async { withAnimation(Move.go(Move.page)) { p = 1 } }
            }
    }
}
/** What SwiftUI does not say about a window: it moves by its toolbar, it is dark behind, and it remembers its place. */
struct WindowSetup: NSViewRepresentable {
    /** Sundial's tabs belong to the strip too, so it is looked at again when he goes there. */
    let at: Spot
    final class V: NSView {
        private var eyes: [NSObjectProtocol] = [], busy = false, up: NSTrackingArea?
        private var three: [NSButton] { [.closeButton, .miniaturizeButton, .zoomButton].compactMap { window?.standardWindowButton($0) } }
        override func viewDidMoveToWindow() {
            eyes.forEach(NotificationCenter.default.removeObserver); eyes = []; guard let w = window else { return }; if Debug.drive != nil { w.alphaValue = 0; w.ignoresMouseEvents = true; w.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow)) - 1) }   // a test never catches his mouse
            w.titlebarAppearsTransparent = true; w.titleVisibility = .hidden; w.backgroundColor = NSColor(C.page); w.titlebarSeparatorStyle = .none; w.collectionBehavior.insert(.fullScreenPrimary); w.setFrameAutosaveName("main"); w.tabbingMode = .disallowed
            // macOS draws the window's three buttons and puts them back at every change of the window: each time they return to the middle of our toolbar
            let see = { (n: Notification.Name, o: Any?) in self.eyes.append(NotificationCenter.default.addObserver(forName: n, object: o, queue: nil) { [weak self] _ in MainActor.assumeIsolated { self?.place() } }) }
            three.forEach { $0.postsFrameChangedNotifications = true; see(NSView.frameDidChangeNotification, $0) }; if let b = three.first?.superview?.superview { b.postsFrameChangedNotifications = true; see(NSView.frameDidChangeNotification, b) }
            [NSWindow.didExitFullScreenNotification, NSWindow.didBecomeKeyNotification, NSWindow.didResizeNotification].forEach { see($0, w) }; place(); zone()
            [(NSWindow.willEnterFullScreenNotification, true), (NSWindow.willExitFullScreenNotification, false)].forEach { n, b in eyes.append(NotificationCenter.default.addObserver(forName: n, object: w, queue: nil) { _ in MainActor.assumeIsolated { Quiet.shared.full = b } }) }; Quiet.shared.full = w.styleMask.contains(.fullScreen)
        }
        /** The strip at the top where the mouse brings the toolbar back. */
        func zone() {
            guard let v = window?.contentView?.superview else { return }; let r = NSRect(x: 0, y: v.isFlipped ? 0 : v.bounds.height - Quiet.zone, width: v.bounds.width, height: Quiet.zone); if up?.rect == r { return }
            if let up { v.removeTrackingArea(up) }; let a = NSTrackingArea(rect: r, options: [.mouseEnteredAndExited, .activeInActiveApp], owner: self); v.addTrackingArea(a); up = a
            if Debug.drive == nil, let w = window { let p = v.convert(w.mouseLocationOutsideOfEventStream, from: nil); Quiet.shared.near = r.contains(p) }
        }
        override func layout() { super.layout(); zone() }
        override func mouseEntered(with e: NSEvent) { if e.trackingArea === up { Quiet.shared.near = true } }
        override func mouseExited(with e: NSEvent) { if e.trackingArea === up { Quiet.shared.near = false } }
        private func place() {
            guard !busy, let w = window, !w.styleMask.contains(.fullScreen), let box = three.first?.superview?.superview, let up = box.superview else { return }; busy = true; defer { busy = false }
            let f = NSRect(x: 0, y: up.bounds.height - Dist.bar, width: up.bounds.width, height: Dist.bar); if box.frame != f { box.frame = f }
            for (i, b) in three.enumerated() { guard let s = b.superview else { continue }; let o = NSPoint(x: 24 + CGFloat(i) * 23, y: (s.bounds.height - b.frame.height) / 2); if b.frame.origin != o { b.setFrameOrigin(o) } }
        }
    }
    func makeNSView(context: Context) -> V { V() }
    func updateNSView(_ v: V, context: Context) { _ = at; v.zone() }
}
