// One day of his book, as the chart on Home shows it: what each of the five parts had made every five minutes, the indexes beside it, the
// companies that moved a lot, and what is still to come. Before the open, after the close and at weekends it is the last full day.
import SwiftUI

nonisolated struct Tick: Sendable, Equatable { let m: Double, v: [Double]; var made: Double { v.reduce(0, +) } }
/** A company that rose or fell more than 5% or 10%, at the minute it did. */
nonisolated struct Turn: Sendable, Equatable, Identifiable { let m: Double, t: String, nm: String, up: Bool, far: Int, say: String; var id: String { t + "\(far)" } }
nonisolated struct Ahead: Sendable, Equatable { let m: Double, time: String, name: String, needs: Bool }
nonisolated struct DayModel: Sendable, Equatable {
    var day = Days.D(1970, 1, 1), base = 0.0, ticks: [Tick] = [], ix: [String: [CGPoint]] = [:], turns: [Turn] = [], ahead: [Ahead] = []
    /** The day is over: the whole line is there and nothing is still to come. */
    var over = true
    var last: Double { ticks.last?.m ?? 0 }
    /** The five parts at a minute, on the straight line between two readings. */
    func parts(_ m: Double) -> [Double] { Self.mid(ticks, m) }
    func made(_ m: Double) -> Double { parts(m).reduce(0, +) }
    func index(_ t: String, _ m: Double) -> Double? {
        guard let L = ix[t], let f = L.first else { return nil }; if m <= f.x { return f.y }
        var a = 0, b = L.count - 1; if m >= L[b].x { return L[b].y }
        while b - a > 1 { let c = (a + b) / 2; if L[c].x <= m { a = c } else { b = c } }
        let p = L[a], q = L[b]; return q.x == p.x ? q.y : p.y + (q.y - p.y) * (m - p.x) / (q.x - p.x)
    }
    private static func mid(_ T: [Tick], _ m: Double) -> [Double] {
        guard let f = T.first else { return [0, 0, 0, 0, 0] }; if m <= f.m { return f.v }
        var a = 0, b = T.count - 1; if m >= T[b].m { return T[b].v }
        while b - a > 1 { let c = (a + b) / 2; if T[c].m <= m { a = c } else { b = c } }
        let p = T[a], q = T[b], k = q.m == p.m ? 1 : (m - p.m) / (q.m - p.m); return zip(p.v, q.v).map { $0 + ($1 - $0) * k }
    }
}

@Observable final class DayStore {
    static let shared = DayStore()
    private var days: [Acct: DayModel] = [:]
    /** The day of the account on screen, and the day of everything together (the menu bar's). */
    var d: DayModel { days[AppState.shared.acct] ?? DayModel() }
    func of(_ a: Acct) -> DayModel { days[a] ?? DayModel() }
    var all: DayModel { days[AppState.shared.every] ?? DayModel() }
    /** Nothing was ever read, so there is no line to draw. */
    private(set) var none = false
    /** It has looked once, so what is here is all there is. */
    private(set) var ready = false
    static let indexes = ["QQQ", "SPY", "IWM"]

    @ObservationIgnored private var loop: Task<Void, Never>?
    @ObservationIgnored private var got: [String: [CGPoint]] = [:]
    @ObservationIgnored private var rows: [String: [Tick]] = [:]
    @ObservationIgnored private var cos: [String: [Double: [String: [Double]]]] = [:]
    @ObservationIgnored private var mine: [Acct: [Tick]] = [:]
    @ObservationIgnored private var cross: [String: (Double, Bool, Int)] = [:]
    @ObservationIgnored private var seen = Date.distantPast
    @ObservationIgnored private var events: J?
    @ObservationIgnored private var shown = Days.D(1970, 1, 1)
    @ObservationIgnored private var kept = false
    @ObservationIgnored private var asked = Days.D(1970, 1, 1)
    @ObservationIgnored private var skip = 0
    @ObservationIgnored private var answered = false
    @ObservationIgnored private var wrote = Date.distantPast

