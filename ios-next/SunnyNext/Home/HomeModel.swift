// What the Home package holds, and how its numbers become the turns and stories of the big chart.
import Foundation

nonisolated struct HomeModel: PageModel {
    struct Line: Sendable { var v: Double, p: Double? }
    struct Who: Sendable { var line: [String: Line], rest: [String: [Double]] }
    let sess: String, accts: [String: Double], of: [String: Who], rounds: [String: [Story]], clock: [String: [Story]], big: [Story], at: Date?
    init(_ j: J) {
        sess = j["sess"].s; accts = j["accts"].o.compactMapValues { $0.n }
        func who(_ x: J) -> Who { Who(line: x["line"].o.compactMapValues { l in l["v"].n.map { Line(v: $0, p: l["p"].n) } }, rest: x["rest"].o.mapValues { $0.nums }) }
        var w = ["": who(j)]; for (k, v) in j["who"].o { w[k] = who(v) }; of = w
        rounds = j["rounds"].o.mapValues { $0.a.filter { !$0["old"].yes }.compactMap(Self.story) }; clock = j["clock"].o.mapValues { $0.a.compactMap(Self.story) }; big = j["big"].a.compactMap(Self.story); at = j["at"].str.flatMap { Days.date($0) }
    }
    static func story(_ s: J) -> Story? {
        let l = s["l"].a.map { Series(n: $0["n"].s, p: $0["p"].nums, v: $0["v"].str, x: $0["x"].some ? $0["x"].nums : nil, u: $0["u"].str ?? $0["u"].n.map { "\(Int($0))" } ?? "", lev: $0["lev"].yes) }.filter { !$0.p.isEmpty }
        guard !l.isEmpty, let w = s["pw"].str ?? s["w"].str else { return nil }
        let t = s["t"].str ?? (s["t"].yes ? "1" : "")
        // the finder's count as new when their words or their rounded number change; Home's own with a number only when the number does
        let k = s["k"].some, n = s["n"].n.map { "\($0)" }, sig = k ? "\(n == nil ? w : w.filter { !$0.isNumber })|\(n ?? "")|\(s["day"].s)" : n ?? w
        return Story(id: s["id"].s, w: w, c: s["c"].str ?? "w", l: l, o: s["o"].str, t: t, sp: s["sp"].d, mk: s["mk"].str, usd: s["usd"].yes, till: s["till"].str.flatMap { Days.date($0) },
                     k: k, g: s["g"].str, co: s["co"].str, day: s["day"].str.flatMap { Days.D(iso: $0) }, sig: sig, a: s["a"].s,
                     v: s["v"].a.compactMap { v in v[1].str.map { Way(by: v[0].s, h: $0, s: v[2].s) } }, j: s["j"].s, nx: s["nx"].a.count > 1 ? (s["nx"][0].s, s["nx"][1].s) : nil)
    }

    // ---- the top of Home ----
    static func part(_ m: Moment) -> String { m == .pre ? "pre" : m == .weekend ? "weekend" : "day" }
    /** On the first morning of a new month the last day is still in the old one: "in December", not "this month". */
    func lab(_ k: String) -> String {
        if k == "pre", let d = Days.D(iso: sess), sess.prefix(7) != Days.D(Days.now()).iso.prefix(7) { return "in \(Days.mlong[d.m - 1])" }
        return k == "pre" ? "this month" : k == "day" ? "today" : "this week"
    }
    /** "Down $1.8K today", with a name "Sunny, up $1.6K today". */
    func small(_ w: Who?, _ k: String, _ hide: Bool, _ name: String) -> String {
        guard let l = w?.line[k] else { return "" }
        let s = (l.v.rounded() == 0 ? "flat" : "\(l.v < 0 ? "down" : "up") \(hide ? Fmt.dots : Fmt.short(abs(l.v.rounded())))") + " " + lab(k); return name.isEmpty || name == Acct.T.name ? s.prefix(1).uppercased() + s.dropFirst() : "\(name), \(s)"
    }
    /** Whose number it is, one after the other: Together, Sunny, Nicolay. One account alone has no name. */
    func turns(_ m: Moment, _ acct: Acct, _ hide: Bool) -> [Turn] {
        let now = Self.part(m), me = of[""], k = me?.line[now] != nil && (me?.rest[now]?.count ?? 0) > 1 ? now : "pre"
        func one(_ a: Acct, _ w: Who?, _ name: String) -> Turn {
            let p = w?.rest[k] ?? []
            return Turn(name: name, value: accts[a.rawValue], today: w?.line[now] != nil ? small(w, now, hide, name) : small(w, k, hide, name), you: p.count > 1 ? Series(n: "You", p: p) : nil, youName: "\(name.isEmpty ? "You" : name), \(lab(k))")
        }
        guard acct == .T else { return [one(acct, me, "")] }
        return [one(.T, me, Acct.T.name)] + [Acct.S, .N].map { one($0, of[$0.rawValue], $0.name) }.filter { $0.value != nil && $0.you != nil && !$0.today.isEmpty }
    }
    /** "They open again on Monday at 9:30." */
    private static func back(_ op: String) -> String { let d = Days.wdays.firstIndex(of: String(op.prefix(3))) ?? Days.next(Days.D(Days.now())).w; return "They open again on \(Days.wlong[d]) at 9:30." }
    /** The day is not normal: a holiday, an early close, or closed tomorrow. His own line stops at now and the rest stays empty. */
    func odd(_ m: Moment) -> Story? {
        guard let s = Days.odd(m) else { return nil }
        let me = of[""], wk = me?.rest["weekend"] ?? [0, 0]; var P = me?.rest["day"] ?? wk, sp = m == .post ? 0.5 : 0.3
        if case .holiday = s { P = wk; sp = 0.6 }; if case .early = s { sp = 0.28 }; if m == .pre { P = [0, 0]; sp = 0.04 }
        guard P.count > 1 else { return nil }
        let l = Series(n: "You", p: P + [P[P.count - 1]], x: P.indices.map { Double($0) / Double(P.count - 1) * sp } + [1])
        switch s {
        case .early: return Story(id: "day", w: "", h: "Markets close early today, at 1:00 PM", s: Self.back(""), l: [l], sp: sp, mk: "now", a: "Market hours", en: ("1:00 PM", "closes"), band: (0.54, ""), stop: 0.54)
        case .holiday(_, let n, let op, let last): return Story(id: "day", w: "", h: "Markets are closed today, \(n)", s: Self.back(op), l: [l], sp: sp, mk: last, a: "Market hours", en: (op, "opens again"), band: (0.6, "Closed"))
        case .tomorrow(_, let n, let w, let op): return Story(id: "day", w: "", h: "Markets are closed \(w), \(n)", s: Self.back(op), l: [l], sp: sp, mk: m == .post ? "close" : "now", a: "Market hours", en: (op, "opens again"), band: (0.5, "Closed"))
        }
    }
    /** Kept from earlier in the day: this session's stories come every fifteen minutes, so an older copy waits for the new one. */
    static func late(_ t: Date?) -> Bool { ![.pre, .rest].contains(Days.phase()) && (t.map { Days.now().timeIntervalSince($0) > 2700 } ?? false) }
    func feed(_ m: Moment, _ acct: Acct, _ hide: Bool, now: [Story] = [], all: [Story] = []) -> Feed { Feed(key: "\(m.rawValue)\(Days.phase().rawValue)\(acct.rawValue)\(hide)", moment: m, turns: turns(m, acct, hide), heaps: Heaps(odd: odd(m), home: rounds[m.rawValue] ?? [], now: now, all: all, clock: clock, big: big, at: at), hide: hide) }
}

