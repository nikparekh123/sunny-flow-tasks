// The live book: every option and share he holds, priced again at each new quote, so his account, the five parts, each company and the
// charts move by themselves while the market is open. The sums are the database's own (view `holdings_now`): what a leg is worth now, less what
// it was worth at the last close, plus the cash of today's trades. Prices come from the once-a-second stream when it is there, else from the
// two small tables of live prices. It only reads.
import SwiftUI

/** The five parts, always in this order. Calls and puts sold stand together. */
nonisolated enum Part: Int, CaseIterable, Sendable { case shares, bought, sold, puts, hedge
    init?(_ s: String) { switch s { case "shares": self = .shares; case "calls_bought": self = .bought; case "calls_sold", "puts_sold": self = .sold; case "puts_bought": self = .puts; case "hedge": self = .hedge; default: return nil } }
    static let names = ["Shares", "Calls bought", "Calls sold", "Puts bought", "Hedge"]
    @MainActor static let colors = [C.shares, C.callsBought, C.callsSold, C.puts, C.hedge]
}
/** One contract, the same for every account. */
nonisolated struct Contract: Hashable, Sendable { let t: String, put: Bool, k: Double, e: String }
nonisolated struct Held: Sendable {
    let b: String, t: String, part: Part, c: Contract?, q: Double, mul: Double, before: Double, cash: Double, iv: Double
    var price: Double?, delta: Double
    var value: Double { q * mul * (price ?? 0) }
    var made: Double { q == 0 ? cash - before : price == nil ? 0 : value - before + cash }
}
nonisolated struct Quote: Sendable, Equatable { let px: Double, mv: Double? }
/** Everything at one moment. */
nonisolated struct Shot: Sendable {
    let at: Date, legs: [Held], px: [String: Quote], base: [String: Double]
    /** Is this today's book? Overnight the broker's new report moves the base of every sum one day on. */
    let today: Bool
    func of(_ a: Acct) -> [Held] { a == .T ? legs : legs.filter { $0.b == a.rawValue } }
    func parts(_ a: Acct) -> [Double] { var v = [Double](repeating: 0, count: 5); for l in of(a) { v[l.part.rawValue] += l.made }; return v }
    func made(_ a: Acct) -> Double { of(a).reduce(0) { $0 + $1.made } }
    func base(_ a: Acct) -> Double { a == .T ? base.values.reduce(0, +) : base[a.rawValue] ?? 0 }
    func company(_ a: Acct, _ t: String) -> [Double] { var v = [Double](repeating: 0, count: 5); for l in of(a) where l.t == t { v[l.part.rawValue] += l.made }; return v }
    /** What the calls sold are worth now. */
    func sold(_ a: Acct) -> Double { -of(a).filter { $0.part == .sold }.reduce(0) { $0 + $1.value } }
}

@Observable final class Live {
    static let shared = Live()
    private(set) var now: Shot?
    enum From { case none, table, stream }
    private(set) var from = From.none
    /** Goes up by one at every new price. */
    private(set) var beat = 0

    @ObservationIgnored private var legs: [Held] = []
    @ObservationIgnored private var px: [String: Quote] = [:]
    @ObservationIgnored private var base: [String: Double] = [:]
    @ObservationIgnored private var ids: [String: Contract] = [:]
    @ObservationIgnored private var since = ""
    @ObservationIgnored private var gotLegs = Date.distantPast
    @ObservationIgnored private var last = Date.distantPast
    @ObservationIgnored private var loop: Task<Void, Never>?
    @ObservationIgnored private var hot: LiveStream?
    @ObservationIgnored private var asked = Set<Contract>()
    @ObservationIgnored private var gotTables = Date.distantPast

