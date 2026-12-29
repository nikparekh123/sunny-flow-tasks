// By the clock: a small sun and what today makes, in percent. A press opens today's line, the change, and what needs him.
import SwiftUI
import Carbon.HIToolbox

/** Today in numbers, for the panel: his whole book against QQQ, live in market hours. */
struct NowLine {
    let made: Double, pct: Double, qqq: Double?, over: Bool
    static var it: NowLine? {
        let a = AppState.shared.every, d = DayStore.shared.all, s = Live.shared.now, q = s?.px["QQQ"]?.mv ?? d.index("QQQ", d.last)
        if let s, s.today, AppState.shared.moment == .open { return NowLine(made: s.made(a), pct: s.made(a) / max(1, s.base(a)) * 100, qqq: q, over: false) }
        guard d.base > 0, !d.ticks.isEmpty else { return nil }; let m = d.made(d.last); return NowLine(made: m, pct: m / d.base * 100, qqq: d.over ? d.index("QQQ", d.last) ?? q : q, over: d.over)
    }
}
struct Need: Identifiable { enum K { case step, up, down, soon }; let k: K, a: String, b: String, t: String?; var id: String { a + b } }
extension Need {
    /** Steps reached first, then what moved 5% or more, then the next thing on today's list. */
    static func all() -> [Need] {
        guard Session.shared.step == .on else { return [] }; let app = AppState.shared, d = DayStore.shared.all, s = app.moment == .open ? Live.shared.now : nil; var L: [Need] = []
        for (x, y) in Book.reached(app.every).prefix(3) where !L.contains(where: { $0.t == x.t }) { L.append(Need(k: .step, a: "\(x.nm) reached a step", b: S1.pr(y.p), t: x.t)) }
        if let m = Book.model(app.every) { for n in m.names.map({ $0.live(s, app.every) }).filter({ abs($0.mv) >= 5 }).sorted(by: { abs($0.mv) > abs($1.mv) }).prefix(3) { L.append(Need(k: n.mv > 0 ? .up : .down, a: "\(n.nm) is \(n.mv > 0 ? "up" : "down") \(Fmt.fix(abs(n.mv), 1))%", b: "", t: n.t)) } }
        if !d.over, let e = d.ahead.first(where: { $0.needs && $0.m > Days.since(Days.now()) }) { L.append(Need(k: .soon, a: e.name, b: e.time, t: nil)) }
        return L
    }
}
struct BarLabel: View {
    @State private var app = AppState.shared
    @State private var lock = Lock.shared
    @State private var ses = Session.shared
    var body: some View {
        let ok = ses.step == .on, n = ok && !app.quiet ? NowLine.it : nil, dot = ok && !Need.all().filter { $0.k != .soon }.isEmpty
        HStack(spacing: 4) { Image(nsImage: Self.sun(dot)); if let n { Text(Fmt.pct1(n.pct)).monospacedDigit() } }.accessibilityElement(children: .ignore).accessibilityLabel("Sunny" + (n.map { ", today \(Fmt.pct1($0.pct))" } ?? "") + (dot ? ", something needs you" : ""))
    }
    private static var made: [Bool: NSImage] = [:]
    /** Drawn again for a light or a dark menu bar. The yellow dot keeps its color. */
    private static func sun(_ dot: Bool) -> NSImage {
        if let i = made[dot] { return i }
        let half = SVG.path("M28,62 A22,22 0 0 1 72,62 Z").cgPath, rays = SVG.path("M50 33V25M35.5 36.89L31.5 29.96M64.5 36.89L68.5 29.96M24.89 47.5L17.96 43.5M75.11 47.5L82.04 43.5").cgPath
        let i = NSImage(size: NSSize(width: dot ? 24 : 20, height: 14), flipped: true) { _ in
            guard let g = NSGraphicsContext.current?.cgContext else { return false }; let c = NSColor.labelColor.cgColor, k = 20.0 / 72
            if dot { g.setFillColor(CGColor(srgbRed: 1, green: 0.941, blue: 0, alpha: 1)); g.fillEllipse(in: CGRect(x: 18.5, y: 0.5, width: 5, height: 5)) }
            g.translateBy(x: 0, y: 1.2); g.scaleBy(x: k, y: k); g.translateBy(x: -14, y: -22); g.setFillColor(c); g.addPath(half); g.fillPath(); g.setStrokeColor(c); g.setLineWidth(5.4); g.setLineCap(.round); g.addPath(rays); g.strokePath(); return true
        }
        i.isTemplate = !dot; made[dot] = i; return i
    }
}
struct BarPanel: View {
    @State private var app = AppState.shared
    @State private var lock = Lock.shared
    @State private var ses = Session.shared
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        let L = Need.all(), n = NowLine.it
        VStack(alignment: .leading, spacing: 0) {
            if ses.step != .on { Text("Sign in to Sunny once, then today stands here.").f(.note, C.ink2).wraps().padding(10) }
            else if let n {
                VStack(alignment: .leading, spacing: 0) {
                    Text(Fmt.usd(n.made, plus: true)).f(.title).oneLine()
                    HStack(spacing: 0) { Text(Fmt.pct1(n.pct)).f(.note, C.ink2); if let q = n.qqq { Text(", QQQ \(Fmt.pct1(q))").f(.note, C.mute) }; if n.over { Text(DayStore.shared.all.day == Days.D(Days.now()) ? " at the close" : " on \(Days.wlong[DayStore.shared.all.day.w])").f(.note, C.mute) } }.oneLine()
                    Spark().frame(width: 284, height: 62).padding(.top, 10)
                    HStack { Text("9:30 AM"); Spacer(); Text(Days.clock(at: DayStore.shared.all.last)) }.f(.tag, C.mute).oneRow().padding(.top, 4)
                }.padding(.horizontal, 10).padding(.top, 8).padding(.bottom, 4).frame(maxWidth: .infinity, alignment: .leading)
            } else { Text("Today\u{2019}s numbers are on their way.").f(.note, C.ink2).padding(10) }
            if !L.isEmpty { line; ForEach(L) { x in Row(x: x) { dismiss(); if let t = x.t { Door.position(t) } else { Door.front(); app.go(.home) } } } }
            line
            Row(x: Need(k: .step, a: "Open Sunny", b: "\u{2325} Space", t: nil), dot: false) { dismiss(); Door.front() }
        }.padding(8).frame(width: 320).preferredColorScheme(.dark)
    }
    private var line: some View { Hair(color: .white.opacity(0.1)).padding(.vertical, 6).padding(.horizontal, 10) }
    private struct Row: View {
        let x: Need; var dot = true; let go: () -> Void
        var body: some View {
            Button(action: go) {
                HStack(spacing: 10) {
                    if dot { Group { if x.k == .soon { Circle().strokeBorder(C.yellow, lineWidth: 1.5).frame(width: 8, height: 8) } else { Circle().fill(x.k == .step ? C.yellow : x.k == .up ? C.green : C.red).frame(width: 7, height: 7) } }.frame(width: 8) }
                    Text(x.a).f(.note, nil, .m); Spacer(minLength: 8); Text(x.b).f(.note, C.mute)
                }.oneLineIn().padding(.horizontal, 10).frame(height: dot ? 36 : 34).over(9, .white.opacity(0.1))
            }.buttonStyle(Press(to: 1)).accessibilityElement(children: .combine)
        }
    }
}
private extension View { /** One line that may still use the whole width. */ func oneLineIn() -> some View { lineLimit(1) } }
/** Today's line, small. It fades in from the left and ends in a dot. */
private struct Spark: View {
    var body: some View {
        let V = HomeModel.shared.spark, up = (V.last ?? 0) >= 0
        Canvas { g, z in
            guard V.count > 1, let a = V.min(), let b = V.max() else { return }; let r = max(b - a, 1e-9), P = V.enumerated().map { CGPoint(x: CGFloat($0.offset) / CGFloat(V.count - 1) * (z.width - 6), y: 5 + CGFloat((b - $0.element) / r) * (z.height - 10)) }
            var p = Path(); p.addLines(P)
            g.stroke(p, with: .linearGradient(Gradient(stops: [.init(color: C.ink.opacity(0.15), location: 0), .init(color: C.ink, location: 0.7), .init(color: C.ink, location: 1)]), startPoint: .zero, endPoint: CGPoint(x: z.width - 6, y: 0)), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
            if let l = P.last { g.fill(Path(ellipseIn: CGRect(x: l.x - 4, y: l.y - 4, width: 8, height: 8)), with: .color(up ? C.green : C.red)) }
        }.accessibilityHidden(true)
    }
}
/** Option Space brings Sunny forward from anywhere, and puts it away again when it is in front. */
final class HotKey {
    static let shared = HotKey()
    private var ref: EventHotKeyRef?
    func start() {
        guard ref == nil, Debug.url == nil else { return }
        var t = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        InstallEventHandler(GetApplicationEventTarget(), { _, _, _ in DispatchQueue.main.async { MainActor.assumeIsolated { if NSApp.isActive, NSApp.keyWindow != nil { NSApp.hide(nil) } else { Door.front() } } }; return noErr }, 1, &t, nil, nil)
        RegisterEventHotKey(UInt32(kVK_Space), UInt32(optionKey), EventHotKeyID(signature: 0x53554E59, id: 1), GetApplicationEventTarget(), 0, &ref)
    }
}
