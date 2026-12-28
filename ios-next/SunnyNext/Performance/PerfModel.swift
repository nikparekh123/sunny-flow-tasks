// The sums behind Performance, the same as on the web. Everything is dollars made since a day he picks: each line starts at
// zero, Both is Realized plus Unrealized on every day, and the parts, the bets, the sectors or the companies always add up to
// the whole. No drawing and no screen here, so it can be tested on its own. His own amounts stand in { }, so they can be hidden.
import Foundation

/** The days the broker has reported (`perfdays`). Amounts in ten cents. */
nonisolated struct PerfDays: PageModel {
    struct Co: Sendable { let m: [[Double]], r: [[Double]], f: [Double], v: Double, ps: Bool }
    let ok: Bool, D: [String], co: [String: Co], he: [[Double]], own: [Double], mv: [Double], inc: [Double], px: [String: [Double?]], books: Int
    init(_ j: J) {
        ok = j["v"].i == 2; D = j["D"].strs; own = j["own"].nums; mv = j["mv"].nums; inc = j["inc"].nums; books = j["books"].i
        co = j["co"].o.mapValues { c in Co(m: c["m"].a.map(\.nums), r: c["r"].a.map(\.nums), f: c["f"].nums, v: c["v"].d, ps: c["ps"].yes) }
        he = j["he"].a.map(\.nums); px = j["px"].o.mapValues { $0.a.map(\.n) }
    }
}
/** What moves through the day (`perf`). */
nonisolated struct PerfNow: PageModel {
    struct Today: Sendable { let c: [String: [Double]], he: [Double], own: Double?, px: [String: Double], ps: [String] }
    struct Co: Sendable { let t: String, n: String, sec: String, held: Bool }
    let ok: Bool, day: String, live: Bool, today: Today?, co: [Co], bets: [(String, [String])]
    init(_ j: J) {
        ok = j["v"].i == 2; day = j["day"].s; live = j["live"].yes; let t = j["today"]
        today = t.some ? Today(c: t["c"].o.mapValues(\.nums), he: t["he"].nums, own: t["own"].n, px: t["px"].o.compactMapValues(\.n), ps: t["ps"].strs) : nil
        co = j["co"].a.map { Co(t: $0[0].s, n: $0[1].s, sec: $0[2].s, held: $0[3].yes) }; bets = j["bets"].a.map { ($0[0].s, $0[1].strs) }
    }
}

/** What he picked. `st` is the part the bar at the bottom shows: nil is the whole strategy. */
nonisolated struct PerfPick: Equatable, Sendable {
    enum RU: String, CaseIterable, Sendable { case b, r, u }
    enum Bar: String, CaseIterable, Sendable { case week, month, year }
    var st: [Int]? = nil, of = "book", since = "start", vs: [String] = [], ru = RU.b, one = false, bar: Bar? = .month
}
/** One line of the chart. `v` has one number for the chosen day (always 0) and one for the end of every day since. */
nonisolated struct PerfLine: Sendable {
    var id: String, n: String, v: [Double], c: UInt32, w = 1.75, a = 0.9, lab = true, z = 1, dot = false, tail = false, pop = false, big = false, fill = false, glow = false
}
nonisolated struct PerfStick: Sendable, Equatable { var a: Double, b: Double, v: Double, l: String }

nonisolated enum PerfNames {
    static let ink: UInt32 = 0xE4E5E8, gray: UInt32 = 0x8B8E95, white: UInt32 = 0xF2F3F5
    static let parts: [UInt32] = [0x4C8DF6, 0x1FA39A, 0xC98500, 0xC94FB0, 0x9FA3AB], set: [UInt32] = [0x4C8DF6, 0xC98500, 0xC94FB0, 0x1FA39A, 0x8E7BEF, 0x7FA7B8]
    static let part = ["Shares", "Calls bought", "Calls sold", "Puts bought", "Hedge"]
    static let fund = ["QQQ": "QQQ", "SPY": "SPY", "IWM": "IWM", "XLK": "XLK, technology", "XLF": "XLF, financials", "XLV": "XLV, health", "XLY": "XLY, consumer", "XLI": "XLI, industrials", "XLC": "XLC, media", "XLE": "XLE, energy", "TLT": "TLT, bonds", "SMH": "SMH, chips", "IGV": "IGV, software", "XRT": "XRT, retail", "KWEB": "KWEB, China"]
    static func mo(_ d: String) -> Int { Int(d.dropFirst(5).prefix(2)) ?? 1 }
    static func dd(_ d: String) -> Int { Int(d.dropFirst(8).prefix(2)) ?? 1 }
    static func yr(_ d: String) -> String { String(d.prefix(4)) }
    static func month(_ d: String) -> String { Days.mlong[mo(d) - 1] }
    static func m3(_ d: String) -> String { Days.months[mo(d) - 1] }
    static func md(_ d: String) -> String { "\(m3(d)) \(dd(d))" }
    static func list(_ a: [String]) -> String { a.count < 2 ? a.joined() : a.dropLast().joined(separator: ", ") + " and " + a[a.count - 1] }
}

