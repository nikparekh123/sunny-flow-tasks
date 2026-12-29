// The sums behind Forecast that must answer while a finger is on the slider (the web's CalcModel.ts, sum for sum): every option priced
// again from its own strike, end date and volatility at zero drift, so nothing moving gives exactly zero.
import SwiftUI

nonisolated struct Opt: Sendable, Equatable { let K: Double, d: Double, q: Double, iv: Double, put: Bool; init(_ j: J) { K = j[0].d; d = j[1].d; q = j[2].d; iv = j[3].d; put = j[4].yes } }
nonisolated struct Co: Sendable, Equatable { let t: String, n: String, S: Double, sh: Double, legs: [Opt], b: [String: Double], bet: String?, w: Double; init(_ j: J) { t = j["t"].s; n = j["n"].s; S = j["S"].d; sh = j["sh"].d; legs = j["legs"].a.map { Opt($0) }; b = j["b"].o.mapValues(\.d); bet = j["bet"].str; w = j["w"].d } }
nonisolated struct Driver: Sendable, Equatable, Identifiable {
    enum Kind: String, Sendable { case bet, all, index, factor }
    let id: String, k: Kind, own: Bool, /** what the bet is called */ n: String?, /** "fall", not "falls" */ many: Bool, tk: [String], w: Double?, at: Double, pts: Bool, mx: Double, step: Double, sig: Double, ix: [Double], link: Double?, mkt: Double?
    init(_ j: J) { id = j["id"].s; k = Kind(rawValue: j["k"].s) ?? .factor; own = j["own"].yes; n = j["n"].str; many = j["many"].some ? j["many"].yes : true; tk = j["tk"].strs; w = j["w"].n; at = j["at"].d; pts = j["pts"].yes; mx = max(0.01, j["mx"].d); step = max(0.01, j["step"].d); sig = j["sig"].d; ix = ["QQQ", "SPY", "IWM"].map { j["ix"][$0].d }; link = j["link"].n; mkt = j["mkt"].n }
}
nonisolated struct Hedge: Sendable, Equatable {
    enum State: String, Sendable { case none, start, run, close }
    struct Day: Sendable, Equatable { let d: String, b: Double, h: Double }
    struct Bar: Sendable, Equatable { let d: String?, q: Double? }
    let state: State, drift: Bool, other: Bool, S: Double, asked: Double, has: Double, short: Double, legs: [Opt], calls: Int, puts: Int, fell: (d: String, q: Double)?, since: String?, gone: Int, left: Int, end: String?, quiet: Int, stay: Bool, bars: [Bar], tr: Int, now: Int, endI: Int, days: [Day], sum: (b: Double, h: Double)?
    static func == (a: Hedge, b: Hedge) -> Bool { a.state == b.state && a.drift == b.drift && a.S == b.S && a.asked == b.asked && a.has == b.has && a.bars == b.bars && a.days == b.days && a.gone == b.gone && a.stay == b.stay && a.end == b.end }
    init(_ j: J) {
        state = State(rawValue: j["state"].s) ?? .none; drift = j["drift"].yes; other = j["other"].yes; S = j["S"].d; asked = j["asked"].d; has = j["has"].d; short = j["short"].d; legs = j["legs"].a.map { Opt($0) }; calls = j["calls"].i; puts = j["puts"].i
        fell = j["fell"].some ? (j["fell"]["d"].s, j["fell"]["q"].d) : nil; since = j["since"].str; gone = j["gone"].i; left = j["left"].i; end = j["end"].str; quiet = j["quiet"].i; stay = j["stay"].yes
        bars = j["bars"].a.map { Bar(d: $0["d"].str, q: $0["q"].n) }; tr = j["tr"].n.map { Int($0) } ?? -1; now = j["now"].i; endI = j["endI"].i; days = j["days"].a.map { Day(d: $0["d"].s, b: $0["b"].d, h: $0["h"].d) }; sum = j["sum"].some ? (j["sum"]["b"].d, j["sum"]["h"].d) : nil
    }
}
nonisolated struct ForecastModel: PageModel {
    let day: String, own: Double, n: Int, holder: String?, worth: Double, keep: Double, lose: Double, q10: Double, hedge: Hedge?, drivers: [Driver], cs: [Co], check: Check?, plan: Plan?
    init(_ j: J) {
        day = j["day"].s; own = j["own"].d; n = j["n"].i; holder = j["holder"].str; worth = j["max"]["worth"].d; keep = j["max"]["keep"].d; lose = j["max"]["lose"].d; q10 = j["q10"].d
        hedge = j["hedge"].some ? Hedge(j["hedge"]) : nil; drivers = j["drivers"].a.map { Driver($0) }; cs = j["cs"].a.map { Co($0) }; check = Check(j["check"]); plan = j["plan"].some ? Plan(j["plan"]) : nil
    }
}
nonisolated enum Calc {
    private static func N(_ x: Double) -> Double { let t = 1 / (1 + (0.3275911 * abs(x)) / 2.0.squareRoot()), y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp((-x * x) / 2); return x >= 0 ? (1 + y) / 2 : (1 - y) / 2 }
    static func bs(_ S: Double, _ K: Double, _ T: Double, _ v: Double, _ put: Bool) -> Double {
        if !(T > 1e-9) || !(v > 0) { return max(0, put ? K - S : S - K) }
        let sq = v * T.squareRoot(), d1 = (log(S / K) + ((v * v) / 2) * T) / sq, c = S * N(d1) - K * N(d1 - sq); return put ? c - S + K : c
    }
    static func move(_ l: Opt, _ S: Double, _ S2: Double, _ D: Double) -> Double { let T = max(0, l.d - D) / 365; return l.q * 100 * (bs(S2, l.K, T, l.iv, l.put) - bs(S, l.K, T, l.iv, l.put)) }
    struct Span: Sendable { let k: String, l: String, n: Double, say: String }
    static let spans = [Span(k: "d", l: "1 day", n: 1, say: "in a day"), Span(k: "w", l: "1 week", n: 5, say: "over a week"), Span(k: "m", l: "1 month", n: 21, say: "over a month"), Span(k: "q", l: "1 quarter", n: 63, say: "over a quarter"), Span(k: "h", l: "6 months", n: 126, say: "over six months"), Span(k: "y", l: "1 year", n: 252, say: "over a year")]
    struct Result: Sendable { var book = 0.0, hedge = 0.0, byBet: [String: Double] = [:], byCo: [String: Double] = [:], ix: [Double] = [0, 0, 0], cut = false; var net: Double { book + hedge } }
    /** One move over one stretch: what each company, each bet, the book and the hedge make, and the three indexes. */
    static func whatIf(_ p: ForecastModel, _ d: Driver, _ amt: Double, _ span: Double) -> Result {
        let m = d.pts ? amt : amt / 100, D = span > 1 ? Fmt.half(span * 365 / 252) : 0; var r = Result()
        for c in p.cs { let S2 = c.S * (1 + max(-0.95, min(3, (c.b[d.id] ?? 0) * m))); var v = c.sh * (S2 - c.S); for l in c.legs { v += move(l, c.S, S2, D) }; r.book += v; r.byCo[c.t] = v; r.byBet[c.bet ?? "own", default: 0] += v }
        r.ix = d.ix.map { $0 * m * 100 }; guard let h = p.hedge else { return r }
        // the hedge runs only its trading days that are left, so over a longer stretch it meets that part of the move
        let run = h.state == .start ? 20 : h.stay ? span : h.left != 0 ? Double(h.left) : 1, q = r.ix[0] / 100 * min(1, run / span), Dh = span > 1 ? Fmt.half(min(run, span) * 365 / 252) : 0
        r.hedge = h.state == .none ? 0 : h.short != 0 ? h.legs.reduce(-h.short * h.S * q) { $0 + move($1, h.S, h.S * (1 + q), Dh) } : -h.asked * h.S * q; r.cut = span > run
        return r
    }
    /** How unusual a move is: its size beside the usual one-day move grown by the square root of the days. */
    static func how(_ amt: Double, _ d: Driver, _ span: Double) -> String { if amt == 0 { return "No move" }; let s = d.pts ? d.sig : d.sig * 100, z = s > 0 ? abs(amt) / (s * span.squareRoot()) : 0; return z < 1 ? "Normal" : z < 2 ? "Now and then" : z < 3 ? "Rare" : "Very rare" }
    static func and(_ a: [String]) -> String { a.count < 2 ? a.joined() : a.dropLast().joined(separator: ", ") + " and " + a[a.count - 1] }
}
