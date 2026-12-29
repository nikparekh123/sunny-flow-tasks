// The drawing of the day. What has been stands to the left of now, what is still to come to the right. Drag, two fingers sideways or the
// arrow keys move the hand; it follows at once and never jumps.
import SwiftUI

struct DayChart: View {
    let side: CGFloat
    @State private var h = HomeModel.shared
    var body: some View {
        Canvas { g, z in Self.draw(g, z.width, z.height, side, h) }
            .overlay { Hands(stir: h.stir).accessibilityHidden(true) }
    }
    /** The left and right end of the line, for the hand. */
    static func ends(_ W: CGFloat, _ end: Double) -> (CGFloat, CGFloat, CGFloat) { let x0 = Dist.side(W), x1 = W - x0 - (end < 1 ? 0 : 118); return (x0, x0 + (x1 - x0) * end, x1) }
    private static func draw(_ g: GraphicsContext, _ W: CGFloat, _ H: CGFloat, _ side: CGFloat, _ h: HomeModel) {
        let s = h.tale, n = HomeModel.n; guard W > 0, H > 80, !s.L.isEmpty else { return }
        let (x0, xe, x1) = ends(W, s.end), top: CGFloat = 26, bot = H - 46
        var lo = 0.0, hi = 0.0; for l in s.L { for v in l.v { lo = min(lo, v); hi = max(hi, v) } }; let sp = hi - lo == 0 ? 1 : hi - lo; lo -= sp * 0.08; hi += sp * 0.1
        let X = { (t: Double) in x0 + (xe - x0) * t }, Y = { (v: Double) in bot - CGFloat((v - lo) / (hi - lo)) * (bot - top) }, ge = 1 - pow(1 - h.g, 3), live = h.live, px = X(h.t)
        let zy = Y(0).rounded() + 0.5; g.stroke(Path { p in p.move(to: CGPoint(x: 0, y: zy)); p.addLine(to: CGPoint(x: W, y: zy)) }, with: .color(C.mute.opacity(0.2)), lineWidth: 1)
        // the lines, drawn as far as they have come in
        let far = Double(n) * ge, m = Int(far)
        let P = s.L.map { l -> Path in
            var p = Path(); for i in 0...m { let c = CGPoint(x: X(Double(i) / Double(n)), y: Y(l.v[i])); if i == 0 { p.move(to: c) } else { if l.step, l.v[i] != l.v[i - 1] { p.addLine(to: CGPoint(x: c.x, y: Y(l.v[i - 1]))) }; p.addLine(to: c) } }
            if m < n { let f = far / Double(n); p.addLine(to: CGPoint(x: X(f), y: Y(l.at(f)))) }; return p
        }
        func across(_ S: [(Double, Color)]) -> GraphicsContext.Shading { .linearGradient(Gradient(stops: S.map { .init(color: $0.1, location: $0.0) }), startPoint: CGPoint(x: x0, y: 0), endPoint: CGPoint(x: xe, y: 0)) }
        func lines(_ a: CGFloat, _ b: CGFloat, _ al: Double) {
            guard b > a else { return }; var c = g; c.clip(to: Path(CGRect(x: a, y: 0, width: b - a, height: H))); c.opacity = al
if s.fill, s.L.count > 1 {   // green where the calls are worth less than he sold them for, red where they are worth more
                var i = 0; while i < m { let up = s.L[0].v[i] >= s.L[1].v[i]; var j = i + 1; while j < m, (s.L[0].v[j] >= s.L[1].v[j]) == up { j += 1 }
                    let I = Array(i...j); var q = Path(); q.move(to: CGPoint(x: X(Double(i) / Double(n)), y: Y(s.L[1].v[i])))
                    for (k, z) in I.enumerated() { let x = X(Double(z) / Double(n)); if k > 0, s.L[0].step { q.addLine(to: CGPoint(x: x, y: Y(s.L[0].v[z - 1]))) }; q.addLine(to: CGPoint(x: x, y: Y(k == I.count - 1 && s.L[0].step && z < m ? s.L[0].v[z - 1] : s.L[0].v[z]))) }
                    for z in I.reversed() { q.addLine(to: CGPoint(x: X(Double(z) / Double(n)), y: Y(s.L[1].v[z]))) }; q.closeSubpath()
                    c.fill(q, with: .color((up ? C.green : C.red).opacity(0.13))); i = j }
            }
            for (j, l) in s.L.enumerated() {
                let st = StrokeStyle(lineWidth: l.w, lineCap: .round, lineJoin: .round, dash: l.dots ? [0.1, 5] : [])
                c.stroke(P[j], with: across([(0, l.c.opacity(0.08)), (0.3, l.c.opacity(l.dots ? 0.4 : 0.7)), (1, l.c.opacity(l.dots ? 0.7 : 1))]), style: st)
                if l.pop, live { let tc = C.pop(l.v[n]); c.stroke(P[j], with: across([(0.8, tc.opacity(0)), (1, tc.opacity(ge))]), style: st) }
            }
        }
        if live { lines(0, W, 1) } else { lines(0, px, 1); lines(px, W, 0.22) }
        func text(_ t: String, _ z: Size, _ w: Type.W, _ c: Color, _ x: CGFloat, _ y: CGFloat, _ a: CGFloat = 0, _ al: Double = 1) { Ink.text(g, t, z, w, c.opacity(al), x: x, y: y, align: a) }
        func ring(_ x: CGFloat, _ y: CGFloat, _ c: Color, _ f: Color, _ al: Double = 1) { let d = Ink.disc(x, y, 5); g.fill(d, with: .color(f.opacity(al == 1 ? 1 : 0.9))); g.stroke(d, with: .color(c.opacity(al)), lineWidth: 1.75) }
        // what is still to come
        if s.end < 1 {
            let yl = Y(s.L[0].v[n]), gap: CGFloat = live && h.g >= 0.98 ? s.L.map { max(Size.text.width(h.label($0.v[n]), .m), Size.note.width($0.n)) }.max()! + 12 : 0; g.stroke(Path { p in p.move(to: CGPoint(x: xe + 14 + gap, y: yl)); p.addLine(to: CGPoint(x: x1, y: yl)) }, with: .color(C.mute.opacity(0.35)), style: StrokeStyle(lineWidth: 1, lineCap: .round, dash: [0.1, 6]))
            var lx: CGFloat = -1e9, tl: CGFloat = X(1) + Size.note.width(s.now, .m) / 2
            for o in s.soon {
                let x = x0 + (x1 - x0) * o.0, w = Size.note.width(o.2, .m) / 2, tx = min(W - side - w, x), tw = Size.note.width(o.1) / 2, hx = min(W - side - tw, x); ring(x, yl, o.3, C.page)
                let low = tx - w < lx + 12; text(o.2, .note, .m, C.ink2, tx, low ? yl + 28 : yl - 18, 0.5); if !low { lx = tx + w }
                if hx - tw > tl + 12 { text(o.1, .note, .r, C.mute, hx, H - 14, 0.5); tl = hx + tw }
            }
        }
        // the moments of the day. A name stands over its ring, or under it, and never on another name
        let crossed = { (r: CGRect) in s.L.contains { l in stride(from: r.minX + 6, through: r.maxX - 6, by: 4).contains { x in let f = (x - x0) / (X(1) - x0); return f >= 0 && f <= ge && (r.minY - 2...r.maxY + 2).contains(Y(l.at(f))) } } }   // no name on a line
        var taken: [CGRect] = s.ev.filter { $0.t <= ge }.map { e in CGRect(x: X(e.t) - 9, y: Y(s.L[0].at(e.t)) - 9, width: 18, height: 18) }
        for e in s.ev where e.t <= ge {
            let x = X(e.t), y = Y(s.L[0].at(e.t)), on = h.t >= e.t - 0.004, near = abs(h.t - e.t) < 0.012, al = on ? 1 : 0.35, w = Size.note.width(e.n, .m) / 2, tx = min(xe - w, max(x0 + w, x)), k = Int(e.t * Double(n)), falls = s.L[0].v[min(n, k + 3)] < s.L[0].v[max(0, k - 3)]
            ring(x, y, C.ink, near ? C.ink : C.page, al)
            let spots: [CGFloat] = falls ? [26, -16, 46, -36, 66, -56] : [-16, 26, -36, 46, -56, 66]
            let dy = spots.first { dy in let r = CGRect(x: tx - w - 6, y: y + dy - 13, width: 2 * w + 12, height: 18); return y + dy > 12 && y + dy < H - 34 && !taken.contains { $0.intersects(r) } && !crossed(r) } ?? spots[0]
            taken.append(CGRect(x: tx - w - 6, y: y + dy - 13, width: 2 * w + 12, height: 18)); text(e.n, .note, .m, near || live ? C.ink : C.ink2, tx, y + dy, 0.5, al)
        }
        // the mouse over it: a thin line, the value and the time there
        let ov = live && h.g >= 0.98 && !h.playing ? h.over.flatMap { $0 >= 0 && $0 < 0.985 ? $0 : nil } : nil
        // where he is
        let lb = live ? s.now : h.axis(h.t), lw = Size.note.width(lb, .m) / 2, lx = min(W - side - lw, max(x0 + lw, px)), st = Size.note.width(s.start)
        let ol = ov.map { h.axis($0) } ?? "", ow = Size.note.width(ol, .m) / 2, ox = ov.map { max(x0 + ow, X($0)) } ?? -999
        if lx - lw > x0 + st + 14, ov == nil || ox - ow > x0 + st + 12 { text(s.start, .note, .r, C.mute, x0, H - 14) }
        if !live { g.fill(Path(CGRect(x: px.rounded(), y: 0, width: 1, height: H - 32)), with: .color(C.ink.opacity(0.35))) }
        if ov == nil || ox + ow < lx - lw - 12 { text(lb, .note, .m, C.ink, lx, H - 14, 0.5) }
        guard h.g >= 0.98 else { return }
        if let o = ov {
            let x = X(o); g.fill(Path(CGRect(x: x.rounded(), y: 0, width: 1, height: H - 32)), with: .color(C.ink.opacity(0.35))); text(ol, .note, .m, C.ink, ox, H - 14, 0.5)
            var y: [CGFloat] = []; for l in s.L.sorted(by: { Y($0.at(o)) < Y($1.at(o)) }) {
                let v = l.at(o), at = Y(v); g.fill(Ink.disc(x, at, 3.5), with: .color(l.pop ? C.ink : l.c)); let ty = max(at, (y.last ?? -99) + 20); y.append(ty)
                let tl = (s.L.count > 1 && !l.n.isEmpty ? (l.n == "Worth now" ? "Worth then" : l.n) + "  " : "") + h.label(h.said(l, o)), w = Size.text.width(tl, .m) + 12, left = x + 12 + w > (s.end < 1 ? xe - 6 : xe)
                g.fill(Path(roundedRect: CGRect(x: left ? x - 8 - w : x + 8, y: ty - 12, width: w, height: 24), cornerRadius: 8), with: .color(C.page.opacity(0.78))); text(tl, .text, .m, C.ink, left ? x - 14 : x + 14, ty + 5, left ? 1 : 0)
            }
        }
        // the values at the hand, apart from each other
        let E = s.L.map { l in (l, l.at(h.t), Y(l.at(h.t))) }.sorted { $0.2 < $1.2 }; var Q = E.map(\.2)
        if Q.count > 1 { for _ in 0..<30 { for j in 1..<Q.count { let o = 36 - (Q[j] - Q[j - 1]); if o > 0 { Q[j] += o / 2; Q[j - 1] -= o / 2 } } }; let over = Q[Q.count - 1] - (H - 52); if over > 0 { for j in Q.indices { Q[j] -= over } } }
        // the number makes room for the name of a moment on the side where it stands
        let away = px > (s.end < 1 ? xe - 40 : W - 200), onEv = !live && s.ev.contains { let d = X($0.t) - px; return d > (away ? -110 : -64) && d < (away ? 64 : 110) }
        for (i, e) in E.enumerated() {
            let c = e.0.pop ? C.pop(e.1) : e.0.c; if e.0.pop { g.fill(Ink.disc(px, e.2, 22), with: .radialGradient(Gradient(colors: [c.opacity(0.38), c.opacity(0)]), center: CGPoint(x: px, y: e.2), startRadius: 0, endRadius: 22)) }
            g.fill(Ink.disc(px, e.2, e.0.pop ? 4.5 : 3.5), with: .color(c)); if onEv { continue }
            let left = !live && px > (s.end < 1 ? xe - 40 : W - 200), al: CGFloat = left ? 1 : 0, tx = px + (left ? -16 : 16), nm = e.0.n == "Worth now" && !live ? "Worth then" : e.0.n
            text(h.label(h.said(e.0, h.t)), .text, .m, e.0.pop ? c : C.ink2, tx, Q[i] + (nm.isEmpty ? 5 : -1), al); if !nm.isEmpty { text(nm, .note, .r, C.mute, tx, Q[i] + 15, al) }
        }
    }
}
/** The hand itself: mouse, trackpad and the clock of the screen. An AppKit view, because SwiftUI does not give two fingers sideways. */
struct Hands: NSViewRepresentable {
    let stir: Int
    func makeNSView(context: Context) -> V { V() }
    func updateNSView(_ v: V, context: Context) { v.wake() }
    final class V: NSView {
        private var link: CADisplayLink?, last = 0.0
        private var h: HomeModel { .shared }
        override var acceptsFirstResponder: Bool { true }
        override var mouseDownCanMoveWindow: Bool { false }
        override func acceptsFirstMouse(for e: NSEvent?) -> Bool { true }
        override func viewDidMoveToWindow() { link?.invalidate(); link = nil; guard window != nil else { return }; link = displayLink(target: self, selector: #selector(step(_:))); link?.add(to: .main, forMode: .common); link?.isPaused = true; wake(); DispatchQueue.main.async { [weak self] in self?.focus() } }
        func focus() { if window?.firstResponder is NSText { return }; window?.makeFirstResponder(self) }
        func wake() {
            #if DEBUG
            if Debug.url != nil { if fake == nil { fake = Timer.scheduledTimer(withTimeInterval: 1 / 60, repeats: true) { [weak self] t in MainActor.assumeIsolated { guard let self else { return t.invalidate() }; if !self.h.frame(1.0 / 60), !self.h.down { t.invalidate(); self.fake = nil } } } }; return }   // the screen may be locked while a test runs, and then its clock stands still
            #endif
            if link?.isPaused ?? false { last = 0; link?.isPaused = false }
        }
        #if DEBUG
        private var fake: Timer?
        #endif
        @objc private func step(_ l: CADisplayLink) { let dt = last == 0 ? 1.0 / 60 : min(0.05, l.targetTimestamp - last); last = l.targetTimestamp; if !h.frame(dt), !h.down { l.isPaused = true } }
        private func t(_ e: NSEvent) -> Double { let (a, b, _) = DayChart.ends(bounds.width, h.tale.end); return Double((convert(e.locationInWindow, from: nil).x - a) / (b - a)) }
        override func mouseDown(with e: NSEvent) { gone(); window?.makeFirstResponder(self); h.down = true; h.set(t(e)); wake() }
        override func mouseDragged(with e: NSEvent) { h.set(t(e)); wake() }
        override func mouseUp(with e: NSEvent) { h.down = false; wake() }
        override func scrollWheel(with e: NSEvent) { if abs(e.scrollingDeltaX) > abs(e.scrollingDeltaY) { h.down = true; h.slide(-Double(e.scrollingDeltaX) * (e.hasPreciseScrollingDeltas ? 1 : 12)); wake(); if e.phase == .ended || e.phase == .cancelled || !e.momentumPhase.isEmpty { h.down = false } } else { nextResponder?.scrollWheel(with: e) } }
        override func keyDown(with e: NSEvent) {
            switch e.keyCode { case 123: h.key(-1); case 124: h.key(1); case 126: h.pick(h.i - 1); case 125: h.pick(h.i + 1 > 2 ? -1 : h.i + 1); case 49: h.play(); default: super.keyDown(with: e); return }; wake()
        }
        /** The moment under the pointer. */
        private func moment(_ e: NSEvent) -> Tale.Ev? { let (a, b, _) = DayChart.ends(bounds.width, h.tale.end), x = convert(e.locationInWindow, from: nil).x; return h.tale.ev.filter { abs(a + (b - a) * $0.t - x) < 12 }.min { abs(a + (b - a) * $0.t - x) < abs(a + (b - a) * $1.t - x) } }
        override func updateTrackingAreas() { trackingAreas.forEach(removeTrackingArea); addTrackingArea(NSTrackingArea(rect: bounds, options: [.mouseMoved, .mouseEnteredAndExited, .activeInKeyWindow, .inVisibleRect], owner: self)) }
        override func mouseMoved(with e: NSEvent) { let m = moment(e); (m == nil ? NSCursor.arrow : .pointingHand).set(); rest(m?.t ?? t(e)) }
        // the numbers under the mouse wait until it has been there for a moment, then they follow it (Nik, 29 December 2026)
        private var want = 0.0, soon: Task<Void, Never>?
        private func rest(_ x: Double) { want = x; if h.over != nil { h.over = x } else if soon == nil { soon = Task { [weak self] in try? await Task.sleep(for: .seconds(0.7)); guard !Task.isCancelled, let self else { return }; soon = nil; h.over = want } } }
        private func gone() { soon?.cancel(); soon = nil; h.over = nil }
        override func mouseExited(with e: NSEvent) { gone(); NSCursor.arrow.set() }
        override func menu(for e: NSEvent) -> NSMenu? { let m = NSMenu(); if let v = moment(e) { CoMenu.fill(m, v.tk) } else { m.addItem(Act("Copy the Numbers", "c") { Copy.page() }) }; return m }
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