/** The eight rows and the pages behind them. */
nonisolated struct PhoneModel: PageModel {
    struct Need: Sendable, Equatable { let t: String, s: String, c: String, to: String }
    struct Box: Sendable, Identifiable { let id: Int; let n: String, w: Double, m: Double?, s: String, r: [Double] }
    struct Pair: Sendable, Identifiable { let id: Int; let a: String, b: String }
    struct Book: Sendable { let h: String, l: String, say: String, on: String, B: [Box], R: [Pair] }
    struct Mv: Sendable, Identifiable { let id: Int; let n: String, v: Double, t: String }
    struct Count: Sendable, Identifiable { let id: Int; let k: String, a: String, b: String, tk: [String], d: Bool }
    struct Movers: Sendable { let up: Int, dn: Int, fl: Int, l: String, say: String, M: [Mv], wt: String, W: [Count] }
    struct Ln: Sendable, Identifiable { let n: String, v: Double, p: [Double]; var id: String { n } }
    struct Val: Sendable, Identifiable { let id: Int; let n: String, v: String, z: Int }
    struct Group: Sendable, Identifiable { let id: Int; let t: String, R: [Val] }
    struct Markets: Sendable { let v: Double?, l: String, say: String, L: [Ln], a: String, b: String, G: [Group] }
    struct Bar: Sendable, Identifiable { let id: Int; let n: String, v: Double }
    struct Read: Sendable, Identifiable { let id: Int; let n: String, s: String, v: String }
    struct Econ: Sendable { let v: String, l: String, say: String, brief: String, C: [Bar], B: [Read], next: String }
    struct Ev: Sendable, Identifiable { let id: Int; let n: String, h: String, r: Double?, c: String }
    struct Day: Sendable, Identifiable { let id: Int; let w: String, d: String, today: Bool, E: [Ev] }
    struct Next: Sendable { let h: String, l: String, say: String, brief: String, D: [Day] }
    struct Money: Sendable { let v: Double, l: String, r: Double, u: Double, C: [(String, Double)], b: Double, say: String }
    struct Time: Sendable { let need: Need?, book: Book, movers: Movers, markets: Markets, next: Next }
    let V: [String: Time], econ: Econ?, money: Money, avg: Avg, key: String
    init(_ j: J) {
        key = j["at"].s
        V = j["V"].o.mapValues { v in
            let n = v["need"], b = v["book"], m = v["movers"], k = v["markets"], x = v["next"]
            return Time(need: n["t"].str.map { Need(t: $0, s: n["s"].s, c: n["c"].s, to: n["to"].s) },
                book: Book(h: b["h"].s, l: b["l"].s, say: b["say"].s, on: b["on"].s, B: b["B"].a.enumerated().map { Box(id: $0, n: $1["n"].s, w: $1["w"].d, m: $1["m"].n, s: $1["s"].s, r: $1["r"].nums) }.filter { $0.r.count == 4 }, R: b["R"].a.enumerated().map { Pair(id: $0, a: $1["a"].s, b: $1["b"].s) }),
                movers: Movers(up: m["up"].i, dn: m["dn"].i, fl: m["fl"].i, l: m["l"].s, say: m["say"].s, M: m["M"].a.enumerated().map { Mv(id: $0, n: $1["n"].s, v: $1["v"].d, t: $1["t"].s) }, wt: m["wt"].s, W: m["W"].a.enumerated().map { Count(id: $0, k: $1["k"].s, a: $1["a"].s, b: $1["b"].s, tk: $1["tk"].a.map(\.s), d: $1["d"].yes) }),
                markets: Markets(v: k["v"].n, l: k["l"].s, say: k["say"].s, L: k["L"].a.map { Ln(n: $0["n"].s, v: $0["v"].d, p: $0["p"].nums) }, a: k["a"].s, b: k["b"].s, G: k["G"].a.enumerated().map { Group(id: $0, t: $1["t"].s, R: $1["R"].a.enumerated().map { Val(id: $0, n: $1["n"].s, v: $1["v"].s, z: $1["z"].i) }) }),
                next: Next(h: x["h"].s, l: x["l"].s, say: x["say"].s, brief: x["brief"].s, D: x["D"].a.enumerated().map { Day(id: $0, w: $1["w"].s, d: $1["d"].s, today: $1["t"].yes, E: $1["E"].a.enumerated().map { Ev(id: $0, n: $1["n"].s, h: $1["h"].s, r: $1["r"].n, c: $1["c"].s) }) }))
        }
        let e = j["econ"], y = j["money"]
        econ = e["v"].str.map { Econ(v: $0, l: e["l"].s, say: e["say"].s, brief: e["brief"].s, C: e["C"].a.enumerated().map { Bar(id: $0, n: $1["n"].s, v: $1["v"].d) }, B: e["B"].a.enumerated().map { Read(id: $0, n: $1["n"].s, s: $1["s"].s, v: $1["v"].s) }, next: e["next"].s) }
        money = Money(v: y["v"].d, l: y["l"].s, r: y["r"].d, u: y["u"].d, C: y["C"].a.map { ($0[0].s, $0[1].d) }, b: y["b"].d, say: y["say"].s)
        avg = Avg(j["RC"])
    }
    /** The version of the day that fits the clock; when the package is a minute behind, the one it has. */
    func at(_ m: Moment) -> Time? { V[m.rawValue] ?? V.values.first }
}

