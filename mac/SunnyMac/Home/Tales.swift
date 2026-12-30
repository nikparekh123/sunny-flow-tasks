// Every story on Home's big chart, each with its own small mark at the top right (Nik, 29 December 2026: "where are the hundreds of other ones?"). In
// groups: his account, the two accounts, his calls, what the money costs, one for each company he owns, and the world. A company or a subject has many
// stories: its mark shows the one he has not seen yet. Every line is a real series; a story without real numbers is not here.
import SwiftUI

/** The time a story's lines cover: what stands at both ends of the chart, and the word for the time under the mouse. */
nonisolated enum Span: Equatable, Sendable {
    case day(Days.D), months(Int), days(Int), quarters(Int), since(Days.D), plain
    static func of(_ s: Story) -> Span {
        // what just came out, or comes out soon: a year of its own readings, or the time its line really covers
        if !s.j.isEmpty { let n = s.l.first?.p.count ?? 0; return [12, 13, 52, 53].contains(n) || (240...262).contains(n) ? .months(12) : .plain }
        if let d = s.day { return .day(d) }; let n = s.l.first { $0.p.count > 1 }?.p.count ?? 0
        guard let o = s.o else { return ["21", "22"].contains(s.id) ? .months(12) : ["23", "26"].contains(s.id) ? .months(3) : .plain }
        switch o {
        case "in a year", "past year", "from fair value", "from its high", "a month": return .months(12)
        case "now": return s.id == "my:margin" ? .since(Days.start) : .months(12)
        case "in 3 months": return .months(3)
        case "in a month", "past month": return .months(1)
        case "this week": return .days(5)
        case "last quarter": return n > 1 ? .quarters(n) : .plain
        default:
            if o.hasPrefix("since "), let d = Days.back(String(o.dropFirst(6))) { return .since(d) }
            if o.hasPrefix("for ") { return .months(1) }
            if o.hasPrefix("in "), o.hasSuffix(" days"), let k = Int(o.dropFirst(3).dropLast(5)) { return .days(k) }
            return .plain
        }
    }
    private static func ago(_ m: Double) -> String { m < 0.08 ? "Now" : m > 1.5 ? "\(Int(m.rounded())) months ago" : { let w = max(1, Int((m * 4.3).rounded())); return "\(w) \(w > 1 ? "weeks" : "week") ago" }() }
    var start: String {
        switch self { case .day: "9:30 AM"; case .months(let m): m == 12 ? "A year ago" : m == 1 ? "A month ago" : "\(m) months ago"; case .days(let n): "\(n) days ago"; case .quarters(let n): "\(n - 1) quarters before"; case .since(let d): d.md; case .plain: "" }
    }
    /** `end` is the minute of the last reading of a day. */
    func now(_ end: Double) -> String {
        switch self { case .day(let d): d == Days.D(Days.now()) && end < Days.length(d) ? "Now \(Days.clock(at: end))" : Days.clock(at: end); case .quarters: "Last quarter"; case .plain: ""; default: "Now" }
    }
    func at(_ t: Double, _ end: Double) -> String {
        switch self {
        case .day: return Days.clock(at: t * end)
        case .months(let m): return Self.ago(Double(m) * (1 - t))
        case .days(let n): let k = Int((Double(n) * (1 - t)).rounded()); return k == 0 ? "Now" : "\(k) \(k > 1 ? "days" : "day") ago"
        case .quarters(let n): let k = Int((Double(n - 1) * (1 - t)).rounded()); return k == 0 ? "Last quarter" : "\(k) \(k > 1 ? "quarters" : "quarter") before"
        case .since(let d): let q = Days.D(Days.now()); return d.plus(whole(Double(q.n - d.n) * t)).md
        case .plain: return ""
        }
    }
}

/** What stands on the chart: the lines at 221 even points, the words at their ends, and what is still to come. */
struct Tale {
    struct Line {
        let n: String, c: Color, w: CGFloat; var dots = false, pop: Color? = nil, step = false; let v: [Double]
        /** a few real points: the number said is one of them, never one in between */ var real: [Double]? = nil
        /** the words of its last number, where they are its own */ var last: String? = nil; var under = ""; /** how far its real points go */ var upTo = 1.0
        let say: (Double) -> String
        func at(_ t: Double) -> Double { let x = min(1, max(0, t)) * Double(v.count - 1), i = min(v.count - 2, Int(x)); return step ? v[min(v.count - 1, Int(x + 1e-6))] : v[i] + (v[i + 1] - v[i]) * (x - Double(i)) }
        func said(_ t: Double) -> String { if t > 0.995, let last { return last }; if let r = real { return say(r[min(r.count - 1, Int((min(1, max(0, t) / upTo) * Double(r.count - 1)).rounded()))]) }; return say(at(t)) }
    }
    static let n = 220
    var L: [Line] = [], end = 0.86, start = "", now = "", at: (Double) -> String = { _ in "" }
    /** Between the first two lines: green where the first stands above the second, or (`-1`) under it. */
    var fill = 0
    /** The lines need not start from zero: rates and amounts show their own room. */
    var close = false
    var soon: [(x: Double, n: String, t: String, c: Color)] = []
    // an unusual day: the hours that are cut off, and his own line up to now
    var cut = 0.0, cutName = "", stop = 1.0, band: (Double, String)? = nil, still = false
    /** The day and the time it comes out: an open dot at the end. A thin ring on the point that just came out. */
    var due: (String, String)? = nil, ring = false

