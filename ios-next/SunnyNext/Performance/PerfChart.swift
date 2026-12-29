// The chart of Performance, drawn with Home's own line (UI/Lines). Lines that stay change shape, new ones draw in from the
// left, and the numbers at their ends never overlap. All together is one line whose color is the money, over one single
// gradient. A finger that goes sideways, or one that rests on it, turns every number at the right into that day's.
import SwiftUI

@Observable final class PerfChart {
    /** Goes up by one for every picture. Only the canvas reads it, and it stands still when nothing moves. */
    private(set) var pic = 0
    /** The day VoiceOver stands on. */
    private(set) var at: Int?
    @ObservationIgnored private(set) var v: PerfView?
    @ObservationIgnored private var L: [PerfLine] = []
    @ObservationIgnored private var key = ""
    @ObservationIgnored private var dates: [(Double, String)] = []
    @ObservationIgnored private var hide = false
    @ObservationIgnored private var near: String?
    @ObservationIgnored private var finger: CGFloat?
    @ObservationIgnored private var mem: [Strand] = []
    @ObservationIgnored private var R: (Double, Double)?
    @ObservationIgnored private var bars: Double?
    @ObservationIgnored private var side = 0.0
    @ObservationIgnored private var wide = 102.0
    /** the size of the names beside the lines, the same for all of them */
    @ObservationIgnored private var small = 15.0
    @ObservationIgnored private var grown = 0.0
    @ObservationIgnored private var grownKey = ""
    @ObservationIgnored private var born = false
    @ObservationIgnored private var on = false
    @ObservationIgnored private var size = CGSize.zero
    @ObservationIgnored private var link: CADisplayLink?
    @ObservationIgnored private var last: CFTimeInterval = 0
    @ObservationIgnored private var names: [String: [String]] = [:]

    private static let N = 181, TOP = 34.0, STRIP = 58.0, FOOT = 34.0
    private struct Strand {
        var l: PerfLine, v: [Double], to: [Double], a = 0.0, g: Double, w: Double, dur: Double, q: Double, y: Double? = nil, r = 0.0, still = false
        /** How far it is drawn: slow, quick, slow. */
        var e: Double { g < 0.5 ? 2 * g * g : 1 - 2 * (1 - g) * (1 - g) }
    }

    // ---- what it shows
    func show(_ v: PerfView, key k: String) {
        self.v = v; key = k; near = nil; dates = v.X.count > 4 ? v.X.enumerated().filter { $0.offset % 2 == 0 }.map(\.element) : v.X; if let a = at, a >= v.days { at = nil }; L = v.lines(nil)
        // a word that does not fit beside the lines makes them a little shorter; nothing is ever cut
        let most = L.map { Self.most(Self.halves($0.n, 87)) }.max() ?? 0; wide = min(126, max(102, 15 + most.rounded(.up))); names = [:]; small = most > 111 ? (15 * 111 / most * 2).rounded(.down) / 2 : 15; wake()
    }
    func hides(_ h: Bool) { if hide != h { hide = h; wake() } }
    func sized(_ z: CGSize) { if size != z { size = z; names = [:]; wake() } }
    func shown(_ o: Bool) { on = o; if o { wake() } else { leave(); stop() } }

