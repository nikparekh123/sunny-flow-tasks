// What Sundial's cards and boxes need beside its own package: the last month of daily closes, the next report, how far a price is from its
// averages, and the two sentences about a company. Every one is a real number that is already on the server. What is not known stays out.
import SwiftUI

/** The two sentences on a company's page that say why it moved and how its field does. */
nonisolated struct CoSay: PageModel {
    let today: String?, field: String?, when: String
    /** Why it moved, only while it still agrees with the price of this moment: a company that has turned since then has no sentence until the next one is written. */
    func why(_ nm: String, _ mv: Double) -> String? { today.flatMap { t in let s = t.hasPrefix(nm) ? t.dropFirst(nm.count) : t[...]; return s.hasPrefix(" rose") && mv <= 0 || s.hasPrefix(" fell") && mv >= 0 || s.hasPrefix(" was flat") && abs(mv) > 0.5 ? nil : t } }
    init(_ j: J) { let S = j["st"].a; func w(_ k: String) -> String? { S.first { $0["k"].s == k }?["w"].str }; today = w("today"); field = w("field"); when = j["when"].s }
}
/** How far a price is above its 20, 50, 100 and 200-day average, in percent: now, and the session before. */
nonisolated struct Averages: PageModel {
    struct One: Sendable, Equatable { let now: [Double?], was: [Double?] }
    let by: [String: One]
    init(_ j: J) { by = Dictionary(j["RC"]["P"].a.map { ($0["t"].s, One(now: $0["a"].a.map(\.n), was: $0["y"].a.map(\.n))) }, uniquingKeysWith: { a, _ in a }) }
}
@Observable final class Facts {
    static let shared = Facts()
    nonisolated struct Report: Sendable, Equatable { let day: String, sure: Bool }
    /** Daily closes, the oldest first. */
    private(set) var closes: [String: [Double]] = [:]
    /** The day of the last close. */
    private(set) var last: [String: String] = [:]
    private(set) var next: [String: Report] = [:]
    /** Both are small, and change once a day. */
    func pull(_ T: [String]) async {
        guard !T.isEmpty else { return }; let q = Days.D(Days.now()), who = "in.(\(T.sorted().map { "\"\($0)\"" }.joined(separator: ",")))".addingPercentEncoding(withAllowedCharacters: .alphanumerics.union(.init(charactersIn: ".,()"))) ?? ""
        async let R = API.shared.get("earnings_events?select=ticker,report_date,date_estimated&ticker=\(who)&report_date=gte.\(q.iso)&order=report_date,ticker&limit=1000")
        var C: [String: [Double]] = [:], L: [String: String] = [:], from = 0, ok = true
        while true {   // the server gives a thousand rows at a time
            guard let j = (try? await API.shared.get("prices_daily?select=ticker,day,close&ticker=\(who)&day=gte.\(q.plus(-36).iso)&order=day,ticker&limit=1000&offset=\(from)")).flatMap({ J(data: $0) }) else { ok = false; break }
            for r in j.a { if let c = r["close"].n, c > 0 { C[r["ticker"].s, default: []].append(c); L[r["ticker"].s] = r["day"].s } }
            if j.a.count < 1000 { break }; from += 1000
        }
        if ok { if C != closes { closes = C }; if L != last { last = L } }
        if let j = (try? await R).flatMap({ J(data: $0) }) { let N = Dictionary(j.a.map { ($0["ticker"].s, Report(day: $0["report_date"].s, sure: !$0["date_estimated"].yes)) }, uniquingKeysWith: { a, _ in a }); if N != next { next = N } }
    }
    func drop() { closes = [:]; last = [:]; next = [:] }
    /** The last 21 trading days. Where the newest close is older than the day of the price (`day`), the price itself is the last point. Nothing while there is less than most of a month. */
    func month(_ n: Pos, day: String) -> [Double] { month(n.t, n.px, day: day) }
    func month(_ t: String, _ px: Double, day: String) -> [Double] {
        guard var L = closes[t] else { return [] }; if let d = last[t], d < day, px > 0 { L.append(px) }
        return L.count < 16 ? [] : Array(L.suffix(21))
    }
    /** Days until the next report, 0 is today. */
    func days(_ t: String) -> Int? { next[t].flatMap { Days.D(iso: $0.day) }.map { $0.n - Days.D(Days.now()).n } }
}
/** The words of a company, each said once and in one place. */
enum Say {
    /** The hedge in one word: how much of what a 20% fall costs it gives back. */
    static func hedge(_ n: Pos) -> String { let h = abs(n.hb ?? 0), f = abs(n.fall ?? 0); return h < 0.5 ? "No help" : f > 0 && h / f < 0.25 ? "Helps a little" : "Helps" }
    enum Fair: Equatable { case none, under(Double), inside, past(Double)
        init(_ m: Mine, _ px: Double) { let lo = m.lo ?? 0, hi = m.hi ?? 0; self = !(lo > 0 && hi >= lo) || px <= 0 ? .none : px < lo ? .under((lo / px - 1) * 100) : px > hi ? .past((px / hi - 1) * 100) : .inside }
        /** To go, in percent, up to the lowest price he set. */
        var go: Double? { if case .under(let x) = self { return x }; return nil }
        /** On a card, beside its track. */
        var card: String { switch self { case .none: "Not set"; case .inside: "There"; case .under(let x): Cards.sg(x) + " to go"; case .past(let x): Fmt.fix(x, 0) + "% past" } }
        /** In a list, alone. */
        var row: String { switch self { case .none: "No fair value set"; case .inside: "At fair value"; case .under(let x): Cards.sg(x) + " to go"; case .past(let x): Fmt.fix(x, 0) + "% past fair value" } }
        /** Under a label that says "To fair value". */
        var box: String { switch self { case .none: "Not set"; case .inside: "There"; case .under(let x): Cards.sg(x); case .past(let x): Fmt.fix(x, 0) + "% past" } }
    }
    /** What the next step says at the foot of a card, for every account he looks at together. */
    enum Foot: Equatable { case ready(Double), next(String, String), still(String) }
    static func foot(_ S: [S1]) -> Foot {
        let hit = S.flatMap(\.hit).reduce(0) { $0 + $1.q }, past = S.filter { $0.o.state == "past" && $0.hit.isEmpty }.reduce(0) { $0 + $1.o.miss }
        if hit + past > 0 { return .ready(hit + past) }
        let N = S.compactMap { s in s.o.miss > 0 ? s.next.map { (s, $0) } : nil }
        if let a = N.min(by: { ($0.0.o.away ?? 0) < ($1.0.o.away ?? 0) }) { let q = N.filter { $0.1.p == a.1.p }.reduce(0) { $0 + $1.1.q }, w = a.0.o.away ?? 0; return .next(w < 0 ? "Above the next step" : "Next step in \(Fmt.fix(w, 1))%", S1.shs(q)) }
        if S.contains(where: { $0.o.state == "noview" }) { return .still("No view set, no steps") }
        return .still(S.contains { $0.o.cs > 0 } ? "Calls covered" : "No calls sold")
    }
    /** Three names, then how many more. */
    static func names(_ N: [String]) -> [String] { N.count > 3 ? N.prefix(3) + ["\(N.count - 3) more"] : N }
    /** "Today", "Tomorrow", "In 5 days": only within a week. */
    static func report(_ d: Int?) -> String? { guard let d, d >= 0, d <= 7 else { return nil }; return d == 0 ? "Today" : d == 1 ? "Tomorrow" : "In \(d) days" }
    /** The paragraph: its field, its averages, how much it moves, its next report. */
    static func about(_ n: Pos, field: String?, avg: Averages.One?, day: Bool, report: Facts.Report?) -> String {
        var A: [String] = []; if let f = field { A.append(f.hasSuffix(".") ? f : f + ".") }
        func o(_ v: Double) -> String { abs(v) < 0.5 ? "right at" : "\(Fmt.fix(abs(v), 0))% \(v < 0 ? "below" : "above")" }
        if let a = avg, a.now.count > 3, let x = a.now[1] {
            let y = a.was.count > 1 ? a.was[1] : nil, z = a.now[3], turn = !day || y == nil ? "" : x < 0 && y! >= 0 && n.mv < 0 ? "It fell under its 50-day average today" : x >= 0 && y! < 0 && n.mv > 0 ? "It rose over its 50-day average today" : ""
            if !turn.isEmpty { A.append(turn + (z.map { ", and is \(o($0)) its 200-day average." } ?? ".")) }
            else if let z { A.append(o(x) == o(z) ? "The price is \(o(x)) both its 50-day and its 200-day average." : "The price is \(o(x)) its 50-day average and \(o(z)) its 200-day average.") }
            else { A.append("The price is \(o(x)) its 50-day average.") }
        }
        if n.iv > 0 { A.append("Volatility is \(Fmt.fix(n.iv, 0))%" + (n.ivU.map { $0 > 0 ? n.iv > $0 * 1.2 ? ", high for it" : n.iv < $0 * 0.9 ? ", low for it" : ", usual for it" : "" } ?? "") + ".") }
        if let r = report, let d = Days.D(iso: r.day) { let k = d.n - Days.D(Days.now()).n; A.append(k == 0 ? "It reports today." : k == 1 ? "It reports tomorrow." : "It reports next \(r.sure ? "on" : "around") \(d.md).") }
        return A.joined(separator: " ").replacingOccurrences(of: "-day", with: "\u{2011}day")   // the plain hyphen stands as wide as a digit here
    }
    /** "To do today" while the market is open, else for when it opens next. The same words as on the phone and the web. */
    static func todo() -> String {
        let m = Days.moment(), q = Days.D(Days.now()), nx = Days.next(q)
        return m == .open ? "To do today" : m == .weekend ? "To do \(Days.wlong[nx.w])" : m == .pre || Days.mins(Days.now()) < 240 ? "To do when it opens" : nx == q.plus(1) ? "To do tomorrow" : "To do \(Days.wlong[nx.w])"
    }
    static func low(_ s: String) -> String { s.prefix(1).lowercased() + s.dropFirst() }
}