    static func grid(_ f: (Double) -> Double) -> [Double] { (0...n).map { f(Double($0) / Double(n)) } }
    /** Readings five minutes apart meet without a corner. The first and the last stay exact. */
    static func soft(_ v: [Double]) -> [Double] { var a = v; for _ in 0..<5 { var b = a; for i in 1..<max(1, a.count - 1) { b[i] = (a[i - 1] + 2 * a[i] + a[i + 1]) / 4 }; a = b }; return a }

    /** What is still to come today, right of the line. */
    static func ahead(_ d: DayModel) -> [(x: Double, n: String, t: String, c: Color)] { d.over ? [] : d.ahead.enumerated().map { j, a in (a.needs ? (d.ahead.count > 2 ? (j == 0 ? 0.865 : 0.925) : 0.89) : 0.985, a.name, a.time, a.needs ? C.yellow : C.dim) } }
    init() {}
    init(_ s: Story) {
        let few = Array(s.l.prefix(4)), sp = Span.of(s), unit = few.first?.u ?? ""; guard !few.isEmpty else { return }
        let pop: Color? = s.c == "g" ? C.green : s.c == "r" ? C.red : s.c == "y" ? C.yellow : nil
        let time = if case .day = sp { true } else { false }, plain = s.o.map { !["today", "now"].contains($0) && !$0.hasPrefix("in ") && !$0.hasPrefix("since ") && !$0.hasPrefix("past ") } ?? false
        L = few.enumerated().map { j, x in
            Line(n: s.odd ? s.en!.1 : x.n, c: j == 0 ? C.ink : x.lev ? C.dim : C.ink2, w: j == 0 ? 2.25 : 1.25, dots: x.lev, pop: j == 0 ? pop : nil, v: Self.grid { x.at($0) },
              real: s.open ? (x.p.count <= 15 ? Array(x.p.dropLast()) : nil) : x.p.count > 1 && x.p.count <= 14 && x.x == nil ? x.p : nil, last: s.odd ? s.en!.0 : s.usd ? nil : x.v, under: j == 0 && plain && s.j.isEmpty ? s.o! : "", upTo: s.open ? s.sp : 1,
              say: { v in s.usd && x.u == "K" ? Fmt.usd(v * 1000, plus: s.day != nil) : x.label(v) })
        }
        fill = s.t.isEmpty || few.count < 2 ? 0 : s.t == "1" ? -1 : 1; close = !unit.isEmpty && !(unit == "K" && (fill != 0 || s.day != nil))
        let last = s.day.map { d in d == Days.D(Days.now()) ? min(Days.length(d), max(1, Days.since(s.made ?? Days.now()))) : Days.length(d) } ?? 0
        start = sp.start; now = sp.now(last); at = { sp.at($0, last) }
        if s.j == "now" { ring = true; now = "Today, \((s.o ?? "").split(separator: " ").first ?? "")" }; if s.j == "yest" { now = "Yesterday" }
        if time { let d = DayStore.shared.d; if let q = s.day, q == d.day, !d.over, last < Days.length(q) { end = 0.8; soon = Self.ahead(d) } }
        if s.odd { cut = s.sp; cutName = s.mk ?? ""; stop = s.stop > 0 ? s.stop : 1; band = s.band; still = true; start = ""; now = ""; end = 0.86 } else if s.open { cut = s.sp; due = s.en; now = "Now" } else if s.sp > 0 { cut = s.sp; cutName = s.mk ?? "today" }
    }
}

