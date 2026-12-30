// The chart at the top of Calls sold, the same as on the web (TvChart.ts). So far: what he sold the calls for and what they are worth. The space
// between is green while buying them back costs less than he got, red where it costs more. Ahead: dotted, because it has not happened yet, what they
// cost on each later day if the stocks stay where they are (the server's decay.ts, call by call), and under it a bar for what becomes his each month.
// A thin line stands where three quarters of it is his (SoldMost.swift). The switch under it picks one; nothing changes by itself. The mouse on a line reads it at that day. Nothing is drawn while nothing moves.
import SwiftUI

/** The page "Calls sold": the totals, the two lines, when they end, and every call. */
nonisolated struct SoldModel: PageModel {
    struct One: Sendable, Identifiable { let k: Double, e: String, n: Double, sold: Double, now: Double, day: Double?; var gain: Double { sold - now }; var id: String { "\(k)\(e)" } }
    struct Co: Sendable, Identifiable {
        let t: String, nm: String, px: Double?, mv: Double?, day: Double, L: [One]; var id: String { nm }
        var n: Double { L.reduce(0) { $0 + $1.n } }; var sold: Double { L.reduce(0) { $0 + $1.sold } }; var now: Double { L.reduce(0) { $0 + $1.now } }; var gain: Double { sold - now }
    }
    struct End: Sendable { let l: String, m: Double, v: Double, tv: Double, s: String, r: [(n: String, k: String, v: Double)], look: [String], why: [String] }
    /** What comes if the stocks stay where they are: months until the last one ends, the end dates in months, the line at even steps, what becomes his each month, the month under the first bar, and how many calls had no price. */
    struct Ahead: Sendable { let last: Double, ends: [Double], g: [Double], M: [Double], m0: Int, miss: Int
        func at(_ m: Double) -> Double { let x = Ease.cl(m / last) * Double(g.count - 1), j = min(g.count - 2, whole(x.rounded(.down))); return Ease.mix(g[j], g[j + 1], x - Double(j)) }
    }
    let ahead: Ahead?
    let none: Bool, sold: Double, worth: Double, since: String, back: Double, x: [Double], ls: [Double], lw: [Double], ends: [End], day: String, co: [Co], /** a copy kept from before the list was there has only the day of each company */ list: Bool, puts: (paid: Double, worth: Double)?
    init(_ j: J) {
        let h = j["ahead"], g = h["g"].nums, M = h["M"].nums; ahead = g.count > 1 && !M.isEmpty && h["last"].d > 0 ? Ahead(last: h["last"].d, ends: h["ends"].nums, g: g, M: M, m0: whole(h["m0"].d), miss: whole(h["miss"].d)) : nil
        none = j["none"].yes; sold = j["sold"].d; worth = j["worth"].d; since = j["since"].s; back = j["back"].d; x = j["x"].nums; ls = j["ls"].nums; lw = j["lw"].nums; day = j["day"]["l"].str ?? "Today"
        ends = j["ends"].a.map { e in End(l: e["l"].s, m: e["m"].d, v: e["v"].d, tv: e["tv"].d, s: e["s"].s, r: e["r"].a.map { ($0["n"].s, $0["k"].s, $0["v"].d) }, look: e["look"]["t"].a.map(\.s), why: e["look"]["w"].a.map(\.s)) }
        list = j["co"].some
        co = !list ? j["day"]["r"].a.map { Co(t: "", nm: $0["n"].s, px: nil, mv: nil, day: $0["v"].d, L: []) } : j["co"].a.map { c in Co(t: c["t"].s, nm: c["nm"].s, px: c["px"].n, mv: c["mv"].n, day: c["day"].d, L: c["L"].a.map { One(k: $0[0].d, e: $0[1].s, n: $0[2].d, sold: $0[3].d, now: $0[4].d, day: $0[5].n) }) }
        puts = j["puts"].some ? (j["puts"]["paid"].d, j["puts"]["worth"].d) : nil
    }
    var made: Double { co.reduce(0) { $0 + $1.day } }
}

