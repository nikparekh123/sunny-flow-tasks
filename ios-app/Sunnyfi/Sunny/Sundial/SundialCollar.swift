//
//  SundialCollar.swift
//  Sunny
//
//  The collar page's data (handoff 2026-12-16-collar, Dec 17 final; the same reply as the web's Collar.tsx): one call to
//  the `sundial` edge function per account, {"mode":"collar","account": a | b | ab}, with the signed-in user's token. The
//  server works out every number (the book and its month, the four cards, Sundial's read and facts, each name's legs,
//  delta, ten days and sentence, the bets, the book metrics); this file words it once per reply, off the main thread,
//  and the view lays it out. Sundial never sizes a trade or names an exact strike. 18 Dec final (handoff-2026-12-18-
//  sundial): the top is Puts bought, Calls sold and Real bets with its groups; Today and the list are gone; Every position
//  has five chips (one an IV view) and a tap opens the position under the row; Calls protect per position and for the book.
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
    /// The day's money and why (21 Dec 2026): the read with dollars in it, and the day by leg. Old servers send none.
    let today: Today?
    let bets: [Bet]?
    let month: Month?
    let rules: Rules?

    struct Book: Decodable, Equatable, Sendable { let value: Double?; let change: Double?; let pct: Double? }
    struct Kpi: Decodable, Equatable, Sendable {
        struct ML: Decodable, Equatable, Sendable { let v: Double?; let was: Double?; let gone: Double?; let gonePct: Double? }
        struct Worth: Decodable, Equatable, Sendable { let v: Double?; let was: Double?; let worth: Double?; let worthWas: Double?; let worthDay: Double?
            /// calls only: what the calls still open were sold for (17 Dec)
            let open: Double? }
        /// changes: a name that joined or left a bet over the last `since` sessions (20 Dec), said in a sentence each
        struct RB: Decodable, Equatable, Sendable { let v: Double?; let was: Double?; let corr: Double?; let corrWas: Double?; let changes: [String]?; let since: Int? }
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
    /// The server writes dollars as {$1234}; they are turned into the privacy marks once, here, so the view only masks.
    struct Today: Decodable, Equatable, Sendable {
        struct Leg: Decodable, Equatable, Sendable { let l: String; let usd: Double }
        let usd: Double?
        let legs: [Leg]
        /// the read, dollars wrapped in SCF.hid ("$5.8K")
        let saidH: String
        enum CodingKeys: String, CodingKey { case usd, legs, said }
        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            usd = try c.decodeIfPresent(Double.self, forKey: .usd)
            legs = try c.decodeIfPresent([Leg].self, forKey: .legs) ?? []
            let raw = try c.decodeIfPresent(String.self, forKey: .said) ?? ""
            var out = "", rest = Substring(raw)
            while let a = rest.range(of: "{$") {
                out += rest[..<a.lowerBound]
                let after = rest[a.upperBound...]
                guard let b = after.firstIndex(of: "}"), let v = Double(after[..<b]) else { out += rest[a.lowerBound...]; rest = ""; break }
                out += SCF.hid(SCF.kV(v))
                rest = after[after.index(after: b)...]
            }
            saidH = out + rest
        }
    }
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
        /// the lean Nik picked on the web (21 Dec): less, normal or more
        let lean: String?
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

// MARK: - One position, worded (§5, §8)

/// One rung of the phone's ladder: highest price on top, evenly spaced. Rails: 0 none, 1 the band, 2 a hairline.
nonisolated struct SCRung: Equatable, Sendable {
    let l1: String, l2: String
    let now: Bool, call: Bool
    /// 1 = an option you bought (a filled dot), 2 = one you sold (a ring), 3 = the average cost (a tick), 0 = now.
    var own = 0
    var ra = 0, rb = 0
}
/// One of the four columns (§8): label, one line, one result (x colours it: good news green). No sentence.
nonisolated struct SCCol: Equatable, Sendable { let l: String; let a: String; let x: Double?; let res: String }
/// How a number on a card is inked: the text colour, the card's deep shade (out of range, rich IV), its soft shade
/// (a zero), or green and red by the sign.
nonisolated enum SCTone: Equatable, Sendable { case ink, deep, soft, good(Double) }
/// One fact on the opened position's foot: label, number, note.
nonisolated struct SCFoot: Equatable, Sendable { let l: String; let v: String; let s: String; let tone: SCTone }
/// Calls protect (§7): the share of the shares' value the calls have kept; the card's note, the foot's note.
nonisolated struct SCProt: Equatable, Sendable { let v: String; let card: String; let foot: String; let zero: Bool }
/// Nearest call (Nik, 21 Dec): how far the price is from the lowest call sold; calls sold within 20% of the price must be
/// covered by shares (100 a call) and calls bought. st: Safe (none that close), Covered, or Need to act (add `add` shares).
nonisolated struct SCNear: Equatable, Sendable {
    let away: String; let k: Double; let days: Int; let st: String; let act: Bool; let add: Int
}