    // ---- the finger, and VoiceOver
    func point(_ p: CGPoint) {
        guard let v, let R, size.width > 0 else { return }; let x1 = size.width - side; at = nil; finger = p.x > x1 + 6 ? nil : max(0, p.x)
        if v.every {
            var best: String?, bd = 40.0
            if let x = finger { let J = day(x, x1, v.days), bot = size.height - Self.FOOT - Self.STRIP * (bars ?? 0); for l in L where l.id != "all" && !l.dot { let q = abs(bot - (l.v[J] - R.0) / (R.1 - R.0) * (bot - Self.TOP) - p.y); if q < bd { bd = q; best = l.id } } }
            if best != near { near = best; L = v.lines(best) }
        }
        wake()
    }
    func leave() { guard finger != nil || at != nil || near != nil else { return }; finger = nil; at = nil; if near != nil, let v { near = nil; L = v.lines(nil) }; wake() }
    func step(by k: Int) { guard let v else { return }; let j = max(0, min(v.days, (at ?? v.days) + k)); finger = nil; at = j == v.days ? nil : j; wake() }
    private func day(_ x: Double, _ x1: Double, _ m: Int) -> Int { whole((Ease.cl(x / max(1, x1)) * Double(m)).rounded()) }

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
        let some = G.sticks.isEmpty ? 0.0 : 1; bars = bars.map { to($0, some, 0.004) } ?? some; side = side > 0 ? to(side, wide, 0.5) : wide
        let bot = H - Self.FOOT - Self.STRIP * bars!
        var lo = 0.0, hi = 0.0; for l in L { for x in l.v { if x < lo { lo = x }; if x > hi { hi = x } } }; let sp = hi - lo == 0 ? 1 : hi - lo; lo -= sp * 0.04; hi += sp * 0.05
        R = R.map { (to($0.0, lo, sp * 0.001), to($0.1, hi, sp * 0.001)) } ?? (lo, hi)
        for l in L {
            if let i = mem.firstIndex(where: { $0.l.id == l.id }) { if mem[i].l.v != l.v { mem[i].to = Self.sample(l.v); mem[i].still = false }; mem[i].l = l } else { let s = Self.sample(l.v); mem.append(Strand(l: l, v: s, to: s, g: rm ? 1 : 0, w: l.w, dur: born ? 1.8 : 4.2, q: l.glow ? 1 : 0)) }
        }
        born = true; let ids = Set(L.map(\.id))
        for i in mem.indices {
            let here = ids.contains(mem[i].l.id)
            if here { if mem[i].g < 1 { mem[i].g = min(1, mem[i].g + dt / mem[i].dur); mv = true }; if !mem[i].still { let was = mv; mv = false; for j in 0..<N { mem[i].v[j] = to(mem[i].v[j], mem[i].to[j], sp * 0.0006) }; mem[i].still = !mv; mv = mv || was } }
            mem[i].a = to(mem[i].a, here ? mem[i].l.a : 0, 0.004); mem[i].w = to(mem[i].w, mem[i].l.w, 0.02); mem[i].q = to(mem[i].q, here && mem[i].l.glow ? 1 : 0, 0.004)
        }
        mem.removeAll { !ids.contains($0.l.id) && $0.a <= 0.004 }
        if key != grownKey { grownKey = key; grown = rm ? 1 : 0 }; if grown < 1 { grown = min(1, grown + dt / 0.7); mv = true }