    func start() {
        guard loop == nil else { return }
        loop = Task {
            while !Task.isCancelled {
                let open = Days.moment() == .open || Days.justClosed()
                if legs.isEmpty || (open && Days.now().timeIntervalSince(gotLegs) > 120) { await book() }
                let W = Set(legs.compactMap(\.c))
                if !open || W != asked { hot?.stop(); hot = nil }   // closed, or a trade changed what he holds
                if open, hot == nil, !W.isEmpty, let u = LiveStream.address { asked = W; hot = LiveStream(u, Array(W)) { [weak self] in self?.stream($0) }; hot?.go() }
                // the tables still come once a minute beside the stream: they carry each option's delta
                if open, !(hot?.good ?? false) || Date().timeIntervalSince(gotTables) > 60 { await tables() } else if !open, now == nil { await tables() }
                if !open, from != .none { from = .none }
                try? await Task.sleep(for: .seconds(open ? 5 : 60), tolerance: .milliseconds(300))
            }
        }
    }
    func drop() { loop?.cancel(); loop = nil; hot?.stop(); hot = nil; legs = []; px = [:]; base = [:]; ids = [:]; now = nil; since = ""; gotLegs = .distantPast }
    /** A trade came in, or the Mac woke up. */
    func again() { gotLegs = .distantPast }

