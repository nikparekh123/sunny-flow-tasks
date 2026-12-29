// Steps to cover: where shares are added on the way up when more calls are sold than shares cover. The same rules as the server's
// steps-rules.ts, so a view he changed a second ago is worked out here too. It only shows: nothing here places an order.
import Foundation

nonisolated struct Step: Sendable, Equatable { enum St: String, Sendable { case done, reached, next, waiting }; var p: Double, q: Double, u: Double, st: St, k: Double; /** its number in the race, done ones too, lowest price first */ var n = 0 }
/** The profit from today if every step is added at its price and the stock ends exactly at the furthest strike. A plan, never called expected. */
nonisolated struct Goal: Sendable, Equatable { let p: Double, held: Double, add: Double, left: Double, fee: Double, all: Double }
nonisolated struct SetK: Sendable, Equatable { let k: Double, q: Double, f: Double }
nonisolated struct StepIn: Sendable, Equatable {
    struct Sold: Sendable, Equatable { let k: Double, c: Double, f: Double, d: Double }
    struct Added: Sendable, Equatable { let p: Double, q: Double, k: Double, of: Double? }
    var sh: Double, cb: Double, sold: [Sold], close: Double, px: Double, view: Int?, own: Double, base: [String: Double], added: [Added], put: Double, rate: Double, left: Double
    init(_ j: J) {
        sh = j["sh"].d; cb = j["cb"].d; sold = j["sold"].a.map { Sold(k: $0[0].d, c: $0[1].d, f: $0[2].d, d: $0[3].d) }; close = j["close"].d; px = j["px"].d; view = j["view"].n.map { whole($0) }; own = j["own"].d
        base = j["base"].o.mapValues(\.d); added = j["added"].a.map { Added(p: $0["p"].d, q: $0["q"].d, k: $0["k"].d, of: $0["of"].n) }; put = j["put"].d; rate = j["rate"].d; left = j["left"].d   // what the calls he sold are worth now
    }
}
nonisolated struct StepOut: Sendable, Equatable {
    var state: String, awake: Bool, say: String, tone: String, cs: Double, miss: Double, sets: [SetK], steps: [Step], done: [Step], out: Double, cost: Double, away: Double?, warm: Bool, goal: Goal?
}
/** One account's row for a company, as the server sent it. */
nonisolated struct StepRow: Sendable, Equatable {
    let b: String, i: StepIn, o: StepOut, /** the usual move in a year from the option prices, in percent */ iv: Double, /** the close before the last one, only while the last close is today's */ was: Double?
    init(_ j: J) {
        func st(_ k: String) -> [Step] { j[k].a.map { Step(p: $0["p"].d, q: $0["q"].d, u: $0["u"].d, st: .init(rawValue: $0["st"].s) ?? .waiting, k: $0["k"].d, n: $0["n"].i) } }
        b = j["b"].s; i = StepIn(j["in"]); iv = j["iv"].d; was = j["was"].n; let g = j["goal"]
        o = StepOut(state: j["state"].s, awake: j["awake"].yes, say: j["say"].s, tone: j["tone"].s, cs: j["cs"].d, miss: j["miss"].d, sets: j["sets"].a.map { SetK(k: $0["k"].d, q: $0["q"].d, f: $0["f"].d) }, steps: st("steps"), done: st("done"), out: j["out"].d, cost: j["cost"].d, away: j["away"].n, warm: j["warm"].yes, goal: g.some ? Goal(p: g["p"].d, held: g["held"].d, add: g["add"].d, left: g["left"].d, fee: g["fee"].d, all: g["all"].d) : nil)
    }
}
nonisolated enum StepsRules {
    /** The five marks on the way to the strike. His view says at which one a company starts (Nik, 29 December 2026). */
    static let marks: [Double] = [20, 40, 60, 80, 90]
    static let far: [Int: [Double]] = [2: marks, 1: Array(marks.dropFirst()), 0: Array(marks.dropFirst(2)), -1: Array(marks.dropFirst(3)), -2: Array(marks.dropFirst(4))]
    static let limit = 0.2, drop = 0.15
    static func whole(_ p: Double) -> Double { p >= 100 ? p.rounded() : (p * 10).rounded() / 10 }
    static func dollars(_ p: Double) -> String { "$" + (p >= 100 || p.truncatingRemainder(dividingBy: 1) == 0 ? Fmt.com(p) : Fmt.fix(p, 2)) }
    /** A strike as the server writes it in `base`: 650, 32.5. */
    static func key(_ k: Double) -> String { k.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(k)) : "\(k)" }
    private static func split(_ n: Double, _ k: Int) -> [Double] { let b = (n / Double(k)).rounded(.down), r = n - b * Double(k); return (0..<k).map { b + (Double($0) < r ? 1 : 0) } }

    static func sets(_ i: StepIn) -> [SetK] {
        var left = i.sh - i.added.reduce(0) { $0 + $1.q } + 100 * i.cb, S: [(k: Double, q: Double, f: Double, d: Double)] = []
        for s in i.sold.sorted(by: { $0.k < $1.k }) {
            let n = s.c * 100, u = min(max(0, left), n); left -= u; if n <= u { continue }
            if let l = S.last, s.k <= l.k * 1.1 + 1e-9 { S[S.count - 1].q += n - u; if s.d > l.d { S[S.count - 1].d = s.d; S[S.count - 1].f = s.f } } else { S.append((s.k, n - u, s.f, s.d)) }
        }
        for j in S.indices { let hi = j + 1 < S.count ? S[j + 1].k : .infinity; for x in i.added where (x.k >= S[j].k && x.k < hi) || (j == 0 && x.k < S[j].k) { S[j].q -= x.q }; S[j].q = max(0, S[j].q) }
        return S.filter { $0.q > 0 }.map { SetK(k: $0.k, q: $0.q, f: $0.f) }
    }
    /** Every share worth the furthest strike, less what each sold call costs there, less what the shares are worth now and what the added
        ones cost. Then what is left to earn on the calls, the puts and a year of interest. Nothing once the price is past the furthest strike. */
    private static func goal(_ i: StepIn, _ L: [Step]) -> Goal? {
        guard let G = i.sold.map(\.k).max(), G > i.px else { return nil }
        let add = L.reduce(0) { $0 + $1.p * $1.q }, q = L.reduce(0) { $0 + $1.q }, own = i.sold.reduce(0) { $0 + $1.c * 100 * (G - $1.k) }, all = (i.sh + q) * G - own - i.px * i.sh - add
        var tk = i.sh, held = 0.0; for c in i.sold.sorted(by: { $0.k < $1.k }) { let n = min(tk, c.c * 100); tk -= n; held += n * (c.k - i.px) }; held += tk * (G - i.px)
        let fee = -add * (i.put + i.rate); return Goal(p: G, held: held, add: all - held, left: i.left, fee: fee, all: all + i.left + fee)
    }
    static func plan(_ i: StepIn) -> StepOut {
        let A = i.added, S = sets(i), cs = i.sold.reduce(0) { $0 + $1.c }, miss = S.reduce(0) { $0 + $1.q }, part = drop + i.put + i.rate
        func risk(_ p: Double, _ q: Double) -> Double { p * q * part }
        var L: [(Step, Bool)] = []
        if let v = i.view { for s in S {
            let base = i.base[key(s.k)] ?? -1, mine = A.filter { $0.k == s.k }, full = mine.filter { $0.of == nil }.map(\.p), half = mine.first { $0.of != nil }
            var P = (far[v] ?? []).map { whole(s.f + (s.k - s.f) * $0 / 100) }.filter { $0 > base && !full.contains($0) }
            if P.isEmpty { P = [whole(s.f + (s.k - s.f) * 0.9)] }
            // a step that is partly filled asks only for the rest, the others share what is left
            let j = half.flatMap { h in P.firstIndex(of: h.p) }, rest = j == nil ? 0 : min(s.q, max(0, half!.of! - half!.q)), others = P.count - (j == nil ? 0 : 1), Q = split(s.q - (others > 0 ? rest : s.q), max(1, others)); var o = 0
            for (x, p) in P.enumerated() { if x == j { L.append((Step(p: p, q: others > 0 ? rest : s.q, u: 0, st: .waiting, k: s.k), true)) } else { L.append((Step(p: p, q: Q[o], u: 0, st: .waiting, k: s.k), false)); o += 1 } }
        } }
        L = L.enumerated().sorted { $0.element.0.p == $1.element.0.p ? $0.offset < $1.offset : $0.element.0.p < $1.element.0.p }.map(\.element)
        // the limit counts every step, the done ones too. Over it, every step that is left gets smaller by the same part
        let dr = A.reduce(0) { $0 + risk($1.p, $1.q) }, all = L.reduce(0) { $0 + risk($1.0.p, $1.0.q) }, lim = i.own * limit, over = miss > 0 && !L.isEmpty && dr + all > lim
        if over { let kept = L.filter(\.1).reduce(0) { $0 + risk($1.0.p, $1.0.q) }, f = kept < all ? min(1, max(0, lim - dr - kept) / (all - kept)) : 1; for x in L.indices where !L[x].1 { L[x].0.q = (L[x].0.q * f).rounded(.down) } }
        var T = L.map(\.0), D = A.map { Step(p: $0.p, q: $0.q, u: 0, st: .done, k: $0.k) }
        // one put for every full 100 shares, counted as the shares add up from step to step
        func count(_ S: inout [Step], _ from: Double) { var h = from; for x in S.indices { S[x].u = ((h + S[x].q) / 100).rounded(.down) - (h / 100).rounded(.down); h += S[x].q } }
        count(&T, i.sh); count(&D, i.sh - A.reduce(0) { $0 + $1.q })
        var next: Step?; for x in T.indices { if i.close > T[x].p { T[x].st = .reached } else if next == nil { T[x].st = .next; next = T[x] } }
        let R = T.filter { $0.st == .reached }, out = over ? miss - T.reduce(0) { $0 + $1.q } : 0, start = whole(S.map(\.f).min() ?? 0), last = R.last
        var r = StepOut(state: "steps", awake: !R.isEmpty, say: "", tone: "", cs: cs, miss: miss, sets: S, steps: T, done: D, out: out, cost: (D + T).reduce(0) { $0 + $1.p * $1.q }.rounded(), away: next.map { ($0.p / i.px - 1) * 100 }, warm: false, goal: cs != 0 && miss != 0 && !T.isEmpty ? goal(i, T) : nil)
        for (n, x) in ((D.indices.map { (true, $0, D[$0].p) }) + (T.indices.map { (false, $0, T[$0].p) })).enumerated().sorted(by: { $0.element.2 == $1.element.2 ? $0.offset < $1.offset : $0.element.2 < $1.element.2 }).map(\.element).enumerated() { if x.0 { r.done[x.1].n = n + 1 } else { r.steps[x.1].n = n + 1 } }
        if cs == 0 { r.state = "none"; r.say = "No calls sold"; r.awake = false } else if miss == 0 { r.state = "covered"; r.say = "All calls covered, nothing to add"; r.awake = false } else if i.view == nil { r.state = "noview"; r.say = "Set your view to see the steps"; r.awake = false }
        else if i.close > S[0].k { r.state = "past"; r.awake = true; r.tone = "r"; r.say = "Closed above the \(dollars(S[0].k)) strike, \(Fmt.com(miss)) shares still missing" }
        else if let l = last, i.px < l.p { r.tone = "y"; r.say = "Closed above \(dollars(l.p)). If it closes below today, it goes back to waiting" + (over ? ". Over the limit, so \(Fmt.com(out)) shares are left out" : "") }
        else if over { r.tone = "y"; r.say = "Over the limit. Every step is smaller, \(Fmt.com(out)) shares are left out" }
        else if R.isEmpty, whole(i.px) < start { r.say = "Below \(dollars(start)), where the line starts" }
        r.warm = !r.awake && r.state == "steps" && (r.away ?? 0) > 0 && r.away! <= 2
        return r
    }
}
/** The steps of one company in one account, as they stand with his view of this moment. */
nonisolated struct S1: Sendable, Equatable, Identifiable {
    let t: String, nm: String, who: String, b: String, view: Int?, i: StepIn, o: StepOut, iv: Double; var was: Double? = nil
    var id: String { t + b }
    /** A price the stock closed above. On the day itself it says so, from the next day on it says where the stock is (Nik, 28 December 2026). */
    func over(_ p: Double) -> String { i.close <= p ? "" : was.map { $0 <= p } ?? false ? "closed above it today" : i.px > p ? "above it now" : "" }
    static func cap(_ s: String) -> String { s.prefix(1).uppercased() + s.dropFirst() }
    var next: Step? { o.steps.first { $0.st == .next } }
    var hit: [Step] { o.steps.filter { $0.st == .reached } }
    static func of(_ rows: [StepRow]?, _ t: String, _ nm: String, _ m: Mine, px: Double? = nil) -> [S1] {
        let L = rows ?? []
        return L.map { r in
            var o = r.o, i = r.i
            if m.v != r.i.view { i.view = m.v; i.base = Dictionary(r.o.sets.map { (StepsRules.key($0.k), r.i.close) }, uniquingKeysWith: { a, _ in a }); o = StepsRules.plan(i) }
            if let p = px, p > 0, p != i.px { i.px = p; o = StepsRules.plan(i) }   // the price of this second: how far the next step is, and the profit at the goal. Only a close reaches a step
            return S1(t: t, nm: nm, who: L.count > 1 ? (r.b == "S" ? "Sunny" : "Nicolay") : "", b: r.b, view: m.v, i: i, o: o, iv: r.iv, was: r.was)
        }
    }
}