        // the numbers at the right: beside their line, and pushed apart where they would touch
        let J = now(G), R = self.R!, Y = { (x: Double) in bot - (x - R.0) / (R.1 - R.0) * (bot - Self.TOP) }
        for i in mem.indices { let n = mem[i].l.v.count; mem[i].r = n > 0 ? mem[i].l.v[min(J, n - 1)] : 0 }
        let T = mem.indices.filter { mem[$0].l.lab && ids.contains(mem[$0].l.id) }.sorted { mem[$0].r != mem[$1].r ? mem[$0].r > mem[$1].r : mem[$0].l.id < mem[$1].l.id }
        if !T.isEmpty {
            var h = T.map { name(mem[$0].l.n).count > 1 ? 56.0 : 39 }, foot = T.map { name(mem[$0].l.n).count > 1 ? 36.0 : 19 }
            let all = h.dropLast().reduce(0, +) + foot[T.count - 1], end = 18 + all > bot + 18 ? H - 22 : bot + 18, f = min(1, (end - 18) / max(1, all)); if f < 1 { h = h.map { $0 * f }; foot = foot.map { $0 * f } }
            var P = T.map { Y(mem[$0].r) }
            for _ in 0..<60 { for j in 1..<max(1, P.count) { let o = h[j - 1] - (P[j] - P[j - 1]); if o > 0 { P[j] += o / 2; P[j - 1] -= o / 2 } } }
            let over = P[P.count - 1] + foot[P.count - 1] - end; if over > 0 { P = P.map { $0 - over } }
            var least = 18.0; for j in P.indices { P[j] = max(P[j], least); least = P[j] + h[j] }
            for (j, i) in T.enumerated() { mem[i].y = mem[i].y.map { to($0, P[j], 0.3) } ?? P[j] }
        }
        return mv
    }
    private static func sample(_ v: [Double]) -> [Double] { let s = Series(n: "", p: v); var o = (0..<N).map { s.at(Double($0) / Double(N - 1)) }; o[N - 1] = v.last ?? 0; return o }
    private func now(_ G: PerfView) -> Int { at ?? finger.map { day($0, size.width - side, G.days) } ?? G.days }
    /** A name in one line, or in two when it is longer than the room beside the lines. */
    private func name(_ n: String) -> [String] {
        if let a = names[n] { return a }; let o = Self.halves(n, wide - 15); names[n] = o; return o
    }
    private static func most(_ a: [String]) -> Double { a.map { Double(Type.width($0, 15, .r)) }.max() ?? 0 }
    /** Two lines at most, broken where the longer one is shortest. */
    private static func halves(_ n: String, _ room: Double) -> [String] {
        let W = n.split(separator: " ").map(String.init); if W.count < 2 || most([n]) <= room { return [n] }
        return (1..<W.count).map { [W[..<$0].joined(separator: " "), W[$0...].joined(separator: " ")] }.min { most($0) < most($1) } ?? [n]
    }

    // ---- the picture
    /** All together: coral when lost, warm white around zero, blue to violet when made. */
    private static let TONES: [(Double, [Double])] = [(-1, [226, 92, 92]), (-0.4, [245, 146, 124]), (0, [255, 232, 220]), (0.28, [172, 206, 255]), (0.62, [104, 142, 255]), (1, [104, 88, 240])]
    private static func tone(_ x: Double) -> [Double] { let t = max(-1, min(1, x)); var i = 0; while i < TONES.count - 2, t > TONES[i + 1].0 { i += 1 }; let p = TONES[i], q = TONES[i + 1], k = (t - p.0) / (q.0 - p.0); return [0, 1, 2].map { p.1[$0] + (q.1[$0] - p.1[$0]) * k } }
    private static func ink(_ a: [Double], _ al: Double) -> Color { Color(.sRGB, red: a[0] / 255, green: a[1] / 255, blue: a[2] / 255, opacity: al) }
    /** Green when made, red when lost, and neither at zero. Only the lines the page is about. */
    private static func lit(_ l: PerfLine, _ v: Double) -> Color? { !(l.pop || l.tail) || abs(v) < 0.5 ? nil : v < 0 ? C.red : C.green }
    private func cash(_ v: Double) -> String { Fmt.sign(v.rounded(), true) + (hide ? Fmt.dots : Fmt.short(abs(v))) }

    func draw(_ g: GraphicsContext, _ z: CGSize) {
        guard let G = v, let R, !mem.isEmpty else { return }
        let N = Self.N, W = Double(z.width), H = Double(z.height), x1 = W - side, top = Self.TOP, B = bars ?? 0, bot = H - Self.FOOT - Self.STRIP * B, m = max(1, G.days), J = now(G), ptr = finger != nil || at != nil, jx = Double(J) / Double(m) * Double(N - 1), px = x1 * Double(J) / Double(m)
        let X = { (i: Double) in x1 * i / Double(N - 1) }, Y = { (v: Double) in bot - (v - R.0) / (R.1 - R.0) * (bot - top) }, f = Frame2(x0: 0, x1: x1, top: top - 20, bot: bot + 14)
        func rule(_ x: Double, _ y: Double, _ x2: Double, _ y2: Double, _ c: Color) { var p = Path(); p.move(to: CGPoint(x: x, y: y)); p.addLine(to: CGPoint(x: x2, y: y2)); g.stroke(p, with: .color(c), lineWidth: 1) }
        rule(0, Y(0).rounded() + 0.5, x1, Y(0).rounded() + 0.5, C.mute.opacity(0.2))
        let few = G.sticks.count < 4, tag = ptr && !few && B > 0.9
        if !tag { var end = -99.0; for (q, t) in dates { let w = Double(Type.width(t, 15, .r)), at = q > 0 ? x1 * q - w / 2 : 0, x = max(at, end + 14); if x - at > 14 { continue }; Ink.text(g, t, 15, .r, C.mute, x: x, y: H - 6); end = x + w } }

        // the lines
        let order = mem.sorted { $0.l.z < $1.l.z }; var ends: [(Double, Double)] = []
        for s in order {
            let V = s.v, E = s.e * Double(N - 1), n = whole(E), sm = { (i: Int) in i <= 0 || i >= N - 1 ? V[max(0, min(N - 1, i))] : (V[i - 1] + 2 * V[i] + V[i + 1]) / 4 }
            var p = Path(), q = CGPoint(x: X(0), y: Y(sm(0))); p.move(to: q)
            if n > 0 { for i in 1...n { let e = CGPoint(x: X(Double(i)), y: Y(sm(i))); p.addQuadCurve(to: CGPoint(x: (q.x + e.x) / 2, y: (q.y + e.y) / 2), control: q); q = e } }; p.addLine(to: q)
            if E > Double(n) { q = CGPoint(x: X(E), y: Y(sm(n) + (sm(n + 1) - sm(n)) * (E - Double(n)))); p.addLine(to: q) }
            if s.q > 0 { money(g, s, p, x1, Y, top, bot, q.x) }
            let al = s.a * (1 - s.q); if al > 0.004 { if s.l.fill { Ink.under(g, f, p, q.x, C.ink, 0.1 * al) }; Ink.stroke(g, f, p, Color(s.l.c), al: al, w: s.w, dots: s.l.dot, neon: Self.lit(s.l, s.l.v.last ?? 0), tail: ptr ? 0 : Ease.cl((s.e - 0.8) / 0.2)) }
            let j = min(N - 2, whole(jx)); ends.append(ptr ? (px, Y(sm(j) + (sm(j + 1) - sm(j)) * (jx - Double(j)))) : (q.x, q.y))
        }

        // the little sticks: thin and white, up is made, down is lost and fainter. Never green or red
        if B > 0.03, !G.sticks.isEmpty {
            let S = G.sticks, mx = max(1e-6, S.map(\.v).max() ?? 0), mn = max(0, -(S.map(\.v).min() ?? 0)), t0 = bot + 26, hh = Self.STRIP * B - 28, zb = t0 + hh * mx / (mx + mn), eg = 1 - pow(1 - grown, 3), bw = S.count > 40 ? 1.2 : 2
            var l = g; l.opacity = B; var b0 = Path(); b0.move(to: CGPoint(x: 0, y: zb)); b0.addLine(to: CGPoint(x: x1, y: zb)); l.stroke(b0, with: .color(C.ink2.opacity(0.2)), lineWidth: 1)
            for (i, b) in S.enumerated() {
                let xm = x1 * (b.a + b.b) / 2, hq = max(0.5, abs(b.v) / (mx + mn) * hh * eg - bw / 2), fr = Double(J) / Double(m), here = ptr && (J > 0 ? fr > b.a + 1e-9 && fr <= b.b + 1e-9 : i == 0), dn = b.v < 0, ed = dn ? zb + 3 + bw / 2 : zb - 3 - bw / 2
                var p = Path(); p.move(to: CGPoint(x: xm, y: ed)); p.addLine(to: CGPoint(x: xm, y: dn ? ed + hq : ed - hq)); l.stroke(p, with: .color(Color(PerfNames.white).opacity(here ? 1 : (dn ? 0.24 : 0.55) * (ptr ? 0.6 : 1))), style: StrokeStyle(lineWidth: bw, lineCap: .round))
                if few { Ink.text(l, cash(b.v), 15, .r, here ? Color(PerfNames.white) : C.mute, x: xm + 10, y: zb - 7) } else if here, tag { let t = "\(b.l)  \(cash(b.v))", w = Type.width(t, 15, .r) / 2; Ink.text(l, t, 15, .r, Color(PerfNames.white), x: max(w, min(W - w, xm)), y: H - 6, align: 0.5) }
            }
        }
        if ptr { let x = px.rounded() + 0.5; rule(x, 22, x, bot + 6, C.ink.opacity(0.28)); let t = G.D[min(J, G.D.count - 1)], w = Type.width(t, 15, .m) / 2; Ink.text(g, t, 15, .m, C.ink, x: max(w, min(x1 - w, x)), y: 14, align: 0.5) }

        // the dots and the numbers at the right
        for (s, e) in zip(order, ends) where s.l.lab && s.a >= 0.05 {
            if s.q > 0.5 { star(g, e.0, e.1, s.r, min(1, s.a * (s.q * 2 - 1))) } else { Ink.dot(g, e.0, e.1, Color(s.l.c), al: s.a, r: 3.5, ring: 8, neon: Self.lit(s.l, s.r), lit: ptr ? 1 : Ease.cl((s.g - 0.7) / 0.25)) }
        }
        let lx = x1 + 14, room = W - lx - 1
        for s in order where s.l.lab {
            guard let y = s.y, L.contains(where: { $0.id == s.l.id }) else { continue }; let a = min(1, s.a * 1.3) * (ptr ? 1 : Ease.cl((s.g - 0.55) * 4)); if a < 0.01 { continue }
            let gw = s.q > 0.5, w: Type.W = gw ? .s : .m, t = cash(s.r), c = gw ? (s.r < 0 ? Color(0xF5927C) : Color(PerfNames.white)) : Self.lit(s.l, s.r) ?? (s.l.pop || s.l.tail ? Color(PerfNames.white) : C.ink2)
            var fz = gw && s.l.big ? 19.0 : 15; let tw = Type.width(t, fz, w); if tw > room { fz = (fz * room / tw * 2).rounded(.down) / 2 }   // a long number gets smaller, never cut
            Ink.text(g, t, fz, w, c.opacity(a), x: lx, y: y + 1); for (i, n) in name(s.l.n).enumerated() { Ink.text(g, n, small, .r, C.mute.opacity(a), x: lx, y: y + 18 + Double(i) * 17) }
        }
    }
    /** One gradient for the whole area, never strips: the color goes softly from left to right, and one fade from the top down into the black. */
    private func money(_ g: GraphicsContext, _ s: Strand, _ p: Path, _ x1: Double, _ Y: (Double) -> Double, _ top: Double, _ bot: Double, _ ex: Double) {
        let N = Self.N, mx = max(0, s.v.max() ?? 0), mn = -min(0, s.v.min() ?? 0), up = max(mx, mn * 0.4, 1e-6), dn = max(mn, mx * 0.4, 1e-6), al = s.a * s.q
        if ex > 2 {
            let end = bot + 16; var q = p; q.addLine(to: CGPoint(x: ex, y: end)); q.addLine(to: CGPoint(x: 0, y: end)); q.closeSubpath()
            let st: [Gradient.Stop] = (0...24).map { i in var a = 0.0, b = 0.0; for k in -24...24 { let w = exp(Double(-k * k) / 200), v = s.v[max(0, min(N - 1, i * (N - 1) / 24 + k))]; a += (v < 0 ? v / dn : v / up) * w; b += w }; return .init(color: Self.ink(Self.tone(a / b * 1.15), min(1, 0.55 + Double(i) * 0.12)), location: Double(i) / 24) }
            let fade: [Gradient.Stop] = (0...12).map { i in let q = 1 - Double(i) / 12; return .init(color: .black.opacity(al * 0.66 * (q * q * (3 - 2 * q) * 0.5 + q * 0.5)), location: Double(i) / 12) }
            g.drawLayer { l in
                l.fill(q, with: .linearGradient(Gradient(stops: st), startPoint: .zero, endPoint: CGPoint(x: x1, y: 0))); l.blendMode = .destinationIn
                l.fill(Path(CGRect(x: -4, y: -100, width: x1 + 8, height: end + 200)), with: .linearGradient(Gradient(stops: fade), startPoint: CGPoint(x: 0, y: top), endPoint: CGPoint(x: 0, y: end)))
            }
        }
        let yT = Y(up), yB = Y(-dn), st: [Gradient.Stop] = Self.TONES.reversed().map { .init(color: Self.ink($0.1, al), location: Ease.cl((Y($0.0 < 0 ? $0.0 * dn : $0.0 * up) - yT) / (yB - yT))) }
        g.stroke(p, with: .linearGradient(Gradient(stops: st), startPoint: CGPoint(x: 0, y: yT), endPoint: CGPoint(x: 0, y: yB)), style: StrokeStyle(lineWidth: s.w, lineCap: .round, lineJoin: .round))
    }
    private func star(_ g: GraphicsContext, _ x: Double, _ y: Double, _ v: Double, _ a: Double) {
        let h: [Double] = v < 0 ? [255, 150, 130] : [168, 140, 255], st: [Gradient.Stop] = [.init(color: .white.opacity(a), location: 0), .init(color: Self.ink([255, 250, 255], 0.92 * a), location: 0.15), .init(color: Self.ink(h, 0.42 * a), location: 0.3), .init(color: Self.ink(h, 0.12 * a), location: 0.6), .init(color: Self.ink(h, 0), location: 1)]
        g.fill(Ink.disc(x, y, 22), with: .radialGradient(Gradient(stops: st), center: CGPoint(x: x, y: y), startRadius: 0, endRadius: 22))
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
