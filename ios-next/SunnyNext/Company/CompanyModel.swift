// One company, from the package `company:TICKER`: the big chart's stories, his position, where the price sits, and its report.
import SwiftUI

/** One line of the chart, its points in time from 0 to 1. A level does not move. */
nonisolated struct Trace: Sendable {
    let n: String, P: [(x: Double, y: Double)], unit: String, end: String, old: Bool, lo: Double, hi: Double
    /** `to` = where today is when the story goes on into the future: the first line goes on to where the words take it, the others stay. */
    init(_ n: String, _ v: [Double], _ u: String, old: Bool = false, to: Double = 0, stay: Bool = false) {
        self.n = n; self.old = old; unit = u == "%" || u.hasPrefix("=") ? "" : u; end = u.hasPrefix("=") ? String(u.dropFirst()) : ""
        lo = v.min() ?? 0; hi = v.max() ?? 0; let c = v.count, z = v.last ?? 0
        if old || c < 2 { P = [(0, v.first ?? 0), (1, v.first ?? 0)] }
        else if to > 0, stay { P = v.enumerated().map { (Double($0.offset) / Double(c - 1) * to, $0.element) } + [(to + 0.01, z), (1, z)] }
        else if to > 0 { P = v.dropLast().enumerated().map { (c > 2 ? Double($0.offset) / Double(c - 2) * to : to, $0.element) } + [(Ease.mix(to, 1, 0.5), Ease.mix(v[c - 2], z, 0.45)), (1, z)] }
        else { P = v.enumerated().map { (Double($0.offset) / Double(c - 1), $0.element) } }
    }
    /** A soft curve through its points. */
    func at(_ q: Double) -> Double {
        let x = Ease.cl(q); if old || P.count < 2 { return P.first?.y ?? 0 }
        var i = 0, z = P.count - 2; while i < z { let m = (i + z + 1) >> 1; if P[m].x < x { i = m } else { z = m - 1 } }
        let a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(P.count - 1, i + 2)], h = c.x - b.x, t = h > 0 ? (x - b.x) / h : 1, m0 = c.x == a.x ? 0 : (c.y - a.y) / (c.x - a.x) * h, m1 = d.x == b.x ? 0 : (d.y - b.y) / (d.x - b.x) * h, t2 = t * t, t3 = t2 * t
        return (2 * t3 - 3 * t2 + 1) * b.y + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c.y + (t3 - t2) * m1
    }
    /** The number beside the end of the line, in the line's own unit. */
    func label(_ v: Double) -> String {
        if !end.isEmpty { return end }
        let a = abs(v), m = v < 0 ? Fmt.minus : ""; func one() -> String { let t = Fmt.fix(a, 1); return t.hasSuffix(".0") ? String(t.dropLast(2)) : t }
        switch unit {
        case "": return Fmt.pct(v)
        case "B": return m + (a >= 100 ? "$\(Fmt.com(a))B" : "$\(Fmt.fix(a, 1))B")
        case "M": return "\(m)$\(Fmt.com(a))M"
        case "$": return Fmt.price(v)
        case "m": return "\(m)\(one())M"
        case "c": return m + Fmt.com(a)
        case "p": return "\(m)\(one())%"
        default: return "\(m)\(Fmt.fix(a, Int(unit) ?? 1))%"
        }
    }
}
nonisolated struct Tale: Sendable, Identifiable { let id: String, w: String, c: String, l: [Trace], q: String, to: Double }