    /** The day on the chart: today once it has a first reading, else the last full one. */
    static func which(_ t: Date = Days.now()) -> Days.D { let q = Days.D(t); return !Days.shut(q) && Days.since(t) >= 5 ? q : Days.prev(q) }
    func start() {
        guard loop == nil else { return }
        loop = Task {
            while !Task.isCancelled {
                // a day without a single reading (a feed that stood still) is passed over, up to five days back
                let first = Self.which(); if first != asked { asked = first; skip = 0 }
                var day = first; for _ in 0..<skip { day = Days.prev(day) }; if day != shown { empty(); shown = day }
                if !kept { kept = true; if let r = await Self.read(), r.day == day, all.ticks.isEmpty { days[AppState.shared.every] = r } }
                await load(day); if !ready { ready = true }
                if rows.isEmpty, answered, skip < 5, first != Days.D(Days.now()) { skip += 1; if skip < 5 { continue }; none = true } else if !rows.isEmpty, none { none = false }
                let open = Days.moment() == .open || Days.justClosed()
                try? await Task.sleep(for: .seconds(open ? 60 : 180), tolerance: .seconds(2))
            }
        }
    }
    func drop() { loop?.cancel(); loop = nil; empty(); days = [:]; kept = false; ready = false; shown = Days.D(1970, 1, 1) }
    private func empty() { got = [:]; rows = [:]; cos = [:]; mine = [:]; cross = [:]; runs = [:]; seen = .distantPast; events = nil; answered = false }

