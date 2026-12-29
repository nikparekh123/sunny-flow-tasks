// The chart of Performance, drawn with Home's own line (UI/Lines): the total, a row he picked beside it, and what he compares it
// with as dots. No numbers here, they are in the list under it. Lines that stay change shape, new ones draw in from the left. A
// finger that goes sideways, or one that rests on it, goes back in time, and the list shows that day.
import SwiftUI

@Observable final class PerfChart {
    /** Goes up by one for every picture. Only the canvas reads it, and it stands still when nothing moves. */
    private(set) var pic = 0
    /** The day VoiceOver stands on. */
    private(set) var at: Int?
    /** The day he points at. The list reads it, so it changes only when the day does. */
    private(set) var day: Int?
    @ObservationIgnored private(set) var v: PerfView?
    @ObservationIgnored private var L: [PerfLine] = []
    @ObservationIgnored private var key = ""
    @ObservationIgnored private var dates: [(Double, String)] = []
    @ObservationIgnored private var hide = false
    @ObservationIgnored private var finger: CGFloat?
    @ObservationIgnored private var mem: [Strand] = []
    @ObservationIgnored private var R: (Double, Double)?
    @ObservationIgnored private var bars: Double?
    @ObservationIgnored private var side = 0.0
    @ObservationIgnored private var grown = 0.0
    @ObservationIgnored private var grownKey = ""
    @ObservationIgnored private var born = false
    @ObservationIgnored private var on = false
    @ObservationIgnored private var size = CGSize.zero
    @ObservationIgnored private var link: CADisplayLink?
    @ObservationIgnored private var last: CFTimeInterval = 0

    private static let N = 181, TOP = 34.0, STRIP = 58.0, FOOT = 34.0
    private struct Strand {
        var l: PerfLine, v: [Double], to: [Double], a = 0.0, g: Double, w: Double, dur: Double, r = 0.0, still = false
        /** How far it is drawn: slow, quick, slow. */
        var e: Double { g < 0.5 ? 2 * g * g : 1 - 2 * (1 - g) * (1 - g) }
    }

    // ---- what it shows
    func show(_ v: PerfView, _ lines: [PerfLine], key k: String) {
        self.v = v; key = k; L = lines; dates = v.X.count > 4 ? v.X.enumerated().filter { $0.offset % 2 == 0 }.map(\.element) : v.X; if let a = at, a >= v.days { at = nil }; wake()
    }
    func hides(_ h: Bool) { if hide != h { hide = h; wake() } }
    func sized(_ z: CGSize) { if size != z { size = z; wake() } }
    func shown(_ o: Bool) { on = o; if o { wake() } else { leave(); stop() } }

    // ---- the finger, and VoiceOver
    func point(_ p: CGPoint) {
        guard v != nil, size.width > 0 else { return }; let x1 = size.width - side; at = nil; finger = p.x > x1 + 6 ? nil : max(0, p.x); wake()
    }
    func leave() { guard finger != nil || at != nil else { return }; finger = nil; at = nil; wake() }
    func step(by k: Int) { guard let v else { return }; let j = max(0, min(v.days, (at ?? v.days) + k)); finger = nil; at = j == v.days ? nil : j; wake() }
    private func nearest(_ x: Double, _ x1: Double, _ m: Int) -> Int { whole((Ease.cl(x / max(1, x1)) * Double(m)).rounded()) }