nonisolated struct CompanyModel: PageModel {
    struct Pos: Sendable { let l: String, v: String, usd: Double?, s: String, x: Double }
    struct Side: Sendable { let t: String, v: String, s: String, none: Bool }
    struct Last: Sendable { let l: String, v: String, s: String, x: Double, good: Bool }
    struct Biz: Sendable { let l: String, v: String, s: String, y: [(String, Double)] }
    struct News: Sendable { let d: String, h: String, c: Int }
    struct Report: Sendable {
        let last: [Last], lastS: String?, atS: String, old: Int?, biz: [Biz], kept: Double?, parts: [Double], mix: [(String, Double)], score: [(String, Double)]
        let ratio: [String: [(String, Double)]], now: String, fair: Double?, high: Double?, analysts: (buy: Double, hold: Double, sell: Double, up: Int?, cut: Int?)?, pro: [String], con: [String], news: [News]
    }
    let t: String, n: String, bet: String, price: Double, day: String, you: Trace?, st: [Tale], pos: [Pos], sits: [(String, Double)], side: Side?, rep: Report?, put: Double?
    init(_ j: J) {
        t = j["t"].s; n = j["n"].s; bet = j["bet"].s; price = j["price"].d; put = j["put"].n
        let mv = j["move"].d, w = j["when"].s; day = (mv == 0 ? "" : mv > 0 ? "▲ " : "▼ ") + Fmt.pct(abs(mv), plus: false) + " " + (w == "today" || w.isEmpty ? "today" : "on \(w)")
        you = j["you"].some ? Trace(j["you"][0].s, j["you"][1].nums, "%") : nil
        st = j["st"].a.map { s in
            let to = s["to"].d, L = s["l"].a.enumerated().map { i, l in Trace(l[0].s, l[1].nums, l[2].s, old: l[3].yes, to: l[3].yes ? 0 : to, stay: i > 0) }
            // the phone has room for three: the line the words are about and the levels they name come first, then what to compare with
            var keep = Set([0]); for i in L.indices where L[i].old && keep.count < 3 { keep.insert(i) }; for i in L.indices where keep.count < 3 { keep.insert(i) }
            return Tale(id: s["k"].s, w: s["w"].s, c: s["c"].s, l: L.indices.filter { keep.contains($0) }.map { L[$0] }, q: s["q"].s, to: to)
        }
        pos = j["pos"].a.map { Pos(l: $0["l"].s, v: $0["v"].s, usd: $0["usd"].n, s: $0["s"].s, x: $0["x"].d) }
        sits = j["sits"].a.map { ($0[0].s, $0[1].d) }
        side = j["side"].some ? Side(t: j["side"]["t"].s, v: j["side"]["v"].s, s: j["side"]["s"].s, none: j["side"]["none"].yes) : nil
        let r = j["rep"]
        rep = r.some ? Report(last: r["last"].a.map { Last(l: $0["l"].s, v: $0["v"].s, s: $0["s"].s, x: $0["x"].d, good: $0["good"].yes) }, lastS: r["lastS"].str, atS: r["atS"].s, old: r["old"].n.map(Int.init),
            biz: r["biz"].a.map { Biz(l: $0["l"].s, v: $0["v"].s, s: $0["s"].s, y: $0["y"].a.map { ($0[0].s, $0[1].d) }) }, kept: r["dollar"]["kept"].n, parts: r["dollar"]["p"].nums, mix: r["mix"].a.map { ($0["l"].s, $0["v"].d) }, score: r["score"].a.map { ($0["l"].s, $0["v"].d) },
            ratio: r["ratio"].o.mapValues { $0.a.map { ($0[0].s, $0[1].d) } }.filter { !$0.value.isEmpty }, now: r["now"].s, fair: r["fair"].n, high: r["high"].n,
            analysts: r["analysts"].some ? (r["analysts"]["buy"].d, r["analysts"]["hold"].d, r["analysts"]["sell"].d, r["analysts"]["up"].n.map(Int.init), r["analysts"]["cut"].n.map(Int.init)) : nil,
            pro: r["pro"].strs, con: r["con"].strs, news: r["news"].a.map { News(d: $0["d"].s, h: $0["h"].s, c: $0["c"].i) }) : nil
    }
}

/** One dot on a price line: its place, and the place of its words, which are kept apart when two prices are close (0 to 1). */
nonisolated struct Spot: Sendable { let l: String, v: Double, at: Double, lx: Double, first: Bool, last: Bool }
nonisolated func along(_ D: [(String, Double)], edge: (String, String) -> Double, mid: Double) -> [Spot] {
    guard let lo = D.first?.1, let hi = D.last?.1 else { return [] }
    let n = D.count - 1, X = D.map { hi == lo ? 0 : ($0.1 - lo) / (hi - lo) * 100 }; var L = X
    if n > 0 { for _ in 0..<60 { for i in 1...n {
        let o = (i == 1 || i == n ? edge(D[i - 1].0, D[i].0) : mid) - (L[i] - L[i - 1]); if o <= 0 { continue }
        let l0 = i == 1, r0 = i == n
        if l0, !r0 { L[i] += o } else if r0, !l0 { L[i - 1] -= o } else if !l0 { L[i] += o / 2; L[i - 1] -= o / 2 }
    } } }
    return D.indices.map { Spot(l: D[$0].0, v: D[$0].1, at: X[$0] / 100, lx: L[$0] / 100, first: $0 == 0, last: $0 == n) }
}