    private func rest(_ path: String) async -> J? { (try? await API.shared.get(path)).flatMap { J(data: $0) } }
    private func load(_ day: Days.D) async {
        let B = AppState.shared.accts.filter { $0 != .T }.map(\.rawValue); guard !B.isEmpty else { return }
        let a = Days.date(day, -1), z = Days.date(day, Days.length(day) + 7), iso = { (t: Date) in t.ISO8601Format() }
        // his five parts, every five minutes. The reading of 9:30 itself is left out: the options' first quotes are not settled yet
        let from = rows.values.compactMap { $0.last?.m }.min().map { Days.date(day, $0 + 0.5) } ?? Days.date(day, 2)
        async let T = rest("account_ticks?select=book_id,at,value,made,shares,calls_bought,calls_sold,puts_bought,puts_sold,hedge,by_company&book_id=in.(\(B.joined(separator: ",")))&at=gte.\(iso(from))&at=lte.\(iso(z))&order=at,book_id&limit=1000")
        if events == nil { events = await rest("macro_events?select=event_date,event_time,name,importance,early_close,is_holiday&event_date=eq.\(day.iso)&order=event_time") }
        if let j = await T { answered = true
            for r in j.a {
                guard let t = Days.date(r["at"].s) else { continue }; let b = r["book_id"].s, m = (Days.since(t) * 10).rounded() / 10
                rows[b, default: []].append(Tick(m: m, v: [r["shares"].num, r["calls_bought"].num, r["calls_sold"].num + r["puts_sold"].num, r["puts_bought"].num, r["hedge"].num]))
                if bases[b] == nil || bases[b]!.0 != day { bases[b] = (day, r["value"].num - r["made"].num) }
                for (c, x) in r["by_company"].o { var v = [0.0, 0, 0, 0, 0]; for (k, n) in x.o { if let p = Part(k) { v[p.rawValue] += n.num } }; cos[b, default: [:]][m, default: [:]][c] = v }
            }
        }
        if ended?.0 != day { await close(day) }
        for t in Self.indexes { await index(t, day, iso(a), iso(z)) }
        await movers(day, iso(Days.date(day, 0)), iso(z))
        build(day)
    }
    @ObservationIgnored private var bases: [String: (Days.D, Double)] = [:]
    /** What each index closed at the day before, from its real trades. The option feed goes by its own close, up to a sixth of a percent off, and the same index would show two moves on one page. */
    @ObservationIgnored private var ended: (Days.D, [String: Double])?
    private func close(_ day: Days.D) async {
        guard let j = await rest("market_live?select=symbol,regular_price,regular_change_pct,regular_time&symbol=in.(\(Self.indexes.joined(separator: ",")))") else { return }; var o: [String: Double] = [:]
        for r in j.a { if let q = Days.date(r["regular_time"].s), Days.D(q) == day, r["regular_price"].num > 0, let c = r["regular_change_pct"].number { o[r["symbol"].s] = r["regular_price"].num / (1 + c / 100) } }
        guard !o.isEmpty else { return }; ended = (day, o)
    }
    /** The index beside him: a reading every half minute, thinned to one a minute for the drawing. */
    private func index(_ t: String, _ day: Days.D, _ a: String, _ z: String) async {
        for _ in 0..<4 {
            let from = got[t]?.last.map { Days.date(day, Double($0.x) + 0.02).ISO8601Format() } ?? a
            guard let j = await rest("ticker_quotes?select=captured_at,spot,day_change_pct&ticker=eq.\(t)&captured_at=gt.\(from)&captured_at=lte.\(z)&day_change_pct=not.is.null&order=captured_at&limit=1000") else { return }
            for r in j.a { if let q = Days.date(r["captured_at"].s), let v = r["day_change_pct"].number { let e = ended?.0 == day ? ended?.1[t] : nil; got[t, default: []].append(CGPoint(x: Days.since(q), y: e.map { (r["spot"].num / $0 - 1) * 100 } ?? v)) } }
            if j.a.count < 1000 { return }
        }
    }
    /** The first minute at which a company stood more than 5% or 10% away and stayed there for two minutes: a wild quote at the open is no move. */
    private func movers(_ day: Days.D, _ a: String, _ z: String) async {
        var from = seen == .distantPast ? a : seen.ISO8601Format()
        for _ in 0..<8 {
            guard let j = await rest("ticker_quotes?select=ticker,captured_at,day_change_pct&captured_at=gte.\(from)&captured_at=lte.\(z)&or=(day_change_pct.gte.5,day_change_pct.lte.-5)&order=captured_at,ticker&limit=1000") else { return }
            for r in j.a {
                guard let q = Days.date(r["captured_at"].s), let v = r["day_change_pct"].number else { continue }; let t = r["ticker"].s.uppercased(), m = Days.since(q); seen = max(seen, q); guard m >= 1 else { continue }
                for n in [5, 10] where abs(v) >= Double(n) && cross["\(t)\(n)"] == nil {
                    let k = "\(t)\(n)\(v > 0)"; if let o = runs[k], m - o.1 < 1.4 { runs[k] = (o.0, m); if m - o.0 >= 2 { cross["\(t)\(n)"] = (o.0, v > 0, n) } } else { runs[k] = (m, m) }
                }
            }
            if j.a.count < 1000 { return }; from = seen.ISO8601Format()
        }
    }
    /** For each company and line: since when it is past it, and when that was last seen. */
    @ObservationIgnored private var runs: [String: (Double, Double)] = [:]
    /** The newest prices from the live book: the line goes on by itself between two readings. */
    func live(_ s: Shot) {
        let day = Days.D(s.at); guard day == shown, day == Days.D(Days.now()), Days.moment() == .open || Days.justClosed() else { return }
        let m = min(Days.length(day), Days.since(s.at)); guard m >= 5 else { return }
        for (t, q) in s.px where Self.indexes.contains(t) { if let v = q.mv, let l = got[t]?.last, Double(l.x) < m { got[t]!.append(CGPoint(x: m, y: v)) } }   // only once the day so far is there, or it would never be asked for
        for l in Set(s.legs.map(\.t)) { if let v = s.px[l]?.mv { for n in [5, 10] where abs(v) >= Double(n) && cross["\(l)\(n)"] == nil { let k = "\(l)\(n)\(v > 0)"; if let o = runs[k], m - o.1 < 1.4 { runs[k] = (o.0, m); if m - o.0 >= 2 { cross["\(l)\(n)"] = (o.0, v > 0, n) } } else { runs[k] = (m, m) } } } }
        for a in AppState.shared.accts { let t = Tick(m: m, v: s.parts(a)); if let x = mine[a]?.last, m - x.m < 0.2, mine[a]!.count > 1 { mine[a]![mine[a]!.count - 1] = t } else { mine[a, default: []].append(t) } }
        build(day)
    }

