// The sums of the Planner (the web's CalcModel.ts, planBook): what adding a company does to Real bets, the worst day and the hedge.
import Foundation

nonisolated struct Put: Sendable, Equatable { let K: Double, ex: String, mid: Double, delta: Double; init?(_ j: J) { guard j["K"].n != nil, j["mid"].n != nil else { return nil }; K = j["K"].d; ex = j["ex"].s; mid = j["mid"].d; delta = j["delta"].d } }
nonisolated struct Plan: Sendable, Equatable {
    let half: Double, avg: Double, from: Int, days: [String], Q: Double, asked: Double, ts: [String], at: [String: Int], L: [Double], rb: [(String, Double)], P: [Double], q: [Double?], r: [String: String], list: [(String, String, String)], put: [String: Put], px: [String: Double]
    static func == (a: Plan, b: Plan) -> Bool { a.asked == b.asked && a.Q == b.Q && a.days.last == b.days.last && a.P == b.P && a.L == b.L && a.rb.map(\.1) == b.rb.map(\.1) && a.r.count == b.r.count }
    init(_ j: J) {
        half = max(1, j["half"].d); avg = j["avg"].d; from = j["from"].i; days = j["days"].strs; Q = j["Q"].d; asked = j["asked"].d; ts = j["ts"].strs; at = Dictionary(ts.enumerated().map { ($1, $0) }, uniquingKeysWith: { a, _ in a }); L = j["L"].nums
        rb = j["rb"].a.map { ($0[0].s, $0[1].d) }; P = j["P"].nums; q = Self.unpack(j["q"].s); r = j["r"].o.mapValues(\.s); list = j["list"].a.map { ($0[0].s, $0[1].s, $0[2].s) }; put = j["put"].o.compactMapValues { Put($0) }; px = j["px"].o.mapValues(\.d)
    }
    /** A year of daily moves, two signs a day. */
    static func unpack(_ s: String) -> [Double?] {
        func ix(_ c: UInt8) -> Int? { let v = Int(c); if v < 35 || v == 92 { return nil }; let i = v < 92 ? v - 35 : v - 36; return i < 90 ? i : nil }
        let b = Array(s.utf8); return stride(from: 0, to: b.count - 1, by: 2).map { i in guard let a = ix(b[i]), let c = ix(b[i + 1]) else { return nil }; return Double(a * 90 + c - 4050) / 1e4 }
    }
}
nonisolated struct Picked: Sendable, Equatable { let t: String, n: String, S: Double, r: [Double?], put: Put?, none: Bool, sh: Double, pu: Double }
nonisolated struct PlanSum: Sendable { let rb: Double, cost: Double, puts: Double, most: Double, worst: Double, more: Double }
nonisolated struct PlanCard: Sendable { let t: String, sum: PlanSum, join: (n: String?, names: [String], w: Double, top: [String])? }
nonisolated struct PlanBook: Sendable { let now: Double, worst0: Double, asked: Double, cards: [PlanCard], all: PlanSum? }
extension Calc {
    /** The link two companies' daily moves have, recent days counting more, as Sundial reads it. */
    static func link(_ a: [Double?], _ b: [Double?], _ half: Double) -> Double? {
        let n = a.count; var W = 0.0, mx = 0.0, my = 0.0, k = 0; func w(_ i: Int) -> Double { pow(0.5, Double(n - 1 - i) / half) }
        for i in 0..<n { guard let x = a[i], i < b.count, let y = b[i] else { continue }; let v = w(i); W += v; mx += v * x; my += v * y; k += 1 }
        guard k >= 60 else { return nil }; mx /= W; my /= W; var xy = 0.0, xx = 0.0, yy = 0.0
        for i in 0..<n { guard let x = a[i], i < b.count, let y = b[i] else { continue }; let v = w(i); xy += v * (x - mx) * (y - my); xx += v * (x - mx) * (x - mx); yy += v * (y - my) * (y - my) }
        return xx > 0 && yy > 0 ? xy / (xx * yy).squareRoot() : nil
    }
    static func realBets(_ ws: [(String, Double)], _ link: (String, String) -> Double) -> Double {
        let T = ws.filter { $0.1 > 0 }, W = T.reduce(0) { $0 + $1.1 }; guard W > 0 else { return 0 }
        var q = 0.0; for (i, a) in T.enumerated() { for (j, b) in T.enumerated() { q += (a.1 / W) * (b.1 / W) * (i == j ? 1 : link(a.0, b.0)) } }
        return q > 0 ? 1 / q : 0
    }
    /** The hedge's own rule: the smallest QQQ short, in hundreds, that keeps every replayed day inside $22.5K, or the one with the mildest worst day. */
    static func sizeOf(_ P: [Double], _ q: [Double?], _ Q: Double) -> Double {
        var best = 0.0, top = -Double.infinity
        for h in stride(from: 0.0, through: 5000, by: 100) { var w = Double.infinity; for i in P.indices { w = min(w, P[i] - h * Q * ((i < q.count ? q[i] : nil) ?? 0)) }; if w >= -22500 { return h }; if w > top { top = w; best = h } }
        return best
    }
    /** What a book's days ask of the hedge: its size, or once it is on the change to what he holds. */
    static func needOf(_ h: Hedge, _ P: [Double], _ q: [Double?], _ Q: Double) -> Double {
        if h.state != .run || h.short == 0 { return sizeOf(P, q, Q) }
        func m(_ i: Int) -> Double { (i < q.count ? q[i] : nil) ?? 0 }
        let D = P.indices.map { i in P[i] - h.short * h.S * m(i) + h.legs.reduce(0) { $0 + move($1, h.S, h.S * (1 + m(i)), 0) } }
        func at(_ x: Double) -> Double { var w = Double.infinity; for i in D.indices { w = min(w, D[i] - x * h.S * m(i)) }; return w }
        var x = 0.0, top = at(0)
        if top < -25000 { var n = 100.0; while n <= 5000, top < -24000 { for v in n <= h.short ? [n, -n] : [n] { let y = at(v); if y > top, top < -25000 || y >= -24000 { top = y; x = v } }; n += 100 } }
        return x
    }
    private final class Kept { var m: [String: Double] = [:], ser: [String: [Double?]] = [:] }
    static func plan(_ p: ForecastModel, _ rows: [Picked]) -> PlanBook? {
        guard let P = p.plan, let h = p.hedge else { return nil }
        let N = P.ts.count, extra = Dictionary(rows.map { ($0.t, $0.r) }, uniquingKeysWith: { a, _ in a }), kept = Kept()
        func ser(_ t: String) -> [Double?]? { if let x = kept.ser[t] { return x }; let x = P.r[t].map { Plan.unpack($0) } ?? extra[t]; if let x { kept.ser[t] = x }; return x }
        func link(_ a: String, _ b: String) -> Double {
            if let i0 = P.at[a], let j0 = P.at[b] { let i = min(i0, j0), j = max(i0, j0), k = i * N - i * (i + 1) / 2 + j - i - 1, v = P.L.indices.contains(k) ? P.L[k] : 9999; return v == 9999 ? P.avg : v / 1000 }
            let k = a < b ? "\(a)|\(b)" : "\(b)|\(a)"; if let v = kept.m[k] { return v }
            var v = P.avg; if let x = ser(a), let y = ser(b), let l = Calc.link(x, y, P.half) { v = l }; kept.m[k] = v; return v
        }
        func r2(_ x: Double) -> Double { Fmt.half(x * 100) / 100 }
        let size0 = needOf(h, P.P, P.q, P.Q)
        func one(_ R: [Picked]) -> PlanSum {
            var ws = P.rb, D = P.P, cost = 0.0, puts = 0.0, most = 0.0
            for r in R {
                if let i = ws.firstIndex(where: { $0.0 == r.t }) { ws[i].1 = max(0, ws[i].1 + r.sh * r.S) } else { ws.append((r.t, max(0, r.sh * r.S))) }
                let pc = r.put.map { r.pu * 100 * $0.mid } ?? 0, cov = r.put != nil ? min(max(0, r.sh), r.pu * 100) : 0, E = r.sh * r.S + (r.put.map { r.pu * 100 * $0.delta * r.S } ?? 0)
                cost += r.sh * r.S + pc; puts += pc; most += r.sh > 0 ? cov * max(0, r.S - (r.put?.K ?? 0)) + pc + (r.sh - cov) * r.S : pc
                for i in D.indices { let k = P.from + i; D[i] += E * ((k < r.r.count ? r.r[k] : nil) ?? 0) }
            }
            return PlanSum(rb: r2(realBets(ws, link)), cost: cost, puts: puts, most: most, worst: D.min() ?? 0, more: needOf(h, D, P.q, P.Q) - size0)
        }
        // the bet it moves with most, when that link is 0.3 or more
        func joins(_ r: Picked) -> (n: String?, names: [String], w: Double, top: [String])? {
            var best: (v: Double, b: Driver, top: [String])?
            for b in p.drivers where b.k == .bet && !b.own { let L = b.tk.filter { $0 != r.t }.map { ($0, link(r.t, $0)) }.enumerated().sorted { $0.element.1 != $1.element.1 ? $0.element.1 > $1.element.1 : $0.offset < $1.offset }.map(\.element); guard !L.isEmpty else { continue }; let v = L.reduce(0) { $0 + $1.1 } / Double(L.count); if v >= 0.3, best == nil || v > best!.v { best = (v, b, L.prefix(2).map(\.0)) } }
            return best.map { ($0.b.n, Array($0.b.tk.prefix(2)), $0.b.w ?? 0, $0.top) }
        }
        return PlanBook(now: r2(realBets(P.rb, link)), worst0: P.P.min() ?? 0, asked: P.asked, cards: rows.map { PlanCard(t: $0.t, sum: one([$0]), join: joins($0)) }, all: rows.isEmpty ? nil : one(rows))
    }
}
