// The live book: every option and share he holds, priced again at each new quote, so his account, the five parts, each company and the
// charts move by themselves while the market is open. The sums are the database's own (view `holdings_now`): what a leg is worth now, less what
// it was worth at the last close, plus the cash of today's trades. Prices come from the two small tables of live prices. It only reads.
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
    /** What the account is worth, in whole dollars. Together is the two of them added up, so the three always fit. */
    func value(_ a: Acct) -> Double { a == .T ? base.keys.reduce(0) { $0 + (Acct(rawValue: $1).map(value) ?? 0) } : (base(a) + made(a)).rounded() }
    func company(_ a: Acct, _ t: String) -> [Double] { var v = [Double](repeating: 0, count: 5); for l in of(a) where l.t == t { v[l.part.rawValue] += l.made }; return v }
    /** What the calls sold are worth now. */
    func sold(_ a: Acct) -> Double { -of(a).filter { $0.part == .sold }.reduce(0) { $0 + $1.value } }
}

@Observable final class Live {
    static let shared = Live()
    private(set) var now: Shot?
    /** Prices are coming in. */
    private(set) var from = false
    /** Goes up by one at every new price. */
    private(set) var beat = 0

    @ObservationIgnored private var legs: [Held] = []
    @ObservationIgnored private var px: [String: Quote] = [:]
    /** The last real trades, written every minute, and the option feed's own prices of the last minutes. */
    @ObservationIgnored private var trades: [String: Trade] = [:]
    @ObservationIgnored private var seen: [String: [(at: Date, px: Double)]] = [:]
    @ObservationIgnored private var gotTrades = Date.distantPast
    @ObservationIgnored private var show: [String: Quote] = [:]
    private struct Trade { let at: Date, px: Double, prev: Double }
    @ObservationIgnored private var base: [String: Double] = [:]
    @ObservationIgnored private var ids: [String: Contract] = [:]
    @ObservationIgnored private var since = ""
    @ObservationIgnored private var gotLegs = Date.distantPast
    @ObservationIgnored private var last = Date.distantPast
    @ObservationIgnored private var loop: Task<Void, Never>?

    func start() {
        guard loop == nil else { return }
        loop = Task {
            while !Task.isCancelled {
                let open = Days.moment() == .open || Days.justClosed()
                if legs.isEmpty || (open && Days.now().timeIntervalSince(gotLegs) > 120) { await book() }
                if open || now == nil { await tables() }
                if !open, from { from = false }
                try? await Task.sleep(for: .seconds(open ? 5 : 60), tolerance: .milliseconds(300))
            }
        }
    }
    func drop() { loop?.cancel(); loop = nil; legs = []; px = [:]; trades = [:]; seen = [:]; show = [:]; gotTrades = .distantPast; base = [:]; ids = [:]; now = nil; since = ""; gotLegs = .distantPast }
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
        Pages.shared.reached()
        var moved = false, top = ""
        for r in A.a { let t = r["ticker"].s.uppercased(), q = Quote(px: r["spot"].num, mv: r["day_change_pct"].number); top = max(top, r["captured_at"].s); if q.px > 0, px[t] != q { px[t] = q; moved = true } }
        var m: [Contract: (Double, Double)] = [:]; for r in B.a { if let c = ids[r["option_trade_id"].s], let v = r["last_mark"].number { m[c] = (v, r["delta"].num) } }
        price(m); if let d = Days.date(top) { last = d }
        if Days.now().timeIntervalSince(gotTrades) > 25 { await real() }; if shown() { moved = true }
        if !from { from = true }
        if moved || !m.isEmpty { push() }
    }
    /** What a company really traded at. The option feed makes its own price of a share: good every 15 seconds, but up to a third of a percent off. */
    private func real() async {
        guard let j = (try? await API.shared.get("market_live?select=symbol,regular_price,regular_change_pct,regular_time&regular_price=not.is.null&limit=1000")).flatMap({ J(data: $0) }) else { return }
        gotTrades = Days.now()
        for r in j.a { if let d = Days.date(r["regular_time"].s), r["regular_price"].num > 0, let c = r["regular_change_pct"].number { trades[r["symbol"].s.uppercased()] = Trade(at: d, px: r["regular_price"].num, prev: r["regular_price"].num / (1 + c / 100)) } }
    }
    /** The price and the move he sees: the real trade, and between two of them the way the option feed went since. The sums stay the database's own. */
    private func shown() -> Bool {
        let t = Days.now(); var out: [String: Quote] = [:]
        for (k, q) in px {
            var L = seen[k] ?? []; if L.last?.px != q.px { L.append((last, q.px)); L.removeAll { last.timeIntervalSince($0.at) > 300 }; seen[k] = L }
            guard let r = trades[k], t.timeIntervalSince(r.at) < 240 || Days.moment() != .open, let was = L.last(where: { $0.at <= r.at }) ?? L.first, was.px > 0 else { out[k] = q; continue }
            let v = Days.moment() == .open ? r.px * q.px / was.px : r.px; out[k] = Quote(px: v, mv: (v / r.prev - 1) * 100)
        }
        if out == show { return false }; show = out; return true
    }
    private func price(_ m: [Contract: (Double, Double)]) {
        for i in legs.indices { if let c = legs[i].c { if let v = m[c] { legs[i].price = v.0; legs[i].delta = v.1 * legs[i].q * legs[i].mul } } else if let q = px[legs[i].t] { legs[i].price = q.px } }
    }
    private func push() {
        guard !legs.isEmpty else { return }
        // from 9:31: in the first minute the options have no real prices yet, and the account would show a loss or a gain that is not there
        let d = Days.D(Days.now()), t = !Days.shut(d) && Days.mins(Days.now()) >= 571 && since >= Days.prev(d).iso && since < d.iso
        now = Shot(at: last == .distantPast ? Days.now() : last, legs: legs, px: show.isEmpty ? px : show, base: base, today: t); beat += 1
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
