//
//  SundialCollar.swift
//  Sunny
//
//  The collar page's data (handoff 2026-12-16-collar, Dec 17 final; the same reply as the web's Collar.tsx): one call to
//  the `sundial` edge function per account, {"mode":"collar","account": a | b | ab}, with the signed-in user's token. The
//  server works out every number (the book and its month, the four cards, Sundial's read and facts, each name's legs,
//  delta, ten days and sentence, the bets, the book metrics); this file words it once per reply, off the main thread,
//  and the view lays it out. Sundial never sizes a trade or names an exact strike (since 17 Dec a sell card says about
//  how far out: 70% on a runner, 30% on a slower name).
//  Updates: on appear and on an account change, then every 15 s while the market is open (60 s when it is shut), only
//  while the Sundial tab is in front and the app is active.
//

import SwiftUI
import Observation
import Supabase
import Auth

// MARK: - What the server sends

nonisolated struct SCReply: Decodable, Equatable, Sendable {
    let build: String?
    let at: String?
    let day: String?
    let acct: String?
    let label: String?
    /// open, closed, premarket, holiday, weekend
    let state: String?
    let sess: String?
    let prev: String?
    let syncAt: String?
    let positions: Double?
    let book: Book?
    let kpi: Kpi?
    let metrics: Metrics?
    let names: [Name]?
    /// Sundial's read: the paragraph and the facts under it.
    let said: String?
    let facts: [Fact]?
    let bets: [Bet]?
    let month: Month?
    let rules: Rules?

    struct Book: Decodable, Equatable, Sendable { let value: Double?; let change: Double?; let pct: Double? }
    struct Kpi: Decodable, Equatable, Sendable {
        struct ML: Decodable, Equatable, Sendable { let v: Double?; let was: Double?; let gone: Double?; let gonePct: Double? }
        struct Worth: Decodable, Equatable, Sendable { let v: Double?; let was: Double?; let worth: Double?; let worthWas: Double?; let worthDay: Double?
            /// calls only: what the calls still open were sold for (17 Dec)
            let open: Double? }
        struct RB: Decodable, Equatable, Sendable { let v: Double?; let was: Double?; let corr: Double?; let corrWas: Double? }
        let maxLoss: ML?; let putCost: Worth?; let callsKept: Worth?; let bets: RB?
    }
    struct Metrics: Decodable, Equatable, Sendable {
        struct Cov: Decodable, Equatable, Sendable { let putCost: Double?; let maxLoss: Double? }
        struct End: Decodable, Equatable, Sendable { let t: String; let name: String; let ex: String }
        struct Corr: Decodable, Equatable, Sendable { let avg: Double?; let equal: Double?; let size: Double? }
        struct Ratio: Decodable, Equatable, Sendable { let shares: Double?; let calls: Double? }
        struct Cover: Decodable, Equatable, Sendable { let puts: Double?; let shares: Double? }
        /// The book's delta in dollars, the value of all shares, and the names in danger.
        struct BookDelta: Decodable, Equatable, Sendable { let usd: Double?; let shares: Double?; let danger: [String]?; let low: [String]?; let neg: [String]?; let high: [String]? }
        let maxLoss: Double?; let noFloor: Double?; let putCost: Double?; let callsKept: Double?
        let covered: Cov?; let drop10: Double?; let floorEnds: [End]?; let corr: Corr?; let callsRatio: Ratio?; let putCover: Cover?
        let delta: BookDelta?
    }
    struct Fact: Decodable, Equatable, Sendable { let l: String; let v: String; let tone: String? }
    struct Bet: Decodable, Equatable, Sendable { let id: String; let names: [String]; let money: Double?; let moneyBuy: Double? }
    struct Month: Decodable, Equatable, Sendable {
        struct Bar: Decodable, Equatable, Sendable { let d: String; let usd: Double?; let pct: Double? }
        let label: String?; let usd: Double?; let pct: Double?; let bars: [Bar]?
    }
    struct Rules: Decodable, Equatable, Sendable {
        struct Sell: Decodable, Equatable, Sendable { let under: Double?; let line: Double? }
        let sell: [Sell]?; let buy: Double?; let ivHigh: Double?; let earnSoon: Double?
        /// Since 17 Dec each name's lines are k of its normal days (buy is null then).
        let k: Double?
    }
    struct Day: Decodable, Equatable, Sendable { let d: String; let r: Double }
    struct Leg: Decodable, Equatable, Sendable { let K: Double; let ex: String; let q: Double; let paid: Double?; let now: Double? }
    struct Earn: Decodable, Equatable, Sendable { let d: String; let est: Bool? }
    /// Share delta (§5.5): shares + puts (negative) − calls sold, in shares; `per` is that over the shares held.
    struct Delta: Decodable, Equatable, Sendable {
        let shares: Double?; let sold: Double?; let puts: Double?; let danger: Bool?; let short: Bool?; let per: Double?
        /// the stock's safe range in share delta (server SAFE, 18 Dec) and where the delta sits: ok, low, high, co (calls only), none
        let lo: Double?; let hi: Double?; let zone: String?
    }
    struct Name: Decodable, Equatable, Sendable {
        let t: String; let name: String
        let price: Double?; let move: Double?
        let shares: Double?; let callsSold: Double?; let callsBought: Double?; let puts: Double?; let putsNeed: Double?
        let offHigh: Double?; let fair: Double?; let buyBelow: Double?; let noFair: String?
        let avgCost: Double?; let since: Double?; let sinceUsd: Double?; let callsSince: Double?
        let soldIn: Double?; let kept: Double?; let soldWorth: Double?
        let iv: Double?; let ivUsual: Double?; let line: Double?
        /// The name's normal day in % and how far out a sell card's call goes (70 on a runner, 30 on a slower name).
        let nd: Double?; let callOut: Double?
        let sell: Bool?; let buy: Bool?
        let earn: Earn?; let earnDays: Double?
        let why2: String?
        let delta: Delta?
        let days: [Day]?
        let money: Double?; let moneyBuy: Double?
        let putLegs: [Leg]?; let callLegs: [Leg]?; let boughtLegs: [Leg]?

        var mv: Double { move ?? 0 }
        var sh: Double { shares ?? 0 }
        var px: Double { price ?? 0 }
        var sold: Int { Int(callsSold ?? 0) }
        var bought: Int { Int(callsBought ?? 0) }
        /// Bought calls only: no shares held (Uber).
        var callsOnly: Bool { sh == 0 && bought > 0 }
    }
}

// MARK: - Words and numbers (the web's)