/** So far (0) or Ahead (1), and the end date that is open. It stays where he puts it; an end date is something ahead. */
@Observable final class SoldView {
    static let shared = SoldView()
    private(set) var view = 0
    private(set) var end: Int?
    func turn(_ i: Int) { view = i; if i == 0 { end = nil } }
    func open(_ i: Int) { end = end == i ? nil : i; view = 1 }
    func clean() { view = 0; end = nil }
}

@Observable final class SoldLine {
    private(set) var big = " "
    private(set) var small = " "
    /** Goes up when the picture has to be drawn again. */
    private(set) var pic = 0
    /** Goes up when the clock has to run again. */
    private(set) var stir = 0
    @ObservationIgnored private var d: SoldModel?
    @ObservationIgnored private var key = "-"
    @ObservationIgnored private var u = 0.0
    @ObservationIgnored private var t = 99.0
    @ObservationIgnored private var fg = 0.0
    @ObservationIgnored private var scene = 0
    @ObservationIgnored private var view = 0
    @ObservationIgnored private var mark: Int?
    /** Where the mouse is on the line, 0 to 1. The clock waits for it. */
    @ObservationIgnored private var hand: Double?
    static let L: CGFloat = 10

    /** New numbers, the other side of the switch, or an end date that was opened or closed. Another account starts from the beginning. */
    func set(_ m: SoldModel?, _ k: String, view v: Int, mark i: Int?) {
        d = m; mark = i; view = m?.ahead == nil ? 0 : v
        if k != key { key = k; again() }
        if view != scene { hand = nil; u = max(u, 5); go(view) }
        words(); pic += 1; stir += 1
    }
    /** The page comes on screen: the lines are drawn anew. */
    func again() { u = Move.less ? 99 : 0; scene = 0; t = 99; fg = 0; hand = nil }
    private func go(_ s: Int) { guard s != scene else { return }; scene = s; t = Move.less ? 99 : 0; fg = s == 1 && Move.less ? 1 : 0 }
    func at(_ x: Double?) { guard x != hand else { return }; hand = ready ? x : nil; pic += 1; if x == nil { stir += 1 } }
    /** The mouse reads a line only when it stands still. */
    private var ready: Bool { scene == 0 ? u > 4.05 && t > 1.7 : t > 1.7 && fg >= 1 }

    /** One picture further: how often it wants to be called next, or nil when it stands until something new comes. */
    func tick(_ dt: Double) -> Float? {
        guard d != nil, hand == nil else { return nil }
        if Move.less { u = 99; t = 99; if scene == 1 { fg = 1 }; words(); pic += 1; return nil }
        let was = moving; u += dt; if t < 99 { t += dt }; if scene == 1, t > 0.8 { fg = min(1, fg + dt / 2.6) }
        if was || moving { words(); pic += 1 }
        return moving ? 60 : nil   // it stands: nothing runs until something new comes
    }
    private var moving: Bool { u < 4.1 || t < 2.8 || (scene == 1 && fg < 1) }
    private func words() {
        func put<T: Equatable>(_ k: ReferenceWritableKeyPath<SoldLine, T>, _ v: T) { if self[keyPath: k] != v { self[keyPath: k] = v } }
        guard let d, !d.none else { put(\.big, " "); put(\.small, " "); return }
        let up = d.sold >= d.worth
        let T = [[Fmt.usd(up ? d.sold - d.worth : d.worth - d.sold), up ? "yours so far, of the \(Fmt.usd(d.sold)) you sold" : "more than the \(Fmt.usd(d.sold)) you sold them for"], [Fmt.usd(d.ahead?.M[0] ?? 0), "yours in the next month, if the stocks stay here"]]
        func swap(_ i: Int, _ r: Double) -> String { let n = T[scene][i], o = T[1 - scene][i]; return t > 90 ? n : t < 0.3 ? String(o.prefix(max(0, Int((Double(o.count) * (1 - t / 0.3)).rounded(.up))))) : String(n.prefix(max(0, Int((t - 0.3) * r)))) }
        let a = swap(0, 16), b = swap(1, 46); put(\.big, a.isEmpty ? " " : a); put(\.small, b.isEmpty ? " " : b)
    }
    /** From the left end of the line to the right one, in the picture's own points. */
    private func room(_ W: CGFloat) -> (CGFloat, CGFloat) { let wide = W - 2 * Self.L; return (Self.L, Self.L + wide - (scene == 0 ? 104 : 6)) }
    func reads(_ x: CGFloat, _ W: CGFloat) -> Double? { let (a, b) = room(W); return x > b + 8 || x < a - 8 ? nil : Ease.cl(Double((x - a) / (b - a))) }

