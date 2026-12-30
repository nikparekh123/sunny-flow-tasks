// The drawing on Home's big chart, one for every story. The mouse on it goes back in time and the lines after that moment step back; off it, it is
// now again. The old one fades, the new one draws itself.
import SwiftUI

struct DayChart: View {
    let side: CGFloat, on: Bool
    @State private var h = HomeModel.shared
    var body: some View { Canvas { g, z in Self.draw(g, z.width, z.height, side, h) }.overlay { Hands(stir: h.stir, on: on, side: side).accessibilityHidden(true) } }
    /** The left and right end of the lines, and the end of the room beside them. */
    static func ends(_ W: CGFloat, _ side: CGFloat, _ end: Double) -> (CGFloat, CGFloat, CGFloat) { let x0 = side, x1 = W - side; return (x0, x0 + (x1 - x0) * end, x1) }
    private static let gap: CGFloat = 38
    private static func draw(_ g: GraphicsContext, _ W: CGFloat, _ H: CGFloat, _ side: CGFloat, _ h: HomeModel) {
        let s = h.tale, n = Tale.n; guard W > 0, H > 80, !s.L.isEmpty else { return }
        let (x0, xe, x1) = ends(W, side, s.end), top: CGFloat = 26, bot = H - 50
        var lo = s.close ? 1e12 : 0.0, hi = s.close ? -1e12 : 0.0; for l in s.L { for v in l.v { lo = min(lo, v); hi = max(hi, v) } }; let sp = hi - lo == 0 ? 1 : hi - lo; lo -= sp * 0.08; hi += sp * 0.1
        let X = { (t: Double) in x0 + (xe - x0) * t }, Y = { (v: Double) in bot - CGFloat((v - lo) / (hi - lo)) * (bot - top) }, ge = min(1 - pow(1 - h.g, 3), s.stop), live = h.live, px = X(live ? s.stop : h.t), hot = h.hot
        func text(_ t: String, _ z: Size, _ w: Type.W, _ c: Color, _ x: CGFloat, _ y: CGFloat, _ a: CGFloat = 0, _ al: Double = 1) { Ink.text(g, t, z, w, c.opacity(al), x: x, y: y, align: a) }
        if let b = s.band { let a = X(b.0); g.fill(Path(roundedRect: CGRect(x: a, y: top - 6, width: xe - a, height: bot - top + 6), cornerRadius: 10), with: .linearGradient(Gradient(colors: [C.mute.opacity(0.13), C.mute.opacity(0.03)]), startPoint: CGPoint(x: 0, y: top), endPoint: CGPoint(x: 0, y: bot))); if !b.1.isEmpty { text(b.1, .note, .r, C.mute, (a + xe) / 2, top + 20, 0.5) } }
        let full = h.g >= 0.98, soon = s.soon.first.map { x0 + (x1 - x0) * $0.x } ?? 1e9
        // the values at the hand, apart from each other. A long name goes on in the next line, it is never cut
        let left = !live && px > x1 - 170, tx = px + (left ? -16 : 16), al: CGFloat = left ? 1 : 0, t = live ? s.stop : h.t
        let E = s.L.enumerated().map { j, l in (j: j, l: l, y: Y(l.at(t))) }.sorted { $0.y < $1.y }, yf = Y(s.L[0].at(t))
        let R = E.map { e -> [String] in let nm = e.l.n == "Worth now" && !live ? "Worth then" : e.l.n, near = live && abs(e.y - yf) < 40; return ([nm, e.l.under].filter { !$0.isEmpty }).flatMap { fold($0, left ? 220 : (near ? min(x1, soon - 12) : x1) - tx) } }
        var Q = E.map(\.y); let tall = R.map { max(gap, 20 + 18 * CGFloat($0.count)) }
        if Q.count > 1 { for _ in 0..<40 { for j in 1..<Q.count { let o = tall[j - 1] - (Q[j] - Q[j - 1]); if o > 0 { Q[j] += o / 2; Q[j - 1] -= o / 2 } } } }
        if let z = Q.last { let o = z + tall[tall.count - 1] - gap - (bot + 6); if o > 0 { Q = Q.map { $0 - o } } }; if let f = Q.first, f < 12 { let o = 12 - f; Q = Q.map { $0 + o } }
        // the lines go around the words, never through them
        var holes = Path(); if full { for (i, e) in E.enumerated() { let w = max(Size.text.width(e.l.said(h.t), .m), R[i].map { Size.note.width($0) }.max() ?? 0); holes.addRect(CGRect(x: (left ? tx - w : tx) - 5, y: Q[i] - (R[i].isEmpty ? 10 : 15), width: w + 10, height: 21 + 18 * CGFloat(R[i].count))) } }
        if lo < 0, hi > 0 { let y = Y(0).rounded() + 0.5; var c = g; if !holes.isEmpty { c.clip(to: holes, options: .inverse) }; c.stroke(Path { p in p.move(to: CGPoint(x: x0, y: y)); p.addLine(to: CGPoint(x: x1, y: y)) }, with: .color(C.mute.opacity(0.16)), lineWidth: 1) }
        // the lines, drawn as far as they have come in
        func path(_ l: Tale.Line, _ a: Double, _ b: Double) -> Path {
            var p = Path(); guard b > a else { return p }; let i0 = Int((a * Double(n)).rounded(.up)), i1 = Int(b * Double(n)); p.move(to: CGPoint(x: X(a), y: Y(l.at(a))))
            for i in stride(from: i0, through: i1, by: 1) { let c = CGPoint(x: X(Double(i) / Double(n)), y: Y(l.v[i])); if l.step, i > 0, l.v[i] != l.v[i - 1] { p.addLine(to: CGPoint(x: c.x, y: Y(l.v[i - 1]))) }; p.addLine(to: c) }
            p.addLine(to: CGPoint(x: X(b), y: Y(l.at(b)))); return p
        }
        func across(_ S: [(Double, Color)]) -> GraphicsContext.Shading { .linearGradient(Gradient(stops: S.map { .init(color: $0.1, location: $0.0) }), startPoint: CGPoint(x: x0, y: 0), endPoint: CGPoint(x: xe, y: 0)) }
        let P = s.L.map { l in s.cut > 0 ? (path(l, 0, min(ge, s.cut)), path(l, s.cut, ge)) : (path(l, 0, ge), Path()) }
        func lines(_ a: CGFloat, _ b: CGFloat, _ al: Double) {
            guard b > a else { return }; var c = g; c.clip(to: Path(CGRect(x: a, y: 0, width: b - a, height: H))); if al < 1, !holes.isEmpty { c.clip(to: holes, options: .inverse) }; c.opacity = al
            if s.fill != 0, s.L.count > 1 {   // green where the first is on its good side of the second, red where it is not
                let m = Int(Double(n) * ge); var i = 0
                while i < m { let up = (s.L[0].v[i] >= s.L[1].v[i]) == (s.fill > 0); var j = i + 1; while j < m, ((s.L[0].v[j] >= s.L[1].v[j]) == (s.fill > 0)) == up { j += 1 }
                    let I = Array(i...j); var q = Path(); q.move(to: CGPoint(x: X(Double(i) / Double(n)), y: Y(s.L[1].v[i])))
                    for (k, z) in I.enumerated() { let x = X(Double(z) / Double(n)); if k > 0, s.L[0].step { q.addLine(to: CGPoint(x: x, y: Y(s.L[0].v[z - 1]))) }; q.addLine(to: CGPoint(x: x, y: Y(k == I.count - 1 && s.L[0].step && z < m ? s.L[0].v[z - 1] : s.L[0].v[z]))) }
                    for z in I.reversed() { q.addLine(to: CGPoint(x: X(Double(z) / Double(n)), y: Y(s.L[1].v[z]))) }; q.closeSubpath()
                    c.fill(q, with: .color((up ? C.green : C.red).opacity(0.13))); i = j }
            }
            for (j, l) in s.L.enumerated() {
                let w = hot == j && j > 0 ? 2 : l.w, st = StrokeStyle(lineWidth: w, lineCap: .round, lineJoin: .round, dash: l.dots ? [0.1, 5] : []); c.opacity = al * (hot == nil || hot == j ? 1 : 0.22)
                c.stroke(P[j].0, with: across([(0, l.c.opacity(0.08)), (0.3, l.c.opacity(l.dots ? 0.4 : 0.7)), (1, l.c.opacity(l.dots ? 0.7 : 1))]), style: st)
                if s.cut > 0 { c.stroke(P[j].1, with: .color(l.c.opacity(s.due != nil ? 0.75 : 0.8)), style: StrokeStyle(lineWidth: w, lineCap: .round, dash: [0.1, 6])) }
                if let q = l.pop, live, s.cut == 0 { c.stroke(P[j].0, with: across([(0.8, q.opacity(0)), (1, q.opacity(ge))]), style: st) }
            }
        }
        if live { lines(0, W, 1) } else { lines(0, px, 1); lines(px, W, 0.22) }
        // what is still to come today: only the hours, and the name of the one under the mouse
        let wn = Size.note.width(s.now, .m) / 2, ws = Size.note.width(s.start), lb = live ? s.now : s.at(h.t), lw = Size.note.width(lb, .m) / 2, lx = min(x1 - lw, max(x0 + lw, px))
        if !s.soon.isEmpty {
            let yl = Y(s.L[0].v[n]); var tl = X(1) + wn
            let from = live && full ? xe + 16 + max(Size.text.width(s.L[0].said(1), .m), 24) + 12 : xe + 14
            g.stroke(Path { p in p.move(to: CGPoint(x: from, y: yl)); p.addLine(to: CGPoint(x: x1, y: yl)) }, with: .color(C.mute.opacity(0.35)), style: StrokeStyle(lineWidth: 1, lineCap: .round, dash: [0.1, 6]))
            for o in s.soon {
                let x = x0 + (x1 - x0) * o.x, tw = Size.note.width(o.t) / 2, hx = min(x1 - tw, x), hv = h.ring == o.n, d = Ink.disc(x, yl, 5); g.fill(d, with: .color(hv ? o.c : C.page)); g.stroke(d, with: .color(o.c), lineWidth: 1.75)
                if hv { let w = Size.note.width(o.n, .m) / 2; text(o.n, .note, .m, C.ink, min(x1 - w, x), yl - 18, 0.5) }
                if hx - tw > tl + 12 { text(o.t, .note, .r, C.mute, hx, H - 14, 0.5); tl = hx + tw }
            }
        }
        if s.cut > 0, s.due == nil, ge >= s.cut { let x = X(s.cut), y = Y(s.L[0].at(s.cut)); g.fill(Ink.disc(x, y, 4), with: .color(C.ink)); if !s.cutName.isEmpty { text(s.cutName, .note, .r, C.mute, x + 9, y + 22) } }
        // where he is
        if lx - lw > x0 + ws + 14 { text(s.start, .note, .r, C.mute, x0, H - 14) }
        if !live { g.fill(Path(CGRect(x: px.rounded(), y: 0, width: 1, height: H - 32)), with: .color(C.ink.opacity(0.3))) }
        text(lb, .note, .m, C.ink, live && s.due != nil ? X(s.cut) : lx, H - 14, 0.5)
        guard full else { h.ends = []; return }; h.ends = zip(E, Q).map { ($0.j, $1) }
        for (i, e) in E.enumerated() {
            let l = e.l, ka = hot == nil || hot == e.j ? 1 : 0.3, c = l.pop ?? l.c
            if live, let d = s.due {   // now: a filled dot with its value. Then the dotted line, always flat, to the day it comes out: an open dot
                let x = X(s.cut), o = Ink.disc(px, e.y, 5); g.fill(Ink.disc(x, e.y, 4.5), with: .color(C.ink)); let vt = l.said(s.cut), hw = Size.text.width(vt, .m) / 2, hit = stride(from: s.cut - 0.004, to: 0, by: -0.004).prefix { X($0) > x - hw - 5 }.contains { q in let y = Y(l.at(q)); return y < e.y - 8 && y > e.y - 32 }
                text(vt, .text, .m, C.ink, hit ? x + 2 : x, e.y - 14, hit ? 0 : 0.5)   // never on the line: where it runs through that place the number begins at the dot
                g.fill(o, with: .color(C.page)); g.stroke(o, with: .color(C.ink), lineWidth: 1.75); text(d.0, .text, .m, C.ink, tx, e.y - 1); text(d.1, .note, .r, C.mute, tx, e.y + 15); continue
            }
            if live, s.ring, e.j == 0 { g.stroke(Ink.disc(px, e.y, 11), with: .color(C.ink.opacity(0.7)), lineWidth: 1.5) }   // the point that just came out
            if l.pop != nil { g.fill(Ink.disc(px, e.y, 22), with: .radialGradient(Gradient(colors: [c.opacity(0.38 * ka), c.opacity(0)]), center: CGPoint(x: px, y: e.y), startRadius: 0, endRadius: 22)) }
            g.fill(Ink.disc(px, e.y, l.pop != nil ? 4.5 : 3.5), with: .color(c.opacity(ka)))
            text(l.said(h.t), .text, .m, l.pop ?? (e.j == 0 ? C.ink : C.ink2), tx, Q[i] + (R[i].isEmpty ? 5 : -1), al, ka); for (k, r) in R[i].enumerated() { text(r, .note, .r, C.mute, tx, Q[i] + 15 + 18 * CGFloat(k), al, ka) }
        }
    }
    private static var folds: [String: [String]] = [:]
    private static func fold(_ s: String, _ room: CGFloat) -> [String] {
        let k = "\(Int(room))|\(s)"; if let r = folds[k] { return r }; if folds.count > 400 { folds = [:] }
        var r: [String] = [], cur = ""; for w in s.split(separator: " ") { let t = cur.isEmpty ? String(w) : cur + " " + w; if cur.isEmpty || Size.note.width(t) <= room { cur = t } else { r.append(cur); cur = String(w) } }; if !cur.isEmpty { r.append(cur) }
        folds[k] = r; return r
    }
}
/** The mouse, two fingers sideways, the arrow keys and the clock of the screen. An AppKit view, because SwiftUI does not give two fingers sideways. */
struct Hands: NSViewRepresentable {
    let stir: Int, on: Bool, side: CGFloat
    func makeNSView(context: Context) -> V { let v = V(); v.on = on; v.side = side; return v }
    func updateNSView(_ v: V, context: Context) { let was = v.on; v.on = on; v.side = side; v.wake(); if on, !was { v.focus() } }
    final class V: NSView {
        var on = false, side = Dist.wide
        private var link: CADisplayLink?, last = 0.0, slid = false
        private var h: HomeModel { .shared }
        override var isFlipped: Bool { true }
        override var acceptsFirstResponder: Bool { true }
        override var mouseDownCanMoveWindow: Bool { false }
        override func acceptsFirstMouse(for e: NSEvent?) -> Bool { true }
        override func viewDidMoveToWindow() { link?.invalidate(); link = nil; guard window != nil else { return }; link = displayLink(target: self, selector: #selector(step(_:))); link?.add(to: .main, forMode: .common); link?.isPaused = true; wake(); DispatchQueue.main.async { [weak self] in if self?.on ?? false { self?.focus() } } }
        func focus() { if window?.firstResponder is NSText { return }; window?.makeFirstResponder(self) }
        func wake() {
            guard on else { return }
            #if DEBUG
            if Debug.url != nil { if fake == nil { fake = Timer.scheduledTimer(withTimeInterval: 1 / 60, repeats: true) { [weak self] t in MainActor.assumeIsolated { guard let self else { return t.invalidate() }; if !self.h.frame(1.0 / 60) { t.invalidate(); self.fake = nil } } } }; return }   // the screen may be locked while a test runs, and then its clock stands still
            #endif
            if link?.isPaused ?? false { last = 0; link?.isPaused = false }
        }
        #if DEBUG
        private var fake: Timer?
        #endif
        @objc private func step(_ l: CADisplayLink) { let dt = last == 0 ? 1.0 / 60 : min(0.05, l.targetTimestamp - last); last = l.targetTimestamp; if !on || !h.frame(dt) { l.isPaused = true } }
        override func updateTrackingAreas() { trackingAreas.forEach(removeTrackingArea); addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseMoved, .mouseEnteredAndExited, .activeInActiveApp, .inVisibleRect], owner: self)); super.updateTrackingAreas() }
        override func mouseEntered(with e: NSEvent) { mouseMoved(with: e) }
        override func mouseMoved(with e: NSEvent) {
            guard on else { return }; let p = convert(e.locationInWindow, from: nil), s = h.tale, (a, b, z) = DayChart.ends(bounds.width, side, s.end); h.here = true; NSCursor.arrow.set()
            if p.x > b + 12 {
                let r = s.soon.first { abs(a + (z - a) * $0.x - p.x) < 26 }.flatMap { o in (h.ends.isEmpty ? false : true) ? o : nil }
                let l = r != nil || s.L.count < 2 || p.x > b + 150 ? nil : h.ends.min { abs($0.y + 6 - p.y) < abs($1.y + 6 - p.y) }.flatMap { abs($0.y + 6 - p.y) < 19 ? $0.j : nil }; h.right(l, r?.n)
            } else { h.set(Double((p.x - a) / (b - a))) }; wake()
        }
        override func mouseExited(with e: NSEvent) { NSCursor.arrow.set(); h.leave(); wake() }
        override func mouseDown(with e: NSEvent) { window?.makeFirstResponder(self) }
        /** Two fingers sideways: the next story, one at a time. */
        override func scrollWheel(with e: NSEvent) {
            if abs(e.scrollingDeltaX) <= abs(e.scrollingDeltaY) { if !slid || e.scrollingDeltaY != 0 { nextResponder?.scrollWheel(with: e) }; return }
            guard !slid, e.momentumPhase.isEmpty, abs(e.scrollingDeltaX) > (e.hasPreciseScrollingDeltas ? 14 : 0) else { return }; slid = true; h.step(e.scrollingDeltaX < 0 ? 1 : -1); Task { [weak self] in try? await Task.sleep(for: .seconds(0.62)); self?.slid = false }
        }
        override func keyDown(with e: NSEvent) { switch e.keyCode { case 123: h.key(-1); case 124: h.key(1); case 126: h.step(-1); case 125: h.step(1); default: super.keyDown(with: e); return }; wake() }
        override func menu(for e: NSEvent) -> NSMenu? { let m = NSMenu(); if case .company(let t)? = h.lead { CoMenu.fill(m, t) } else { m.addItem(Act("Copy the Numbers", "c") { Copy.page() }) }; return m }
        override func isAccessibilityElement() -> Bool { false }
    }
}
/** A line of a menu that does something. */
final class Act: NSMenuItem {
    private let go: () -> Void
    init(_ t: String, _ key: String = "", _ f: @escaping () -> Void) { go = f; super.init(title: t, action: #selector(run), keyEquivalent: key); target = self }
    required init(coder: NSCoder) { fatalError() }
    @objc private func run() { go() }
}
/** What a right click on a company offers, everywhere the same. */
enum CoMenu {
    static func fill(_ m: NSMenu, _ t: String) {
        let o = Act("Open the Company Page", "\r") { AppState.shared.company(t) }; o.keyEquivalentModifierMask = []; m.addItem(o)
        if Found.held(t) { m.addItem(Act("Show in Coverage") { AppState.shared.cover = t; AppState.shared.go(.sundial, .coverage); Webs.shared.cover(t) }) }
        m.addItem(.separator()); m.addItem(Act("Copy the Numbers", "c") { Copy.company(t) })
    }
}
struct CoMenuView: View {
    let t: String
    var body: some View { Button("Open the Company Page") { AppState.shared.company(t) }; if Found.held(t) { Button("Show in Coverage") { AppState.shared.cover = t; AppState.shared.go(.sundial, .coverage); Webs.shared.cover(t) } }; Divider(); Button("Copy the Numbers") { Copy.company(t) } }
}
enum Haptic { static func tick() { NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now) } }
