// Right now (Nik, 29 December 2026): the day as one line. This file is the same in the Mac app and in the phone app (mac/SunnyMac/Now and
// ios-next/SunnyNext/Now), so both read the package in one way and draw it alike. The web's twin is src/app/now/NowChart.ts. Every point was measured:
// his account's readings and five-minute prices of the markets. Dots are moments, rings are what still comes. It only shows.
import SwiftUI

nonisolated struct NowModel: PageModel {
    typealias P = (m: Double, v: Double)
    struct Moment1: Sendable { let m: Double, k: String, n: String, t: String, s: String, v: Double?, p: Double?, small: Bool, w: String?; /** Good for him: his whole position is up. */ var good: Bool; var id: String { "\(k)|\(t)" }; var at: String { w ?? NowModel.clock(m) } }
    struct Line: Sendable { let n: String, c: Color, p: [P], ends: Bool }
    struct Soon: Sendable { let m: Double, t: String, n: String, s: String, c: Color, first: Bool }
    struct Step1: Sendable { let k: String, n: String, q: Double }
    struct Next1: Sendable { let w: String, t: String, s: String, y: Bool, m: Double? }
    struct Near1: Sendable { let k: String, n: String, s: String, p: Double }
    /** The few gray words of what happened to a company, with a dot: green when it was good for him. */
    struct Ev: Sendable { let t: String; var good: Bool }
    struct Row1: Sendable { let k: String, n: String, only: String; var sh: Double, op: Double, v: Double, p: Double?, ev: Ev? }
    struct Small1: Sendable { let k: String, n: String; var v: Double }
    struct Also1: Sendable { let k: String, n: String, ev: Ev; var p: Double? }
    /** The list that adds up: every row is the whole position, and all rows together are exactly the change at the top. */
    struct Made: Sendable {
        let by: String, count: Int, few: Int; var rows: [Row1], hedge: (v: Double, ev: Ev?)?, rest: Double, L: [Small1], fv: Double, also: [Also1]
        var total: Double { rows.reduce(0) { $0 + $1.v } + (hedge?.v ?? 0) + (count > 0 ? rest : 0) }
        init?(_ j: J) {
            guard j.some else { return nil }; let r = j["rest"], ev = { (x: J) -> Ev? in x["ev"].some ? Ev(t: NowModel.oneWord(x["ev"]["t"].s), good: x["ev"]["g"].d > 0) : nil }
            by = j["by"].s; count = whole(r["c"].d); few = whole(r["few"].d); rest = r["v"].d; fv = r["fv"].d; hedge = j["hedge"].some ? (j["hedge"]["v"].d, ev(j["hedge"])) : nil
            rows = j["rows"].a.map { Row1(k: $0["k"].s, n: $0["n"].s, only: $0["only"].s, sh: $0["sh"].d, op: $0["op"].d, v: $0["v"].d, p: $0["p"].n, ev: ev($0)) }
            L = r["L"].a.map { Small1(k: $0["k"].s, n: $0["n"].s, v: $0["v"].d) }; also = j["also"].a.map { Also1(k: $0["k"].s, n: $0["n"].s, ev: Ev(t: NowModel.oneWord($0["t"].s), good: $0["g"].d > 0), p: $0["p"].n) }
        }
    }
    enum When: String, Sendable { case open, quiet, pre, post, weekend; /** A saved day, finished. */ case past }
    let when: When, day: String, dl: String, om: Double, len: Double, say: String, h: String, none: String
    /** Now in minutes after 9:30, the account, and what it made. The Mac moves these with its live prices. */
    var now: Double, value: Double, usd: Double?, pct: Double?, own: Double?, L: [P]
    var E: [Moment1], made: Made?
    let M: [Line], soon: [Soon], step: [Step1], next: [Next1], near: [Near1]
    let vs: (t: String, s: String, b: [Double])?, held: [String: String]
    init(_ j: J) {
        when = When(rawValue: j["when"].s) ?? .weekend; day = j["day"].s; dl = j["dl"].s; om = max(1, j["om"].d); len = max(1, j["len"].d); say = Self.oneWord(j["say"].s); h = j["h"].s; none = j["none"].s
        now = max(1, j["now"].d); value = j["value"].d; usd = j["usd"].n; pct = j["pct"].n; own = j["own"].n
        let pts = { (x: J) in x.a.map { P($0[0].d, $0[1].d) } }; L = pts(j["L"])
        M = j["M"].a.map { Line(n: $0["n"].s, c: Self.hex($0["c"].s), p: pts($0["p"]), ends: $0["e"].yes) }.filter { !$0.p.isEmpty }
        E = j["E"].a.map { Moment1(m: $0["m"].d, k: $0["k"].s, n: $0["n"].s, t: Self.oneWord($0["t"].s), s: Self.oneWord($0["s"].s), v: $0["v"].n, p: $0["p"].n, small: $0["tc"].yes, w: $0["w"].str, good: ($0["g"].n ?? $0["v"].n ?? $0["p"].d) > 0) }; made = Made(j["made"])
        soon = j["soon"].a.map { Soon(m: $0["m"].d, t: $0["t"].s, n: Self.oneWord($0["n"].s), s: $0["s"].s, c: $0["c"].s == "y" ? C.yellow : $0["c"].s == "i" ? C.ink : C.dim, first: $0["c"].s == "y") }
        step = j["step"].a.map { Step1(k: $0["k"].s, n: $0["n"].s, q: $0["q"].d) }; next = j["next"].a.map { Next1(w: $0["w"].s, t: Self.oneWord($0["t"].s), s: Self.oneWord($0["s"].s), y: $0["y"].yes, m: $0["m"].n) }; near = j["near"].a.map { Near1(k: $0["k"].s, n: $0["n"].s, s: Self.oneWord($0["s"].s), p: $0["p"].d) }
        let b = j["vs"]; vs = b.some ? (b["t"].s, b["s"].s, b["b"].nums) : nil; held = j["in"].o.mapValues(\.s)
    }
    /** "50-day" and "52-week" stay on one line. */
    static func oneWord(_ s: String) -> String { s.replacingOccurrences(of: "-day", with: "\u{2011}day").replacingOccurrences(of: "-week", with: "\u{2011}week").replacingOccurrences(of: "-year", with: "\u{2011}year") }
    private static func hex(_ s: String) -> Color { Color(UInt32(s.dropFirst(), radix: 16) ?? 0x8B8E95) }
    /** The list stands on a day with something to tell, while the market is open, after it, and on every day before. */
    var list: Made? { when == .open || when == .post || when == .past ? made : nil }
    var mine: Bool { L.count > 1 }
    var night: Bool { !M.isEmpty }
    /** A value on a measured line, between its two readings. Outside of them: its first or its last one. */
    static func on(_ P: [P], _ m: Double) -> Double {
        guard let f = P.first, let l = P.last else { return 0 }; if m <= f.m { return f.v }; if m >= l.m { return l.v }
        var a = 0, b = P.count - 1; while b - a > 1 { let c = (a + b) / 2; if P[c].m <= m { a = c } else { b = c } }
        return P[a].v + (P[b].v - P[a].v) * (m - P[a].m) / max(1e-9, P[b].m - P[a].m)
    }
    func market(_ j: Int, _ m: Double) -> Double { Self.on(M[j].p, m + 390) }
    /** His account at a minute, on a soft line through every reading, as in the design. Between two readings it never goes over or under them. */
    func made(_ m: Double) -> Double {
        let n = L.count - 1; guard n >= 1, m > L[0].m, m < L[n].m else { return Self.on(L, m) }
        var a = 0, b = n; while b - a > 1 { let c = (a + b) / 2; if L[c].m <= m { a = c } else { b = c } }
        let w = { (i: Int) in max(1e-9, self.L[i + 1].m - self.L[i].m) }, s = { (i: Int) in (self.L[i + 1].v - self.L[i].v) / w(i) }
        let steep = { (i: Int) -> Double in if i == 0 { return s(0) }; if i == n { return s(n - 1) }; let p = s(i - 1), q = s(i), h = w(i - 1), k = w(i); return p * q <= 0 ? 0 : 3 * (h + k) / ((2 * k + h) / p + (k + 2 * h) / q) }
        let h = w(a), t = (m - L[a].m) / h, u = 1 - t, from = L[a].v * u * u * (1 + 2 * t) + steep(a) * h * t * u * u, till = L[b].v * t * t * (3 - 2 * t) - steep(b) * h * t * t * u; return from + till
    }
    static func clock(_ m: Double) -> String { let k = whole(m.rounded()) + 570, h = k / 60; return "\((h + 11) % 12 + 1):\(k % 60 < 10 ? "0" : "")\(k % 60) \(h > 11 ? "PM" : "AM")" }
    /** "1 h 20 min" */
    static func until(_ m: Double) -> String { let k = max(0, whole(m.rounded())), h = k / 60, r = k % 60; return [h > 0 ? "\(h) h" : "", r > 0 || h == 0 ? "\(r) min" : ""].filter { !$0.isEmpty }.joined(separator: " ") }
    static func away(_ p: Double) -> String { p < 0.1 ? "under 0.1%" : "\(Fmt.fix(p, 1))%" }
}