    private func build(_ day: Days.D) {
        var X: [String: [CGPoint]] = [:]; let end = CGFloat(Days.length(day))
        for t in Self.indexes { let L = (got[t] ?? []).filter { $0.x >= 0 && $0.x <= end }; var o: [CGPoint] = [CGPoint(x: 0, y: L.first?.y ?? 0)]; for p in L where p.x - o[o.count - 1].x >= 0.9 || p == L.last { o.append(p) }; if L.count > 1 { X[t] = o } }
        for a in AppState.shared.accts { one(a, day, X) }
    }
    private func one(_ a: Acct, _ day: Days.D, _ X: [String: [CGPoint]]) {
        let B = a == .T ? ["S", "N"] : [a.rawValue], now = Days.now(), today = day == Days.D(now), end = Days.length(day), over = !today || Days.since(now) >= end
        // only the minutes that every account has
        guard let f = rows[B[0]], !f.isEmpty else { return }; var T = [Tick(m: 0, v: [0, 0, 0, 0, 0])]
        let R = B.dropFirst().map { b in Dictionary((rows[b] ?? []).map { ($0.m, $0.v) }, uniquingKeysWith: { _, n in n }) }
        for x in f where x.m <= end + 6 { var v = x.v, ok = true; for r in R { if let w = r[x.m] { v = zip(v, w).map(+) } else { ok = false } }; if ok { T.append(Tick(m: min(x.m, end), v: v)) } }
        if let l = T.last, T.count > 1 { T = T.filter { $0.m < l.m } + [l] }
        if let l = T.last { let more = (mine[a] ?? []).filter { $0.m > l.m }; T += more }
        if over, let z = final(a, day) { T = T.filter { $0.m < end } + [Tick(m: end, v: z)] }
        var n = DayModel(); n.day = day; n.ticks = T; n.over = over; n.base = B.compactMap { bases[$0]?.1 }.reduce(0, +); n.ix = X
        n.turns = turns(a, B, end); n.ahead = over ? [] : ahead(day, end)
        if n != days[a] { days[a] = n; if a == AppState.shared.every, Date.now.timeIntervalSince(wrote) > 30 || n.over { wrote = .now; Task { await Self.write(n) } } }
    }
    /** After the close the account goes on with the prices after hours, as everywhere on Sunny: the last point is the page's own five numbers. */
    private func final(_ a: Acct, _ day: Days.D) -> [Double]? {
        guard let s = Pages.shared.slot(a, "sundial", SundialModel.self).m, s.sess == day.iso, let l = s.legs["d"], l.v.count == 5 else { return nil }
        return l.v.map { $0 ?? 0 }
    }
    private func ahead(_ day: Days.D, _ end: Double) -> [Ahead] {
        var L: [Ahead] = []; let m = Days.since(Days.now())
        for e in events?.a ?? [] where !e["is_holiday"].yes && !e["early_close"].yes && e["importance"].d >= 2 {
            let p = e["event_time"].s.split(separator: ":").compactMap { Double($0) }; guard p.count >= 2 else { continue }; let x = p[0] * 60 + p[1] - 570
            if x > m, x < end { let nm = e["name"].s; L.append(Ahead(m: x, time: Days.clock(at: x), name: nm.firstIndex(of: "(").map { nm[..<$0].trimmingCharacters(in: .whitespaces) } ?? nm, needs: true)) }
        }
        return Array(L.prefix(2)) + [Ahead(m: end, time: Days.clock(at: end), name: "The close", needs: false)]
    }
    /** At most six, the ones that moved his money most. A company that went through 5% and 10% within twenty minutes stands there once. */
    private func turns(_ a: Acct, _ B: [String], _ end: Double) -> [Turn] {
        let nm = Found.names(); var L: [(Turn, Double)] = []
        var held = Set((Live.shared.now?.of(a) ?? []).map(\.t)), M = Set<Double>()
        for b in B { for (m, x) in cos[b] ?? [:] { M.insert(m); held.formUnion(x.keys) } }
        for (k, x) in cross {
            let t = String(k.prefix { !$0.isNumber }); guard held.contains(t), !Self.indexes.contains(t), x.0 < end - 1 else { continue }
            if x.2 == 5, let far = cross["\(t)10"], far.0 - x.0 < 20, far.1 == x.1 { continue }
            let at = M.filter { $0 >= x.0 }.min() ?? M.max() ?? 0, n = nm[t] ?? t; var v = [0.0, 0, 0, 0, 0]; for b in B { for (i, y) in (cos[b]?[at]?[t] ?? []).enumerated() { v[i] += y } }
            L.append((Turn(m: x.0, t: t, nm: n, up: x.1, far: x.2, say: Self.words(n, x.1, x.2, v)), v.map(abs).max() ?? 0))
        }
        return L.sorted { $0.1 > $1.1 }.prefix(6).map(\.0).sorted { $0.m == $1.m ? $0.t < $1.t : $0.m < $1.m }
    }
    /** What happened, and what it did to him. Facts only, it never says what to do. */
    nonisolated static func words(_ n: String, _ up: Bool, _ far: Int, _ v: [Double]) -> String {
        let a = "\(n) \(up ? "rose" : "fell") more than \(far)%.", sh = v[0] + v[1], all = v.reduce(0, +)
        if !up, sh < -50 {
            if v[3] >= -sh { return a + " Your puts covered all of it." }; if v[3] >= -sh / 2 { return a + " Your puts covered most." }
            if v[2] >= -sh { return a + " The calls you sold covered all of it." }; if v[2] >= -sh / 2 { return a + " The calls you sold covered most." }
            if all < -50 { return a + " You lost {\(short(-all))} on it." }
        }
        if up, sh > 50 { if -v[2] >= sh { return a + " The calls you sold took all of it." }; if -v[2] >= sh / 2 { return a + " The calls you sold took most of it." }; if all > 50 { return a + " You made {\(short(all))} on it." } }
        return a
    }
    nonisolated private static func short(_ v: Double) -> String { Fmt.short(v) }

