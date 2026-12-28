// The chart at the top of a company's page: the price rests with the past year's line. Then it is erased, a story is typed in
// its place, the price moves to the small line, and the chart changes to what the words are about. The stories run one into the
// next, then the price comes back. A press brings the next one. Every line is a real series.
import SwiftUI

@Observable final class CompanyChart {
    struct Feed { var key = "", value = "", today = "", you: Trace? = nil, st: [Tale] = [], hide = false }
    private(set) var head = ""
    private(set) var story = false
    private(set) var says = ""
    private(set) var caret = false
    private(set) var before = ""
    private(set) var arrow = 0
    private(set) var after = ""
    private(set) var pic = 0
    @ObservationIgnored var feed = Feed() { didSet { if feed.key != was { was = feed.key; u = 0; still = 0; L = max(1, feed.st.count); drawn = (-1, -1) }; wake() } }
    @ObservationIgnored private var was = "-"
    @ObservationIgnored private var L = 1
    @ObservationIgnored private var u = 0.0
    @ObservationIgnored private var still = 0
    @ObservationIgnored private var last: CFTimeInterval = 0
    @ObservationIgnored private var link: CADisplayLink?
    @ObservationIgnored private var held = false
    @ObservationIgnored private var drawn = (-1, -1.0)
    @ObservationIgnored private var st = (n: 0, q: 0.0, none: true, F1: true, F2: true)