/** Where the line is looked at, and the picture of it. A display link of the app calls `tick`; when nothing moves any more it says so and the link sleeps. */
@Observable final class NowRun {
    /** `m` minutes after 9:30, `live` at now, `on` the moment that is lit. */
    struct Look: Equatable { var m = 0.0, live = true, on = -1, ready = false }
    let phone: Bool
    private(set) var look = Look()
    /** One more at every new picture. */
    private(set) var pic = 0
    /** One more when the clock has to run again. */
    private(set) var stir = 0
    private(set) var d: NowModel?
    /** The moment whose row is under the mouse, and the market. */
    var hot = -1 { didSet { if hot != oldValue { say(); wake() } } }
    var ol = -1 { didSet { if ol != oldValue { wake() } } }
    @ObservationIgnored private var tag = ""
    @ObservationIgnored private var s = 0.0
    @ObservationIgnored private var to = 0.0
    @ObservationIgnored private var g = 0.0
    @ObservationIgnored private var nw = 0.0
    @ObservationIgnored private var pick = -1
    @ObservationIgnored private var key = ""
    @ObservationIgnored private var fresh = ""
    @ObservationIgnored private var W: CGFloat = 0
    @ObservationIgnored private var dots: [Dot] = []
    @ObservationIgnored private var laid = ""
    @ObservationIgnored private var still = false
    private struct Dot { var x: CGFloat, y: CGFloat, name: CGPoint? }
    init(phone: Bool) { self.phone = phone }
    private var hi: Double { d?.mine ?? false ? 1 : 0 }
    private var lo: Double { d?.night ?? false ? -1 : 0 }
    func wake() { stir += 1 }
    /** New numbers. They change the picture, never the place he is looking at. */
    func take(_ n: NowModel, tag t: String, still q: Bool) {
        let k = "\(n.day)\(n.when == .pre ? "p" : n.when == .weekend ? "w" : n.when == .past ? "x" : "")", f = n.E.last?.id ?? "", atEnd = to >= hi - 0.0001; d = n; tag = t; still = q
        if key != k { key = k; s = hi; to = hi; pick = -1; fresh = f; if q { g = 1; nw = 1 } } else { if fresh != f { fresh = f; nw = q ? 1 : 0 }; if atEnd { s = hi; to = hi } }
        laid = ""; say(); wake()
    }
    /** Another day: its line is drawn from the left, a little faster than the first one. */
    func other(_ n: NowModel, tag t: String, still q: Bool) { came = true; if !q { g = 0; nw = 0 }; hot = -1; ol = -1; take(n, tag: t, still: q) }
    @ObservationIgnored private var came = false
    /** Drawn anew from the left, the first time he sees it. */
    func begin(still q: Bool) { if q { g = 1; nw = 1; if !look.ready { say() } }; wake() }