    // ---- the clock: only while something moves
    private final class Weak: NSObject { weak var b: PerfChart?; init(_ b: PerfChart) { self.b = b }; @objc func tick(_ l: CADisplayLink) { if let b { b.tick(l) } else { l.invalidate() } } }
    private func wake() { guard on, link == nil, v != nil, size.width > 0 else { return }; let l = CADisplayLink(target: Weak(self), selector: #selector(Weak.tick(_:))); l.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60); l.add(to: .main, forMode: .common); link = l; last = 0 }
    private func stop() { link?.invalidate(); link = nil; last = 0 }
    private func tick(_ l: CADisplayLink) { let dt = last > 0 ? min(0.05, l.timestamp - last) : 0.016; last = l.timestamp; let more = move(dt); pic += 1; if !more { stop() } }

    /** One step nearer to where everything is on its way to. False when it is all there. */
    private func move(_ dt: Double) -> Bool {
        guard let G = v else { return false }
        let N = Self.N, rm = Move.less, k = rm ? 1 : 1 - exp(-dt * 6.5), H = size.height; var mv = false
        func to(_ a: Double, _ b: Double, _ e: Double) -> Double { let n = a + (b - a) * k; if abs(b - n) < e { return b }; mv = true; return n }
        let some = G.sticks.isEmpty ? 0.0 : 1; bars = bars.map { to($0, some, 0.004) } ?? some
        // the room at the right is only for the light of the last dot. Two or more funds say their names there
        let F = L.filter(\.dot), wide = F.count > 1 ? 15 + (F.map { Double(Size.text.width($0.n, .m)) }.max() ?? 0).rounded(.up) : 22; side = side > 0 ? to(side, wide, 0.5) : wide
        let d = finger == nil && at == nil ? nil : now(G); if d != day { day = d }
        let bot = H - Self.FOOT - Self.STRIP * bars!
        var lo = 0.0, hi = 0.0; for l in L { for x in l.v { if x < lo { lo = x }; if x > hi { hi = x } } }; let sp = hi - lo == 0 ? 1 : hi - lo; lo -= sp * 0.04; hi += sp * 0.05
        R = R.map { (to($0.0, lo, sp * 0.001), to($0.1, hi, sp * 0.001)) } ?? (lo, hi)
        for l in L {
            if let i = mem.firstIndex(where: { $0.l.id == l.id }) { if mem[i].l.v != l.v { mem[i].to = Self.sample(l.v); mem[i].still = false }; mem[i].l = l } else { let s = Self.sample(l.v); mem.append(Strand(l: l, v: s, to: s, g: rm ? 1 : 0, w: l.w, dur: born ? 1.8 : 4.2)) }
        }
        born = true; let ids = Set(L.map(\.id))
        for i in mem.indices {
            let here = ids.contains(mem[i].l.id)
            if here { if mem[i].g < 1 { mem[i].g = min(1, mem[i].g + dt / mem[i].dur); mv = true }; if !mem[i].still { let was = mv; mv = false; for j in 0..<N { mem[i].v[j] = to(mem[i].v[j], mem[i].to[j], sp * 0.0006) }; mem[i].still = !mv; mv = mv || was } }
            mem[i].a = to(mem[i].a, here ? mem[i].l.a : 0, 0.004); mem[i].w = to(mem[i].w, mem[i].l.w, 0.02)
        }
        mem.removeAll { !ids.contains($0.l.id) && $0.a <= 0.004 }
        if key != grownKey { grownKey = key; grown = rm ? 1 : 0 }; if grown < 1 { grown = min(1, grown + dt / 0.7); mv = true }

        let J = now(G); for i in mem.indices { let n = mem[i].l.v.count; mem[i].r = n > 0 ? mem[i].l.v[min(J, n - 1)] : 0 }
        return mv
    }
    private static func sample(_ v: [Double]) -> [Double] { let s = Series(n: "", p: v); var o = (0..<N).map { s.at(Double($0) / Double(N - 1)) }; o[N - 1] = v.last ?? 0; return o }
    private func now(_ G: PerfView) -> Int { at ?? finger.map { nearest($0, size.width - side, G.days) } ?? G.days }

    // ---- the picture
    /** Green when made, red when lost, and neither at zero. Only the total. */
    private static func lit(_ l: PerfLine, _ v: Double) -> Color? { !l.main || abs(v) < 0.5 ? nil : v < 0 ? C.red : C.green }
    private func cash(_ v: Double) -> String { Fmt.sign(v.rounded(), true) + (hide ? Fmt.dots : Fmt.short(abs(v))) }

    func draw(_ g: GraphicsContext, _ z: CGSize) {
        guard let G = v, let R, !mem.isEmpty else { return }
        let N = Self.N, W = Double(z.width), H = Double(z.height), x1 = W - side, top = Self.TOP, B = bars ?? 0, bot = H - Self.FOOT - Self.STRIP * B, m = max(1, G.days), J = now(G), ptr = finger != nil || at != nil, jx = Double(J) / Double(m) * Double(N - 1), px = x1 * Double(J) / Double(m)
        let X = { (i: Double) in x1 * i / Double(N - 1) }, Y = { (v: Double) in bot - (v - R.0) / (R.1 - R.0) * (bot - top) }, f = Frame2(x0: 0, x1: x1, top: top - 20, bot: bot + 14)
        func rule(_ x: Double, _ y: Double, _ x2: Double, _ y2: Double, _ c: Color) { var p = Path(); p.move(to: CGPoint(x: x, y: y)); p.addLine(to: CGPoint(x: x2, y: y2)); g.stroke(p, with: .color(c), lineWidth: 1) }
        rule(0, Y(0).rounded() + 0.5, x1, Y(0).rounded() + 0.5, C.mute.opacity(0.2))
        let few = G.sticks.count < 4, tag = ptr && !few && B > 0.9
        if !tag { var end = -99.0; for (q, t) in dates { let w = Double(Size.chart.width(t)), at = q > 0 ? x1 * q - w / 2 : 0, x = max(at, end + 14); if x - at > 14 { continue }; Ink.text(g, t, .chart, .r, C.mute, x: x, y: H - 6); end = x + w } }

        // the lines
        let order = mem.sorted { $0.l.z < $1.l.z }; var ends: [(Double, Double)] = []
        for s in order {
            let V = s.v, E = s.e * Double(N - 1), n = whole(E), sm = { (i: Int) in i <= 0 || i >= N - 1 ? V[max(0, min(N - 1, i))] : (V[i - 1] + 2 * V[i] + V[i + 1]) / 4 }
            var p = Path(), q = CGPoint(x: X(0), y: Y(sm(0))); p.move(to: q)
            if n > 0 { for i in 1...n { let e = CGPoint(x: X(Double(i)), y: Y(sm(i))); p.addQuadCurve(to: CGPoint(x: (q.x + e.x) / 2, y: (q.y + e.y) / 2), control: q); q = e } }; p.addLine(to: q)
            if E > Double(n) { q = CGPoint(x: X(E), y: Y(sm(n) + (sm(n + 1) - sm(n)) * (E - Double(n)))); p.addLine(to: q) }
            let al = s.a; if al > 0.004 { if s.l.main { Ink.under(g, f, p, q.x, C.ink, 0.1 * al) }; Ink.stroke(g, f, p, Color(s.l.c), al: al, w: s.w, dots: s.l.dot, neon: Self.lit(s.l, s.l.v.last ?? 0), tail: ptr ? 0 : Ease.cl((s.e - 0.8) / 0.2)) }
            let j = min(N - 2, whole(jx)); ends.append(ptr ? (px, Y(sm(j) + (sm(j + 1) - sm(j)) * (jx - Double(j)))) : (q.x, q.y))
        }

        // the little sticks: thin and white, up is made, down is lost and fainter. Never green or red
        if B > 0.03, !G.sticks.isEmpty {
            let S = G.sticks, mx = max(1e-6, S.map(\.v).max() ?? 0), mn = max(0, -(S.map(\.v).min() ?? 0)), t0 = bot + 26, hh = Self.STRIP * B - 28, zb = t0 + hh * mx / (mx + mn), eg = 1 - pow(1 - grown, 3), bw = S.count > 40 ? 1.2 : 2
            var l = g; l.opacity = B; var b0 = Path(); b0.move(to: CGPoint(x: 0, y: zb)); b0.addLine(to: CGPoint(x: x1, y: zb)); l.stroke(b0, with: .color(C.ink2.opacity(0.2)), lineWidth: 1)
            for (i, b) in S.enumerated() {
                let xm = x1 * (b.a + b.b) / 2, hq = max(0.5, abs(b.v) / (mx + mn) * hh * eg - bw / 2), fr = Double(J) / Double(m), here = ptr && (J > 0 ? fr > b.a + 1e-9 && fr <= b.b + 1e-9 : i == 0), dn = b.v < 0, ed = dn ? zb + 3 + bw / 2 : zb - 3 - bw / 2
                var p = Path(); p.move(to: CGPoint(x: xm, y: ed)); p.addLine(to: CGPoint(x: xm, y: dn ? ed + hq : ed - hq)); l.stroke(p, with: .color(Color(PerfNames.white).opacity(here ? 1 : (dn ? 0.24 : 0.55) * (ptr ? 0.6 : 1))), style: StrokeStyle(lineWidth: bw, lineCap: .round))
                if few { Ink.text(l, cash(b.v), .text, .r, here ? Color(PerfNames.white) : C.mute, x: xm + 10, y: zb - 7) } else if here, tag { let t = "\(b.l)  \(cash(b.v))", w = Size.text.width(t) / 2; Ink.text(l, t, .text, .r, Color(PerfNames.white), x: max(w, min(W - w, xm)), y: H - 6, align: 0.5) }
            }
        }
        if ptr { let x = px.rounded() + 0.5; rule(x, 22, x, bot + 6, C.ink.opacity(0.28)); let t = G.D[min(J, G.D.count - 1)], w = Size.text.width(t, .m) / 2; Ink.text(g, t, .text, .m, C.ink, x: max(w, min(x1 - w, x)), y: 14, align: 0.5) }

        // the dots, and the names of the funds right of their ends when there are two or more
        for (s, e) in zip(order, ends) where s.a >= 0.05 { Ink.dot(g, e.0, e.1, Color(s.l.c), al: s.a, r: 3.5, ring: 8, neon: Self.lit(s.l, s.r), lit: ptr ? 1 : Ease.cl((s.g - 0.7) / 0.25)) }
        var P = order.filter { s in s.l.dot && L.contains { $0.id == s.l.id } }.map { (s: $0, y: Y($0.v[N - 1]) + 5) }.sorted { $0.y < $1.y }; guard P.count > 1 else { return }; let gap = Double(Size.text.made.lh) - 1
        for _ in 0..<40 { for i in 1..<P.count { let o = gap - (P[i].y - P[i - 1].y); if o > 0 { P[i].y += o / 2; P[i - 1].y -= o / 2 } } }
        for q in P { Ink.text(g, q.s.l.n, .text, .m, C.ink2.opacity(min(1, q.s.a / q.s.l.a) * Ease.cl((q.s.g - 0.8) * 5)), x: x1 + 14, y: q.y) }
    }
}

/** The chart on the page. The canvas is its own small view, so nothing else is made again while the lines move. */
struct PerfPicture: View {
    let chart: PerfChart
    var body: some View {
        Lines(chart: chart).contentShape(Rectangle()).gesture(PerfSideways(chart: chart)).gesture(PerfResting(chart: chart))
            .onGeometryChange(for: CGSize.self) { $0.size } action: { chart.sized($0) }
    }
    private struct Lines: View { let chart: PerfChart; var body: some View { let k = chart.pic; Canvas { g, z in _ = k; chart.draw(g, z) }.accessibilityHidden(true) } }
}
/** A finger that goes sideways reads the chart. One that goes up or down scrolls the page, as everywhere. */
private struct PerfSideways: UIGestureRecognizerRepresentable {
    let chart: PerfChart
    final class Co: NSObject, UIGestureRecognizerDelegate { func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool { guard let p = g as? UIPanGestureRecognizer else { return true }; let v = p.velocity(in: p.view); return abs(v.x) > abs(v.y) } }
    func makeCoordinator(converter: CoordinateSpaceConverter) -> Co { Co() }
    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer { let g = UIPanGestureRecognizer(); g.maximumNumberOfTouches = 1; g.delegate = context.coordinator; return g }
    func handleUIGestureRecognizerAction(_ g: UIPanGestureRecognizer, context: Context) { switch g.state { case .began, .changed: chart.point(context.converter.localLocation); case .ended, .cancelled, .failed: chart.leave(); default: break } }
}
/** So does one that rests on it for a moment. */
private struct PerfResting: UIGestureRecognizerRepresentable {
    let chart: PerfChart
    func makeUIGestureRecognizer(context: Context) -> UILongPressGestureRecognizer { let g = UILongPressGestureRecognizer(); g.minimumPressDuration = 0.2; return g }
    func handleUIGestureRecognizerAction(_ g: UILongPressGestureRecognizer, context: Context) { switch g.state { case .began, .changed: chart.point(context.converter.localLocation); case .ended, .cancelled, .failed: chart.leave(); default: break } }
}