    private static func along(_ X: [Double], _ V: [Double], _ t: Double) -> Double {
        let n = min(X.count, V.count) - 1; if n < 1 { return V.first ?? 0 }
        var a = 0, b = n; while b - a > 1 { let m = (a + b) / 2; if X[m] <= t { a = m } else { b = m } }
        let h = X[a + 1] - X[a]; return Ease.mix(V[a], V[a + 1], h > 0 ? Ease.cl((t - X[a]) / h) : 1)
    }
    func paint(_ g: GraphicsContext, _ z: CGSize) {
        guard let d, !d.none, z.width > 200, z.height > 100 else { return }
        let W = z.width, H = z.height, L = Self.L, HI = C.ink, LO = C.mute, wide = W - 2 * L, low = H - 34
        let A = max(0.2, d.back), B = max(0.2, d.ahead?.last ?? 1), TOPV = max(d.ls.max() ?? 0, d.lw.max() ?? 0, 1) * 1.04
        let sold = { (m: Double) in Self.along(d.x, d.ls, 1 + m / A) }, worth = { (m: Double) in Self.along(d.x, d.lw, 1 + m / A) }, ahead = { (m: Double) in d.ahead?.at(m) ?? 0 }
        let e = Ease.io(t / 1.7), m = scene == 1 ? e : 1 - e, grow = Ease.io((u - 0.45) / 3.6), n = Ease.mix(-A, 0, grow), v0 = Ease.mix(-A, 0, m), v1 = Ease.mix(0, B, m), xr = wide - CGFloat(Ease.mix(104, 6, m)), N = 300, past = 1 - m, bot = low - 126 * CGFloat(m), top = CGFloat(Ease.mix(14, 40, m))
        let X = { (q: Double) in L + CGFloat((q - v0) / (v1 - v0)) * xr }, Y = { (v: Double) in bot - CGFloat(v / TOPV) * (bot - top) }
        func text(_ s: String, _ k: Size, _ w: Type.W, _ c: Color, _ x: CGFloat, _ y: CGFloat, _ al: Double, _ a: CGFloat = 0) { guard al > 0.01 else { return }; var h = g; h.opacity = al; Ink.text(h, s, k, w, c, x: x, y: y, align: a) }
        func dot(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ a: Double, hollow: Bool = false) { let p = Ink.disc(x, y, r); if hollow { g.fill(p, with: .color(C.page.opacity(a))); g.stroke(p, with: .color(HI.opacity(a)), lineWidth: 2) } else { g.fill(p, with: .color(HI.opacity(a))) } }
        g.stroke(Path { $0.move(to: CGPoint(x: L, y: bot + 0.5)); $0.addLine(to: CGPoint(x: L + CGFloat(Ease.mix(Double(xr), Double(wide), m)), y: bot + 0.5)) }, with: .color(.white.opacity(0.12)), lineWidth: 1)
        // up to now
        var p = Path(), f = Path(), S: [CGPoint] = [], V: [CGPoint] = []
        for i in 0...N { let q = Ease.mix(-A, n, Double(i) / Double(N)), x = X(q); S.append(CGPoint(x: x, y: Y(sold(q)))); V.append(CGPoint(x: x, y: Y(worth(q)))) }
        p.addLines(S); f.addLines(V); var area = Path(); area.addLines(S + V.reversed()); area.closeSubpath()
        let a0 = CGPoint(x: X(-A), y: 0), a1 = CGPoint(x: X(0), y: 0), across = { (s: [(Double, Color)]) in GraphicsContext.Shading.linearGradient(Gradient(stops: s.map { .init(color: $0.1, location: $0.0) }), startPoint: a0, endPoint: a1) }
        if past > 0.01 {
            for (edge, c, a) in [(bot, C.green, 0.26), (CGFloat(0), C.red, 0.3)] { var k = p; k.addLine(to: CGPoint(x: X(n), y: edge)); k.addLine(to: CGPoint(x: X(-A), y: edge)); k.closeSubpath(); var h = g; h.opacity = past; h.clip(to: k); h.fill(area, with: across([(0, c.opacity(0.03)), (1, c.opacity(a))])) }
            var h = g; h.opacity = past; h.stroke(p, with: across([(0, LO.opacity(0.2)), (0.4, LO.opacity(0.8)), (1, LO)]), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
        }
        var h = g; h.opacity = 1 - Ease.cl((m - 0.8) / 0.2); h.stroke(f, with: across([(0, HI.opacity(0.2)), (0.4, HI.opacity(0.8)), (1, HI)]), style: StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round))
        // what is ahead
        if m > 0.01, fg > 0 {
            let to = B * fg; var q = Path(); q.addLines((0...N).map { let v = to * Double($0) / Double(N); return CGPoint(x: X(v), y: Y(ahead(v))) }); var k = q; k.addLine(to: CGPoint(x: X(to), y: bot)); k.addLine(to: CGPoint(x: X(0), y: bot)); k.closeSubpath()
            var c = g; c.opacity = m; c.fill(k, with: .color(HI.opacity(0.06))); c.stroke(q, with: .color(HI), style: StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round, dash: [0.1, 6]))
            if let h = d.ahead, let b = SoldMost(h.M, h.last, Days.D(Days.now())) { b.paint(g, Ease.cl((to - b.at + 0.5) / 0.5) * m, Ease.cl((m - 0.8) / 0.2), quiet: hand != nil, start: Fmt.usd(h.g[0]), L: L, R: L + wide, top: top, bot: bot, small: .note, X: { Double(X($0)) }, Y: { Double(Y(ahead($0))) }) }
            for (j, o) in (d.ahead?.ends ?? []).enumerated() { let a = Ease.cl((to - o + 0.5) / 0.5) * m, on = mark == j; guard a > 0 else { continue }; if on { g.stroke(Path { $0.move(to: CGPoint(x: X(o), y: top)); $0.addLine(to: CGPoint(x: X(o), y: bot)) }, with: .color(HI.opacity(0.45 * a)), style: StrokeStyle(lineWidth: 1, dash: [3, 4])) }; dot(X(o), Y(ahead(o)), 4.5, a, hollow: !on) }
        }
        if m > 0.5, let h = d.ahead { bars(g, h, m, X, low, wide, Y(ahead(0))) }
        // the line ahead leaves out a call without a price, so the dot moves to where it starts
        let ey = V[N].y, sy = S[N].y, sx = X(n), done = grow > 0.999, read = hand != nil
        if past > 0.01 { dot(sx, sy, 3.5, past * (read ? 0.25 : 0.6)) }; dot(sx, n > -1e-6 ? CGFloat(Ease.mix(Double(ey), Double(Y(ahead(0))), m)) : ey, 4.5, read ? 0.35 : 1)
        // the mouse on the line: that day
        let hq = hand.map { scene == 0 ? -A * (1 - $0) : B * $0 }
        if past > 0.01 {
            var ys = sy, yw = ey; let up = ys <= yw, gap = 46 - abs(yw - ys); if gap > 0 { ys += (up ? -gap : gap) / 2; yw += (up ? gap : -gap) / 2 }
            let over = max(ys, yw) + 18 - bot, under = 14 - min(ys, yw), by = over > 0 ? -over : under > 0 ? under : 0; ys += by; yw += by   // both names stay in the picture
            let al = past * Ease.cl((u - 0.3) / 0.5), v = hq.map { (sold($0), worth($0)) } ?? (done ? (d.sold, d.worth) : (sold(n), worth(n)))
            text(Fmt.usd(v.0), .part, .m, C.ink2, sx + 14, ys + 1, al); text("Sold for", .note, .r, LO, sx + 14, ys + 18, al); text(Fmt.usd(v.1), .part, .m, HI, sx + 14, yw + 1, al); text(read ? "Worth then" : "Worth now", .note, .r, LO, sx + 14, yw + 18, al)
        }
        var hx: (CGFloat, CGFloat)?   // the room the date under the mouse takes
        if let hand, let q = hq {
            let x = X(q); g.stroke(Path { $0.move(to: CGPoint(x: x, y: top - 6)); $0.addLine(to: CGPoint(x: x, y: bot)) }, with: .color(HI.opacity(0.3)), lineWidth: 1)
            if scene == 0 { g.fill(Ink.disc(x, Y(sold(q)), 4.5), with: .color(C.ink2)); g.fill(Ink.disc(x, Y(worth(q)), 4.5), with: .color(HI)) } else {
                let v = ahead(q), s = Fmt.usd(v), w = Size.part.width(s, .m), flip = x + 14 + w > L + wide; g.fill(Ink.disc(x, Y(v), 4.5), with: .color(HI)); text(s, .part, .m, HI, x + (flip ? -14 : 14), max(top + 14, Y(v) - 12), 1, flip ? 1 : 0)
            }
            let s = scene == 0 ? Self.day(-q) : Self.months(q), w = Size.note.width(s, .m) / 2, c = min(L + (scene == 0 ? xr : wide) - w, max(L + w, hand > 0.995 && scene == 0 ? L + xr : x)); hx = (c - w - 14, c + w + 14); text(s, .note, .m, HI, c, bot + 24, 1, 0.5)
        }
        // up to now: the first day and now. What is ahead has its months under the bars
        func say(_ s: String, _ x: CGFloat, _ a: CGFloat, _ al: Double) { let w = Size.note.width(s), l = x - w * a; if let hx, l < hx.1, l + w > hx.0 { return }; text(s, .note, .r, LO, x, low + 24, al, a) }
        say(d.since, L, 0, past); say("Now", L + xr, 1, past)
    }
    /** What becomes his each month. The next one is bright, the others are quiet. A bar comes when the line has passed it, and an amount never touches a bar. */
    private func bars(_ g: GraphicsContext, _ h: SoldModel.Ahead, _ m: Double, _ X: @escaping (Double) -> CGFloat, _ low: CGFloat, _ wide: CGFloat, _ y1: CGFloat) {
        let B = h.last, L = Self.L, mx = max(1, h.M.max() ?? 1), pw = X(1) - X(0), bw = min(30, pw * 0.5), at = { (j: Int) in X(min(Double(j) + 0.5, (Double(j) + B) / 2)) }, up = { (j: Int) in CGFloat(h.M[j] / mx) * 66 }
        let all = pw >= max(44, (h.M.map { Size.note.width(Fmt.usd($0), .m) }.max() ?? 0) + 8)
        for (j, v) in h.M.enumerated() {
            let a = Ease.cl((B * fg - min(Double(j) + 0.5, B - 0.7)) / 0.7) * Ease.cl((m - 0.5) / 0.5), x = at(j), y = up(j); guard a > 0 else { continue }
            if y > 0.6 { let r = min(4, y); g.fill(UnevenRoundedRectangle(topLeadingRadius: r, topTrailingRadius: r).path(in: CGRect(x: x - bw / 2, y: low - y, width: bw, height: y)), with: .color(C.green.opacity(j == 0 ? a : 0.34 * a))) }
            if v >= 50, all || j % 2 == 0 {
                let s = Fmt.usd(v), w = Size.note.width(s, j == 0 ? .m : .r) / 2, cx = max(x, L + w); var top: CGFloat = 0
                for i in h.M.indices where abs(at(i) - cx) < w + bw / 2 + 4 { top = max(top, up(i)) }
                Ink.text(g, s, .note, j == 0 ? .m : .r, (j == 0 ? C.ink : C.ink2).opacity(a), x: cx, y: low - top - 8, align: 0.5)
            }
            Ink.text(g, Days.months[(h.m0 + j) % 12], .note, .r, (j == 0 ? C.ink : C.mute).opacity(a), x: x, y: low + 24, align: 0.5)
        }
        g.stroke(Path { $0.move(to: CGPoint(x: L, y: low + 0.5)); $0.addLine(to: CGPoint(x: L + wide, y: low + 0.5)) }, with: .color(.white.opacity(0.12 * m)), lineWidth: 1)
        // the mouse on the line says its own amount
        let s = Fmt.usd(h.g[0]), a = Ease.cl((m - 0.8) / 0.2) * Ease.cl(fg * 4) * (hand == nil ? 1 : 0), x = X(0) + 14; guard a > 0 else { return }
        Ink.text(g, s, .text, .m, C.ink.opacity(a), x: x, y: y1 - 10); Ink.text(g, "to buy them all back now", .note, .r, C.mute.opacity(a), x: x + Size.text.width(s, .m) + 8, y: y1 - 10)
    }
    /** The day so many months ago. */
    private static func day(_ m: Double) -> String { let n = whole((m * 30.44).rounded()); if n < 1 { return "Now" }; let q = Days.D(Days.now()).plus(-n); return "\(Days.months[q.m - 1]) \(q.d)" }
    private static func months(_ m: Double) -> String { let n = whole(m.rounded()); return n < 1 ? "Now" : "In \(n) month\(n == 1 ? "" : "s")" }
}
struct SoldPicture: View {
    let b: SoldLine
    var body: some View { let k = b.pic; Canvas(rendersAsynchronously: false) { g, z in _ = k; b.paint(g, z) }.accessibilityHidden(true) }
}
/** The clock of the chart, and the mouse. */
struct SoldHands: NSViewRepresentable {
    let b: SoldLine, stir: Int, on: Bool
    func makeNSView(context: Context) -> V { let v = V(); v.b = b; v.on = on; return v }
    func updateNSView(_ v: V, context: Context) { v.on = on; v.wake() }
    final class V: NSView {
        var b: SoldLine?, on = false
        private var link: CADisplayLink?, last = 0.0, soon: Task<Void, Never>?, want: Double?, reads = false
        override var isFlipped: Bool { true }
        override var mouseDownCanMoveWindow: Bool { false }
        override func acceptsFirstMouse(for e: NSEvent?) -> Bool { true }
        override func viewDidMoveToWindow() { link?.invalidate(); link = nil; guard window != nil else { return }; link = displayLink(target: self, selector: #selector(step(_:))); link?.add(to: .main, forMode: .common); link?.isPaused = true; wake() }
        func wake() {
            guard on else { gone(); return }
            #if DEBUG
            if Debug.url != nil { if fake == nil { fake = Timer.scheduledTimer(withTimeInterval: 1 / 60, repeats: true) { [weak self] t in MainActor.assumeIsolated { guard let self, self.on, self.window != nil, self.b?.tick(1 / 60) != nil else { t.invalidate(); self?.fake = nil; return } } } }; return }
            #endif
            if link?.isPaused ?? false { last = 0; link?.isPaused = false }
        }
        #if DEBUG
        private var fake: Timer?
        #endif
        /** Behind another page or another window nothing runs. */
        @objc private func step(_ l: CADisplayLink) {
            guard on, window?.occlusionState.contains(.visible) ?? false else { last = 0; if !on { l.isPaused = true }; return }
            let dt = last == 0 ? 0 : min(0.4, l.targetTimestamp - last); last = l.targetTimestamp
            guard let want = b?.tick(dt) else { l.isPaused = true; last = 0; return }
            if l.preferredFrameRateRange.preferred != want { l.preferredFrameRateRange = CAFrameRateRange(minimum: want, maximum: want, preferred: want) }
        }
        override func updateTrackingAreas() { trackingAreas.forEach(removeTrackingArea); addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseMoved, .mouseEnteredAndExited, .activeInActiveApp, .inVisibleRect], owner: self)); super.updateTrackingAreas() }
        // as on Home: the numbers under the mouse wait until it has been there for a moment, then they follow it
        override func mouseMoved(with e: NSEvent) {
            want = b?.reads(convert(e.locationInWindow, from: nil).x, bounds.width); guard want != nil else { return gone() }
            if reads { b?.at(want) } else if soon == nil { soon = Task { [weak self] in try? await Task.sleep(for: .seconds(0.7)); guard !Task.isCancelled, let self else { return }; soon = nil; reads = true; b?.at(want) } }
        }
        override func mouseEntered(with e: NSEvent) { mouseMoved(with: e) }
        override func mouseExited(with e: NSEvent) { gone() }
        private func gone() { soon?.cancel(); soon = nil; reads = false; b?.at(nil) }
        override func mouseDown(with e: NSEvent) {}   // the switch under it changes it
        override func scrollWheel(with e: NSEvent) { nextResponder?.scrollWheel(with: e) }
        override func isAccessibilityElement() -> Bool { false }
    }
}