    // ---- the hand ----
    private func minute(_ s: Double) -> Double { guard let d else { return 0 }; return s < 0 || !d.mine ? -390 + (s + 1) * d.om : s * d.now }
    private func place(_ m: Double) -> Double { guard let d else { return 0 }; return m < 0 ? (m + 390) / d.om - 1 : m / d.now }
    /** 3:00 to 9:30 takes a fifth of the width (a little more on the phone), a sixth after the close, half before the open. */
    private func geo(_ W: CGFloat) -> (x0: CGFloat, x1: CGFloat, xO: CGFloat, xe: CGFloat, xN: CGFloat) {
        guard let d else { return (7, W - 7, 7, 7, 7) }; let x0: CGFloat = 7, x1 = W - 7, w = x1 - x0
        let xO = d.night ? x0 + w * (d.when == .pre ? 0.5 : phone ? 0.24 : d.when == .post ? 0.16 : 0.2) : x0, xe = d.mine ? x0 + w * (d.when == .post ? 1 : d.when == .past ? (phone ? 0.96 : 0.93) : phone ? 0.74 : 0.66) : d.night ? x0 + (xO - x0) * d.om / 390 : x0
        return (x0, x1, xO, xe, d.mine ? xO : xe)
    }
    func hand(_ x: CGFloat) {
        guard let d, d.mine || d.night, g >= 1, W > 0 else { return }; let q = geo(W); var at = -1, near: CGFloat = phone ? 11 : 13
        var v = d.mine ? (d.night && x < q.xO ? (x - q.x0) / (q.xO - q.x0) - 1 : (x - q.xO) / (q.xe - q.xO)) : (x - q.x0) / (q.xN - q.x0) - 1
        for (i, p) in dots.enumerated() { let a = abs(p.x - x); if a < near { near = a; at = i } }
        if at >= 0 { v = place(d.E[at].m) }; v = min(hi, max(lo, v)); if at < 0, v > hi - 0.015 { v = hi }
        pick = at; to = v; wake()
    }
    func leave() { guard to != hi || pick >= 0 else { return }; pick = -1; to = hi; wake() }
    /** The moment under the hand. */
    var picked: Int? { pick >= 0 ? pick : nil }
    private func say() {
        let live = s > hi - 0.005, n = Look(m: minute(min(hi, max(lo, s))), live: live, on: hot >= 0 ? hot : live ? -1 : pick, ready: g >= 1), r = Look(m: n.m.rounded(), live: n.live, on: n.on, ready: n.ready); if r != look { look = r }
    }
    /** One step. False when nothing moves any more. */
    func tick(_ dt: Double) -> Bool {
        guard d != nil else { return false }; var mv = false; if s > hi { s = hi }; if to > hi { to = hi }
        if g < 1 { g = still ? 1 : min(1, g + dt / (came ? 0.8 : 1.3)); mv = true } else if nw < 1 { nw = still ? 1 : min(1, nw + dt / 0.5); mv = true }
        if s != to { s += (to - s) * (still ? 1 : 1 - exp(-dt * 20)); if abs(to - s) < 0.0012 { s = to }; mv = true }
        say(); pic += 1; return mv
    }