/** Both packages as one row of days. */
nonisolated struct PerfBook: Sendable {
    private(set) var D: [String], n: Int, T: [String], nm: [String: String], sec: [String: String], held: Set<String>, bets: [(String, [String])]
    private(set) var m: [String: [[Double]]], r: [String: [[Double]]], ps: Set<String>, he: [[Double]], f: [String: [(Int, Double, Double)]], v0: [String: Double], own: [Double], mv: [(Int, Double)], inc: [Double], px: [String: [Double?]], books: Int, live: Bool
    init(_ d: PerfDays, _ w: PerfNow) {
        let t = w.day > (d.D.last ?? "") ? w.today : nil
        D = t != nil ? d.D + [w.day] : d.D; let n = D.count, k = n - 1, z = [Double](repeating: 0, count: n); self.n = n
        func line(_ a: [Double]) -> [Double] { var o = z; guard let s = a.first else { return o }; for i in 1..<max(1, a.count) where Int(s) + i - 1 < n { o[Int(s) + i - 1] = a[i] / 10 }; return o }
        func steps(_ a: [Double]) -> [Double] { var o = z; for i in stride(from: 0, to: a.count - 1, by: 2) where Int(a[i]) < n { o[Int(a[i])] = a[i + 1] / 10 }; return o }
        m = [:]; r = [:]; f = [:]; v0 = [:]; ps = Set(t?.ps ?? [])
        for (s, c) in d.co {
            m[s] = c.m.map(line); r[s] = c.r.map(steps); v0[s] = c.v; if c.ps { ps.insert(s) }
            f[s] = stride(from: 0, to: c.f.count - 2, by: 3).map { (Int(c.f[$0]), c.f[$0 + 1], c.f[$0 + 2]) }
        }
        he = [line(d.he.first ?? []), steps(d.he.count > 1 ? d.he[1] : [])]; own = d.own; px = d.px
        if let t {
            for (s, x) in t.c where x.count > 9 {
                if m[s] == nil { m[s] = [z, z, z, z]; r[s] = [z, z, z, z]; v0[s] = 0; f[s] = [] }
                for i in 0..<4 { m[s]![i][k] = x[i] / 10; r[s]![i][k] = x[4 + i] / 10 }
                if x[8] != 0 || x[9] != 0 { f[s]!.append((k, x[8], x[9])) }
            }
            if t.he.count > 1 { he[0][k] = t.he[0] / 10; he[1][k] = t.he[1] / 10 }
            own.append(t.own ?? own.last ?? 0); for s in px.keys { px[s]!.append(t.px[s]) }
        }
        mv = stride(from: 0, to: d.mv.count - 1, by: 2).map { (min(Int(d.mv[$0]), k), d.mv[$0 + 1]) }
        let known = m, a = w.co.map(\.t).filter { known[$0] != nil }, have = Set(a); T = a + known.keys.filter { !have.contains($0) }.sorted()
        nm = Dictionary(w.co.map { ($0.t, $0.n) }, uniquingKeysWith: { x, _ in x }); sec = Dictionary(w.co.map { ($0.t, $0.sec) }, uniquingKeysWith: { x, _ in x })
        held = Set(w.co.filter(\.held).map(\.t)); bets = w.bets; inc = d.inc; books = d.books; live = w.live
    }
    /** The first day counted. A month or a date before the book began is the start; one after the last day falls back to it too. */
    func from(_ since: String) -> Int { since == "start" ? 0 : D.firstIndex { $0 >= since } ?? 0 }
    /** The months he can start from: every month with a trading day, the one the book began in left out when that is the start. */
    var months: [String] { var o: [String] = []; for d in D { let q = String(d.prefix(7)); if o.last != q { o.append(q) } }; return o.filter { from($0) > 0 } }

    /** What the same money made in a fund, day by day: in at the close before the chosen day, more of it when he put more in, less when he took some out. */
    func same(_ fund: String, _ i0: Int, _ T: [String]?) -> [Double]? {
        guard let P0 = px[fund] else { return nil }
        var P: [Double] = [], was: Double?; for i in i0...n { was = (i < P0.count ? P0[i] : nil) ?? was; guard let w = was else { return nil }; P.append(w) }
        let m = n - i0; var o = [Double](repeating: 0, count: m + 1)
        func run(_ start: Double, _ buy: [Int: Double], _ out: [Int: Double]) {
            var u = start / P[0], made = 0.0
            if m > 0 { for j in 1...m { made += u * (P[j] - P[j - 1]); o[j] += made; let i = i0 + j - 1; u = max(0, (u + (buy[i] ?? 0) / P[j]) * (1 - (out[i] ?? 0))) } }
        }
        guard let T else { run(i0 < own.count ? own[i0] : 0, Dictionary(mv.filter { $0.0 >= i0 }, uniquingKeysWith: { _, y in y }), [:]); return o }
        for t in T {
            // the value of what he holds in it, from its first day: what it made, plus what went in, less what came out
            let M = self.m[t]!, F = Dictionary(f[t]!.map { ($0.0, ($0.1, $0.2)) }, uniquingKeysWith: { _, y in y }); var cut: [Int: Double] = [:], v = v0[t] ?? 0, start = v
            for i in 0..<n { if i == i0 { start = v }; let (x, y) = F[i] ?? (0, 0), pre = v + M[0][i] + M[1][i] + M[3][i] + x; if y > 0 { cut[i] = pre > 0 ? min(1, y / pre) : 1 }; v = max(0, pre - y) }
            run(max(0, start), F.mapValues(\.0), cut)
        }
        return o
    }
}

