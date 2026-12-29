// What the whole position makes at any price on any day (the web's PopupPanel.ts, sum for sum). Every option is priced on its own
// strike, last day and volatility, with no drift, so today's price and day give exactly today's worth.
import SwiftUI

nonisolated enum BS {
    static func N(_ x: Double) -> Double { let t = 1 / (1 + 0.2316419 * abs(x)), d = 0.3989423 * exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p }
    /** One option: what it is worth, and its delta. */
    static func opt(_ put: Bool, _ S0: Double, _ K: Double, _ T: Double, _ iv: Double) -> (Double, Double) {
        let S = max(S0, 0.0001); if T <= 0 || iv <= 0 { let itm = put ? S < K : S > K; return (itm ? abs(S - K) : 0, itm ? (put ? -1 : 1) : 0) }
        let q = iv * T.squareRoot(), a = (log(S / K) + iv * iv / 2 * T) / q, b = a - q; return put ? (K * N(-b) - S * N(-a), N(a) - 1) : (S * N(a) - K * N(b), N(a))
    }
}
nonisolated struct Payoff {
    struct O: Sendable { let c: Bool, q: Double, K: Double, e: Int, iv: Double, now: Double, paid: Double }
    let n: Pos, L: [O], T0: Days.D, end: Int, so: Double, V0: Double
    private let gapv: Double, gapd: Double
    init(_ n: Pos, _ today: Days.D) {
        self.n = n; T0 = today
        let L = n.legs.map { l in O(c: !l.put, q: l.q, K: l.K, e: max(0, (Days.D(iso: l.end)?.n ?? today.n) - today.n), iv: l.iv, now: l.now ?? 0, paid: l.paid) }; self.L = L
        let pe = L.filter { !$0.c && $0.q > 0 }.map(\.e).min(); end = max(1, L.filter { $0.c && $0.q < 0 }.map(\.e).min() ?? pe ?? 365)
        V0 = L.reduce(n.sh * n.px) { $0 + $1.q * 100 * $1.now }; so = L.reduce(n.sh != 0 ? n.upD ?? 0 : 0) { $0 + $1.q * 100 * ($1.now - $1.paid) }
        let b = Self.raw(n, L, n.px, 0); gapv = V0 - b.0; gapd = n.d - b.1
    }
    /** An option that ended earlier no longer counts: it is held at what it is worth at today's price. */
    private static func raw(_ n: Pos, _ L: [O], _ S: Double, _ t: Int) -> (Double, Double) {
        var v = n.sh * S, d = n.sh
        for x in L { if x.e < t { v += x.q * 100 * BS.opt(!x.c, n.px, x.K, 0, 0).0; continue }; let o = BS.opt(!x.c, S, x.K, (max(Double(x.e), t != 0 ? Double(x.e) : 0.5) - Double(t)) / 365, x.iv); v += x.q * 100 * o.0; d += x.q * 100 * o.1 }
        return (v, d)
    }
    /** Made from today, and the delta there. What the formula and the prices still disagree on today runs out by the end date, and with the distance from today's price. */
    func at(_ S: Double, _ t: Int) -> (Double, Double) { let r = Self.raw(n, L, S, t), f = 1 - Double(min(t, end)) / Double(end); return (r.0 + gapv * f - V0, r.1 + gapd * f * max(0, 1 - abs(S / n.px - 1) * 10)) }
    /** Delta far above every strike, with the options that are still there on that day. */
    func up(_ t: Int) -> Double { L.reduce(n.sh) { $0 + ($1.c && $1.e >= t ? $1.q * 100 : 0) } }
    var wide: Int { min(120, whole((max(26, L.map { abs($0.K / n.px - 1) * 100 }.max() ?? 0) * 1.15 / 5).rounded(.up)) * 5) }
    func day(_ x: Int) -> Days.D { T0.plus(x) }
    /** A price on the chart: whole dollars from $200, cents under it. */
    static func px(_ v: Double) -> String { v >= 200 ? "$" + Fmt.com(v) : { let t = Fmt.fix(v, 2); return "$" + (t.hasSuffix(".00") ? String(t.dropLast(3)) : t) }() }
    /** The line on a day, and the five facts under it. */
    struct Line { var lo = 0.0, hi = 1.0, pts: [(Double, Double)] = [], mx: Double?, mxs = "", mn: Double?, mns = "", mnp = "", be = "None", bes = "at any price", two = false }
    func line(_ t: Int, _ r: Int, _ plus: Double) -> Line {
        var o = Line(); let f = { (x: Double) in at(x, t).0 + plus }, px = Self.px
        o.lo = n.px * (1 - Double(min(r, 92)) / 100); o.hi = n.px * (1 + Double(r) / 100)
        let X = ((0...220).map { o.lo + (o.hi - o.lo) * Double($0) / 220 } + L.map(\.K).filter { $0 > o.lo && $0 < o.hi }).sorted(); o.pts = X.map { ($0, f($0)) }
        // the most it can make or lose, looked for from zero to far past every strike
        let top = max(n.px, L.map(\.K).max() ?? 0) * 3, F = ((0...900).map { top * Double($0) / 900 } + L.map(\.K) + [n.px]).sorted(), V = F.map(f)
        var a = 0, b = 0; for i in V.indices { if V[i] < V[a] { a = i }; if V[i] > V[b] { b = i } }
        let tol = max(30, (V[b] - V[a]) * 0.002)
        func snap(_ v: Double) -> Double { var v = v; for l in L where abs(v / l.K - 1) < 0.008 { v = l.K }; return v }
        func plate(_ i: Int, _ d: Int) -> Double { var j = i; while F.indices.contains(j + d), abs(V[j + d] - V[i]) < tol { j += d }; return snap(F[j]) }
        var Z: [Double] = []; for i in 1..<F.count where (V[i - 1] < -0.5) != (V[i] < -0.5) { Z.append(V[i] == V[i - 1] ? F[i] : F[i - 1] + (F[i] - F[i - 1]) * V[i - 1] / (V[i - 1] - V[i])) }
        let u = up(t)
        if u > 0 { o.mxs = n.cs > 0 ? (n.sh != 0 ? (n.cb > 0 ? "fewer calls sold than you can cover" : "fewer calls sold than shares") : "more calls bought than sold") : "no calls sold" }
        else { o.mx = V[b]; o.mxs = "at " + px(u == 0 ? plate(b, -1) : snap(F[b])) + (u == 0 ? " or over" : "") }
        if u < 0 {
            var far: Double?; for i in stride(from: V.count - 1, to: 0, by: -1) where V[i] < 0 && V[i - 1] >= 0 { far = F[i]; break }
            o.mns = far.map { "above \(px(Z.last ?? $0))" + (n.sh != 0 ? ", more calls than shares" : ", more calls sold than bought") } ?? (n.sh != 0 ? "more calls sold than shares" : "more calls sold than bought")
        } else { let p = plate(a, 1); o.mn = V[a]; o.mns = F[a] < top / 900 && !L.contains { $0.K == p } ? "if it goes to $0" : "at \(px(p)) or under" }
        if let z = Z.first { let d = (z / n.px - 1) * 100; o.be = Z.prefix(2).map(px).joined(separator: " and "); o.two = Z.count > 1; o.bes = abs(d) < 0.05 ? "the price now" : (d < 0 ? "↓" : "↑") + Fmt.fix(abs(d), 1) + "% from now" }
        // only when it matters: puts that end before the date he picked no longer protect, so the most he can lose is bigger
        let gone = L.filter { $0.e < t && $0.q > 0 }; if let g = gone.first { o.mnp = (g.c ? "calls bought end " : "puts end ") + day(gone.filter { $0.c == g.c }.map(\.e).min()!).md }
        return o
    }
}
extension Payoff {
    struct Way: Hashable { let a: String, b: String, to: Int }
    /** The ways back into the range his view asks for. Each says where it leaves him. Only strikes he already has are named. */
    func ways(_ g: Gap) -> [Way] {
        guard g.off != 0 else { return [] }; let a = abs(g.off), Q = L.filter { $0.c && $0.q < 0 }.sorted { $0.K < $1.K }, px = Self.px; var W: [Way] = []
        func pc(_ d: Double) -> Int { whole(Fmt.half((n.d + d) / n.sh * 100)) }; func dl(_ l: O) -> Double { BS.opt(false, n.px, l.K, max(Double(l.e), 0.5) / 365, l.iv).1 * 100 }
        if g.off > 0 {
            if let l = Q.first { let c = min((n.sh / 100).rounded(.down) - n.cs, (a / dl(l)).rounded(.up)); if c > 0 { W.append(Way(a: "Sell \(whole(c)) more \(c == 1 ? "call" : "calls") at \(px(l.K))", b: day(l.e).my, to: pc(-c * dl(l)))) } }
            W.append(Way(a: "Sell \(Fmt.num(a)) shares", b: "", to: pc(-a)))
        } else {
            var left = a, got = 0.0, cnt = 0.0, lo: Double?, hi = 0.0; for l in Q { if left <= 0 { break }; let d = dl(l), c = min(-l.q, max(1, (left / d).rounded())); cnt += c; got += c * d; left -= c * d; lo = lo ?? l.K; hi = l.K }
            if cnt > 0 { W.append(Way(a: "Buy back \(whole(cnt)) \(cnt == 1 ? "call" : "calls")", b: lo == hi ? px(hi) : "\(px(lo!)) to \(px(hi))", to: pc(got))) }; W.append(Way(a: "Buy \(Fmt.num(a)) shares", b: "", to: pc(a)))
        }
        return W
    }
    /** If a strike is used. Calls sold add up from the lowest strike, puts from the highest. Money is since bought, with what was paid for puts and taken in for calls. */
    func used(_ K: Double, _ c: Bool, _ sold: Bool) -> (String, String, Bool) {
        func sh(_ v: Double) -> String { Fmt.num(v) + (v.rounded() == 1 ? " share" : " shares") }; func lf(_ v: Double) -> String { v > 0 ? "\(Fmt.num(v)) left" : "None left" }; let avg = n.avg ?? 0
        if c, sold {
            var Q = 0.0, g = 0.0; for l in L where l.c && l.q < 0 && l.K <= K { Q -= l.q * 100; g -= l.q * 100 * (l.K - avg + l.paid) }
            if Q <= n.sh { return ("If exercised: sells \(sh(Q))", "\(lf(n.sh - Q)), \(Fmt.usd(g, plus: true)) on those sold", false) }
            if Q <= n.sh + n.cb * 100 { return ("If exercised: covered", (n.sh != 0 ? "Your shares and calls bought cover " : "Your calls bought cover ") + sh(Q), false) }
            return ("If exercised: \(Fmt.num(Q - n.sh - n.cb * 100)) short", (n.sh != 0 ? "You own \(Fmt.num(n.sh))" + (n.cb > 0 ? " and calls on \(Fmt.num(n.cb * 100))" : "") : "You hold calls on \(Fmt.num(n.cb * 100))") + ", they take \(Fmt.num(Q))", true)
        }
        if c { let q = L.filter { $0.c && $0.q > 0 && $0.K == K }.reduce(0) { $0 + $1.q }; return ("If you use them: buys \(sh(q * 100))", "Costs \(Fmt.usd(q * 100 * K))", false) }
        var left = n.sh, u = 0.0, g = 0.0, all = 0.0; for l in L.filter({ !$0.c && $0.q > 0 && $0.K >= K }).sorted(by: { $0.K > $1.K }) { let t = min(l.q * 100, left); all += l.q * 100; left -= t; u += t; g += t * (l.K - avg) - l.q * 100 * l.paid }
        return n.sh != 0 ? ("If you use them: sells \(sh(u))", "\(lf(n.sh - u)), \(Fmt.usd(g, plus: true)) on those sold", false) : ("If you use them: \(Fmt.num(all)) short", "You own no shares", true)
    }
}