    // ---- the words ----
    /** So long a new moment is the sentence on top, in minutes. */
    private static let FRESH = 30.0
    /** The sentence on top. `mins` = the minute after 9:30 it is now. */
    func title(_ mins: Double) -> String {
        guard let d else { return " " }
        if look.live {
            if d.when == .open, let e = d.E.last, look.ready, max(mins, d.now) - e.m <= Self.FRESH { return e.t + "." }
            if d.when == .pre { return mins < 0 ? "The market opens in \(NowModel.until(-mins.rounded(.down)))." : "The market is open." }
            guard d.when == .open || d.when == .post, let p = d.pct else { return !d.say.isEmpty ? d.say : d.when == .open ? "Today so far." : "" }
            let flat = abs(p) < 0.05, by = d.made?.by ?? ""; return "\(d.when == .post ? "You ended" : "You are") \(flat ? "flat" : "\(p > 0 ? "up" : "down") \(Fmt.fix(abs(p), 1))%")\(flat || by.isEmpty ? "" : ", mostly \(by)")."
        }
        if look.on >= 0, d.E.indices.contains(look.on), abs(d.E[look.on].m - look.m) < 1.5 { return d.E[look.on].t + "." }
        if early { let v = d.market(0, look.m); return "Futures were \(v > 0.049 ? "higher" : v < -0.049 ? "lower" : "flat")." }
        if let e = d.E.last(where: { $0.m >= 0 && look.m >= $0.m - 0.4 }) { return e.t + "." }
        let p = d.made(look.m) / max(1, d.own ?? 0) * 100; return "The market opened and you were \(abs(p) < 0.05 || d.own == nil ? "flat" : "\(p > 0 ? "up" : "down") \(Fmt.fix(abs(p), 1))%")."
    }
    /** The one line under the sentence. Today by itself has none: "Dec 18, $1,194,470, up $1.2K", "10:05 AM, $1,195,300, up $830", "7:40 AM, Nasdaq futures up 0.4%". */
    func under(phone: Bool) -> String {
        guard let d else { return "" }; let way = { (v: Double, flat: Double, t: String) in abs(v) < flat ? "flat" : "\(v > 0 ? "up" : "down") \(t)" }
        if early, let q = d.M.first { let v = d.market(0, look.m); return "\(NowModel.clock(look.m)), \(q.n) \(way(v, 0.05, Fmt.fix(abs(v), 1) + "%"))" }
        if look.live { guard d.when == .past, let u = d.usd, let D = Days.D(iso: d.day) else { return "" }; return "\(phone ? D.md : D.wmd), \(Fmt.full(d.value)), \(way(u, 0.5, Fmt.usd(abs(u))))" }
        let v = d.made(look.m); return ([NowModel.clock(look.m)] + (d.own.map { [Fmt.full($0 + v)] } ?? []) + [way(v, 0.5, Fmt.usd(abs(v)))]).joined(separator: ", ")
    }
    /** He looks at the time before 9:30. */
    var early: Bool { !look.live && look.m < 0 && d?.night ?? false }

