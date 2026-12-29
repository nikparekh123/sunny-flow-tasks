// What Home's package says for the stories: whose value it is, his line at rest, the stories of each part of the day, and an unusual day.
import Foundation

nonisolated struct HomePack: PageModel {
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
        let l = s["l"].a.map { Series(n: $0["n"].s, p: $0["p"].nums, v: $0["v"].str, x: $0["x"].some ? $0["x"].nums : nil, u: $0["u"].str ?? $0["u"].n.map { "\(whole($0))" } ?? "", lev: $0["lev"].yes) }.filter { !$0.p.isEmpty }
        guard !l.isEmpty, let w = s["w"].str else { return nil }
        let t = s["t"].str ?? (s["t"].yes ? "1" : "")
        // the finder's count as new when their words or their rounded number change; Home's own with a number only when the number does
        let k = s["k"].some, n = s["n"].n.map { "\($0)" }, sig = k ? "\(n == nil ? w : w.filter { !$0.isNumber })|\(n ?? "")|\(s["day"].s)" : n ?? w
        return Story(id: s["id"].s, w: w, c: s["c"].str ?? "w", l: l, o: s["o"].str, t: t, sp: s["sp"].d, mk: s["mk"].str, usd: s["usd"].yes, till: s["till"].str.flatMap { Days.date($0) },
                     k: k, g: s["g"].str, co: s["co"].str, day: s["day"].str.flatMap { Days.D(iso: $0) }, sig: sig, a: s["a"].s, y: s["y"].s.hasPrefix("on your list") ? "on your list" : "")
    }
    static func part(_ m: Moment) -> String { m == .pre ? "pre" : m == .weekend ? "weekend" : "day" }
    /** On the first morning of a new month the last day is still in the old one: "in December", not "this month". */
    func lab(_ k: String) -> String {
        if k == "pre", let d = Days.D(iso: sess), sess.prefix(7) != Days.D(Days.now()).iso.prefix(7) { return "in \(Days.mlong[d.m - 1])" }
        return k == "pre" ? "this month" : k == "day" ? "today" : "this week"
    }
    private static func tri(_ v: Double) -> String { v.rounded() == 0 ? "" : v < 0 ? "▼ " : "▲ " }
    static func small(_ l: Line, _ lab: String, _ share: Bool, _ hide: Bool) -> String { tri(l.v) + (hide ? Fmt.dots : Fmt.short(abs(l.v.rounded()))) + (share ? l.p.map { " · \(Fmt.fix(abs($0), 1))%" } ?? "" : "") + " " + lab }
    /** One account at the top: its value, how it did, and its line. */
    func rest(_ a: Acct, _ one: Bool, _ m: Moment, _ hide: Bool) -> Rest? {
        let w = of[one ? "" : a.rawValue] ?? (a == .T ? of[""] : nil), now = Self.part(m), me = of[""], k = me?.line[now] != nil && (me?.rest[now]?.count ?? 0) > 1 ? now : "pre"
        guard let w, let v = accts[a.rawValue] else { return nil }; let q = w.line[now] != nil ? now : k, p = w.rest[k] ?? []
        return Rest(name: a.name, value: v, today: w.line[q].map { Self.small($0, lab(q), q == "pre", hide) } ?? "", you: p.count > 1 ? Series(n: "You", p: p) : nil, youName: "\(a.name), \(lab(k))")
    }
    /** The day is not normal: a holiday, an early close, or closed tomorrow. His own line stops at now and the rest stays empty. */
    func odd(_ m: Moment) -> Story? {
        guard let s = Days.odd(m) else { return nil }
        let me = of[""], wk = me?.rest["weekend"] ?? [0, 0]; var P = me?.rest["day"] ?? wk, sp = m == .post ? 0.5 : 0.3
        if case .holiday = s { P = wk; sp = 0.6 }; if case .early = s { sp = 0.28 }; if m == .pre { P = [0, 0]; sp = 0.04 }
        guard P.count > 1 else { return nil }
        let l = Series(n: "You", p: P + [P[P.count - 1]], x: P.indices.map { Double($0) / Double(P.count - 1) * sp } + [1])
        switch s {
        case .early: return Story(id: "day", w: "Markets close early today, at 1:00 PM", l: [l], sp: sp, mk: "now", a: "Market hours", en: ("1:00 PM", "closes"), band: (0.54, ""), stop: 0.54)
        case .holiday(let n, _, let op, let last): return Story(id: "day", w: "Markets are closed today, \(n)", l: [l], sp: sp, mk: last, a: "Market hours", en: (op, "opens again"), band: (0.6, "Closed"))
        case .tomorrow(let n, _, let w, let op): return Story(id: "day", w: "Markets are closed \(w), \(n)", l: [l], sp: sp, mk: m == .post ? "close" : "now", a: "Market hours", en: (op, "opens again"), band: (0.5, "Closed"))
        }
    }
}
/** Everything the stories need at this moment. While the market is open his value and his line come from the live prices. */
enum Feeds {
    struct Sig: Equatable { let m: Moment, p: Phase, a: Acct, hide: Bool, beat: Int, at: [Date?], left: Bool }
    private static func pack(_ p: String) -> Slot<StoriesModel> { Pages.shared.slot(AppState.shared.acct, p, StoriesModel.self) }
    static var home: Slot<HomePack> { Pages.shared.slot(AppState.shared.acct, "home", HomePack.self) }
    /** Changes when there is something new to show, and only then. */
    static var sig: Sig { let a = AppState.shared; return Sig(m: a.moment, p: a.phase, a: a.acct, hide: a.hidden, beat: a.moment == .open ? Live.shared.beat : 0, at: [home.at, pack("market").at, pack("marketnow").at], left: home.m != nil) }
    /** Kept from earlier in the day: this session's stories come every fifteen minutes, so an older copy waits for the new one. */
    private static func late(_ t: Date?) -> Bool { ![.pre, .rest].contains(AppState.shared.phase) && (t.map { Days.now().timeIntervalSince($0) > 2700 } ?? false) }
    static func make() -> Feed? {
        let app = AppState.shared, m = app.moment, hide = app.hidden, me = app.acct; guard let h = home.m else { return nil }
        let who: [Acct] = me == .T ? app.accts : [me], shot = Live.shared.now.flatMap { $0.today && m == .open ? $0 : nil }
        let turns = who.compactMap { a -> Rest? in
            var r = h.rest(a, me != .T || a == .T, m, hide)
            if let s = shot {   // the same number as under the chart and in the menu bar
                let d = DayStore.shared.of(a), has = d.ticks.count > 1 && d.day == Days.D(Days.now()), v = has ? d.made(d.last) : s.made(a); r?.value = s.base(a) + s.made(a); r?.today = HomePack.small(.init(v: v, p: nil), "today", false, hide)
                if has { r?.you = Series(n: "You", p: HomeModel.line(d)); r?.youName = "\(a.name), today" } }
            return r
        }.filter { $0.you != nil || $0.value != nil }
        guard !turns.isEmpty else { return nil }
        return Feed(key: "\(m.rawValue)\(app.phase.rawValue)\(me.rawValue)\(hide)", moment: m, turns: turns, heaps: Heaps(odd: h.odd(m), home: h.rounds[m.rawValue] ?? [], now: late(pack("marketnow").at) ? [] : pack("marketnow").m?.S ?? [], all: pack("market").m?.S ?? [], clock: h.clock, big: h.big, at: h.at), hide: hide)
    }
}