nonisolated struct SCPos: Equatable, Sendable, Identifiable {
    let n: SCReply.Name
    var id: String { n.t }
    let co: Bool
    /// Since bought: the shares' %, or the calls' for a calls-only name.
    let since: Double?
    // the Every position card
    let cSinceUsd: String
    let cTodayUsd: String
    let cDelta: String
    /// Where the delta stands against its safe range: ok, low, high, short, co, none. Nik, 18 Dec: short but still inside
    /// the range is "Short", not danger; danger is under the low end only.
    let zone: String
    let cZone: String
    /// out of its range, low or high: the number in the deep shade
    let cBad: Bool
    /// low, high or short: the status said in the text colour
    let cCallout: Bool
    /// today's signal after the slash: "Sell calls" (up past its own line) or "Chance to buy" (down past it)
    let cSig: String?
    let cRange: String?
    let cOf: String
    let cCallsSub: String
    let cWorth: String
    let cSoldFor: String
    let prot: SCProt
    /// the lowest call sold and whether the calls near the price are covered; nil when no calls are sold
    let near: SCNear?
    /// IV against its own usual (unrounded), and the line under it in the IV view
    let ivX: Double?
    let ivNow: String
    // the opened position
    let ladder: [SCRung]
    let ladderAl: String
    let cols: [SCCol]
    let foot: [SCFoot]

    init(_ n: SCReply.Name, rules: SCReply.Rules?) {
        self.n = n
        co = n.callsOnly
        since = n.since ?? (co ? n.callsSince : nil)
        let S = n.px, dsh = n.delta?.shares ?? 0
        cSinceUsd = n.sh > 0 ? SCF.hid(SCF.sV(n.sinceUsd ?? 0)) : "no shares"
        cTodayUsd = n.sh > 0 ? SCF.hid(SCF.sV(n.sh * S * n.mv / (100 + n.mv))) : "no shares"
        cDelta = SCF.dS(dsh)
        let z0 = n.delta?.zone ?? (n.sh > 0 ? "ok" : "none")
        zone = z0 == "ok" && n.delta?.short == true ? "short" : z0
        cZone = ["ok": "In range", "low": "Below range", "high": "Above range", "short": "Short", "co": "Calls only"][zone] ?? "No shares"
        cBad = zone == "low" || zone == "high"
        cCallout = cBad || zone == "short"
        cSig = n.sell == true ? "Sell calls" : n.buy == true ? "Chance to buy" : nil
        cRange = Self.rangeW(n.delta)
        cOf = n.sh > 0 ? "of \(SCF.cm(n.sh)) shares" : co ? "from the calls" : "from the options"
        cCallsSub = n.sold == 0 ? "none yet" : n.sh <= 0 ? "no shares under them" : String(format: "%.1f× its shares", Double(n.sold) * 100 / n.sh)
        cWorth = n.sold > 0 ? SCF.hid(SCF.kV(n.soldWorth ?? 0)) : "None"
        cSoldFor = n.sold > 0 ? "sold for " + SCF.hid(SCF.kV(n.soldIn ?? 0)) : "no calls open"
        prot = Self.protect(n)
        near = Self.nearest(n)
        let iv = n.iv.map { Int(($0 * 100).rounded()) }, us = n.ivUsual.map { Int(($0 * 100).rounded()) }
        if let i = n.iv, let u = n.ivUsual, i > 0, u > 0 { ivX = i / u } else { ivX = nil }
        ivNow = "IV \(iv ?? 0)% now, usual \(us ?? 0)%"

        let puts = Self.byK(n.putLegs ?? []), calls = Self.byK(n.callLegs ?? []), bought = Self.byK(n.boughtLegs ?? [])
        // the ladder: every level a row, highest on top; the rail is the band between the put and the first call
        // Bought or sold in words on every option (Nik, 21 Dec: "hard to see what is sold and what is bought"), and the dot
        // says it too: filled = bought, a ring = sold.
        var mk: [(v: Double, r: SCRung)] = []
        let qW: (Double, String) -> String = { q, w in "\(SCF.cm(q)) \(w)\(Int(q) == 1 ? "" : "s")" }
        for p in puts {
            mk.append((p.K, SCRung(l1: "Bought \(qW(p.q, "put")) at \(SCF.kS(p.K))",
                                   l2: p.K < S ? "Floor · \(Int(((1 - p.K / S) * 100).rounded()))% below now" : "Floor · now is \(Int(((1 - S / p.K) * 100).rounded()))% under it",
                                   now: false, call: false, own: 1)))
        }
        if !co && n.sh > 0, let a = n.avgCost, a > 0 {
            mk.append((a, SCRung(l1: "\(SCF.px(a)) avg cost", l2: "You are \(SCF.pc(n.since ?? 0))", now: false, call: false, own: 3)))
        }
        for b in bought { mk.append((b.K, SCRung(l1: "Bought \(qW(b.q, "call")) at \(SCF.kS(b.K))", l2: SCF.my(b.ex), now: false, call: false, own: 1))) }
        for k in calls {
            mk.append((k.K, SCRung(l1: "Sold \(qW(k.q, "call")) at \(SCF.kS(k.K))", l2: S > 0 ? "\(SCF.pc((k.K / S - 1) * 100, 0)) · \(SCF.my(k.ex))" : SCF.my(k.ex), now: false, call: true, own: 2)))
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
        cols = Self.columns(n, co: co, puts: n.putLegs ?? [], calls: n.callLegs ?? [], bought: n.boughtLegs ?? [])

        // the foot (§8): seven facts
        let hiR = rules?.ivHigh ?? 1.2, ed = Int(n.earnDays ?? 0)
        let ivHigh = (n.iv ?? 0) > (n.ivUsual ?? .infinity) * hiR, ivLow = (n.iv ?? 0) < (n.ivUsual ?? 0) * 0.9
        foot = [
            SCFoot(l: "Today", v: SCF.pc(n.mv), s: SCF.px(S), tone: .good(n.mv)),
            SCFoot(l: "Delta", v: cDelta, s: co ? "from the calls" : n.sh <= 0 ? "no shares held" : "range \(cRange ?? "")", tone: cBad ? .deep : .ink),
            SCFoot(l: "Calls protect", v: prot.v, s: prot.foot, tone: prot.zero ? .soft : .ink),
            near.map { SCFoot(l: "Nearest call", v: $0.away, s: "\(SCF.kS($0.k)) · \($0.days)d · \($0.act ? "add \(SCF.cm(Double($0.add))) sh" : $0.st)", tone: $0.act ? .deep : .ink) }
                ?? SCFoot(l: "Nearest call", v: "None", s: "no calls sold", tone: .soft),
            n.earn.map { SCFoot(l: "Earnings", v: SCF.dm($0.d), s: "in \(SCF.plural(ed, "day", "days"))\($0.est == true ? ", expected" : "")", tone: .ink) }
                ?? SCFoot(l: "Earnings", v: "None", s: "", tone: .ink),
            SCFoot(l: "IV", v: iv.map { "\($0)%" } ?? "None", s: iv == nil ? "" : us == nil ? "no usual level yet" : "usual \(us!)%\(ivHigh ? " · high" : ivLow ? " · low" : "")", tone: .ink),
            n.fair.map { SCFoot(l: "Fair value", v: "$\(Int($0.rounded()))", s: "buy below $\(Int((n.buyBelow ?? $0 * 0.7).rounded()))", tone: .ink) }
                ?? SCFoot(l: "Fair value", v: "None", s: n.noFair.map { $0.prefix(1).lowercased() + $0.dropFirst() } ?? "", tone: .ink),
            SCFoot(l: "Size", v: n.money.map { SCF.p1($0) } ?? "No shares", s: n.money == nil ? "" : "of the book", tone: .ink),
        ]
    }

    /// Calls protect (§7, Nik 18 Dec): the calls still open, at what they would cost to buy back now (`soldWorth`, what is
    /// kept if the stock falls and they go to nothing), against the value of the shares, ignoring the puts. Closed calls do
    /// not count (Nik: "use only current open calls"). Stops at 100%.
    static func protect(_ n: SCReply.Name) -> SCProt {
        guard !n.callsOnly, n.sh > 0, n.px > 0 else { return SCProt(v: "None", card: "", foot: "no shares held", zero: true) }
        let w = max(0, n.soldWorth ?? 0), p = min(100, w / (n.sh * n.px) * 100), to = SCF.px(n.px * (1 - p / 100))
        return SCProt(v: String(format: "%.1f%%", p), card: p > 0 ? "to \(to)" : "", foot: p > 0 ? "a drop to \(to)" : "no calls open", zero: p == 0)
    }

    static let nearBand = 0.2
    static func nearest(_ n: SCReply.Name) -> SCNear? {
        let calls = n.callLegs ?? [], S = n.px
        guard !calls.isEmpty, S > 0, let k = calls.map(\.K).min(), let ex = calls.filter({ $0.K == k }).map(\.ex).min() else { return nil }
        let close = calls.filter { $0.K <= S * (1 + nearBand) }.reduce(0) { $0 + $1.q }
        let bq = (n.boughtLegs ?? []).reduce(0) { $0 + $1.q }
        let add = max(0, Int((close * 100 - n.sh - bq * 100 - 1e-6).rounded(.up)))
        var cal = Calendar(identifier: .gregorian); cal.timeZone = TimeZone(identifier: "America/New_York") ?? .current
        let f = DateFormatter(); f.calendar = cal; f.timeZone = cal.timeZone; f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
        let days = f.date(from: ex).map { max(0, cal.dateComponents([.day], from: cal.startOfDay(for: Date()), to: $0).day ?? 0) } ?? 0
        return SCNear(away: SCF.pc((k / S - 1) * 100, 0), k: k, days: days, st: close == 0 ? "Safe" : add == 0 ? "Covered" : "Need to act", act: add > 0, add: add)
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

    /// Four columns: shares (or calls bought), puts bought, calls sold, the whole position.
    static func columns(_ n: SCReply.Name, co: Bool, puts: [SCReply.Leg], calls: [SCReply.Leg], bought: [SCReply.Leg]) -> [SCCol] {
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
            C.append(SCCol(l: "Calls bought", a: "\(Int(q)) at \(byK(bought).map { SCF.kS($0.K) }.joined(separator: " · "))", x: r, res: SCF.pc(r)))
        } else {
            C.append(SCCol(l: "Shares", a: n.avgCost.map { "\(SCF.cm(n.sh)) at \(SCF.hid(SCF.px($0)))" } ?? SCF.cm(n.sh), x: n.since ?? 0,
                           res: "\(SCF.pc(n.since ?? 0)) · \(SCF.hid(SCF.sV(shP)))"))
        }
        if !puts.isEmpty {
            let pd = avg(puts, \.paid), nw = avg(puts, \.now), r = pd > 0 ? (nw / pd - 1) * 100 : 0
            C.append(SCCol(l: "Puts bought",
                           a: pK.count > 1 ? "\(Int(puts.reduce(0) { $0 + $1.q })) at \(pK.map { SCF.kS($0.K) }.joined(separator: " · "))" : "\(Int(pK[0].q)) at \(SCF.kS(pK[0].K))",
                           x: r, res: SCF.pc(r, 0)))
        } else {
            C.append(SCCol(l: "Puts bought", a: "None", x: nil, res: ""))
        }
        if !calls.isEmpty {
            let sd = avg(calls, \.paid), nw = avg(calls, \.now), r = sd > 0 ? (1 - nw / sd) * 100 : 0
            C.append(SCCol(l: "Calls sold", a: cK.count > 2 ? "\(n.sold) at \(cK.count) strikes" : cK.map { "\(SCF.kS($0.K)) × \(Int($0.q))" }.joined(separator: " · "), x: r,
                           res: r < 0 ? "\(Int(abs(r).rounded()))% against you" : "\(SCF.pc(r, 0)) kept"))
        } else {
            C.append(SCCol(l: "Calls sold", a: "None", x: nil, res: ""))
        }
        C.append(SCCol(l: "Whole position", a: SCF.hid(SCF.sV(tot)), x: tot, res: base > 0 ? SCF.pc(tot / base * 100) : ""))
        return C
    }

    /// The safe range in words: "−90 to 1,500"; nil with no shares.
    static func rangeW(_ d: SCReply.Delta?) -> String? {
        guard let lo = d?.lo, let hi = d?.hi else { return nil }
        return (lo < 0 ? "−" : "") + SCF.cm(abs(lo)) + " to " + SCF.cm(hi)
    }
}

// MARK: - The top cards (§4.2, 18 Dec final): Puts bought and Calls sold on one bar scale, then Real bets with its groups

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
/// One card: title, today's change (+1 good news, −1 bad), one or two big numbers, maybe the bar and two smaller
/// numbers, then what they add up to. Real bets also lists its groups (`groups`).
nonisolated struct SCCard: Equatable, Sendable, Identifiable {
    let title: String
    var groups = false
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

/// The chips over Every position (§5.3): four filters that keep the order, and the IV view that re-orders.
nonisolated enum SCFilter: String, CaseIterable, Sendable { case all, sell, buy, out, iv }

nonisolated struct SCModel: Equatable, Sendable {
    let r: SCReply
    /// Every position, best since bought first, and its grey line.
    let every: [SCPos]
    let everySub: String
    /// The IV view: the ten richest IV against their own usual, richest first, and its line.
    let ivList: [SCPos]
    let ivSub: String
    /// Rich from this multiple of its usual IV (the server's rules.ivHigh).
    let richAt: Double
    let cards: [SCCard]
    let bets: [Bet]
    let tiles: [Tile]
    let alHead: String
    let alNote: String
    let metrics: [Metric]

    func shown(_ f: SCFilter) -> [SCPos] {
        switch f {
        case .all: every
        case .sell: every.filter { $0.n.sell == true }
        case .buy: every.filter { $0.n.buy == true }
        case .out: every.filter(\.cBad)
        case .iv: ivList
        }
    }
    /// The IV read (§5.4) on the multiple rounded to one place.
    func ivRead(_ x: Double) -> String { x >= richAt ? "Rich: good to sell now" : x >= 1.1 ? "A little rich" : x >= 0.9 ? "Normal" : "Cheap: wait to sell" }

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
        every = ps.sorted { a, b in (a.since ?? -1e9) != (b.since ?? -1e9) ? (a.since ?? -1e9) > (b.since ?? -1e9) : (ix[a.n.t] ?? 0) < (ix[b.n.t] ?? 0) }
        let up = ps.filter { ($0.since ?? -1) >= 0 }.count
        let out = ps.filter { $0.cBad }.count
        everySub = ps.isEmpty ? "" : "\(up) up, \(ps.count - up) down · " + (out > 0 ? "\(out) outside \(out == 1 ? "its" : "their") delta range" : "every delta in range")
        ivList = Array(ps.filter { $0.ivX != nil }.sorted { ($0.ivX ?? 0) > ($1.ivX ?? 0) }.prefix(10))
        ivSub = "The \(ivList.count == 10 ? "ten" : SCF.cm(Double(ivList.count))) with the richest volatility against their own usual, richest first"
        richAt = rules?.ivHigh ?? 1.2

        cards = Self.cards(r)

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

    /// Calls protect the book (§7): the calls still open, at what they would cost to buy back now, against the value of
    /// all shares. Ignores the puts and the closed calls.
    static func bookProt(_ r: SCReply) -> Double {
        var held: Double = 0
        for n in r.names ?? [] { held += n.sh * n.px }
        let sv = r.metrics?.delta?.shares ?? held, w = r.kpi?.callsKept?.worth ?? 0
        return sv > 0 ? max(0, w / sv * 100) : 0
    }

    /// Puts bought and Calls sold on one bar scale (the value of all shares), then Real bets. No cover is gone (Nik, 18 Dec).
    /// Left to lose = max loss (floored shares down to their put strike, put cost, bought calls' cost) + shares with no put
    /// under them, exposed all the way down (Nik, 17 Dec: "use $449K, max loss plus no floor"). Green is good news.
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
        let paidLine: String = paidPct == nil ? "There are no puts to pay for." : paidPct! <= 0 ? "They have not paid for any of the puts yet." : "They also paid for \(paidPct!)% of the puts."
        // 20 Dec (Nik: "if they move more separately or now move together, it should tell me"): a name that joined or left
        // a bet over the last week takes the foot line, as on the web; otherwise the old read of the links
        let betCh: [String] = rb?.changes ?? []
        let corrRes: String = {
            if !betCh.isEmpty { return betCh.joined(separator: " ") }
            guard let c = rb?.corr, let cw = rb?.corrWas, abs(c - cw) >= 0.005 else { return "Names are moving together as much as before." }
            return c > cw ? "Names are moving together a little more." : "Names are moving together a little less."
        }()
        let corrOnly: String = rb?.corr.map { "Correlation \(String(format: "%.2f", $0)), was \(String(format: "%.2f", rb?.corrWas ?? $0))." } ?? "Not enough history yet."
        let corrS: String = betCh.isEmpty ? corrOnly : "Over the last \(rb?.since ?? 5) sessions." + (rb?.corr == nil ? "" : " " + corrOnly)
        let puts = SCCard(title: "Puts bought", td: H(SCF.sV(putDay)), tdTone: tone(putDay),
                          big: [SCPair(l: "Puts cover", v: H(SCF.kV(cover))), SCPair(l: "Left to lose", v: H(SCF.kV(left)))],
                          bar: SCBar(a: wd(left), ac: .red, b: 0, bc: .clear, rest: .soft),
                          x: [SCX(l: "Paid", v: H(SCF.kV(pv)), s: "", tone: 0),
                              SCX(l: "Worth now", v: H(SCF.kV(worth)), s: pv != 0 ? SCF.pc(putPL / pv * 100, 0) : "", tone: tone(putPL))],
                          res: "Puts cover \(coverPct)% of it.",
                          resS: putPL < 0 ? "Worth \(H(SCF.kV(-putPL))) less than they cost." : "Worth \(H(SCF.kV(putPL))) more than they cost.")
        let calls = SCCard(title: "Calls sold", td: H(SCF.sV(callDay)), tdTone: -tone(callDay),
                           big: [SCPair(l: "Calls took in", v: H(SCF.kV(cin))), SCPair(l: "Yours to carry", v: H(SCF.kV(max(0, carry))))],
                           bar: SCBar(a: wd(max(0, carry)), ac: .red, b: wd(max(0, min(cin, left))), bc: .grn, rest: .soft),
                           x: [SCX(l: "Sold for", v: H(SCF.kV(ck?.open ?? cin)), s: "", tone: 0),   // the open calls only
                               SCX(l: "Cost to buy back now", v: H(SCF.kV(cWorth)), s: "", tone: 0)],
                           res: "Calls protect the book against a \(SCF.p1(bookProt(r))) drop.",
                           resS: "Ignoring the puts. \(paidLine)")
        let bets = SCCard(title: "Real bets", groups: true, td: SCF.sgn(rbTd) + String(format: "%.1f", abs(rbTd)), tdTone: tone(rbTd * 10),
                          big: [SCPair(l: "Now", v: rb?.v.map { String(format: "%.1f", $0) } ?? "None"),
                                SCPair(l: "Yesterday", v: rb?.was.map { String(format: "%.1f", $0) } ?? "None")],
                          bar: nil, x: [], res: corrRes, resS: corrS)
        return [puts, calls, bets]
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
        let du = x?.delta?.usd ?? 0, dsv = x?.delta?.shares ?? 0, dLowN = (x?.delta?.low ?? x?.delta?.danger)?.count ?? 0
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
            Metric(l: "Calls protect", d: "Calls still open, at what they would cost to buy back now, against the value of the shares. Ignores the puts.",
                   v: "a \(SCF.p1(bookProt(r))) drop"),
            Metric(l: "Delta", d: "What the book moves like after its puts and calls, in shares' worth",
                   v: "\(H(SCF.kV(du))) of \(H(SCF.kV(dsv))) of shares" + (dsv > 0 ? " (\(Int((du / dsv * 100).rounded()))%)" : "") + (dLowN > 0 ? " · \(dLowN) in danger" : "")),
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

// MARK: - The QQQ hedge (21 Dec 2026)

/// The `hedge` mode's reply: Forecast's hedge block alone (the web's Forecast reply, without its bars and days).
nonisolated struct SCHedgeReply: Decodable, Sendable {
    let day: String?
    let hedge: SCHedge?
}
nonisolated struct SCHedge: Decodable, Equatable, Sendable {
    /// run, start, close, none
    let state: String?
    let sizeRule: Double?
    /// QQQ's last close and QQQ now
    let Q: Double?
    let S: Double?
    let gone: Int?
    let left: Int?
    let end: String?
    let short: Short?
    let held: Held?
    struct Short: Decodable, Equatable, Sendable {
        let shares: Double
        let avg: Double?
        let opened: String?
        let since: Double?
        let today: Double?
    }
    struct Held: Decodable, Equatable, Sendable {
        let legs: [Leg]
        let n: Double
        let paid: Double
        let now: Double?
        let net: Double?
        let S: Double?
        let delta: Double?
        let today: Double?
        let opened: String?
    }
    struct Leg: Decodable, Equatable, Sendable {
        let n: Double
        let put: Bool
        let K: Double
        let ex: String
    }
}

/// The hedge's slot at the front of Every position, worded once per reply (design 2026-12-21, "Sundial hedge card",
/// looks F, F1, F2; the web's HedgeSlot in Collar.tsx). nil = nothing open, so no slot. Dollar amounts are marked for
/// the privacy switch.
nonisolated struct SCHedgeCard: Equatable, Sendable {
    enum Kind: Equatable, Sendable { case pair, short, calls }
    static let days = 20
    let kind: Kind
    // the short
    let st: String, st2: String, gone: Int
    let shares: String, at: String, sDelta: String, end: String, endNote: String
    let sSince: String, sSinceV: Double?, sToday: String, sTodayV: Double?, sSinceW: String
    let qNow: String, rule: String
    // the options held with it
    let kindW: String, kindC: String, up: Bool
    let nC: String, kW: String, exW: String, worth: String, paid: String
    let cSince: String, cSinceV: Double?, cToday: String, cTodayV: Double?, cSinceW: String
    let cDelta: String, together: String, heldNote: String, exNote: String
    // both
    let move: String
    let aria: String

    init?(_ h: SCHedge, day: String?) {
        let sh = h.short?.shares ?? 0, hd = (h.held?.legs.isEmpty ?? true) ? nil : h.held
        guard sh > 0 || hd != nil else { return nil }
        kind = sh > 0 && hd != nil ? .pair : sh > 0 ? .short : .calls
        let S = h.S ?? hd?.S ?? h.Q ?? 0, Q = h.Q ?? S, avg = h.short?.avg ?? S
        let usd = { (v: Double?) -> String in v.map { SCF.hid(SCF.sV($0)) } ?? "No price" }
        let since = { (d: String?) -> String in d.map { "since \(SCF.dm($0))" } ?? "since opened" }
        move = "QQQ \(Q > 0 && S > 0 ? SCF.pc((S / Q - 1) * 100) : "0.0%")"
        // the short
        let on = h.state == "run"
        gone = on ? (h.gone ?? 0) : Self.days
        st = on ? "Hedge on" : "Close the hedge"
        st2 = on ? "\(h.left ?? 0) sessions left" : "its \(Self.days) sessions are up"
        shares = SCF.cm(sh); at = "at \(SCF.px(avg))"; sDelta = SCF.dS(-sh)
        end = h.end.map { SCF.dm($0) } ?? "not set"
        endNote = (h.left ?? 0) > 0 ? " · \(h.left ?? 0) sessions" : ""
        let ss = h.short?.since ?? (S > 0 ? -sh * (S - avg) : nil)
        let st0 = h.short?.today ?? (h.short?.opened == day ? ss : S > 0 && Q > 0 ? -sh * (S - Q) : nil)
        sSince = usd(ss); sSinceV = ss; sToday = usd(st0); sTodayV = st0; sSinceW = since(h.short?.opened)
        qNow = S > 0 ? SCF.px(S) : "No price"
        rule = h.sizeRule.map { "the rule says \(SCF.cm($0))" } ?? ""
        // the options
        let ls = hd?.legs ?? []
        let calls = ls.allSatisfy { !$0.put }, puts = ls.allSatisfy { $0.put }
        kindW = calls ? "calls" : puts ? "puts" : "options"
        kindC = kindW.prefix(1).uppercased() + kindW.dropFirst()
        up = !puts
        let n = abs(hd?.n ?? 0)
        nC = SCF.cm(n)
        let ex = ls.map(\.ex).sorted().first
        exW = ex.map { SCF.dm($0) } ?? ""
        kW = ls.count == 1 ? SCF.kS(ls[0].K) : "\(ls.count) strikes"
        worth = hd?.now.map { SCF.hid(SCF.kV($0)) } ?? "No price"
        paid = SCF.hid(SCF.kV(hd?.paid ?? 0))
        let cs = hd.flatMap { d in d.now.map { $0 - d.paid } }
        let ct = hd?.today ?? (hd?.opened == day ? cs : nil)
        cSince = usd(cs); cSinceV = cs; cToday = usd(ct); cTodayV = ct; cSinceW = since(hd?.opened ?? h.short?.opened)
        let cd = hd.map { $0.delta ?? (($0.net ?? 0) + sh) } ?? 0
        cDelta = SCF.dS(cd); together = SCF.dS(-sh + cd)
        heldNote = ls.count == 1 ? "\(SCF.kS(ls[0].K)) · \(exW)" : "\(ls.count) strikes · \(exW)"
        exNote = ls.count == 1 ? " · \(SCF.kS(ls[0].K)) strike" : ""
        let shortW = "Short \(shares) QQQ \(at), \(sSince) since opened, \(sToday) today, delta \(sDelta) shares, ends \(end)."
        let heldW = "\(kindC) held with it: \(nC) at \(kW), expire \(exW), worth \(worth), \(cSince) since opened, \(cToday) today, delta \(cDelta) shares."
        switch kind {
        case .pair: aria = "The QQQ hedge. \(st), \(st2). \(shortW) \(heldW) Together \(together) shares."
        case .short: aria = "The QQQ hedge. \(st), \(st2). \(shortW) No calls held with it. QQQ now \(qNow), \(rule)."
        case .calls: aria = "The QQQ hedge, \(kindW) only. \(heldW) No short open."
        }
    }
}

// MARK: - The store (one reply per account, kept for the session)

@MainActor
@Observable
final class SundialCollarStore {
    static let shared = SundialCollarStore()
    private(set) var models: [String: SCModel] = [:]
    private(set) var failed: Set<String> = []
    /// the QQQ hedge's slot per account (none = nothing open); asked every 60 s while the market is open, 5 min shut (the web's)
    private(set) var hedges: [String: SCHedgeCard] = [:]
    private var hedgeAt: [String: Date] = [:]

    func model(_ acct: String) -> SCModel? { models[acct] }
    func hedge(_ acct: String) -> SCHedgeCard? { hedges[acct] }
    static func every(_ m: SCModel?) -> Duration { m?.r.state == "open" ? .seconds(15) : .seconds(60) }

    func load(_ acct: String) async {
        // the hedge is asked beside the page and lands with it, so the slot never pops in ahead of cards already showing
        let gap: TimeInterval = models[acct]?.r.state == "open" ? 55 : 295
        let due = hedgeAt[acct].map { Date().timeIntervalSince($0) >= gap } ?? true
        let ht: Task<Result<SCHedgeCard?, Error>, Never>? = due ? Task {
            do { return .success(try await Self.fetchHedge(acct)) } catch { return .failure(error) }
        } : nil
        do {
            let m = try await Self.fetch(acct)
            if let ht, case .success(let h) = await ht.value {
                hedgeAt[acct] = Date()
                if hedges[acct] != h { hedges[acct] = h }
            }
            if models[acct] != m { models[acct] = m }
            failed.remove(acct)
        } catch {
            ht?.cancel()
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
    /// The hedge card: {"mode":"hedge"}, a few hundred bytes. A saved reply in the simulator: <dir>/hedge-<acct>.json (none = no hedge).
    private static func fetchHedge(_ acct: String) async throws -> SCHedgeCard? {
        #if DEBUG && targetEnvironment(simulator)
        if let dir = fixtureDir {
            guard let d = try? Data(contentsOf: dir.appendingPathComponent("hedge-\(acct).json")) else { return nil }
            return try await decodeHedge(d)
        }
        #endif
        var r = URLRequest(url: URL(string: Secrets.supabaseURL + "/functions/v1/sundial")!, timeoutInterval: 40)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.setValue(Secrets.supabasePublishableKey, forHTTPHeaderField: "apikey")
        let token = try await SupabaseService.client.auth.session.accessToken
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        r.httpBody = try JSONSerialization.data(withJSONObject: ["mode": "hedge", "account": acct])
        let (d, resp) = try await URLSession.shared.data(for: r)
        guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try await decodeHedge(d)
    }
    nonisolated private static func decodeHedge(_ data: Data) async throws -> SCHedgeCard? {
        try await Task.detached(priority: .userInitiated) {
            let r = try JSONDecoder().decode(SCHedgeReply.self, from: data)
            return r.hedge.flatMap { SCHedgeCard($0, day: r.day) }
        }.value
    }
    nonisolated private static func decode(_ data: Data) async throws -> SCModel {
        try await Task.detached(priority: .userInitiated) { SCModel(try JSONDecoder().decode(SCReply.self, from: data)) }.value
    }
}