    // ---- kept for the next opening, sealed ----
    @concurrent nonisolated private static func write(_ d: DayModel) async {
        let j: [String: Any] = ["day": d.day.iso, "base": d.base, "over": d.over, "t": d.ticks.map { [$0.m] + $0.v }, "ix": d.ix.mapValues { $0.map { [Double($0.x), Double($0.y)] } }, "turns": d.turns.map { [$0.m, $0.t, $0.nm, $0.up, $0.far, $0.say] as [Any] }, "ahead": d.ahead.map { [$0.m, $0.time, $0.name, $0.needs] as [Any] }]
        if let x = try? JSONSerialization.data(withJSONObject: j) { Kept.write("day", x) }
    }
    @concurrent nonisolated private static func read() async -> DayModel? {
        guard let j = Kept.read("day").flatMap({ J(data: $0) }), let day = Days.D(iso: j["day"].s) else { return nil }
        var d = DayModel(); d.day = day; d.base = j["base"].d; d.over = j["over"].yes; d.ticks = j["t"].a.map { Tick(m: $0[0].d, v: Array($0.nums.dropFirst())) }; d.ix = j["ix"].o.mapValues { $0.a.map { CGPoint(x: $0[0].d, y: $0[1].d) } }
        d.turns = j["turns"].a.map { Turn(m: $0[0].d, t: $0[1].s, nm: $0[2].s, up: $0[3].yes, far: $0[4].i, say: $0[5].s) }; d.ahead = j["ahead"].a.map { Ahead(m: $0[0].d, time: $0[1].s, name: $0[2].s, needs: $0[3].yes) }
        return d.ticks.count > 1 && d.ticks.allSatisfy { $0.v.count == 5 } ? d : nil
    }
}