    // ---- the picture ----
    /** A big dot for a big move, a smaller one for an average. */
    private func radius(_ e: NowModel.Moment1) -> CGFloat { (e.small ? 3 : 4.5) + (phone ? 0 : 0.5) }
    private var F: Size { .now }
    private func put(_ g: GraphicsContext, _ t: String, _ z: Size, _ w: Type.W, _ c: Color, _ x: CGFloat, _ y: CGFloat) { let r = g.resolve(Text(t).font(Type.font(z.s, w)).foregroundStyle(c)), b = r.firstBaseline(in: CGSize(width: 900, height: 60)); g.draw(r, at: CGPoint(x: x, y: y - b), anchor: .topLeading) }
    private static func path(_ P: [CGPoint]) -> Path { Path { $0.addLines(P) } }
    /** Where every dot and every name stands. Dots of the same minute stand side by side. A name takes the first free place beside its dot, or shows only when it is picked. */
    private func lay(_ d: NowModel, _ W: CGFloat, _ H: CGFloat, _ X: (Double) -> CGFloat, _ Y: (Double) -> CGFloat, _ xe: CGFloat, _ tw: CGFloat) {
        let q0 = X(0), back = { (x: CGFloat) -> Double? in x <= q0 || !d.mine ? nil : Double((x - q0) / (xe - q0)) * d.now }, f = { (m: Double) -> Double in m < 0 ? (d.night ? d.market(0, m) * (d.own ?? 0) / 100 : 0) : d.mine ? d.made(m) : 0 }
        var xs = d.E.map { X($0.m) }; let r = { (i: Int) -> CGFloat in self.radius(d.E[i]) + 0.5 }, end = d.when == .post ? xe : xe - 13
        for i in xs.indices.dropFirst() { xs[i] = max(xs[i], xs[i - 1] + r(i) + r(i - 1) + 3) }
        if let l = xs.last, l > end { xs[xs.count - 1] = end; for i in stride(from: xs.count - 1, to: 0, by: -1) { xs[i - 1] = min(xs[i - 1], xs[i] - r(i) - r(i - 1) - 3) } }
        dots = d.E.indices.map { i in let e = d.E[i], m = abs(xs[i] - X(e.m)) < 0.5 ? e.m : back(xs[i]) ?? e.m; return Dot(x: xs[i], y: Y(f(m)), name: nil) }
        if phone, d.when != .open { return }   // on the phone only the newest one has its name
        // what a name may not touch: the line, the dots, the amount at the end, other names
        var taken = dots.map { CGRect(x: $0.x - 7, y: $0.y - 7, width: 14, height: 14) }, way: [CGPoint] = []; let last = Y(d.L.last?.v ?? 0)
        if d.mine { way = stride(from: q0, through: xe, by: 4).map { CGPoint(x: $0, y: Y(d.made(back($0) ?? 0))) }; if tw > 0 { taken.append(CGRect(x: xe - 14, y: last - 14, width: 34 + tw, height: 28)) } }
        let free = { (b: CGRect) -> Bool in b.minX >= -4 && b.maxX <= W + 4 && b.minY > 2 && b.maxY < H - 34 && !taken.contains { $0.intersects(b) } && !way.contains { $0.x > b.minX && $0.x < b.maxX && $0.y > b.minY - 4 && $0.y < b.maxY + 4 } }
        if phone { taken.append(CGRect(x: xe - 10, y: last - 10, width: 20, height: 20)) }
        for i in d.E.indices.filter({ phone ? $0 == d.E.count - 1 : !(d.E[$0].small && d.when == .post) }).sorted(by: { d.E[$0].small == d.E[$1].small ? $0 > $1 : !d.E[$0].small }) {
            let p = dots[i], w = F.width(d.E[i].n, .m), mid = min(W - w, max(0, p.x - w / 2))
            // as in the design: over its dot, under it when the dot is a low point of the line. On a slope it stands beside it, away from the line
            let y0 = p.x - 22 > q0 ? Y(f(back(p.x - 22) ?? 0)) : Y(0), y1 = Y(f(back(min(xe, p.x + 22)) ?? 0)), falls = y1 > y0, low = max(y0, y1) <= p.y + 1 && min(y0, y1) < p.y - 1.5, v: CGFloat = low ? 32 : -18, zero = Y(0)
            let away = CGPoint(x: min(W - w, max(0, falls == low ? p.x - w : p.x)), y: p.y + v), right = CGPoint(x: p.x + 13, y: p.y + 1), left = CGPoint(x: p.x - 13 - w, y: p.y + 1), box = { (q: CGPoint) in CGRect(x: q.x - 4, y: q.y - 11, width: w + 8, height: 13) }
            let clear = ([CGPoint(x: mid, y: p.y + v)] + (falls == low ? [away, left, right] : [right, away, left]) + [CGPoint(x: mid, y: p.y + (low ? -18 : 32)), CGPoint(x: mid, y: p.y + (low ? 42 : -30))]).filter { free(box($0)) }
            // the line of zero does not run through a name, when another place is free
            if let n = clear.first(where: { zero < $0.y - 11 || zero > $0.y + 2 }) ?? clear.first { dots[i].name = n; taken.append(box(n)) }
        }
    }
    func paint(_ g0: GraphicsContext, _ z: CGSize) {
        W = z.width; let W = z.width, H = z.height; guard let d, W > 60, H > 60 else { return }
        let live = s > hi - 0.005, (x0, x1, xO, xe, xN) = geo(W), T: CGFloat = phone ? 26 : 40, B = H - (phone ? 76 : 66), pc = (d.own ?? 100) / 100, end = d.L.last?.v ?? 0, lit = look.on, foot = H - 14
        let k = 1 - pow(1 - g, 3), ga = d.night ? d.mine ? min(1, k / 0.35) : k : 1, ge = d.night ? min(1, max(0, (k - 0.35) / 0.65)) : k
        // one scale for all: one percent of a market is as high as one percent of his account. Never less than half a percent, so a quiet day looks quiet
        var lo = 0.0, hi = 0.0; for p in d.L { lo = min(lo, p.v); hi = max(hi, p.v) }; for l in d.M { for p in l.p { lo = min(lo, p.v * pc); hi = max(hi, p.v * pc) } }
        if d.when == .past { lo = min(lo, -0.25 * pc); hi = max(hi, 0.25 * pc) }   // a small day looks small
        let need = 0.5 * pc - (hi - lo); if need > 0 { lo -= need / 2; hi += need / 2 }; let sp = hi - lo > 0 ? hi - lo : 1; lo -= sp * 0.06; hi += sp * 0.08
        let Y = { (v: Double) -> CGFloat in B - CGFloat((v - lo) / (hi - lo)) * (B - T) }, X = { (m: Double) -> CGFloat in m < 0 || !d.mine ? x0 + (xN - x0) * CGFloat((m + 390) / d.om) : xO + (xe - xO) * CGFloat(m / d.now) }, here = minute(s), px = X(here); var yl = H * 0.42
        func clip(_ a: CGFloat, _ b: CGFloat, _ al: Double, _ f: (GraphicsContext) -> Void) { guard b > a else { return }; var c = g0; c.clip(to: Path(CGRect(x: a, y: -10, width: b - a, height: H + 20))); c.opacity = al; f(c) }
        func across(_ S: [(Double, Color)], _ a: CGFloat, _ b: CGFloat) -> GraphicsContext.Shading { .linearGradient(Gradient(stops: S.map { .init(color: $0.1, location: $0.0) }), startPoint: CGPoint(x: a, y: 0), endPoint: CGPoint(x: b, y: 0)) }
        let round = { (w: CGFloat) in StrokeStyle(lineWidth: w, lineCap: .round, lineJoin: .round) }
        if d.night || d.mine { let y = Y(0).rounded() + 0.5; g0.stroke(Self.path([CGPoint(x: x0, y: y), CGPoint(x: x1, y: y)]), with: .color(C.mute.opacity(0.18)), lineWidth: 1) }
        // the other markets before the open: quiet, and they fade into his own line
        for j in d.M.indices.reversed() {
            let l = d.M[j], on = ol == j, stop = x0 + (xN - x0) * ga, at = { (m: Double) in x0 + (xN - x0) * CGFloat(m / d.om) }, p = Self.path(l.p.filter { at($0.m) <= stop + 0.5 }.map { CGPoint(x: at($0.m), y: Y($0.v * pc)) }), xf = at(l.p.last!.m)
            let ink: GraphicsContext.Shading = on ? .color(C.ink) : d.mine || l.ends ? across([(0, l.c.opacity(0)), (0.22, l.c), (0.5, l.c), (1, l.c.opacity(0))], x0, xf) : .color(l.c)
            clip(-10, live ? W + 10 : px, ol >= 0 && !on ? 0.25 : 1) { $0.stroke(p, with: ink, style: round(on ? 1.75 : 1.25)) }; if !live { clip(px, W + 10, 0.22) { $0.stroke(p, with: ink, style: round(on ? 1.75 : 1.25)) } }
        }
        if d.night, !d.mine { yl = Y(d.market(0, -390 + d.om) * pc) }
        let tw = d.when == .post || !d.mine || phone ? 0 : Size.text.width(tag, .m)
        if d.mine {
            let stop = xO + (xe - xO) * ge, wide = max(1, xe - xO); var P: [CGPoint] = []
            func add(_ x: CGFloat) { let m = Double((x - xO) / wide) * d.now, v: Double = d.made(m); P.append(CGPoint(x: x, y: Y(v))) }
            var x = xO; while x < stop { add(x); x += 1.5 }; add(stop)
            let p = Self.path(P), tone = C.pop(end); yl = Y(end); let ink = across([(0, C.ink.opacity(d.night ? 0.45 : 0.12)), (0.3, C.ink.opacity(0.7)), (1, C.ink)], xO, xe)
            clip(-10, live ? W + 10 : px, 1) { $0.stroke(p, with: ink, style: round(2.25)); if live { $0.stroke(p, with: across([(0.82, tone.opacity(0)), (1, tone.opacity(ge))], xO, xe), style: round(2.25)) } }
            if !live { clip(px, W + 10, 0.22) { $0.stroke(p, with: ink, style: round(2.25)) } }
        }
        // what still comes: rings on a dotted line at the height of now
        let show = min(1, max(0, (g - 0.7) / 0.3))
        if !d.soon.isEmpty, show > 0 {
            var c = g0; c.opacity = show; let all = d.mine || d.night, xs = d.mine ? xe + (tw > 0 ? 26 + tw : 16) : d.night ? xe + 14 : x0, x2 = d.mine ? xe : d.night ? xO : x0, from = d.mine ? d.now : 0
            c.stroke(Self.path([CGPoint(x: xs, y: yl), CGPoint(x: x1, y: yl)]), with: .color(C.mute.opacity(0.4)), style: StrokeStyle(lineWidth: 1.25, lineCap: .round, dash: [0.1, 6]))
            let R = d.soon.enumerated().map { i, o -> (NowModel.Soon, CGFloat) in var x = x2 + (x1 - x2) * CGFloat(min(1, max(0, all ? (o.m - from) / max(1, d.len - from) : o.m))); if d.mine, o.m < d.len { x = min(max(x, xs + (phone ? 8 : 20)), x1 - 24 * CGFloat(d.soon.count - 1 - i)) }; return (o, x) }
            for (o, x) in R { let q = Path(ellipseIn: CGRect(x: x - 5.5, y: yl - 5.5, width: 11, height: 11)); c.fill(q, with: .color(C.page)); c.stroke(q, with: .color(o.c), lineWidth: 1.75) }
            // the line of zero never runs through a name: then it goes under its ring
            let under = all && abs(Y(0) - (yl - 25)) < 8
            // the ones that move rates say their name first; a name or a time that would touch another one is left out
            var N: [(CGFloat, CGFloat)] = [], H1: [(CGFloat, CGFloat)] = []
            if !d.mine, d.night { let t = NowModel.clock(-390 + d.om), v = F.width(phone ? short(t) : "Now " + t, .m) / 2 + 2; H1 = [(xe - v, xe + v)] }   // the time of now stands on the same line
            func say(_ t: String, _ x: CGFloat, _ y: CGFloat, _ w: Type.W, _ col: Color, _ B: inout [(CGFloat, CGFloat)]) { let q = F.width(t, w), a = x > x1 - 60 ? W - q : x < x0 + 40 ? 0 : x - q / 2; if B.contains(where: { a < $0.1 + 12 && a + q > $0.0 - 12 }) { return }; B.append((a, a + q)); put(c, t, F, w, col, a, y) }
            for (o, x) in R.sorted(by: { $0.0.first && !$1.0.first }) { if !phone || !d.mine { say(phone ? o.s : o.n, x, under ? yl + 30 : yl - 20, .m, C.ink2, &N) }; if !phone || !d.mine || o.m >= d.len { say(phone ? short(o.t) : o.t, x, all ? foot : yl + 34, .r, C.mute, &H1) } }
        }
        let lk = "\(W)x\(H)|\(d.now)|\(end)|\(d.E.count)|\(fresh)|\(d.when)|\(tag)"; if lk != laid { laid = lk; lay(d, W, H, X, Y, xe, tw) }
        var front: (() -> Void)?
        for (i, p) in dots.enumerated() where i < d.E.count {
            let e = d.E[i], new = i == d.E.count - 1 && d.when == .open; if d.mine, e.m >= 0, p.x > xO + (xe - xO) * ge + 1 { continue }
            let me = lit == i, r: CGFloat = me ? 6 : radius(e), q = Path(ellipseIn: CGRect(x: p.x - r, y: p.y - r, width: r * 2, height: r * 2)); var c = g0; c.opacity = (live || here >= e.m - 1 ? 1 : 0.35) * (new ? nw : 1)
            let ink = me ? C.yellow : e.good ? C.green : C.red; c.fill(q, with: .color(ink)); c.stroke(q, with: .color(ink), lineWidth: e.small ? 1.5 : 1.75)
            guard me || p.name != nil && (live || !phone) else { continue }
            let w = F.width(e.n, e.small && !me ? .r : .m), at = p.name ?? CGPoint(x: min(W - w, max(0, p.x - w / 2)), y: p.y > 46 ? p.y - 18 : p.y + 30)
            // the picked name stands before the time line
            if me, p.name == nil || !live { front = { g0.fill(Path(roundedRect: CGRect(x: at.x - 7, y: at.y - 16, width: w + 14, height: 23), cornerRadius: 8), with: .color(C.page)); self.put(g0, e.n, self.F, .m, C.ink, at.x, at.y) } } else { put(c, e.n, F, e.small && !me ? .r : .m, me || (live && !e.small) ? C.ink : C.ink2, at.x, at.y) }
        }
        if d.mine || d.night {
            let now = NowModel.clock(d.mine ? d.now : -390 + d.om), lb = live ? d.when == .post || d.when == .past ? NowModel.clock(d.len) : phone ? now : "Now " + now : NowModel.clock(here), t = phone ? short(lb) : lb, w = F.width(t, .m) / 2, lx = min(W - w, max(w, px))
            for (t, x) in [(d.night ? "3:00 AM" : "", CGFloat(0)), (d.mine ? "9:30 AM" : "", xO)] where !t.isEmpty { let q = phone ? short(t) : t, v = F.width(q), a = x < 20 ? 0 : x - v / 2; let gap: CGFloat = phone ? 24 : 14; if g > 0.9, a + v > lx - w - gap, a < lx + w + gap { continue }; put(g0, q, F, .r, C.mute, a, foot) }
            if !live { g0.stroke(Self.path([CGPoint(x: px.rounded() + 0.5, y: 6), CGPoint(x: px.rounded() + 0.5, y: H - 36)]), with: .color(C.ink.opacity(0.3)), lineWidth: 1) }
            if g > 0.9 { if !live { g0.fill(Path(CGRect(x: lx - w - 8, y: H - 30, width: w * 2 + 16, height: 24)), with: .color(C.page.opacity(0.001))) }; put(g0, t, F, .m, C.ink, lx - w, foot) }
            if g > 0.96 {
                func disc(_ y: CGFloat, _ c: Color) { g0.fill(Path(ellipseIn: CGRect(x: px - 4.5, y: y - 4.5, width: 9, height: 9)), with: .color(c)) }
                if !d.mine || here < 0 { if d.night { disc(Y(d.market(0, here) * pc), C.ink) } } else {
                    let v = live ? end : d.made(here), y = Y(v), col = C.pop(v)
                    if lit < 0 || live { g0.fill(Path(CGRect(x: px - 22, y: y - 22, width: 44, height: 44)), with: .radialGradient(Gradient(colors: [col.opacity(0.36), col.opacity(0)]), center: CGPoint(x: px, y: y), startRadius: 0, endRadius: 22)); disc(y, col) }
                    if live, tw > 0 { put(g0, tag, .text, .m, col, px + 16, y + 5) }
                }
            }
        }
        front?()
    }
    /** On the phone the times stand without AM and PM: they are read from left to right. */
    private func short(_ t: String) -> String { String(t.prefix { $0 != " " }) }
}
/** The picture. Only this small view is drawn again at every step. */
struct NowPicture: View {
    let r: NowRun
    /** The picture is this much wider on both sides, so the glow at the end of the line is whole. */
    private static let pad: CGFloat = 24
    var body: some View { let k = r.pic; Canvas(rendersAsynchronously: false) { g, z in _ = k; var c = g; c.translateBy(x: Self.pad, y: 0); r.paint(c, CGSize(width: z.width - 2 * Self.pad, height: z.height)) }.padding(.horizontal, -Self.pad).accessibilityHidden(true) }
}