nonisolated struct PerfView: Sendable {
    struct Words: Sendable, Equatable { var of = "The whole book", since = "the start", vs = "nothing" }
    var of = "book", has: [Int] = [], sel: [Int] = [], whole = true, top = false, bets = false, secs = false, stocks: [String] = [], i0 = 0
    var L: [PerfLine] = [], say = "", both = [0.0, 0, 0], sticks: [PerfStick] = [], X: [(Double, String)] = [], D: [String] = [], every = false, lit: Set<String> = [], note = "", days = 0, words = Words(), paint: [String: UInt32] = [:]

    private typealias RU = PerfPick.RU
    private static func end(_ v: [Double]) -> Double { v.last ?? 0 }
    private static let NIL = 0.5   // under half a dollar is nothing
    private static func cash(_ v: Double) -> String { "{" + Fmt.short(abs(v)) + "}" }
    private static func did(_ n: String, _ v: Double) -> String { abs(v) < NIL ? "\(n) made nothing" : "\(n) \(v < 0 ? "lost" : "made") \(cash(v))" }

    init() {}
    /** `who` is the person's name, or nil when it is both, or the only account this sign-in has: then he is spoken to as you. */
    init(_ b: PerfBook, _ p: PerfPick, who PS: String?, was: [String: UInt32]) {
        typealias N = PerfNames; let NIL = Self.NIL, end = Self.end, cash = Self.cash, did = Self.did, list = N.list
        let i0 = b.from(p.since), m = b.n - i0, YR = PS.map { "\($0)\u{2019}s " } ?? "Your "
        func nm(_ t: String) -> String { b.nm[t] ?? t }
        func add(_ A: [[Double]]) -> [Double] { var o = [Double](repeating: 0, count: m + 1); for a in A { for i in 0...m { o[i] += a[i] } }; return o }
        func cell(_ made: [Double], _ real: [Double], _ ru: RU) -> [Double] { var o = [Double](repeating: 0, count: m + 1), c = 0.0; for i in 0..<m { let j = i0 + i; c += ru == .r ? real[j] : ru == .b ? made[j] : made[j] - real[j]; o[i + 1] = c }; return o }

        // ---- what there is to choose from
        let T0 = b.T.filter { b.m[$0]!.contains { $0[i0...].contains { abs($0) > 0.05 } } }, held = b.T.filter { b.held.contains($0) }
        let BT = b.bets.map { (id: "b:\($0.1.first ?? "")", n: $0.0, t: $0.1.filter { b.m[$0] != nil }) }.filter { $0.t.count > 1 }
        var S0: [(String, [String])] = []; for t in T0 { let s = b.sec[t] ?? "Other"; if let i = S0.firstIndex(where: { $0.0 == s }) { S0[i].1.append(t) } else { S0.append((s, [t])) } }
        var of = p.of; if (of.hasPrefix("k:") && b.m[String(of.dropFirst(2))] == nil) || (of == "bets" && BT.count < 2) || (of == "secs" && S0.count < 2) || (of == "top" && held.count < 6) { of = "book" }
        let co = of.hasPrefix("k:") ? String(of.dropFirst(2)) : nil, T = co.map { [$0] } ?? (of == "top" ? Array(held.prefix(5)) : T0), wide = co == nil && of != "top"
        let puts = T.contains { b.ps.contains($0) }, sold = puts ? "Calls and puts sold" : "Calls sold"
        func part(_ i: Int) -> String { i == 2 ? sold : N.part[i] }

        // ---- the parts he has here, and the one the bar at the bottom asks for
        func raw(_ i: Int, _ ru: RU) -> [Double] { i == 4 ? cell(b.he[0], b.he[1], ru) : add(T.map { cell(b.m[$0]![i], b.r[$0]![i], ru) }) }
        let has = (0..<5).filter { i in (i < 4 || wide) && (raw(i, .b).contains { abs($0) > NIL } || raw(i, .r).contains { abs($0) > NIL }) }, tick = (p.st ?? has).filter { has.contains($0) }
        // a part he never had here is one flat line that says so, never the whole book under the wrong name
        let sel = !tick.isEmpty ? tick : p.st.map { Array($0.prefix(1)) } ?? has, whole = !tick.isEmpty && sel.count == has.count || p.st == nil
        func coLine(_ t: String, _ ru: RU) -> [Double] { add(sel.filter { $0 < 4 }.map { cell(b.m[t]![$0], b.r[t]![$0], ru) }) }
        func sumOf(_ A: [String], _ ru: RU) -> [Double] { add(A.map { coLine($0, ru) }) }
        func hedge(_ ru: RU) -> [Double] { sel.contains(4) ? raw(4, ru) : add([]) }
        func all(_ ru: RU) -> [Double] { add([sumOf(T, ru), hedge(ru)]) }
        let ru = p.ru, tot = all(ru), e = end(tot); both = RU.allCases.map { $0 == ru ? e : end(all($0)) }

        // ---- the words of the sentence
        let last = b.D.last ?? "", Y = N.yr(last), d0 = i0 < b.n ? b.D[i0] : "", ps = p.since, when = i0 == 0 ? "the start" : ps.count == 7 ? "\(N.month(ps + "-01"))\(N.yr(ps) == Y ? "" : " \(N.yr(ps))")" : "\(N.month(ps)) \(N.dd(ps))\(N.yr(ps) == Y ? "" : ", \(N.yr(ps))")", since = "since \(when)"
        let prt = list(sel.map { part($0).lowercased() }), who = whole ? (co.map(nm) ?? (of == "top" ? "\(YR)top five" : PS ?? "You")) : co.map { "\(nm($0)) \(prt)" } ?? "\(YR)\(prt)"
        let ofN = co.map(nm) ?? ["book": PS ?? "The whole book", "bets": (PS != nil ? YR : "The ") + "bets", "secs": (PS != nil ? YR : "The ") + "sectors", "top": (PS != nil ? YR : "The ") + "top five", "cos": PS != nil ? "\(YR)stocks" : "Every stock"][of] ?? ""
        let funds = p.vs.filter { N.fund[$0] != nil }; words = Words(of: ofN, since: when, vs: funds.isEmpty ? "nothing" : list(funds))

        // ---- the lines
        let vs = funds.compactMap { k in b.same(k, i0, wide ? nil : T).map { (k: k, v: $0) } }
        struct Q { var id: String, n: String, v: [Double], c: UInt32 = 0, r = false }
        var S: [Q] = [], every = false, paint = was
        func colour(_ ids: [String]) -> [String: UInt32] { var got: [String: UInt32] = [:], free = N.set; for q in ids { if let c = paint[q], let i = free.firstIndex(of: c) { got[q] = c; free.remove(at: i) } }; for q in ids where got[q] == nil { got[q] = free.isEmpty ? N.gray : free.removeFirst() }; for (q, c) in got { paint[q] = c }; return got }
        if of == "book" || co != nil { S = sel.map { Q(id: "p\($0)", n: part($0), v: raw($0, ru), c: N.parts[$0]) } } else if of == "bets" {
            let inB = Set(BT.flatMap(\.t)); var rest = T.filter { !inB.contains($0) }, G = BT.map { Q(id: $0.id, n: $0.n, v: sumOf($0.t, ru)) }
            // six colors: with more bets than fit, the smallest movers go with the companies on their own
            if G.count > 5 { G.sort { abs(end($0.v)) > abs(end($1.v)) }; for g in G[5...] { rest += BT.first { $0.id == g.id }!.t }; G = Array(G.prefix(5)) }
            if !rest.isEmpty { G.append(Q(id: "own", n: BT.count > 5 ? "All the rest" : "On their own", v: sumOf(rest, ru))) }
            let C = colour(G.map(\.id)); S = G.map { var g = $0; g.c = C[g.id]!; return g }; if sel.contains(4) { S.append(Q(id: "p4", n: "Hedge", v: hedge(ru), c: N.parts[4], r: true)) }
        } else if of == "secs" {
            let A = S0.map { Q(id: "s:\($0.0)", n: $0.0, v: sumOf($0.1, ru)) }.sorted { abs(end($0.v)) > abs(end($1.v)) }, C = colour(A.prefix(5).map(\.id))
            S = A.prefix(5).map { var g = $0; g.c = C[g.id]!; return g }; let rv = add(A.dropFirst(5).map(\.v) + (sel.contains(4) ? [hedge(ru)] : [])); if rv.contains(where: { abs($0) > NIL }) { S.append(Q(id: "rest", n: A.count > 5 ? "All the rest" : "Hedge", v: rv, c: N.gray, r: true)) }
        } else if of == "top" { let C = colour(T); S = T.map { Q(id: $0, n: nm($0), v: coLine($0, ru), c: C[$0]!) } } else { every = true }
        let R = (every ? T.map { Q(id: $0, n: nm($0), v: coLine($0, ru)) } : S.filter { !$0.r }).sorted { end($0.v) > end($1.v) }, U = Array(R.filter { end($0.v) > NIL }.prefix(2)), Dn = R.last { end($0.v) < -NIL }
        let fold = p.one; var LL: [PerfLine] = []
        if !fold, every { lit = Set(U.map(\.id) + (Dn.map { [$0.id] } ?? [])); LL = R.map { PerfLine(id: $0.id, n: $0.n, v: $0.v, c: N.ink) } } else if !fold, S.count > 1 { LL = S.map { PerfLine(id: $0.id, n: $0.n, v: $0.v, c: $0.c, a: $0.r ? 0.6 : 0.9) } }
        for q in vs { LL.append(PerfLine(id: "v\(q.k)", n: "In \(q.k)", v: q.v, c: N.ink, a: 0.7, z: 0, dot: true)) }
        let lone = S.count == 1 && !every && !fold ? S[0] : nil
        LL.append(PerfLine(id: "all", n: lone?.n ?? (of == "top" ? "Together" : co.map(nm) ?? (whole ? "Everything" : "Together")), v: tot, c: lone?.c ?? (fold ? N.white : N.ink), w: 2.25, a: 1, z: 3, pop: true, big: true, fill: !every || fold, glow: fold))

        // ---- the little sticks: each covers its trading days, and together they are the main line's number
        func cut(_ key: (String) -> String, _ l: (String) -> String) -> [PerfStick] { var o: [PerfStick] = [], k = "", a = 0; for i in 0..<m { let d = b.D[i0 + i], q = key(d); if q != k { k = q; a = i; o.append(PerfStick(a: Double(i) / Double(m), b: 0, v: 0, l: l(d))) }; o[o.count - 1].b = Double(i + 1) / Double(m); o[o.count - 1].v = tot[i + 1] - tot[a] }; return o }
        func monday(_ d: String) -> String { guard let x = Days.D(iso: d) else { return d }; return x.plus(-((x.w + 6) % 7)).iso }
        let ms = cut({ String($0.prefix(7)) }, { "\(N.m3($0)) \(N.yr($0))" }); sticks = p.bar == .month ? ms : p.bar == .week ? cut(monday, { "Week of \(N.md(monday($0)))" }) : p.bar == .year ? cut(N.yr, N.yr) : []

        // ---- the headline: fixed sentences, and only ones that are true
        func pv(_ i: Int) -> Double { sel.contains(i) ? end(raw(i, ru)) : 0 }
        func gu(_ q: Q) -> String { q.n.hasSuffix("bet") ? "The \(q.n)" : q.n == "Hedge" ? "The hedge" : q.n == "On their own" ? "The ones on their own" : q.n }
        let years = m > 0 && N.yr(d0) != Y; var say = ""
        if !vs.isEmpty {
            let x = vs.filter { end($0.v) > e }
            say = "\(did(who, e)). " + (vs.count == 1 ? "\(did("The same money in \(vs[0].k)", end(vs[0].v)))." : "The same money did better in \(x.isEmpty ? "none of them" : x.count == vs.count ? (vs.count == 2 ? "both of them" : "all of them") : list(x.map(\.k))).")
        } else if fold {
            let B = ms.max { $0.v < $1.v }
            if let B, B.v > NIL, ms.count > 1 { say = did(who, e) + ". The best month was \(Days.mlong[(Days.months.firstIndex(of: String(B.l.prefix(3))) ?? 0)])\(years ? " \(B.l.dropFirst(4))" : "")." } else { say = "\(did(who, e)) \(since)." }
        } else if of == "book" || co != nil, whole, S.count > 1 { say = Self.strategy(co.map { "\(nm($0)) " } ?? YR, (0..<5).map(pv), sold, "\(did(who, e)) \(since).") } else if of == "book" || co != nil { say = "\(did(who, e)) \(since)." } else if every {
            let us = U.reduce(0) { $0 + end($1.v) }, dv = Dn.map { end($0.v) } ?? 0, rest = e - us - dv, left = R.count - U.count - (Dn == nil ? 0 : 1) + (sel.contains(4) ? 1 : 0)
            say = (U.isEmpty ? "" : "\(did(list(U.map(\.n)), us)). ") + (Dn.map { "\($0.n) \(us > -dv && !U.isEmpty ? "gave back" : "lost") \(cash(dv)). " } ?? "") + (left > 0 && abs(rest) > NIL ? "All the rest came to \(Fmt.sign(rest.rounded(), false))\(cash(rest))." : "")
        } else {
            // the hedge is one of the lines, so it can be what carried it or what lost the most
            let A = (sel.contains(4) && of == "bets" ? R + [S[S.count - 1]] : R).sorted { end($0.v) > end($1.v) }, a = A.first, z = A.count > 1 ? A.last : nil, up = a.map { end($0.v) > NIL } ?? false, dn = z.map { end($0.v) < -NIL } ?? false
            let best = S.allSatisfy { end($0.v) <= a.map { end($0.v) } ?? 0 }, worst = S.allSatisfy { end($0.v) >= z.map { end($0.v) } ?? 0 }
            say = e > NIL ? (up ? (best ? "\(gu(a!)) carried it. " : "\(did(gu(a!), end(a!.v))). ") : "") + (dn ? (worst ? "\(gu(z!)) held it back." : "\(did(gu(z!), end(z!.v))).") : "") : (dn ? (worst ? "\(gu(z!)) lost the most. " : "\(did(gu(z!), end(z!.v))). ") : "") + (up ? "\(did(gu(a!), end(a!.v)))." : "")
        }
        say = say.trimmingCharacters(in: .whitespaces); if say.isEmpty { say = "\(did(who, e)) \(since)." }

        // ---- dates under the chart and at the pointer
        D = ["Start"] + b.D[i0...].enumerated().map { i, d in i == m - 1 && b.live ? "Now" : years ? "\(N.md(d)), \(N.yr(d))" : N.md(d) }
        var X: [(Double, String)] = []; let K = ms.count
        if K < 3, m < 45 { let q = min(4, m); for i in 0..<q { let j = Int((Double(m * i) / Double(q)).rounded()); X.append((Double(j) / Double(m), N.md(b.D[i0 + j]))) } } else {
            let st = K > 12 ? 4 : K > 9 ? 3 : K > 6 ? 2 : 1; var y0 = ""
            for (i, s) in ms.enumerated() { let d = b.D[i0 + Int((s.a * Double(m)).rounded())]; if i % st != 0 || s.a > 0.95 || (i > 0 && s.a < 0.08) { continue }; X.append((s.a, i == 0 && N.dd(d) > 5 ? N.md(d) : "\(N.m3(d))\(N.yr(d) != y0 ? " \(N.yr(d))" : "")")); y0 = N.yr(d) }
        }

        // ---- interest, dividends and fees are in no line, so one small line says what they were (the whole account only)
        var dv = 0.0, it = 0.0, fe = 0.0; for i in stride(from: 0, to: b.inc.count - 3, by: 4) where Int(b.inc[i]) >= i0 { dv += b.inc[i + 1]; it += b.inc[i + 2]; fe += b.inc[i + 3] }
        let paid = [it <= -1 ? "\(cash(it)) in interest" : "", fe <= -1 ? "\(cash(fe)) in fees" : "", dv <= -1 ? "\(cash(dv)) in dividends" : ""].filter { !$0.isEmpty }, got = [dv >= 1 ? "\(cash(dv)) in dividends" : "", it >= 1 ? "\(cash(it)) in interest" : ""].filter { !$0.isEmpty }
        note = wide && whole && !(paid.isEmpty && got.isEmpty) ? "Apart from this, the account\(b.books > 1 ? "s" : "") \([paid.isEmpty ? "" : "paid \(list(paid))", got.isEmpty ? "" : "got \(list(got))"].filter { !$0.isEmpty }.joined(separator: " and ")) \(since)." : ""
        self.of = of; self.has = has; self.sel = sel; self.whole = whole; top = held.count > 5; bets = BT.count > 1; secs = S0.count > 1; stocks = b.T; self.i0 = i0; L = LL; self.say = say; self.X = X; self.every = every && !fold; days = m; self.paint = paint
    }

    /** The lines as they stand while his finger is on one of them (only with every company on the chart). */
    func lines(_ near: String?) -> [PerfLine] {
        guard every else { return L }
        return L.map { l in
            var q = l; if l.id == "all" { q.a = near != nil ? 0.4 : 1; return q }; if l.dot { return q }
            let h = near == l.id, i = lit.contains(l.id); q.tail = h || (i && near == nil); q.w = h ? 2.25 : i ? 1.75 : 1; q.a = h ? 1 : near != nil ? (i ? 0.4 : 0.2) : i ? 0.85 : 0.26; q.lab = h || (near == nil && i); q.z = h ? 4 : i ? 2 : 1; return q
        }
    }
    /** What the chart says out loud: the day and the main number, then the parts. */
    func told(_ at: Int?) -> String {
        let i = min(at ?? days, days), A = lines(nil).filter(\.lab); guard i < D.count else { return "" }
        return "\(D[i]): " + (A.filter(\.big) + A.filter { !$0.big }).map { "\($0.n) \(Fmt.sign($0.v[i].rounded(), true))\(Self.cash($0.v[i]))" }.joined(separator: ", ")
    }

    /** The whole strategy in two short sentences: the shares, then what matters most of the rest. Each one only when it is true. */
    private static func strategy(_ own: String, _ q: [Double], _ sold: String, _ plain: String) -> String {
        let sh = q[0], cb = q[1], cs = q[2], pb = q[3], he = q[4], big = max(abs(cs), abs(pb)), a = abs(sh) > NIL ? "\(did("\(own)shares", sh)). " : "", both = sold != "Calls sold"; var z = ""
        if abs(cb) > big, abs(cb) >= abs(he), abs(cb) > NIL { z = "\(did("Calls bought", cb))." } else if abs(he) > big, abs(he) > NIL { z = "\(did("The hedge", he))." } else if pb < -NIL {
            let r = cs / -pb; z = r >= 0.1 ? "\(both ? "Calls and puts sold" : "Calls") paid for \(r >= 1 ? "all" : r > 0.85 ? "almost all" : r > 0.6 ? "most" : r > 0.4 ? "half" : "a part") of the puts\(both ? " bought" : "")." : abs(cs) > -pb ? "\(sold) cost \(cash(cs))." : "\(both ? "Puts bought" : "Puts") cost \(cash(pb))."
        } else if abs(cs) > pb, abs(cs) > NIL { z = "\(sold) \(cs > 0 ? "added" : "cost") \(cash(cs))." } else if pb > NIL { z = "\(both ? "Puts bought" : "Puts") made \(cash(pb))." }
        let t = (a + z).trimmingCharacters(in: .whitespaces); return t.isEmpty ? plain : t
    }
}