    /** What he holds, with yesterday's worth of each leg. Asked for every two minutes, it changes only after a trade. */
    private func book() async {
        let B = AppState.shared.accts.filter { $0 != .T }.map(\.rawValue); guard !B.isEmpty else { return }
        async let h = API.shared.get("holdings_now?select=book_id,ticker,leg,kind,strike,expiry,qty,multiplier,price,value_before,cash,delta_shares,iv,since&book_id=in.(\(B.joined(separator: ",")))&order=book_id,ticker,leg,strike,expiry"), d = API.shared.get("account_days?select=book_id,day,value&day=lt.\(Days.today())&order=day.desc&limit=12")
        guard let H = (try? await h).flatMap({ J(data: $0) }), let D = (try? await d).flatMap({ J(data: $0) }), !H.a.isEmpty else { return }
        legs = H.a.compactMap { r in
            guard let p = Part(r["leg"].s) else { return nil }; let k = r["kind"].s, q = r["qty"].num, mul = r["multiplier"].num
            return Held(b: r["book_id"].s, t: r["ticker"].s, part: p, c: k == "share" ? nil : Contract(t: r["ticker"].s, put: k == "put", k: r["strike"].num, e: r["expiry"].s), q: q, mul: mul, before: r["value_before"].num, cash: r["cash"].num, iv: r["iv"].num, price: r["price"].number, delta: r["delta_shares"].num)
        }
        var b: [String: Double] = [:]; for r in D.a where b[r["book_id"].s] == nil { b[r["book_id"].s] = r["value"].num }
        base = b.filter { B.contains($0.key) }; since = H.a.map { $0["since"].s }.min() ?? ""; gotLegs = Days.now()
        let W = Set(legs.compactMap(\.c)); if !W.isSubset(of: Set(ids.values)) { await contracts(W) }
        push()
    }
    /** Which row of live prices belongs to which contract: the newest row of each. */
    private func contracts(_ W: Set<Contract>) async {
        var best: [Contract: (String, String)] = [:], n = 0
        while n < 6 {
            guard let j = (try? await API.shared.get("option_greeks_live?select=option_trade_id,captured_at,option_trades(ticker,option_type,strike,expiry)&last_mark=not.is.null&order=option_trade_id&limit=1000&offset=\(n * 1000)")).flatMap({ J(data: $0) }) else { return }
            for r in j.a { let o = r["option_trades"], c = Contract(t: o["ticker"].s.uppercased(), put: o["option_type"].s == "put", k: o["strike"].num, e: o["expiry"].s), at = r["captured_at"].s; if W.contains(c), at > best[c]?.1 ?? "" { best[c] = (r["option_trade_id"].s, at) } }
            if j.a.count < 1000 { break }; n += 1
        }
        ids = Dictionary(best.map { ($0.value.0, $0.key) }, uniquingKeysWith: { a, _ in a })
    }
    /** The two small tables: rewritten every 15 seconds while the market is open. */
    private func tables() async {
        guard !ids.isEmpty else { return }
        async let a = API.shared.get("ticker_quotes_live?select=ticker,spot,day_change_pct,captured_at&limit=1000"), b = API.shared.get("option_greeks_live?select=option_trade_id,last_mark,delta,captured_at&option_trade_id=in.(\(ids.keys.sorted().joined(separator: ",")))")
        guard let A = (try? await a).flatMap({ J(data: $0) }), let B = (try? await b).flatMap({ J(data: $0) }) else { Pages.shared.lost(); return }
        Pages.shared.reached(); gotTables = Date(); let hot = hot?.good ?? false
        var moved = false, top = ""
        for r in A.a { let t = r["ticker"].s.uppercased(), q = Quote(px: r["spot"].num, mv: r["day_change_pct"].number); top = max(top, r["captured_at"].s); if q.px > 0, px[t] != q, !hot || px[t] == nil { px[t] = q; moved = true } }
        var m: [Contract: (Double, Double)] = [:]; for r in B.a { if let c = ids[r["option_trade_id"].s], let v = r["last_mark"].number { m[c] = (v, r["delta"].num) } }
        if hot { for i in legs.indices { if let c = legs[i].c, let v = m[c] { legs[i].delta = v.1 * legs[i].q * legs[i].mul } }; return }   // newer prices are already here
        price(m); if let d = Days.date(top) { last = d }
        if from != .table { from = .table }
        if moved || !m.isEmpty { push() }
    }
    private func price(_ m: [Contract: (Double, Double)]) {
        for i in legs.indices { if let c = legs[i].c { if let v = m[c] { legs[i].price = v.0; legs[i].delta = v.1 * legs[i].q * legs[i].mul } } else if let q = px[legs[i].t] { legs[i].price = q.px } }
    }
    /** One second of the stream: only what changed. */
    private func stream(_ s: LiveStream.Beat) {
        for (t, q) in s.shares { px[t] = Quote(px: q, mv: px[t].flatMap { o in o.mv.map { ((1 + $0 / 100) * q / o.px - 1) * 100 } }) }
        for i in legs.indices { if let c = legs[i].c { if let v = s.options[c] { legs[i].price = v } } else if let q = px[legs[i].t] { legs[i].price = q.px } }
        last = Debug.url == nil ? s.at : Days.now(); if from != .stream { from = .stream }; push()
    }
    private func push() {
        guard !legs.isEmpty else { return }
        let d = Days.D(Days.now()), t = !Days.shut(d) && Days.mins(Days.now()) >= 570 && since >= Days.prev(d).iso && since < d.iso
        now = Shot(at: last == .distantPast ? Days.now() : last, legs: legs, px: px, base: base, today: t); beat += 1
        if t, Days.moment() == .open { DayStore.shared.live(now!) }
    }
}
nonisolated extension J {
    /** The database writes exact numbers as words. */
    var number: Double? { n ?? str.flatMap { Double($0) } }
    var num: Double { number ?? 0 }
}
nonisolated extension Days {
    /** Minutes since 9:30 at which the market closes that day. */
    static func length(_ q: D) -> Double { early(q) ? 210 : 390 }
    static func since(_ t: Date) -> Double { let c = cal.dateComponents([.hour, .minute, .second], from: t); return Double(c.hour! * 60 + c.minute!) + Double(c.second!) / 60 - 570 }
    /** The few minutes after the close in which the last prices still come in. */
    static func justClosed(_ t: Date = now()) -> Bool { let q = D(t), m = since(t); return !shut(q) && m >= length(q) && m < length(q) + 7 }
    /** "11:20 AM" from the minutes since 9:30. */
    static func clock(at m: Double) -> String { let t = Int(m.rounded()) + 570, h = t / 60; return "\((h + 11) % 12 + 1):\(String(format: "%02d", t % 60)) \(h < 12 ? "AM" : "PM")" }
    /** The moment of a day, from a New York clock. */
    static func date(_ d: D, _ mins: Double) -> Date { cal.date(from: DateComponents(year: d.y, month: d.m, day: d.d, hour: 9, minute: 30))!.addingTimeInterval(mins * 60) }
}