/** One mark: a story, or all the stories about one company or one subject. */
struct Mark: Identifiable {
    let id: String, g: Int, kind: String; var pool: [Story]
    static let index = "my:index", accounts = "my:accounts", time = "my:time"
}
enum Rack {
    /** The subjects of the world, in this order. */
    private static let world = ["Just happened", "Yesterday", "Coming up", "Markets", "Sectors", "Interest rates", "Prices", "Economy", "Oil and gold", "Overseas"]
    private static let mine = ["Your account", "Your companies", "Your book", "Your goal", "This year", "Income", "Market hours"], calls = ["Calls sold", "The hedge", "Your hedge", "Delta", "Your bets"], money = ["Margin", "Interest", "Fees"]
    /** Which mark a story belongs to, and its group. The server's own words for the three charts that Sunny draws itself lead to those. */
    static func of(_ s: Story) -> (id: String, g: Int) {
        if s.id.hasSuffix(":you") || s.id == Mark.index { return (Mark.index, 0) }; if s.id == "36" || s.id == Mark.time { return (Mark.time, 2) }; if s.id == Mark.accounts { return (Mark.accounts, 1) }
        if let c = s.co, Found.held(c) { return ("co:" + c, 4) }
        if mine.contains(s.a) { return ("me:" + (s.id.split(separator: ":").last.map(String.init) ?? s.id), 0) }
        if calls.contains(s.a) { return ("calls:" + s.id, 2) }; if money.contains(s.a) { return ("money:" + s.a, 3) }
        return ("w:" + s.a, 5)
    }
    /** All the marks of this moment. The order never depends on what he has seen. */
    static func make(_ H: Heaps, _ a: Acct) -> [Mark] {
        let own = (H.clock[AppState.shared.phase.rawValue] ?? []).filter { !$0.j.isEmpty || $0.day == Days.D(Days.now()) }, news = ((H.clock["now"] ?? []) + (H.clock["yest"] ?? [])).filter { $0.till.map { $0 > Days.now() } ?? true }
        let told = (news + own + H.big + H.home + H.money + H.now + H.all).filter { !$0.v.isEmpty }, all = ((H.odd.map { [$0] } ?? []) + told).filter(Deck.holds).map(Deck.dated), day = DayStore.shared.d
        var M: [String: Mark] = [:], order: [String] = []
        func put(_ id: String, _ g: Int, _ k: String, _ s: Story? = nil) { if M[id] == nil { M[id] = Mark(id: id, g: g, kind: k, pool: []); order.append(id) }; if let s, !M[id]!.pool.contains(where: { $0.id == s.id }) { M[id]!.pool.append(s) } }
        if day.ticks.count > 1 { put(Mark.index, 0, "The indexes") }
        if a == .T, DayStore.shared.of(.S).ticks.count > 1, DayStore.shared.of(.N).ticks.count > 1 { put(Mark.accounts, 1, "Accounts") }
        if (Pages.shared.slot(a, "timevalue", Raw.self).m?.j["x"].a.count ?? 0) > 1 { put(Mark.time, 2, "Calls sold") }
        for s in all where !(AppState.shared.hidden && s.usd && s.day != nil) { let k = of(s); if [Mark.index, Mark.time, Mark.accounts].contains(k.id) { continue }; put(k.id, k.g, k.g == 4 ? Found.names()[s.co!] ?? s.a : s.a, s) }
        for s in months(Set(M.keys)) { put("co:" + s.co!, 4, "Your company", s) }
        let rank = Dictionary((Book.model(a)?.names ?? []).enumerated().map { ("co:" + $1.t, $0) }, uniquingKeysWith: { x, _ in x }), at = Dictionary(order.enumerated().map { ($1, $0) }, uniquingKeysWith: { x, _ in x })
        func key(_ m: Mark) -> (Int, Int, Int) { (m.g, m.g == 4 ? rank[m.id] ?? 999 : m.g == 5 ? world.firstIndex(of: m.kind) ?? 99 : m.g == 3 ? money.firstIndex(of: m.kind) ?? 9 : 0, at[m.id] ?? 0) }
        return order.compactMap { M[$0] }.filter { $0.g != 4 || rank[$0.id] != nil }.sorted { key($0) < key($1) }
    }
    /** A company of his that no story is about: its last month beside SPY. */
    private static func months(_ has: Set<String>) -> [Story] {
        guard let m = Book.model(AppState.shared.every), let spy = Book.model(AppState.shared.every)?.names.first(where: { $0.t == "SPY" }) else { return [] }
        func line(_ p: Pos, _ n: String) -> Series? { let c = Facts.shared.month(p, day: m.sess); guard c.count > 15, let f = c.first, f > 0 else { return nil }; return Series(n: n, p: c.map { ($0 / f - 1) * 100 }) }
        guard let s = line(spy, "SPY") else { return [] }; let b = s.p.last!
        return m.names.compactMap { p in
            guard !has.contains("co:" + p.t), !["SPY", "TLT", "QQQ", "IWM"].contains(p.t), let l = line(p, p.nm) else { return nil }; let v = l.p.last!, w = { (x: Double) in abs(x) < 0.5 ? "barely moved" : "\(x > 0 ? "rose" : "fell") \(Int(abs(x).rounded()) == 0 ? "a little" : "\(Int(abs(x).rounded()))%")" }
            let one = "\(p.nm) \(w(v)) in a month"; return Story(id: "month:" + p.t, w: one, c: v < 0 ? "r" : "g", l: [l, s], o: "in a month", k: true, co: p.t, sig: "\(Int(v.rounded()))", a: "Your company", v: [Way(by: "S", h: one, s: "SPY \(w(b)) in the same time.")])
        }
    }
}