    static let CY = 17.0, S0 = 3.7, S1 = 15.1
    private func first(_ n: Int) -> Bool { n % L == 0 }
    private func lastOf(_ n: Int) -> Bool { n % L == L - 1 }
    private func len(_ n: Int) -> Double { (lastOf(n) ? Self.CY : Self.S1) - (first(n) ? 0 : Self.S0) }
    private func at(_ u: Double) -> (Int, Double) {
        var g = 0.0; for i in 0..<L { g += len(i) }; let k = (u / g).rounded(.down); var n = Int(k) * L, t = u - k * g
        while t >= len(n) { t -= len(n); n += 1 }; return (n, t + (first(n) ? 0 : Self.S0))
    }
    // ---- the clock ----
    func hold(_ on: Bool) { guard held != on else { return }; held = on; if on { link?.invalidate(); link = nil; last = 0 } else { wake() } }
    func wake() { guard !held, link == nil else { return }; let l = CADisplayLink(target: Weak(self), selector: #selector(Weak.tick(_:))); l.add(to: .main, forMode: .common); link = l; last = 0 }
    private final class Weak: NSObject { weak var b: CompanyChart?; init(_ b: CompanyChart) { self.b = b }; @objc func tick(_ l: CADisplayLink) { if let b { b.tick(l) } else { l.invalidate() } } }
    private func tick(_ l: CADisplayLink) {
        let t = l.timestamp; u += last > 0 ? min(0.4, t - last) : 0; last = t; step()
        if Move.less || feed.st.isEmpty { l.invalidate(); link = nil; last = 0; return }
        // 60 pictures a second while words are typed or lines grow, 12 while a story is read
        let q = st.q, want: Float = (q < 9.4 && !(st.F1 && q < 2.9)) || q > 13.9 ? 60 : 12
        if l.preferredFrameRateRange.preferred != want { l.preferredFrameRateRange = CAFrameRateRange(minimum: want, maximum: want, preferred: want) }
    }
    private func set<T: Equatable>(_ k: ReferenceWritableKeyPath<CompanyChart, T>, _ v: T) { if self[keyPath: k] != v { self[keyPath: k] = v } }
    private func step() {
        let S = feed, rm = Move.less, none = S.st.isEmpty, pos = at(u), n = rm ? max(0, still - 1) : pos.0, q = none || (rm && still == 0) ? 1 : rm ? 12 : pos.1, F1 = first(n), F2 = lastOf(n)
        let words = none ? "" : Banner.full(Fmt.say(S.st[n % L].w, S.hide))
        let T = Self.swap(S.value, words, F2 ? S.value : "", q, (3, 3.7, 14, 15.1, 14, 19)), tx = T.1 || (!F2 && q > 14)
        set(\.says, words); set(\.story, tx); set(\.head, T.0)
        let busy = (q > 3 && q < 6.4) || (q > 14 && q < 15.8); set(\.caret, !(none || rm || q < 2.6 || q > 16.3) && (busy || q.truncatingRemainder(dividingBy: 1.1) < 0.6))
        let small = Self.swap(S.today, "\(S.value)  \(S.today)", S.today, F1 || q > 9 ? (F2 || q < 14 ? q : 9) : 9, (3, 3.7, 14.3, 15.1, 60, 40)).0
        if let i = small.firstIndex(where: { $0 == "▲" || $0 == "▼" }) { set(\.before, String(small[..<i])); set(\.arrow, small[i] == "▲" ? 1 : -1); set(\.after, String(small[small.index(after: i)...])) } else { set(\.before, small); set(\.arrow, 0); set(\.after, "") }
        st = (n, q, none, F1, F2)
        // nothing moves while the price rests and while a story is read, so the picture stands
        let part = F1 && q < 3.35 ? 0.0 : q > 9.35 && q < 13.95 ? 9 : q; if drawn != (n, part) || part == q { drawn = (n, part); pic += 1 }
    }
    private static func swap(_ o: String, _ nw: String, _ z: String, _ q: Double, _ A: (Double, Double, Double, Double, Double, Double)) -> (String, Bool) {
        func add(_ s: String, _ a: Double, _ cps: Double) -> String { let n = (q - a) * cps; return String(s.prefix(max(0, Int((n + sin(n * 1.7) * 0.45).rounded(.down))))) }
        func del(_ s: String, _ a: Double, _ cps: Double) -> String { String(s.prefix(max(0, s.count - max(0, Int((q - a) * cps))))) }
        if q < A.0 { return (o, false) }; if q < A.1 { return (del(o, A.0, A.4), false) }; if q < A.2 { return (add(nw, A.1, A.5), true) }; if q < A.3 { return (del(nw, A.2, 46), true) }; return (add(z, A.3, A.4), false)
    }
    func next() {
        guard !feed.st.isEmpty else { return }; let (n, q) = at(u)
        if Move.less { still = still >= L ? 0 : still + 1 } else if first(n), q < 2.9 { u += 2.9 - q } else if q < 14, !lastOf(n) { u += 14 - q } else if lastOf(n) { u += Self.CY - q + 2.4 }
        drawn = (-1, -1); wake()
    }

    // ---- the picture ----
    private struct Tag { var x: CGFloat, y: CGFloat, a: Double, da: Double, n: String, v: String, q = "", cmp = false, dim = false, old = false, pop: Color? = nil, lit = 0.0, l: CGFloat = 0, rows: [String] = [], ex: CGFloat = 0 }
    static let TOP: CGFloat = 128, SIDE: CGFloat = 98
    func paint(_ g: GraphicsContext, _ size: CGSize) {
        guard let you = feed.you, size.width > 100, size.height > 200 else { return }
        let q = st.q, none = st.none, W = size.width, H = size.height, io = Ease.io, HI = C.ink, few = none ? [] : feed.st[st.n % L].l, N = none ? nil : feed.st[st.n % L], unit = few.first?.unit ?? "", cmp = few.count > 1 || unit.isEmpty
        let m = none ? 0 : (st.F1 ? io((q - 3.4) / 1.9) : 1) * (st.F2 ? 1 - io((q - 14.1) / 1.5) : 1), k2 = (st.F1 ? 1 : io((q - 3.6) / 0.4)) * (st.F2 ? 1 : 1 - io((q - 14.1) / 0.9)), M2 = m * k2, grow = q < 14 ? io((q - 3.7) / 5.6) : 1
        let x0: CGFloat = 0, x1 = W - Self.SIDE, TOP = Self.TOP, bot = H - 34, tall = Double(bot - TOP), f = Frame2(x0: x0, x1: x1, top: TOP - 20, bot: H)
        func range(_ A: [Trace], _ zero: Bool) -> (Double, Double) { var a = zero ? 0 : 1e12, b = zero ? 0 : -1e12; for s in A { a = min(a, s.lo); b = max(b, s.hi) }; return a == b ? (a - 1, b + 1) : a > b ? (0, 1) : (a, b) }
        func fr(_ s: Double, _ un: Bool = false) -> Double { un ? 0.98 : max(0.7, min(1, 0.66 + s * 0.06)) }
        let (a, b) = range([you], true), h1 = tall * fr(b - a), t1 = Double(TOP) + (tall - h1) * 0.55, RO = range(few, unit.isEmpty), sz = RO.1 - RO.0, pd = unit.isEmpty ? 0 : sz * 0.12, h2 = tall * fr(sz, !unit.isEmpty), t2 = Double(TOP) + (tall - h2) * 0.55
        let X = { (x: Double) in x0 + (x1 - x0) * CGFloat(x) }, Y = { (y: Double) in CGFloat(t1 + h1 - (y - a) / (b - a) * h1) }, YO = { (y: Double) in CGFloat(t2 + h2 - (y - RO.0 + pd) / (sz + pd * 2) * h2) }
        func base(_ y: CGFloat, _ al: Double) { guard al > 0.01 else { return }; var p = Path(); p.move(to: CGPoint(x: x0, y: y.rounded() + 0.5)); p.addLine(to: CGPoint(x: x1, y: y.rounded() + 0.5)); g.stroke(p, with: .color(C.mute.opacity(0.2 * al)), lineWidth: 1) }
        func line(_ s: Trace, _ to: Double, _ Yy: (Double) -> CGFloat, al: Double, w: CGFloat, fill: Double, neon: Color?, tail: Double, dots: Bool = false, from: Double = 0) -> CGPoint {
            var p = Path(), e = CGPoint.zero, n = 0
            for i in 0...180 { let x = Double(i) / 180; if x > to { break }; if x < from { continue }; e = CGPoint(x: X(x), y: Yy(s.at(x))); if n > 0 { p.addLine(to: e) } else { p.move(to: e) }; n += 1 }
            if to < 1 { e = CGPoint(x: X(to), y: Yy(s.at(to))); if n > 0 { p.addLine(to: e) } else { p.move(to: e) } }
            if fill > 0.003 { Ink.under(g, f, p, e.x, HI, fill) }
            Ink.stroke(g, f, p, HI, al: al, w: w, dots: dots, neon: neon, tail: tail); return e
        }
        var tags: [Tag] = []
        base(Y(0), 1 - m); if unit.isEmpty, !few.isEmpty { base(YO(0), M2) }
        let pa = 1 - m; if pa > 0.002 { let e = line(you, 1, Y, al: pa, w: Ease.mix(2.75, 1.8, m), fill: 0.1 * pa, neon: nil, tail: 0); tags.append(Tag(x: e.x, y: e.y, a: pa, da: pa, n: you.n, v: Fmt.pct(you.P.last?.y))) }
        if M2 > 0.002, let N { for (j, s) in few.enumerated() {
            let old = s.old, lit = io((grow - 0.8) / 0.2) * M2, pop: Color? = j > 0 ? nil : N.c == "g" ? C.green : N.c == "r" ? C.red : N.c == "y" ? C.yellow : nil, sp = old ? 0 : N.to, to = old ? 1 : max(0.002, grow)
            var al = M2 * (j > 0 ? (old ? 0.5 : cmp ? [1, 0.7, 0.5, 0.36][min(3, j)] : 0.66) : 1); if old { al *= io(grow / 0.35) }
            var p = line(s, sp > 0 ? min(to, sp) : to, YO, al: al, w: j > 0 && cmp ? 2 : 2.75, fill: old || (cmp && j > 0) ? 0 : (j > 0 ? 0.03 : 0.1) * M2, neon: sp > 0 ? nil : pop, tail: lit, dots: old)
            if sp > 0 {
                let nx = X(sp), ny = YO(s.at(sp)); if to > sp { p = line(s, to, YO, al: al * 0.9, w: 2.5, fill: 0, neon: nil, tail: 0, dots: true, from: sp) }
                let na = io((grow - sp) / 0.12) * M2; if na > 0.01, j == 0 { g.fill(Ink.disc(nx, ny, 4), with: .color(HI.opacity(na))); var c = g; c.opacity = na; Ink.text(c, "today", 13, .r, C.mute, x: nx + 9, y: ny + 20) }
            }
            tags.append(Tag(x: p.x, y: p.y, a: M2 * io((grow - 0.86) / 0.14), da: al, n: s.n, v: s.label(grow >= 1 ? s.P.last?.y ?? 0 : s.at(grow)), q: cmp && j == 0 ? N.q : "", cmp: cmp, dim: cmp && j > 0, old: old, pop: pop, lit: lit))
        } }
        for t in tags where t.da >= 0.01 && !t.old { Ink.dot(g, t.x, t.y, HI, al: t.da, neon: t.pop, lit: t.lit) }
        // the names at the ends of the lines keep clear of each other, and a long one goes on in the next line
        let room = Self.SIDE - 14 + 10; var P = tags.filter { $0.a > 0.01 }.sorted { $0.y < $1.y }
        for i in P.indices { P[i].l = P[i].y; let nm = P[i].cmp ? [P[i].n, P[i].q] : P[i].n.components(separatedBy: ", "); for s in nm where !s.isEmpty { P[i].rows += Self.fold(s, room) }; P[i].ex = CGFloat(max(0, P[i].rows.count - (nm.count > 1 && !nm[1].isEmpty ? 2 : 1))) * 16 }
        if P.count > 1 { for _ in 0..<30 { for j in 1..<P.count { let need: CGFloat = (P[j].cmp && P[j - 1].cmp ? (P[j - 1].q.isEmpty ? 46 : 60) : 60) + P[j - 1].ex, ov = need * CGFloat(P[j].old == P[j - 1].old ? 1 : min(1, P[j].a * 1.6, P[j - 1].a * 1.6)) - (P[j].l - P[j - 1].l); if ov > 0 { P[j].l += ov / 2; P[j - 1].l -= ov / 2 } } } }
        if let z = P.last { let lo = z.l + (z.cmp && z.q.isEmpty ? 24 : 40) + z.ex - (H - 2); if lo > 0 { for i in P.indices { P[i].l -= lo } } }
        for t in P {
            let lx = x1 + 14; var c = g; c.opacity = t.a; Ink.text(c, t.v, 18, .m, t.dim ? C.ink2 : HI, x: lx, y: t.l + 1)
            if let p = t.pop, t.lit > 0.01 { var d = g; d.opacity = t.a * t.lit; Ink.text(d, t.v, 18, .m, p, x: lx, y: t.l + 1) }
            for (i, s) in t.rows.enumerated() { Ink.text(c, s, 13, .r, C.mute, x: lx, y: t.l + 18 + CGFloat(i) * 16) }
        }
    }
    @ObservationIgnored private static var folds: [String: [String]] = [:]
    private static func fold(_ s: String, _ room: CGFloat) -> [String] {
        if let r = folds[s] { return r }
        var r: [String] = [], cur = ""; for w in s.split(separator: " ") { let t = cur.isEmpty ? String(w) : cur + " " + w; if Type.width(t, 13, .r) <= room || cur.isEmpty { cur = t } else { r.append(cur); cur = String(w) } }; if !cur.isEmpty { r.append(cur) }
        folds[s] = r; return r
    }
}

struct CompanyChartView: View {
    let b: CompanyChart
    var body: some View { ZStack(alignment: .topLeading) { Lines(b: b); VStack(alignment: .leading, spacing: 0) { Words(b: b); Small(b: b) }.padding(.horizontal, 16) } }
    private struct Lines: View { let b: CompanyChart; var body: some View { let k = b.pic; Canvas(rendersAsynchronously: false) { g, z in _ = k; var c = g; c.translateBy(x: 16, y: 0); b.paint(c, CGSize(width: z.width - 32, height: z.height)) }.accessibilityHidden(true) } }
    /** The price, or the story as it is typed. A long sentence gets smaller, then goes on in a second line. The size is the whole sentence's, so nothing jumps. */
    private struct Words: View {
        let b: CompanyChart
        private static var fits: [String: CGFloat] = [:]
        static func size(_ t: String, _ w: CGFloat) -> CGFloat {
            let k = "\(Int(w))|\(t)"; if let s = fits[k] { return s }
            var s = min(30, (30 * (w - 8) / max(1, Type.width(t, 30, .m, track: -0.025))).rounded(.down))
            if s < 22 { s = 22; while s > 16, Type.width(t, s, .m, track: -0.02) > (w - 8) * 1.86 { s -= 1 } ; s = -s }
            fits[k] = s; return s
        }
        var body: some View {
            GeometryReader { g in
                let w = g.size.width, z = b.story ? Self.size(b.says, w) : 50
                ZStack(alignment: .leading) {
                    if z < 0 {
                        (Text(b.head) + Text(b.caret ? "\u{2009}|" : "").foregroundStyle(C.mute)).font(Type.font(-z, .m)).tracking(z * 0.02).lineHeight(.exact(points: 27)).foregroundStyle(C.ink).fixedSize(horizontal: false, vertical: true)
                    } else {
                        HStack(spacing: 4) {
                            Text(b.head).font(Type.font(z, .m)).tracking(-(b.story ? 0.025 : 0.035) * z).foregroundStyle(C.ink).lineLimit(1).fixedSize()
                            Rectangle().fill(C.mute).frame(width: 1.5, height: 30).opacity(b.caret ? 1 : 0)
                        }
                    }
                }.frame(width: w, height: 60, alignment: .leading)
            }.frame(height: 60).accessibilityHidden(true)
        }
    }
    private struct Small: View {
        let b: CompanyChart
        var body: some View {
            HStack(spacing: 0) { Text(b.before); if b.arrow != 0 { Triangle(up: b.arrow > 0).fill(b.arrow > 0 ? C.green : C.red).frame(width: 13, height: 11).padding(.trailing, 1); Text(b.after) } }
                .font(Type.font(16, .r)).foregroundStyle(C.mute).lineLimit(1).frame(height: 24).accessibilityHidden(true)
        }
    }
}
