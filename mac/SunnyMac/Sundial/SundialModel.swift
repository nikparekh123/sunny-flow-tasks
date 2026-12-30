// Sundial's package as plain values, and what a card says. The words and sums are the web's (src/app/sundial/CardData.ts).
import SwiftUI

nonisolated struct Leg: Sendable, Equatable { let put: Bool, q: Double, K: Double, end: String, iv: Double; var now: Double?; let paid: Double }
nonisolated struct Gain: Sendable, Equatable { let p: Double, d: Double }
nonisolated struct Pos: Sendable, Equatable, Identifiable {
    let t: String, nm: String; var px: Double, mv: Double; let sh: Double, avg: Double?; var up: Double?, upD: Double?; let cs: Double, ph: Double, cb: Double
    let csG: Gain?, phG: Gain?, cbG: Gain?, prot: Double?; var d: Double; let bad: Bool, eD: Int?, iv: Double, ivU: Double?, ivX: Double?, fall: Double?, hb: Double?
    let el: [String]?, rk: Int; var legs: [Leg]; let tg: Double?
    var id: String { t }
    /** The same position at the prices of this second. */
    func live(_ s: Shot?, _ a: Acct) -> Pos {
        guard let s, s.today, let q = s.px[t] else { return self }
        var n = self; n.px = q.px; n.mv = q.mv ?? mv; if let v = avg, sh != 0 { n.up = (q.px / v - 1) * 100; n.upD = (q.px - v) * sh }
        let L = s.of(a).filter { $0.t == t }, P = Dictionary(L.compactMap { l in l.c.flatMap { c in l.price.map { (c, $0) } } }, uniquingKeysWith: { x, _ in x })
        for i in n.legs.indices { let l = n.legs[i]; if let v = P[Contract(t: t, put: l.put, k: l.K, e: l.end)] { n.legs[i].now = v } }
        if !L.isEmpty { n.d = L.reduce(0) { $0 + $1.delta } }
        return n
    }
    /** Every option has a price, so the position can be opened. */
    var opens: Bool { !legs.contains { $0.now == nil } }
    init(_ j: J) {
        func g(_ k: String) -> Gain? { let x = j[k]; return x.some ? Gain(p: x[0].d, d: x[1].d) : nil }
        t = j["t"].s; nm = j["nm"].s; px = j["px"].d; mv = j["mv"].d; sh = j["sh"].d; avg = j["avg"].n; up = j["up"].n; upD = j["upD"].n; cs = j["cs"].d; ph = j["ph"].d; cb = j["cb"].d
        csG = g("csG"); phG = g("phG"); cbG = g("cbG"); prot = j["prot"].n; d = j["d"].d; bad = j["bad"].yes; eD = j["eD"].n.map { Int($0) }; iv = j["iv"].d; ivU = j["ivU"].n; ivX = j["ivX"].n; fall = j["fall"].n; hb = j["hb"].n
        el = j["el"].some ? j["el"].strs : nil; rk = j["rk"].i; tg = j["tg"].n
        legs = j["legs"].a.map { Leg(put: $0[0].yes, q: $0[1].d, K: $0[2].d, end: $0[3].s, iv: $0[4].d, now: $0[5].n, paid: $0[6].d) }
    }
}
nonisolated struct Mine: Sendable, Equatable { var v: Int?, lo: Double?, hi: Double?; static let none = Mine(v: nil, lo: nil, hi: nil) }
nonisolated struct Keep: Sendable, Equatable { let lo: Double, hi: Double }
nonisolated struct Note: Sendable, Equatable, Identifiable { let id: String, b: String, t: String; var x: String; var d = false }
nonisolated struct Split: Sendable, Equatable { let v: [Double?], tot: Double, ps: Bool, /** what each company made, nil while the server does not say it yet */ by: [Made]?; init(_ j: J) { v = j["v"].a.map(\.n); tot = j["tot"].d; ps = j["ps"].yes; by = j["by"].some ? j["by"].a.map { Made($0) } : nil } }
/** The hedge, whole: what it says, four facts, and what the book and the hedge make at a fall of 0, 2.5 … 20%. */
nonisolated struct Hedge: Sendable, Equatable {
    struct Fact: Sendable, Equatable { let l: String, v: String, s: String }
    let z: String, tk: String, long: String, k: String, gone: Int, stay: Bool, R: [Fact], book: [Double], made: [Double], card: HedgeC?
    init?(_ j: J) { guard let z = j["z"].str else { return nil }; self.z = z; tk = j["tk"].s; long = j["long"].s; k = j["k"].s; gone = j["gone"].i; stay = j["stay"].yes; R = j["R"].a.map { Fact(l: $0[0].s, v: $0[1].s, s: $0[2].s) }; book = j["book"].nums; made = j["made"].nums; card = HedgeC(j) }
    var name: String { ["on": "Hedge on", "drift": "Hedge has drifted", "start": "Put the hedge on", "close": "Close the hedge"][z] ?? "Hedge on" }
}
nonisolated struct Metric: Sendable, Equatable { let l: String, v: String }
nonisolated struct SundialModel: PageModel {
    /** Sundial's sentence with the move of this very moment, so it never disagrees with the row beside it. */
    func read(_ s: Shot?, _ a: Acct) -> String {
        if let s, s.today, let r = read.range(of: #"^(A quiet day\.|(Up|Down) \S+ today, [0-9.]+% of the account’s own money\.)"#, options: .regularExpression), case let own = s.base(a), own > 0 {
            let v = s.made(a), p = v / own * 100
            return read.replacingCharacters(in: r, with: abs(p) >= 0.5 ? "\(v < 0 ? "Down" : "Up") {\(Fmt.usd(abs(v)))} today, \(Fmt.fix(abs(p), 1))% of the account’s own money." : "A quiet day.")
        }
        guard let s, s.today, let r = read.range(of: #" is (up|down) [0-9.]+%"#, options: .regularExpression), let p = names.first(where: { $0.nm == read[..<r.lowerBound] }), case let mv = p.live(s, .T).mv, abs(mv) >= 0.05, (mv > 0) == read[r].contains(" up ") else { return read }
        return read.replacingCharacters(in: r, with: " is \(mv > 0 ? "up" : "down") \(Fmt.fix(abs(mv), 1))%")
    }
    let sess: String, count: Int, read: String, marks: [(String, String, String)], legs: [String: Split], /** names of companies he no longer holds */ gone: [String: String], names: [Pos], hedge: String?, hz: Hedge?, metrics: [Metric], views: [String: Mine], rg: [Int: Keep], notes: [Note], book: [String: String], steps: [String: [StepRow]]
    init(_ j: J) {
        sess = j["sess"].s; count = j["count"].i; read = j["read"].s; marks = j["marks"].a.map { ($0[0].s, $0[1].s, $0[2].s) }
        legs = j["legs"].o.mapValues { Split($0) }; gone = j["gone"].o.mapValues(\.s); names = j["names"].a.map { Pos($0) }.sorted { $0.rk < $1.rk }; hedge = j["hedge"]["z"].str; hz = Hedge(j["hedge"]); metrics = j["metrics"].a.map { Metric(l: $0[0].s, v: $0[2].s) }
        views = j["views"].o.mapValues { Mine(v: $0["v"].n.map { Int($0) }, lo: $0["lo"].n, hi: $0["hi"].n) }
        rg = Dictionary(uniqueKeysWithValues: j["rg"].o.compactMap { k, v in Int(k).map { ($0, Keep(lo: v[0].d, hi: v[1].d)) } })
        notes = j["notes"].a.map { Note(id: $0["id"].s, b: $0["b"].s, t: $0["t"].s, x: $0["x"].s) }; book = j["book"].o.mapValues(\.s); steps = j["steps"].o.mapValues { $0.a.map { StepRow($0) } }
    }
}

nonisolated enum View5 {
    static let all: [(Int, String)] = [(2, "Extremely bullish"), (1, "Bullish"), (0, "Neutral"), (-1, "Bearish"), (-2, "Extremely bearish")]
    static func name(_ v: Int?) -> String? { all.first { $0.0 == v }?.1 }
}
nonisolated enum BigBy: String, Sendable { case fair, delta }
/** Today's delta against the range his view keeps, rounded to tens. */
nonisolated struct Gap: Equatable, Sendable { let have: Int, want: Keep, lo: Double, hi: Double, off: Double, usd: Double; var ok: Bool { off == 0 } }

nonisolated enum Cards {
    static func gap(_ n: Pos, _ m: Mine, _ rg: [Int: Keep]) -> Gap? {
        guard let v = m.v, n.sh != 0, let w = rg[v] else { return nil }
        func t(_ x: Double) -> Double { Fmt.half(x / 10) * 10 + 0 }
        let lo = n.sh * w.lo / 100, hi = n.sh * w.hi / 100, off = t(n.d > hi ? n.d - hi : n.d < lo ? n.d - lo : 0)
        return Gap(have: whole(Fmt.half(n.d / n.sh * 100)), want: w, lo: t(lo), hi: t(hi), off: off, usd: abs(off) * n.px)
    }
    /** The three furthest from what he wants to keep, in dollars: their small arrow is yellow. */
    static func far(_ N: [Pos], _ set: [String: Mine], _ rg: [Int: Keep]) -> Set<String> { Set(N.compactMap { n in gap(n, set[n.t] ?? .none, rg).flatMap { $0.ok ? nil : (n.t, $0.usd) } }.sorted { $0.1 > $1.1 }.prefix(3).map(\.0)) }
    static func sg(_ v: Double, _ d: Int = 0) -> String { (abs(v) < 0.5 * pow(10, -Double(d)) ? "" : v < 0 ? Fmt.minus : "+") + Fmt.fix(abs(v), d) + "%" }
    /** "$170 to $260" or "$250": the strikes of some of its options. */
    static func between(_ n: Pos, _ f: (Leg) -> Bool) -> String { let K = n.legs.filter(f).map(\.K); guard let a = K.min(), let b = K.max() else { return "" }; return span(a, b) }
    static func span(_ a: Double, _ b: Double) -> String { a == b ? Fmt.strike(a) : "\(Fmt.strike(a)) to \(Fmt.strike(b))" }
    static func strikes(_ n: Pos, _ f: (Leg) -> Bool) -> String { let K = Array(Set(n.legs.filter(f).map(\.K))).sorted(); return K.count > 1 ? Fmt.range(K[0], K[K.count - 1]) : K.isEmpty ? "" : "at \(Fmt.strike(K[0]))" }
}
/** One of the three small blocks of a card. */
struct Block: Equatable { let l: String, v: String, s: String, c: Color, g: String, gc: Color }
struct Big: Equatable { let l: String, dot: Bool, v: String, c: Color, s: String, l2: String, v2: String, c2: Color }
struct CardText {
    let q: [Block], fair: Big, delta: Big, tg: String, tgP: String, tgC: Color, fall: String, prot: String, protC: Color, protTo: String, hb: String, hbC: Color, tag: String, tags: [String], tagDot: Bool, say: String, ready: [Said]
    init(_ n: Pos, _ m: Mine, _ rg: [Int: Keep], _ hz: String?, when: String) {
        let has = (m.lo ?? 0) > 0 && (m.hi ?? 0) > 0 && m.hi! >= m.lo!, lo = m.lo ?? 0, hi = m.hi ?? 0, under = has && n.px < lo, over = has && n.px > hi
        func none(_ l: String) -> Block { Block(l: l, v: "None", s: "", c: C.ink2, g: "", gc: C.gain) }
        func block(_ l: String, _ v: Double, _ s: String, _ g: Gain?) -> Block { Block(l: l, v: Fmt.num(v), s: s, c: C.ink, g: g.map { Cards.sg($0.p) } ?? "", gc: (g?.d ?? 0) < 0 ? C.loss : C.gain) }
        let first = n.sh != 0 ? Block(l: "Shares", v: Fmt.num(n.sh), s: "at \((n.avg ?? 0) >= 1000 ? Fmt.strike(n.avg!.rounded()) : Fmt.price(n.avg))", c: C.ink, g: n.cb > 0 && n.cbG != nil ? Fmt.many(whole(n.cb), "call", "calls") + "\n" + Fmt.usd(n.cbG!.d, plus: true) : "", gc: (n.cbG?.d ?? 0) < 0 ? C.loss : C.gain) : block("Calls bought", n.cb, Cards.strikes(n) { !$0.put && $0.q > 0 }, nil)
        q = [first, n.cs > 0 ? block("Calls sold", n.cs, Cards.strikes(n) { !$0.put && $0.q < 0 }, n.csG) : none("Calls sold"), n.ph > 0 ? block("Puts bought", n.ph, Cards.strikes(n) { $0.put && $0.q > 0 }, n.phG) : none("Puts bought")]
        let neg = n.d < 0, dv = Fmt.num(n.d), w = m.v.flatMap { rg[$0] }
        func kn(_ x: Double) -> String { Fmt.num((n.sh * x / 1000).rounded() * 10) }
        let fv = !has ? "Not set" : !under && !over ? "Reached" : Cards.sg((under ? lo / n.px - 1 : n.px / hi - 1) * 100), fl = !has || (!under && !over) ? "Fair value" : over ? "Past fair value" : "To fair value", worth = has ? "Worth " + Fmt.range(lo, hi) : ""
        fair = Big(l: fl, dot: over || !has, v: fv, c: has ? C.ink : C.mute, s: worth, l2: "Delta", v2: dv, c2: neg ? C.red : C.ink)
        delta = Big(l: "Delta", dot: false, v: dv, c: neg ? C.red : C.ink, s: n.sh != 0 && w != nil ? "Keep \(kn(w!.lo))" + (kn(w!.lo) == kn(w!.hi) ? "" : " to \(kn(w!.hi))") : n.sh != 0 ? "of \(Fmt.num(n.sh)) shares" : "from the calls", l2: has ? fl : "", v2: has ? fv : "", c2: C.ink)
        tg = n.tg.map { Fmt.strike($0 < 20 ? ($0 * 100).rounded() / 100 : $0.rounded()) } ?? "None"; tgC = n.tg == nil ? C.ink2 : C.ink; tgP = n.tg.map { Cards.sg(($0 / n.px - 1) * 100) } ?? ""   // the analysts' own line. It never fills his fair value
        fall = n.fall == nil ? "Not in yet" : Fmt.usd(n.fall, plus: true); let p = n.prot ?? 0
        prot = p != 0 ? Fmt.pct1(p, plus: false) : "None"; protC = p != 0 ? C.ink : C.ink2; protTo = p != 0 && p < 100 ? "to \(Fmt.strike((n.px * (1 - p / 100)).rounded()))" : ""
        hb = hz == nil ? "No hedge on" : hz == "start" ? "Not on yet" : (n.hb ?? 0) != 0 ? Fmt.usd(n.hb, plus: true) : "No help"; hbC = (n.hb ?? 0) != 0 && hz != nil && hz != "start" ? C.ink : C.ink2
        // the book's one warning that has no other place on the phone: more calls sold than shares, or calls held, to cover them
        let extra = Int(n.cs - max(0, (n.sh / 100).rounded(.down)) - n.cb), jump = n.eD == nil && extra > 0
        tag = n.eD.map { $0 == 0 ? "Earnings today" : "Earnings in " + Fmt.many($0, "day", "days") } ?? (jump ? Fmt.many(extra, "extra call", "extra calls") : ""); tagDot = !tag.isEmpty
        // beside "Extremely bullish" there is less room: then it is said shorter ("8 extra"), and stays in its line
        tags = tag.isEmpty ? [] : jump ? [tag, "\(extra) extra"] : n.eD == 0 ? [tag, "Earnings"] : [tag, "Earnings, " + Fmt.many(n.eD ?? 0, "day", "days"), "Earnings"]
        let vw = View5.name(m.v) ?? "No view set", up = n.up ?? 0
        say = "\(n.nm). \(vw). \(n.mv < 0 ? "Down" : "Up") \(Fmt.pct1(abs(n.mv), plus: false)) \(when)" + (n.up == nil ? "." : ", \(Fmt.pct1(up)) since bought.") + (has ? " \(worth), \(fl.lowercased()) \(fv)." : " No fair value set.") + (n.tg == nil ? "" : " Analysts, on average, \(tg), \(tgP).") + (n.fall == nil ? "" : " If it falls 20 percent, \(fall).") + (tag.isEmpty ? "" : jump ? " \(Fmt.many(extra, "call", "calls")) sold without shares behind them." : " \(tag).")
        // ready notes, from what the position is missing and what he thinks of it
        let need = max(0, whole(n.sh / 100)), cs = whole(n.cs), ph = whole(n.ph), free = need - cs, pu = need - ph, v = m.v ?? 0, stp = n.sh >= 500 || n.sh == 0 ? 100 : 50; var T: [Said] = []
        if v > 0 { T.append(Said("Add", stp, "shares")) }; if v < 0, n.sh != 0 { T.append(Said("Sell", stp, "shares")) }; if free > 0 { T.append(Said("Sell", min(free, 2), "calls")) }; if pu > 0 { T.append(Said("Buy", min(pu, 5), "puts")) }; if cs > 0 { T.append(Said("Close", min(cs, 2), "calls")) }
        if v == 0 { T.append(Said("Add", stp, "shares")) }; if ph > 0, v > 0 { T.append(Said("Close", min(ph, 5), "puts")) }; if ph == 0, pu <= 0, n.sh != 0 { T.append(Said("Buy", 1, "puts")) }; if v >= 0, n.sh != 0 { T.append(Said("Sell", stp, "shares")) }
        ready = Array(T.prefix(5))
    }
}
/** A counted note: "Sell 2 calls". Typed words that say the same become one, anything else stays as he wrote it. */
nonisolated struct Said: Equatable, Sendable {
    let a: String, n: Int, u: String
    init(_ a: String, _ n: Int, _ u: String) { self.a = a; self.n = n; self.u = u }
    var t: String { "\(a) \(n) \(n == 1 && u.hasSuffix("s") ? String(u.dropLast()) : u)" }
    static func read(_ x: String) -> Said? {
        let p = x.trimmingCharacters(in: .whitespaces).split(separator: " ").map { $0.lowercased() }
        guard p.count == 3, ["add", "buy", "sell", "close"].contains(p[0]), let n = Int(p[1]), let u = ["share", "call", "put"].first(where: { p[2] == $0 || p[2] == $0 + "s" }) else { return nil }
        return Said(p[0].prefix(1).uppercased() + p[0].dropFirst(), n, u + "s")
    }
    static func tidy(_ x: String) -> String { let t = x.trimmingCharacters(in: .whitespacesAndNewlines); return read(t)?.t ?? t.prefix(1).uppercased() + t.dropFirst() }
    var step: Int { u == "shares" ? (n >= 100 ? 50 : 10) : 1 }
    var more: Said { Said(a, n + step, u) }
    var less: Said { Said(a, max(1, n - (u == "shares" && n <= 100 ? 10 : step)), u) }
}
