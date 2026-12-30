// What Home's package says for the stories: the stories of each part of the day, and an unusual day.
import Foundation

nonisolated struct HomePack: PageModel {
    let accts: [String: Double], /** his own line, for the days on which the market is closed */ rest: [String: [Double]], rounds: [String: [Story]], /** what the money costs */ money: [Story], clock: [String: [Story]], big: [Story], at: Date?
    init(_ j: J) {
        accts = j["accts"].o.compactMapValues { $0.n }; rest = j["rest"].o.mapValues { $0.nums }
        rounds = j["rounds"].o.mapValues { $0.a.filter { !$0["old"].yes }.compactMap(Self.story) }; money = ["margin", "interest", "fees"].compactMap { Self.story(j["money"][$0]) }; clock = j["clock"].o.mapValues { $0.a.compactMap(Self.story) }; big = j["big"].a.compactMap(Self.story); at = j["at"].str.flatMap { Days.date($0) }
    }
    static func story(_ s: J) -> Story? {
        let l = s["l"].a.map { Series(n: $0["n"].s, p: $0["p"].nums, v: $0["v"].str, x: $0["x"].some ? $0["x"].nums : nil, u: $0["u"].str ?? $0["u"].n.map { "\(whole($0))" } ?? "", lev: $0["lev"].yes) }.filter { !$0.p.isEmpty }
        guard !l.isEmpty, let w = s["w"].str else { return nil }
        let t = s["t"].str ?? (s["t"].yes ? "1" : "")
        // the finder's count as new when their words or their rounded number change; Home's own with a number only when the number does
        let k = s["k"].some, n = s["n"].n.map { "\($0)" }, sig = k ? "\(n == nil ? w : w.filter { !$0.isNumber })|\(n ?? "")|\(s["day"].s)" : n ?? w
        return Story(id: s["id"].s, w: w, c: s["c"].str ?? "w", l: l, o: s["o"].str, t: t, sp: s["sp"].d, mk: s["mk"].str, usd: s["usd"].yes, till: s["till"].str.flatMap { Days.date($0) },
                     k: k, g: s["g"].str, co: s["co"].str, day: s["day"].str.flatMap { Days.D(iso: $0) }, sig: sig, a: s["a"].s,
                     v: s["v"].a.compactMap { v in v[1].str.map { Way(by: v[0].s, h: $0, s: v[2].s) } }, j: s["j"].s, nx: s["nx"].a.count > 1 ? (s["nx"][0].s, s["nx"][1].s) : nil)
    }
    /** "They open again on Monday at 9:30." */
    private static func back(_ op: String) -> String { let d = Days.wdays.firstIndex(of: String(op.prefix(3))) ?? Days.next(Days.D(Days.now())).w; return "They open again on \(Days.wlong[d]) at 9:30." }
    /** The day is not normal: a holiday, an early close, or closed tomorrow. His own line stops at now and the rest stays empty. */
    func odd(_ m: Moment) -> Story? {
        guard let s = Days.odd(m) else { return nil }
        let wk = rest["weekend"] ?? [0, 0]; var P = rest["day"] ?? wk, sp = m == .post ? 0.5 : 0.3
        if case .holiday = s { P = wk; sp = 0.6 }; if case .early = s { sp = 0.28 }; if m == .pre { P = [0, 0]; sp = 0.04 }
        guard P.count > 1 else { return nil }
        let l = Series(n: "You", p: P + [P[P.count - 1]], x: P.indices.map { Double($0) / Double(P.count - 1) * sp } + [1])
        switch s {
        case .early: return Story(id: "day", w: "Markets close early today, at 1:00 PM", l: [l], sp: sp, mk: "now", a: "Market hours", h: "Markets close early today, at 1:00 PM", s: Self.back(""), en: ("1:00 PM", "closes"), band: (0.54, ""), stop: 0.54)
        case .holiday(let n, _, let op, let last): return Story(id: "day", w: "Markets are closed today, \(n)", l: [l], sp: sp, mk: last, a: "Market hours", h: "Markets are closed today, \(n)", s: Self.back(op), en: (op, "opens again"), band: (0.6, "Closed"))
        case .tomorrow(let n, _, let w, let op): return Story(id: "day", w: "Markets are closed \(w), \(n)", l: [l], sp: sp, mk: m == .post ? "close" : "now", a: "Market hours", h: "Markets are closed \(w), \(n)", s: Self.back(op), en: (op, "opens again"), band: (0.5, "Closed"))
        }
    }
}
/** Everything the stories need at this moment. */
enum Feeds {
    struct Sig: Equatable { let m: Moment, p: Phase, a: Acct, hide: Bool, at: [Date?], day: Int, last: Double, ready: Bool, names: Int, closes: Int }
    private static func pack(_ p: String) -> Slot<StoriesModel> { Pages.shared.slot(AppState.shared.every, p, StoriesModel.self) }
    static var home: Slot<HomePack> { Pages.shared.slot(AppState.shared.every, "home", HomePack.self) }
    /** Changes when there is something new to show, and only then. */
    static var sig: Sig {
        let a = AppState.shared, d = DayStore.shared.d
        return Sig(m: a.moment, p: a.phase, a: a.every, hide: a.hidden, at: [home.at, pack("market").at, pack("marketnow").at, Pages.shared.slot(a.every, "timevalue", Raw.self).at], day: d.ticks.count, last: d.ticks.last?.made ?? 0, ready: DayStore.shared.ready, names: Book.model(a.every)?.names.count ?? 0, closes: Facts.shared.closes.count)
    }
    /** Kept from earlier in the day: this session's stories come every fifteen minutes, so an older copy waits for the new one. */
    private static func late(_ t: Date?) -> Bool { ![.pre, .rest].contains(AppState.shared.phase) && (t.map { Days.now().timeIntervalSince($0) > 2700 } ?? false) }
    static func make() -> Heaps? {
        let m = AppState.shared.moment; guard let h = home.m else { return nil }
        func at(_ L: [Story], _ t: Date?) -> [Story] { L.map { var s = $0; s.made = t; return s } }
        let now = pack("marketnow")
        return Heaps(odd: h.odd(m), home: at(h.rounds[m.rawValue] ?? [], h.at), now: late(now.at) ? [] : at(now.m?.S ?? [], now.at), all: pack("market").m?.S ?? [], clock: h.clock.mapValues { at($0, h.at) }, big: at(h.big, h.at), money: at(h.money, h.at), at: h.at)
    }
}