/** The 20, 50, 100 and 200-day averages of every company: how far it is now, and how far at the close before. */
nonisolated struct Avg: Sendable {
    struct Co: Sendable, Identifiable { let id: String, n: String, a: [Double?], y: [Double?], i: Int
        /** 1 = it closed below and is above now, −1 the other way. */
        func cross(_ k: Int) -> Int { guard let a = a[k], let y = y[k], (a >= 0) != (y >= 0) else { return 0 }; return a >= 0 ? 1 : -1 }
        var ups: Int { (0..<4).filter { cross($0) > 0 }.count }
        var dns: Int { (0..<4).filter { cross($0) < 0 }.count }
        /** 4 = above all it has, else above how many of the four. */
        var level: Int { let h = a.compactMap { $0 }, u = h.filter { $0 >= 0 }.count; return !h.isEmpty && u == h.count ? 4 : min(u, 3) }
        var total: Double { a.reduce(0) { $0 + ($1 ?? 0) } }
    }
    let on: String, P: [Co]
    init(_ j: J) { on = j["on"].str ?? "today"; P = j["P"].a.enumerated().map { i, p in let f = { (k: String) in (0..<4).map { p[k][$0].n } }; return Co(id: p["t"].s, n: p["n"].s, a: f("a"), y: f("y"), i: i) } }
}
nonisolated struct TimeModel: PageModel {
    struct Row: Sendable, Identifiable { let id: Int; let n: String, k: String, v: Double }
    struct End: Sendable, Identifiable { let id: Int; let l: String, s: String, m: Double, v: Double, tv: Double, r: [Row], look: [String], why: [String]
        /** Two names fit the row, more are counted. */
        var under: String { look.isEmpty ? s : "\(s.split(separator: ",").first.map(String.init) ?? ""), \(look.count > 2 ? "\(look.count) need" : look.joined(separator: " and ") + (look.count == 1 ? " needs" : " need")) a look" }
    }
    /** One company he sold calls on, and each of those calls. */
    struct One: Sendable, Identifiable { let k: Double, e: String, n: Double, sold: Double, now: Double; var gain: Double { sold - now }; var id: String { "\(k)\(e)" } }
    struct Co: Sendable, Identifiable { let nm: String, day: Double, L: [One]; var id: String { nm }; var n: Double { L.reduce(0) { $0 + $1.n } }; var sold: Double { L.reduce(0) { $0 + $1.sold } }; var gain: Double { L.reduce(0) { $0 + $1.gain } } }
    /** What comes if the stocks stay where they are, worked out on the server call by call: months until the last one ends, the end dates in
        months, the line at even steps, what becomes his each month, the month under the first bar, and how many calls had no price. */
    struct Ahead: Sendable { let last: Double, ends: [Double], g: [Double], M: [Double], m0: Int, miss: Int
        func at(_ m: Double) -> Double { let x = Ease.cl(m / last) * Double(g.count - 1), j = min(g.count - 2, whole(x.rounded(.down))); return Ease.mix(g[j], g[j + 1], x - Double(j)) }
    }
    /** The row on Home: what is left in the calls he sold, and what of it is his already. */
    func line(_ hide: Bool) -> String { hide || worth <= 0 ? "Time value" : "Time value \(Fmt.short(worth))" + (sold - worth > 0.5 ? ", \(Fmt.short(sold - worth)) is yours" : "") }
    let sold: Double, worth: Double, since: String, x: [Double], ls: [Double], lw: [Double], ends: [End], dayL: String, dayV: Double, dayR: [Row], back: Double, puts: (paid: Double, worth: Double)?, none: Bool, co: [Co], ahead: Ahead?
    init(_ j: J) {
        let h = j["ahead"], g = h["g"].nums, M = h["M"].nums; ahead = g.count > 1 && !M.isEmpty && h["last"].d > 0 ? Ahead(last: h["last"].d, ends: h["ends"].nums, g: g, M: M, m0: whole(h["m0"].d), miss: whole(h["miss"].d)) : nil
        co = j["co"].a.map { c in Co(nm: c["nm"].s, day: c["day"].d, L: c["L"].a.map { One(k: $0[0].d, e: $0[1].s, n: $0[2].d, sold: $0[3].d, now: $0[4].d) }) }
        none = j["none"].yes; sold = j["sold"].d; worth = j["worth"].d; since = j["since"].s; x = j["x"].nums; ls = j["ls"].nums; lw = j["lw"].nums; back = j["back"].d
        ends = j["ends"].a.enumerated().map { End(id: $0, l: $1["l"].s, s: $1["s"].s, m: $1["m"].d, v: $1["v"].d, tv: $1["tv"].d, r: $1["r"].a.enumerated().map { Row(id: $0, n: $1["n"].s, k: $1["k"].s, v: $1["v"].d) }, look: $1["look"]["t"].a.map(\.s), why: $1["look"]["w"].a.map(\.s)) }
        dayL = j["day"]["l"].s; dayV = j["day"]["v"].d; dayR = j["day"]["r"].a.enumerated().map { Row(id: $0, n: $1["n"].s, k: $1["s"].s, v: $1["v"].d) }
        puts = j["puts"]["paid"].n.map { ($0, j["puts"]["worth"].d) }
    }
}