nonisolated enum SCF {
    /// "12,345"
    static func cm(_ x: Double) -> String {
        guard x.isFinite else { return "0" }
        let v = Int(x.rounded()), a = String(abs(v))
        var out = ""
        for (i, ch) in a.reversed().enumerated() { if i > 0 && i % 3 == 0 { out.append(",") }; out.append(ch) }
        return (v < 0 ? "−" : "") + String(out.reversed())
    }
    static func sgn(_ x: Double) -> String { x < 0 ? "−" : "+" }
    /// A price: "$92.20", "$1,234".
    static func px(_ x: Double) -> String { "$" + (x >= 1000 ? cm(x) : String(format: "%.2f", x)) }
    /// A strike: "$87.5", "$275".
    static func kS(_ v: Double) -> String {
        v.truncatingRemainder(dividingBy: 1) == 0 ? "$\(Int(v))" : "$" + String(format: "%.2f", v).replacingOccurrences(of: #"0$"#, with: "", options: .regularExpression)
    }
    /// The big figures: "$1.50M", "$266K" from $100K up, "$57.6K", "$840".
    static func kV(_ x: Double) -> String {
        let a = abs(x)
        let s = a >= 1e6 ? String(format: "%.2fM", a / 1e6) : a >= 1e5 ? "\(Int((a / 1000).rounded()))K" : a >= 1000 ? String(format: "%.1fK", a / 1000) : cm(a)
        return (x < 0 ? "−" : "") + "$" + s
    }
    /// "+$12.3K", "−$840"
    static func sV(_ x: Double) -> String { sgn(x) + kV(abs(x)) }
    /// "+1.2%", "−0.4%"; a change that rounds to nothing reads "0.0%" with no sign.
    static func pc(_ x: Double, _ d: Int = 1) -> String {
        let s = String(format: "%.\(d)f", abs(x))
        return Double(s) == 0 ? s + "%" : sgn(x) + s + "%"
    }
    static func p1(_ x: Double) -> String { String(format: "%.1f%%", x) }
    /// One place, no trailing ".0": "45", "3.6".
    static func n1(_ x: Double) -> String { let s = String(format: "%.1f", x); return s.hasSuffix(".0") ? String(s.dropLast(2)) : s }
    static func plural(_ n: Int, _ one: String, _ many: String) -> String { "\(cm(Double(n))) \(n == 1 ? one : many)" }
    static func andL(_ xs: [String]) -> String { xs.count < 2 ? xs.joined() : xs.dropLast().joined(separator: ", ") + " and " + xs.last! }
    /// Share delta in shares, never a decimal, always signed (Nik, 18 Dec: plus or minus, 'low' when heading to negative).
    static func dS(_ v: Double) -> String { v > 0 ? "+" + cm(v) : v < 0 ? "−" + cm(-v) : "0" }

    /// Dollar amounts behind the privacy switch are wrapped in these two marks; the view masks or drops them.
    static let o = "\u{E000}", c = "\u{E001}"
    static func hid(_ s: String) -> String { o + s + c }

    private static let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    private static let days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    private static func ymd(_ iso: String) -> (Int, Int, Int)? {
        let p = iso.prefix(10).split(separator: "-")
        guard p.count == 3, let y = Int(p[0]), let m = Int(p[1]), let d = Int(p[2]), (1...12).contains(m) else { return nil }
        return (y, m, d)
    }
    /// "3 Dec"
    static func dm(_ iso: String) -> String { guard let (_, m, d) = ymd(iso) else { return iso }; return "\(d) \(months[m - 1])" }
    /// "15 Jan 2027"
    static func dmy(_ iso: String) -> String { guard let (y, _, _) = ymd(iso) else { return iso }; return "\(dm(iso)) \(y)" }
    /// "Jan 2028"
    static func my(_ iso: String) -> String { guard let (y, m, _) = ymd(iso) else { return iso }; return "\(months[m - 1]) \(y)" }
    /// "Monday" for a calendar date
    static func weekday(_ iso: String) -> String {
        guard let (y, m, d) = ymd(iso) else { return "" }
        var cal = Calendar(identifier: .gregorian); cal.timeZone = TimeZone(identifier: "UTC")!
        guard let dt = cal.date(from: DateComponents(year: y, month: m, day: d, hour: 12)) else { return "" }
        return days[cal.component(.weekday, from: dt) - 1]
    }
}

// MARK: - One position, worded (§5.4, §10)

nonisolated enum SCKind: Equatable, Sendable { case sell, buy, tbl }

/// One rung of the phone's ladder: highest price on top, evenly spaced. Rails: 0 none, 1 the band, 2 a hairline.
nonisolated struct SCRung: Equatable, Sendable {
    let l1: String, l2: String
    let now: Bool, call: Bool
    var ra = 0, rb = 0
}
/// The tiny strip, on one scale for every row (half the price to three times it, log): x in 0...100.
nonisolated struct SCMini: Equatable, Sendable {
    let now: Double
    let band: ClosedRange<Double>?
    let puts: [Double], calls: [Double]
}
/// One of the four columns: label, bold line, result (x colours it: good news green), grey line.
nonisolated struct SCCol: Equatable, Sendable { let l: String; let a: String; let x: Double?; let res: String; let s: String }
/// One context item: label, value, note; a dot when it wants a look (red when in danger).
nonisolated struct SCCtx: Equatable, Sendable { let l: String; let v: String; let s: String; let dot: Bool; var red = false }
nonisolated struct SCStatus: Equatable, Sendable { let st: String; let sub: String; let strong: Bool }

nonisolated struct SCPos: Equatable, Sendable, Identifiable {
    let n: SCReply.Name
    var id: String { n.t }
    let kind: SCKind
    let co: Bool
    let dz: Bool
    /// Since bought: the shares' %, or the calls' for a calls-only name.
    let since: Double?
    // the Every position card
    let cSinceUsd: String
    let cTodayUsd: String
    let cDelta: String
    /// the card (handoff 2026-12-18): status word, out of range or not, the range in words, the line under the delta,
    /// and the calls facts
    let cZone: String
    let cBad: Bool
    let cRange: String?
    let cOf: String
    let cCallsSub: String
    let cWorth: String
    let cSoldFor: String
    /// under the stock's safe range (danger since 18 Dec): said "below range" in the list and the table
    let dLow: Bool
    // the list row
    let sub: String
    let mini: SCMini?
    // the position view
    let st: SCStatus
    let ladder: [SCRung]
    let ladderAl: String
    let cols: [SCCol]
    let ctx: [SCCtx]
    let bars: [Double]
    let barsAl: String

    init(_ n: SCReply.Name, rules: SCReply.Rules?) {
        self.n = n
        kind = n.sell == true ? .sell : n.buy == true ? .buy : .tbl
        co = n.callsOnly
        dz = n.delta?.danger == true
        since = n.since ?? (co ? n.callsSince : nil)
        let S = n.px, dsh = n.delta?.shares ?? 0
        cSinceUsd = n.sh > 0 ? SCF.hid(SCF.sV(n.sinceUsd ?? 0)) : "no shares"
        cTodayUsd = n.sh > 0 ? SCF.hid(SCF.sV(n.sh * S * n.mv / (100 + n.mv))) : "no shares"
        cDelta = SCF.dS(dsh)
        dLow = dz
        let zone = n.delta?.zone ?? (n.sh > 0 ? "ok" : "none")
        cZone = ["ok": "In range", "low": "Below range", "high": "Above range", "co": "Calls only"][zone] ?? "No shares"
        cBad = zone == "low" || zone == "high"
        cRange = Self.rangeW(n.delta)
        cOf = n.sh > 0 ? "of \(SCF.cm(n.sh)) shares" : co ? "shares, from the calls" : "shares, from the options"
        cCallsSub = n.sold == 0 ? "none yet" : n.sh <= 0 ? "no shares under them" : String(format: "%.1f× its shares", Double(n.sold) * 100 / n.sh)
        cWorth = n.sold > 0 ? SCF.hid(SCF.kV(n.soldWorth ?? 0)) : "None"
        cSoldFor = n.sold > 0 ? "sold for " + SCF.hid(SCF.kV(n.soldIn ?? 0)) : "no calls open"
        let callsW = n.sold > 0 ? "\(SCF.plural(n.sold, "call", "calls"))\(co ? " sold" : "")" : "No calls"
        sub = callsW + (dz || n.iv == nil ? "" : " · IV \(Int(((n.iv ?? 0) * 100).rounded()))%") + (dz ? "" : " · delta \(cDelta)")   // in danger the view adds it in red

        let puts = Self.byK(n.putLegs ?? []), calls = Self.byK(n.callLegs ?? []), bought = Self.byK(n.boughtLegs ?? [])
        // the tiny strip
        if S > 0 {
            let X: (Double) -> Double = { v in max(0, min(100, log(v / S / 0.5) / log(6) * 100)) }
            let b0 = puts.last.map { X($0.K) } ?? X(S), b1 = calls.first.map { X($0.K) } ?? X(S)
            mini = SCMini(now: X(S), band: puts.isEmpty && calls.isEmpty ? nil : min(b0, b1)...max(b0, b1),
                          puts: puts.map { X($0.K) }, calls: calls.map { X($0.K) })
        } else { mini = nil }

        // the ladder: every level a row, highest on top; the rail is the band between the put and the first call
        var mk: [(v: Double, r: SCRung)] = []
        for p in puts {
            mk.append((p.K, SCRung(l1: "\(SCF.kS(p.K)) put × \(Int(p.q))",
                                   l2: p.K < S ? "Floor · \(Int(((1 - p.K / S) * 100).rounded()))% below now" : "Floor · now is \(Int(((1 - S / p.K) * 100).rounded()))% under it",
                                   now: false, call: false)))
        }
        if !co && n.sh > 0, let a = n.avgCost, a > 0 {
            mk.append((a, SCRung(l1: "\(SCF.px(a)) avg cost", l2: "You are \(SCF.pc(n.since ?? 0))", now: false, call: false)))
        }
        for b in bought { mk.append((b.K, SCRung(l1: "\(SCF.kS(b.K)) call bought × \(Int(b.q))", l2: SCF.my(b.ex), now: false, call: false))) }
        for k in calls {
            mk.append((k.K, SCRung(l1: "\(SCF.kS(k.K)) call × \(Int(k.q))", l2: S > 0 ? "\(SCF.pc((k.K / S - 1) * 100, 0)) · \(SCF.my(k.ex))" : SCF.my(k.ex), now: false, call: true)))
        }
        mk.append((S, SCRung(l1: "\(SCF.px(S)) now", l2: "\(SCF.pc(n.mv)) today", now: true, call: false)))
        let ord = mk.enumerated().sorted { $0.element.v != $1.element.v ? $0.element.v > $1.element.v : $0.offset < $1.offset }.map(\.element)
        let lo = puts.last?.K ?? -.infinity, hi = calls.first?.K ?? .infinity
        let inB: (Double) -> Bool = { $0 <= hi && $0 >= lo }
        ladder = ord.enumerated().map { i, m in
            var r = m.r
            r.ra = i == 0 ? 0 : inB(m.v) && inB(ord[i - 1].v) ? 1 : 2
            r.rb = i == ord.count - 1 ? 0 : inB(m.v) && inB(ord[i + 1].v) ? 1 : 2
            return r
        }
        ladderAl = "\(n.name) position: " + ladder.map { "\($0.l1), \($0.l2)" }.joined(separator: "; ")

        cols = Self.columns(n, co: co, puts: n.putLegs ?? [], calls: n.callLegs ?? [], bought: n.boughtLegs ?? [], rules: rules)
        ctx = Self.context(n, co: co, dz: dz, rules: rules)
        st = Self.status(n, kind, co: co, rules: rules)
        bars = (n.days ?? []).map(\.r)
        barsAl = "\(n.name), the last ten days: " + bars.map { SCF.pc($0) }.joined(separator: ", ")
    }

    /// Strikes added up across expiries, lowest first.
    static func byK(_ ls: [SCReply.Leg]) -> [(K: Double, q: Double, ex: String)] {
        var m: [Double: (K: Double, q: Double, ex: String)] = [:]
        for l in ls { var g = m[l.K] ?? (l.K, 0, l.ex); g.q += l.q; if l.ex < g.ex { g.ex = l.ex }; m[l.K] = g }
        return m.values.sorted { $0.K < $1.K }
    }
    static func avg(_ ls: [SCReply.Leg], _ f: (SCReply.Leg) -> Double?) -> Double {
        let q = ls.reduce(0) { $0 + $1.q }
        return q > 0 ? ls.reduce(0) { $0 + (f($1) ?? 0) * $1.q } / q : 0
    }
    static func ivHi(_ n: SCReply.Name, _ hiR: Double) -> Bool { if let i = n.iv, let u = n.ivUsual { return i > u * hiR }; return false }
    static func perH(_ n: SCReply.Name) -> Double { n.sh > 0 ? Double(n.sold) * 100 / n.sh : 0 }
    /// What the calls sold have paid of this name's puts, in %.
    static func paidFor(_ n: SCReply.Name) -> Int? {
        let c = (n.putLegs ?? []).reduce(0) { $0 + ($1.paid ?? 0) * $1.q * 100 }
        return n.sold > 0 && c > 0 ? Int(((n.kept ?? 0) / c * 100).rounded()) : nil
    }

    /// Four columns: shares (or calls bought), puts bought, calls sold, the whole position.
    static func columns(_ n: SCReply.Name, co: Bool, puts: [SCReply.Leg], calls: [SCReply.Leg], bought: [SCReply.Leg], rules: SCReply.Rules?) -> [SCCol] {
        let S = n.px, pK = byK(puts), cK = byK(calls)
        let shP = n.sh > 0 && n.avgCost != nil ? n.sh * (S - (n.avgCost ?? 0)) : 0
        let putP = puts.reduce(0) { $0 + (($1.now ?? 0) - ($1.paid ?? 0)) * $1.q * 100 }
        let callP = calls.reduce(0) { $0 + (($1.paid ?? 0) - ($1.now ?? 0)) * $1.q * 100 }
        let boughtP = bought.reduce(0) { $0 + (($1.now ?? 0) - ($1.paid ?? 0)) * $1.q * 100 }
        let boughtC = bought.reduce(0) { $0 + ($1.paid ?? 0) * $1.q * 100 }
        let base = co ? boughtC : n.sh * (n.avgCost ?? 0) + (n.sh > 0 ? boughtC : 0)
        let tot = shP + putP + callP + boughtP
        var C: [SCCol] = []
        if co {
            let pd = avg(bought, \.paid), nw = avg(bought, \.now), q = bought.reduce(0) { $0 + $1.q }, r = pd > 0 ? (nw / pd - 1) * 100 : 0
            C.append(SCCol(l: "Calls bought", a: "\(Int(q)) at \(byK(bought).map { SCF.kS($0.K) }.joined(separator: " · "))", x: r, res: SCF.pc(r),
                           s: "Paid \(SCF.px(pd)) each, worth \(SCF.px(nw)) now · no shares held"))
        } else {
            C.append(SCCol(l: "Shares", a: n.avgCost.map { "\(SCF.cm(n.sh)) at \(SCF.hid(SCF.px($0)))" } ?? SCF.cm(n.sh), x: n.since ?? 0,
                           res: "\(SCF.pc(n.since ?? 0)) · \(SCF.hid(SCF.sV(shP)))", s: "Average cost, against \(SCF.px(S)) now"))
        }
        if !puts.isEmpty {
            let pd = avg(puts, \.paid), nw = avg(puts, \.now), r = pd > 0 ? (nw / pd - 1) * 100 : 0
            let exs = Array(Set(puts.map(\.ex))).sorted()
            C.append(SCCol(l: "Puts bought",
                           a: pK.count > 1 ? "\(Int(puts.reduce(0) { $0 + $1.q })) at \(pK.map { SCF.kS($0.K) }.joined(separator: " · "))" : "\(Int(pK[0].q)) at \(SCF.kS(pK[0].K))",
                           x: r, res: SCF.pc(r, 0),
                           s: "Paid \(SCF.px(pd)), worth \(SCF.px(nw)) now · end \(exs.count > 1 ? "\(SCF.dmy(exs[0])) to \(SCF.dmy(exs[exs.count - 1]))" : SCF.dmy(exs[0]))"))
        } else {
            C.append(SCCol(l: "Puts bought", a: "None", x: nil, res: "", s: co || n.sh == 0 ? "No shares, so no puts" : "No floor under these shares"))
        }
        if !calls.isEmpty {
            let sd = avg(calls, \.paid), nw = avg(calls, \.now), r = sd > 0 ? (1 - nw / sd) * 100 : 0
            let list = cK.map { "\(SCF.kS($0.K)) × \(Int($0.q))" }.joined(separator: " · ")
            let took = calls.reduce(0) { $0 + ($1.paid ?? 0) * $1.q * 100 }
            C.append(SCCol(l: "Calls sold", a: cK.count > 2 ? "\(n.sold) at \(cK.count) strikes" : list, x: r,
                           res: r < 0 ? "\(Int(abs(r).rounded()))% against you" : "\(SCF.pc(r, 0)) kept",
                           s: "\(cK.count > 2 ? "\(list). " : "")Sold for \(SCF.px(sd)), \(SCF.px(nw)) to buy back now · \(SCF.hid(SCF.kV(took))) taken in"))
        } else {
            let line = n.line ?? rules?.sell?.first?.line ?? 5
            C.append(SCCol(l: "Calls sold", a: "None", x: nil, res: "", s: co ? "None sold yet" : "None sold yet. Its line is \(SCF.n1(line))% in a day, 2 of its normal days."))
        }
        let nb = Int(bought.reduce(0) { $0 + $1.q })
        let parts = co ? "Calls bought and sold together" : nb > 0 ? "Shares, puts, calls sold and \(nb) calls bought together" : "Shares, puts and calls together"
        C.append(SCCol(l: "Whole position", a: SCF.hid(SCF.sV(tot)), x: tot, res: base > 0 ? SCF.pc(tot / base * 100) : "", s: parts))
        return C
    }

    /// The context items, one per line on the phone; delta in shares, red in danger (§5.5).
    static func context(_ n: SCReply.Name, co: Bool, dz: Bool, rules: SCReply.Rules?) -> [SCCtx] {
        let hiR = rules?.ivHigh ?? 1.2, soon = rules?.earnSoon ?? 14
        let iv = n.iv.map { Int(($0 * 100).rounded()) }, us = n.ivUsual.map { Int(($0 * 100).rounded()) }
        let hi = ivHi(n, hiR)
        let ivW = n.iv == nil ? "" : us == nil ? "no usual level yet" : "usual \(us!)%\(hi ? " · high" : (n.iv ?? 0) < (n.ivUsual ?? 0) * 0.9 ? " · low" : "")"
        let ed = Int(n.earnDays ?? 0)
        var X: [SCCtx] = [
            n.earn.map { SCCtx(l: "Earnings", v: SCF.dm($0.d), s: "in \(SCF.plural(ed, "day", "days"))\($0.est == true ? ", expected" : "")", dot: Double(ed) <= soon) }
                ?? SCCtx(l: "Earnings", v: "None", s: "", dot: false),
            SCCtx(l: "IV", v: iv.map { "\($0)%" } ?? "None", s: ivW, dot: hi),
            n.fair.map { SCCtx(l: "Fair value", v: "$\(Int($0.rounded()))", s: "buy below $\(Int((n.buyBelow ?? $0 * 0.7).rounded()))", dot: false) }
                ?? SCCtx(l: "Fair value", v: "None", s: n.noFair.map { $0.prefix(1).lowercased() + $0.dropFirst() } ?? "", dot: false),
            SCCtx(l: "Size", v: n.money.map { SCF.p1($0) } ?? "No shares", s: n.money == nil ? "" : "of the book", dot: false),
        ]
        let dsh = n.delta?.shares ?? 0, rw = Self.rangeW(n.delta)
        X.append(SCCtx(l: "Delta", v: SCF.dS(dsh), s: rw.map { (dz ? "below its range, " : "range ") + $0 } ?? "", dot: dz, red: dz))
        return X
    }

    /// The safe range in words: "−90 to 1,500"; nil with no shares.
    static func rangeW(_ d: SCReply.Delta?) -> String? {
        guard let lo = d?.lo, let hi = d?.hi else { return nil }
        return (lo < 0 ? "−" : "") + SCF.cm(abs(lo)) + " to " + SCF.cm(hi)
    }

    /// The rounded strip at the top of the position view: filled when it matters.
    static func status(_ n: SCReply.Name, _ kind: SCKind, co: Bool, rules: SCReply.Rules?) -> SCStatus {
        let pay = paidFor(n), hiR = rules?.ivHigh ?? 1.2
        if kind == .buy {
            let off = n.offHigh.map { "\(Int($0.rounded()))% off its 1-year high" } ?? ""
            guard let bb = n.buyBelow, bb > 0 else {
                return SCStatus(st: "No fair value to judge it by", sub: [n.noFair ?? "", off].filter { !$0.isEmpty }.joined(separator: " · "), strong: false)
            }
            let under = n.px <= bb
            return SCStatus(st: under ? "\(max(1, Int(((1 - n.px / bb) * 100).rounded())))% under its buy-below price of $\(Int(bb.rounded()))"
                                      : "\(Int(((n.px / bb - 1) * 100).rounded()))% above its buy-below price of $\(Int(bb.rounded()))",
                            sub: ["Fair value $\(Int((n.fair ?? 0).rounded()))", off].filter { !$0.isEmpty }.joined(separator: " · "), strong: under)
        }
        if co { return SCStatus(st: "Calls only", sub: "\(n.bought) bought, \(n.sold) sold. No shares.", strong: false) }
        let per = String(format: "%.1f", perH(n))
        let calls = n.sold > 0 ? "\(SCF.plural(n.sold, "call", "calls")) sold on \(SCF.cm(n.sh)) shares, \(per) per 100" : "No calls sold yet on \(SCF.cm(n.sh)) shares"
        if kind == .sell {
            let iv = n.iv.map { Int(($0 * 100).rounded()) }, us = n.ivUsual.map { Int(($0 * 100).rounded()) }, hi = ivHi(n, hiR)
            let lost = SCF.hid(SCF.kV(-(n.kept ?? 0)))
            return SCStatus(st: iv == nil ? "Volatility not read yet" : "Volatility \(iv!)%\(hi ? ", high for it" : "") (\(us == nil ? "no usual level yet" : "usual \(us!)%"))",
                            sub: "Past its \(SCF.n1(n.line ?? 5))% line" + (n.nd.map { ", 2 normal days of \(SCF.n1($0))%" } ?? "")
                                + " · " + (n.callOut.map { "1 call a year out, about \(Int($0.rounded()))% above · " } ?? "") + calls + (n.sold == 0 ? "" : pay == nil ? " · no puts to pay for" : pay! <= 0 ? " · calls sold have lost \(lost) since the book began" : " · they have paid for \(pay!)% of its puts"),
                            strong: hi)
        }
        let lost = SCF.hid(SCF.kV(-(n.kept ?? 0)))
        return SCStatus(st: n.sold > 0 ? "\(SCF.plural(n.sold, "call", "calls")) sold, \(per) per 100 shares" : "No calls sold yet",
                        sub: n.sold > 0 ? (pay == nil ? "No puts to pay for." : pay! <= 0 ? "Calls sold have lost \(lost) since the book began, so none of its puts are paid for yet." : "They have paid for \(pay!)% of this name's puts.")
                                        : "\(SCF.plural(Int(n.sh), "share", "shares")), \(SCF.plural(Int(n.puts ?? 0), "put", "puts")) bought.",
                        strong: false)
    }
}

// MARK: - The top cards (§4.2, 17 Dec): a story in three steps on one bar scale, then Real bets

/// A bar segment's colour: grey (all exposed), red (left to lose), green (what the calls took in), soft green (what
/// the puts cover), or nothing.
nonisolated enum SCBarC: Equatable, Sendable { case clear, gray, red, grn, soft }
/// One bar on the value of all shares (= 1): a first part, a second part, and the rest.
nonisolated struct SCBar: Equatable, Sendable {
    let a: Double, ac: SCBarC
    let b: Double, bc: SCBarC
    let rest: SCBarC
}
/// A label and a number.
nonisolated struct SCPair: Equatable, Sendable { let l: String; let v: String }
/// A smaller label and number under the bar, with an optional coloured note (`tone` +1 good, −1 bad, 0 grey).
nonisolated struct SCX: Equatable, Sendable { let l: String; let v: String; let s: String; let tone: Int }
/// One card: step and title, today's change (+1 good news, −1 bad), one or two big numbers, maybe the bar and two
/// smaller numbers, then what they add up to.
nonisolated struct SCCard: Equatable, Sendable, Identifiable {
    let step: String?
    let title: String
    let td: String?
    let tdTone: Int
    let big: [SCPair]
    let bar: SCBar?
    let x: [SCX]
    let res: String
    let resS: String
    var id: String { title }
}

// MARK: - The model (built once per reply)

nonisolated enum SCSort: String, CaseIterable, Sendable {
    case mv, size, iv, dl, earn
    var label: String { switch self { case .mv: "Today"; case .size: "Size"; case .iv: "IV"; case .dl: "Delta"; case .earn: "Earnings" } }
}

nonisolated struct SCModel: Equatable, Sendable {
    let r: SCReply
    /// Up past its own line (highest volatility first), down past it (biggest drop first).
    let sells: [SCPos]
    let buys: [SCPos]
    /// Every other position, in each sort order.
    let rest: [SCSort: [SCPos]]
    let restKeys: Set<String>
    /// Every position, best since bought first, and its grey line.
    let every: [SCPos]
    let everySub: String
    let cards: [SCCard]
    let lineW: String
    let todaySub: String
    let bets: [Bet]
    let tiles: [Tile]
    let alHead: String
    let alNote: String
    let metrics: [Metric]

    /// One bet: names that move together (`own`: names that move with nothing else, grey).
    struct Bet: Equatable, Sendable, Identifiable {
        let id: String; let own: Bool; let hue: Int; let money: Double; let buy: Double
        let title: String; let list: String
    }
    /// A tile, laid out in the phone's 330 × 400 frame and scaled to the card's width when drawn.
    struct Tile: Equatable, Sendable, Identifiable {
        let id: String; let bet: String; let hue: Int; let own: Bool
        let r: CGRect
        let nm: String; let v: String
        /// 2 big (13 pt, name and share), 1 small (9.5 pt, ticker and share), 0 tiny (ticker), −1 none
        let size: Int
    }
    struct Metric: Equatable, Sendable { let l: String; let d: String; let v: String }

    static let tmW: CGFloat = 330, tmH: CGFloat = 400

    init(_ r: SCReply) {
        self.r = r
        let ns = r.names ?? [], rules = r.rules
        let ps = ns.map { SCPos($0, rules: rules) }
        let ix = Dictionary(ps.enumerated().map { ($0.element.n.t, $0.offset) }, uniquingKeysWith: { a, _ in a })
        func sorted(_ xs: [SCPos], _ by: (SCPos, SCPos) -> Bool?) -> [SCPos] {
            xs.sorted { a, b in by(a, b) ?? ((ix[a.n.t] ?? 0) < (ix[b.n.t] ?? 0)) }
        }
        func cmp(_ a: Double, _ b: Double, asc: Bool = false) -> Bool? { a == b ? nil : asc ? a < b : a > b }
        sells = sorted(ps.filter { $0.kind == .sell }) { a, b in cmp(a.n.iv ?? 0, b.n.iv ?? 0) ?? cmp(a.n.mv, b.n.mv) }
        buys = sorted(ps.filter { $0.kind == .buy }) { a, b in cmp(a.n.mv, b.n.mv, asc: true) }
        let others = ps.filter { $0.kind == .tbl }
        restKeys = Set(others.map(\.n.t))
        var rs: [SCSort: [SCPos]] = [:]
        rs[.mv] = sorted(others) { a, b in cmp(a.n.mv, b.n.mv) }
        rs[.size] = sorted(others) { a, b in cmp(a.n.money ?? 0, b.n.money ?? 0) }
        rs[.iv] = sorted(others) { a, b in cmp(a.n.iv ?? -1, b.n.iv ?? -1) }
        // Delta: the lowest share of its own shares first; calls-only names last
        rs[.dl] = sorted(others) { a, b in cmp(a.n.delta?.per ?? 9, b.n.delta?.per ?? 9, asc: true) }
        rs[.earn] = sorted(others) { a, b in cmp(a.n.earnDays ?? 999, b.n.earnDays ?? 999, asc: true) }
        rest = rs

        every = sorted(ps) { a, b in cmp(a.since ?? -1e9, b.since ?? -1e9) }
        let up = ps.filter { ($0.since ?? -1) >= 0 }.count
        let out = ps.filter { $0.cBad }.count
        everySub = ps.isEmpty ? "" : "\(up) up, \(ps.count - up) down · " + (out > 0 ? "\(out) outside \(out == 1 ? "its" : "their") delta range" : "every delta in range")

        cards = Self.cards(r)

        let lines = (rules?.sell ?? []).compactMap(\.line)
        lineW = lines.isEmpty ? "5% to 7%" : "\(SCF.n1(lines.min()!))% to \(SCF.n1(lines.max()!))%"
        let s = r.sess ?? "", last = "\(SCF.weekday(s)) \(SCF.dm(s)), the last session"
        switch r.state {
        case "open": todaySub = "Live · against yesterday's close"
        case "closed": todaySub = "Closed · moves at the close"
        case "premarket": todaySub = "Before the open · \(last)"
        case "holiday": todaySub = "Market holiday · \(last)"
        default: todaySub = "Weekend · \(last)"
        }

        // Allocation: the book split into bets first, then each bet into its names; colour = the bet
        let byT = Dictionary(ns.map { ($0.t, $0) }, uniquingKeysWith: { a, _ in a })
        let money: (String) -> Double = { byT[$0]?.money ?? 0 }
        let inBets = (r.bets ?? []).filter { $0.names.contains { money($0) > 0 } }
        let real = inBets.filter { $0.id != "own" }.sorted { ($0.money ?? 0) > ($1.money ?? 0) }, own = inBets.filter { $0.id == "own" }
        var bs: [Bet] = [], members: [[SCReply.Name]] = []
        for (k, b) in (real + own).enumerated() {
            let isOwn = b.id == "own"
            let ms = b.names.compactMap { byT[$0] }.filter { ($0.money ?? 0) > 0 }.sorted { ($0.money ?? 0) > ($1.money ?? 0) }
            members.append(ms)
            bs.append(Bet(id: b.id, own: isOwn, hue: isOwn ? -1 : k, money: b.money ?? ms.reduce(0) { $0 + ($1.money ?? 0) }, buy: b.moneyBuy ?? 0,
                          title: isOwn ? "On their own" : "Moves with \(ms.first?.name ?? "")",
                          list: (isOwn ? ms : Array(ms.dropFirst())).map(\.name).joined(separator: ", ")))
        }
        bets = bs
        var ts: [Tile] = []
        let R1 = Self.squarify(bs.map(\.money), Self.tmW, Self.tmH)
        for (gi, g) in bs.enumerated() where gi < R1.count {
            let b = R1[gi], ms = members[gi], R2 = Self.squarify(ms.map { $0.money ?? 0 }, b.width, b.height)
            for (i, n) in ms.enumerated() where i < R2.count {
                let q = R2[i]
                let big = q.width >= 70 && q.height >= 54, sm = !big && q.width >= 38 && q.height >= 30, xs = !big && !sm && q.width >= 34 && q.height >= 16
                let fits = CGFloat(n.name.count) * 7.6 <= q.width - 22
                ts.append(Tile(id: n.t, bet: g.id, hue: g.hue, own: g.own, r: q.offsetBy(dx: b.minX, dy: b.minY),
                               nm: big && fits ? n.name : n.t, v: xs ? "" : SCF.p1(n.money ?? 0), size: big ? 2 : sm ? 1 : xs ? 0 : -1))
            }
        }
        tiles = ts
        let rl = bs.filter { !$0.own }, realP = rl.reduce(0) { $0 + $1.money }
        let lead = { (i: Int) in members[i].first?.name ?? "" }
        alHead = rl.isEmpty ? "No two names move closely together."
            : rl.count == 1 ? "One group of names moves together and holds \(SCF.p1(realP)) of the money. It moves with \(lead(0))."
            : "\(rl.count) groups of names move together and hold \(SCF.p1(realP)) of the money. The largest moves with \(lead(0)): \(SCF.p1(rl[0].money))."
        let co = ns.filter(\.callsOnly).map(\.name)
        alNote = co.isEmpty ? "Tap a bet to single it out."
            : "\(SCF.andL(co)) \(co.count > 1 ? "are" : "is") calls only, so \(co.count > 1 ? "they have" : "it has") no tile. Tap a bet to single it out."

        metrics = Self.metricRows(r)
    }

    /// 1 what is at risk with nothing in place, 2 what the puts take off, 3 what the calls pay back, all on one bar scale
    /// (the value of all shares), then Real bets. Left to lose = max loss (floored shares down to their put strike, put
    /// cost, bought calls' cost) + shares with no put under them, exposed all the way down (Nik, 17 Dec: "use $449K,
    /// max loss plus no floor"). Green is good news and red is bad, whichever way it moved.
    private static func cards(_ r: SCReply) -> [SCCard] {
        let k = r.kpi, ml = k?.maxLoss, pt = k?.putCost, ck = k?.callsKept, rb = k?.bets, m = r.metrics
        let H = SCF.hid
        let tone: (Double) -> Int = { abs($0) < 0.5 ? 0 : $0 > 0 ? 1 : -1 }
        let pv: Double = pt?.v ?? 0, worth: Double = pt?.worth ?? 0, putPL: Double = worth - pv
        let cin: Double = ck?.v ?? 0, cWorth: Double = ck?.worth ?? 0
        let paidPct: Int? = pv > 0 ? Int((cin / pv * 100).rounded()) : nil
        var held: Double = 0
        for n in r.names ?? [] { held += n.sh * n.px }
        let sv: Double = m?.delta?.shares ?? held
        let left: Double = (ml?.v ?? 0) + (m?.noFloor ?? 0)
        let cover: Double = max(0, sv - left)
        let carry: Double = left - cin
        let wd: (Double) -> Double = { x in sv > 0 ? max(0, min(1, x / sv)) : 0 }
        let putDay: Double = pt?.worthDay ?? worth - (pt?.worthWas ?? worth)
        let callDay: Double = ck?.worthDay ?? cWorth - (ck?.worthWas ?? cWorth)
        let rbTd: Double = (rb?.v ?? 0) - (rb?.was ?? rb?.v ?? 0)
        let coverPct: Int = sv > 0 ? Int((cover / sv * 100).rounded()) : 0
        let paidLine: String = paidPct.map { "Calls paid for \($0)% of the puts." } ?? "No puts to pay for."
        let corrRes: String = {
            guard let c = rb?.corr, let cw = rb?.corrWas, abs(c - cw) >= 0.005 else { return "Names are moving together as much as before." }
            return c > cw ? "Names are moving together a little more." : "Names are moving together a little less."
        }()
        let corrS: String = rb?.corr.map { "Correlation \(String(format: "%.2f", $0)), was \(String(format: "%.2f", rb?.corrWas ?? $0))." } ?? "Not enough history yet."
        let one = SCCard(step: "1", title: "No cover", td: nil, tdTone: 0,
                         big: [SCPair(l: "With only the shares", v: H(SCF.kV(sv)))],
                         bar: SCBar(a: 1, ac: .gray, b: 0, bc: .clear, rest: .clear), x: [],
                         res: "All of it is exposed.", resS: "Every share, all the way down.")
        let two = SCCard(step: "2", title: "Puts bought", td: H(SCF.sV(putDay)), tdTone: tone(putDay),
                         big: [SCPair(l: "Puts cover", v: H(SCF.kV(cover))), SCPair(l: "Left to lose", v: H(SCF.kV(left)))],
                         bar: SCBar(a: wd(left), ac: .red, b: 0, bc: .clear, rest: .soft),
                         x: [SCX(l: "Paid", v: H(SCF.kV(pv)), s: "", tone: 0),
                             SCX(l: "Worth now", v: H(SCF.kV(worth)), s: pv != 0 ? SCF.pc(putPL / pv * 100, 0) : "", tone: tone(putPL))],
                         res: "Puts cover \(coverPct)% of it.",
                         resS: putPL < 0 ? "Worth \(H(SCF.kV(-putPL))) less than they cost." : "Worth \(H(SCF.kV(putPL))) more than they cost.")
        let three = SCCard(step: "3", title: "Calls sold", td: H(SCF.sV(callDay)), tdTone: -tone(callDay),
                           big: [SCPair(l: "Calls took in", v: H(SCF.kV(cin))), SCPair(l: "Yours to carry", v: H(SCF.kV(max(0, carry))))],
                           bar: SCBar(a: wd(max(0, carry)), ac: .red, b: wd(max(0, min(cin, left))), bc: .grn, rest: .soft),
                           x: [SCX(l: "Sold for", v: H(SCF.kV(ck?.open ?? cin)), s: "", tone: 0),   // the open calls only
                               SCX(l: "Cost to buy back now", v: H(SCF.kV(cWorth)), s: "", tone: 0)],
                           res: carry > 0 ? "\(H(SCF.kV(carry))) is yours to carry." : "The calls took in more than is left to lose.",
                           resS: "\(paidLine) \(H(SCF.kV(ml?.gone ?? 0))) lost so far.")
        let bets = SCCard(step: nil, title: "Real bets", td: SCF.sgn(rbTd) + String(format: "%.1f", abs(rbTd)), tdTone: tone(rbTd * 10),
                          big: [SCPair(l: "Now", v: rb?.v.map { String(format: "%.1f", $0) } ?? "None"),
                                SCPair(l: "Yesterday", v: rb?.was.map { String(format: "%.1f", $0) } ?? "None")],
                          bar: nil, x: [], res: corrRes, resS: corrS)
        return [one, two, three, bets]
    }

    private static func metricRows(_ r: SCReply) -> [Metric] {
        let x = r.metrics, cr = x?.corr, H = SCF.hid
        let rs = x?.callsRatio?.shares ?? 0, rc = x?.callsRatio?.calls ?? 0
        let ps = x?.putCover?.shares ?? 0, pp = x?.putCover?.puts ?? 0
        var byEx: [(String, [String])] = []
        for e in x?.floorEnds ?? [] {
            if let i = byEx.firstIndex(where: { $0.0 == e.ex }) { if !byEx[i].1.contains(e.name) { byEx[i].1.append(e.name) } }
            else { byEx.append((e.ex, [e.name])) }
        }
        let du = x?.delta?.usd ?? 0, dsv = x?.delta?.shares ?? 0, dLowN = (x?.delta?.low ?? x?.delta?.danger)?.count ?? 0, dNegN = x?.delta?.neg?.count ?? 0, dHiN = x?.delta?.high?.count ?? 0
        return [
            Metric(l: "Max loss", d: "Most the book can lose: shares down to their put strike, plus put cost, plus what the bought calls cost", v: H(SCF.kV(x?.maxLoss ?? 0))),
            Metric(l: "No floor", d: "Value of shares with no put under them", v: H(SCF.kV(x?.noFloor ?? 0))),
            Metric(l: "Put cost", d: "Puts held now, at cost", v: H(SCF.kV(x?.putCost ?? 0))),
            Metric(l: "Calls sold", d: "Taken in on calls sold, less paid to buy back, since the book began", v: H(SCF.kV(x?.callsKept ?? 0))),
            Metric(l: "Puts paid for", d: "Calls taken in against put cost, and against max loss",
                   v: "\(Int((x?.covered?.putCost ?? 0).rounded()))% · \(Int((x?.covered?.maxLoss ?? 0).rounded()))%"),
            Metric(l: "10% drop", d: "The book if every price fell 10% at once", v: H(SCF.kV(x?.drop10 ?? 0))),
            Metric(l: "Floor ends", d: "Puts ending within 90 days", v: byEx.isEmpty ? "None" : byEx.map { "\(SCF.andL($0.1)), \(SCF.dmy($0.0))" }.joined(separator: "; ")),
            Metric(l: "Correlation", d: "Average link · real bets at equal size · real bets by size",
                   v: cr?.avg.map { "\(String(format: "%.2f", $0)) · \(cr?.equal.map { SCF.n1($0) } ?? "None") · \(cr?.size.map { SCF.n1($0) } ?? "None")" } ?? "None"),
            Metric(l: "Calls ratio", d: "Calls sold per 100 shares, across the book",
                   v: "\(Int(rc)) on \(SCF.cm(rs)) shares" + (rs > 0 ? String(format: " (%.1f)", rc * 100 / rs) : "")),
            Metric(l: "Delta", d: "What the book moves like after its puts and calls, in shares' worth",
                   v: "\(H(SCF.kV(du))) of \(H(SCF.kV(dsv))) of shares" + (dsv > 0 ? " (\(Int((du / dsv * 100).rounded()))%)" : "") + (dLowN > 0 ? " · \(dLowN) below range" : "") + (dHiN > 0 ? " · \(dHiN) above range" : "") + (dNegN > 0 ? " · \(dNegN) negative" : "")),
            Metric(l: "Put cover", d: "Puts held against shares, across the book",
                   v: "\(Int(pp)) puts on \(SCF.cm(ps)) shares" + (ps > 0 ? " (\(Int((pp * 100 / ps * 100).rounded()))%)" : "")),
        ]
    }

    /// Squarified, largest first (§6), the web's squarify.
    static func squarify(_ vals: [Double], _ W: CGFloat, _ H: CGFloat) -> [CGRect] {
        let tot = max(vals.reduce(0, +), 1e-9)
        let ar = vals.map { CGFloat($0 / tot) * W * H }
        var out = [CGRect](repeating: .zero, count: ar.count)
        var x: CGFloat = 0, y: CGFloat = 0, w = W, h = H, i = 0
        func worst(_ row: [CGFloat], _ side: CGFloat) -> CGFloat {
            let s = row.reduce(0, +), mx = row.max() ?? 0, mn = max(row.min() ?? 1, 1e-9)
            return max(side * side * mx / (s * s), s * s / (side * side * mn))
        }
        while i < ar.count {
            let side = max(min(w, h), 1e-9)
            var row = [ar[i]], j = i + 1
            while j < ar.count && worst(row + [ar[j]], side) <= worst(row, side) { row.append(ar[j]); j += 1 }
            let s = row.reduce(0, +), th = s / side
            var off: CGFloat = 0
            for (k, a) in row.enumerated() {
                let len = th > 0 ? a / th : 0
                out[i + k] = w >= h ? CGRect(x: x, y: y + off, width: th, height: len) : CGRect(x: x + off, y: y, width: len, height: th)
                off += len
            }
            if w >= h { x += th; w -= th } else { y += th; h -= th }
            i = j
        }
        return out
    }
}

// MARK: - The store (one reply per account, kept for the session)

@MainActor
@Observable
final class SundialCollarStore {
    static let shared = SundialCollarStore()
    private(set) var models: [String: SCModel] = [:]
    private(set) var failed: Set<String> = []

    func model(_ acct: String) -> SCModel? { models[acct] }
    static func every(_ m: SCModel?) -> Duration { m?.r.state == "open" ? .seconds(15) : .seconds(60) }

    func load(_ acct: String) async {
        do {
            let m = try await Self.fetch(acct)
            if models[acct] != m { models[acct] = m }
            failed.remove(acct)
        } catch {
            if !(error is CancellationError) { failed.insert(acct) }
        }
    }

    #if DEBUG && targetEnvironment(simulator)
    /// Screens checked without signing in: `-sundialDir <dir>` reads <dir>/collar-<acct>.json, saved replies.
    static let fixtureDir: URL? = {
        let a = ProcessInfo.processInfo.arguments
        guard let i = a.firstIndex(of: "-sundialDir"), i + 1 < a.count else { return nil }
        return URL(fileURLWithPath: a[i + 1])
    }()
    #endif

    private static func fetch(_ acct: String) async throws -> SCModel {
        #if DEBUG && targetEnvironment(simulator)
        if let dir = fixtureDir { return try await decode(try Data(contentsOf: dir.appendingPathComponent("collar-\(acct).json"))) }
        #endif
        var r = URLRequest(url: URL(string: Secrets.supabaseURL + "/functions/v1/sundial")!, timeoutInterval: 40)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.setValue(Secrets.supabasePublishableKey, forHTTPHeaderField: "apikey")
        let token = try await SupabaseService.client.auth.session.accessToken
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        r.httpBody = try JSONSerialization.data(withJSONObject: ["mode": "collar", "account": acct])
        let (d, resp) = try await URLSession.shared.data(for: r)
        guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try await decode(d)
    }
    nonisolated private static func decode(_ data: Data) async throws -> SCModel {
        try await Task.detached(priority: .userInitiated) { SCModel(try JSONDecoder().decode(SCReply.self, from: data)) }.value
    }
}
