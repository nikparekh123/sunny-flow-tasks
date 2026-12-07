//
//  HomeModels.swift
//  Sunny
//
//  The Home payload, as `sunny-home` builds it into `home_snapshot` (one row
//  per book, rebuilt every 30 s). Snake-case keys decode with .convertFromSnakeCase;
//  anything the app does not use yet is simply not declared. Grows block by
//  block.
//

import Foundation

nonisolated struct HomePayload: Decodable {
    let build: String
    let builtAt: String
    let today: String
    let tradingToday: Bool
    let calendar: [CalendarDay]
    let tradeTo415: [String]
    let fresh: Fresh
    /// Before the open and after the close (18 Nov 2026): the book priced from pre-market or after-hours trades.
    /// Nil in the session, or when no held name has traded since the close. Optional: older servers send none.
    let pricesEst: PricesEst?
    /// Together (book T, 24 Nov 2026): each account's value and today, [{id, name, value, today, pct}]. Nil on S and N.
    let split: JSONValue?
    /// Income (sunny-home income.ts, 24 Nov 2026): rungs, names (calendar, delta line), totals and the realized-income
    /// banner. Older servers send none.
    let income: JSONValue?
    /// Home's Yield and Theta cards (sunny-home yt, handoff 2026-12-07 §1): {week, yield, theta}. Older servers send none.
    let yt: JSONValue?
    /// Each name's share average (sunny-home share_avg, round 157a): Search draws it from here.
    let shareAvg: JSONValue?
    /// Activity (sunny-home activity.ts, round 161a): {sync: {at, stopped}, events, levels}. Older servers send none.
    let activity: JSONValue?
    let account: Account
    let indices: [Tape]
    let overnight: [Tape]
    /// ES, NQ, RTY for the 7:00-9:30 cards (handoff 24, block 09).
    let futures: [Future]?
    let chart: Chart?
    let deck: Deck
    let lastWeek: LastWeek?
    let portfolio: [Holding]
    let watchlist: [Watch]
    let legs: [Leg]
    /// Hourly closes for the Positions Chart cards (blocks 12 and 13).
    let hours: Hours?
    let inventory: Inventory
    let writes: Writes
    let yield: [YieldWeek]
    let history: History
    let risk: Risk
    /// Nil for a book with no LEAPs (nothing to pay back; book N while it is all cash, 31 Oct 2026).
    let payback: Payback?
    let soldVsBought: SoldVsBought
    let performance: Performance
    let allocation: Allocation
    /// Every open theta check (block 15's breathing tile), not only today's card.
    let thetaChecks: [Deck.ThetaCheck]?
    /// The crash scanner (handoff 26, blocks 03b and 26).
    let aftershock: Aftershock?
    /// Each open name's strategy: rebound, ladder or aftershock (block 13b).
    let strategies: [String: String]?
    /// To do (handoff 28, block 12b; on each card since handoff 30): what to roll, buy and sell by
    /// Friday, one row per task. A row leaves once IBKR shows the trade; nothing is ticked.
    let thisWeek: Lenient<[WeekTask]>?
    /// The To do face's two bars per name: calls and puts sold against room (handoff 30, block 13).
    let todo: Lenient<[String: TodoBars]>?
    /// The To do face's ways per name (handoff 31, block 13c). When a name has them, they replace the
    /// bars and the rows.
    let ways: Lenient<[String: NameWays]>?
    /// The week's plan per name (handoff 32): the sale, the hedge calls, insurance puts, weekly puts, the budget.
    let plan: Lenient<[String: NamePlan]>?
    /// Insights, the All page (handoff 32, 14d).
    let insightsAll: Lenient<InsightsAll>?
    /// Each name's flow profile (rule 5): five inputs ranked against about 100 names.
    let flowProfile: Lenient<[String: FlowProfile]>?
    /// Daily closes per name, 160 days, for the Bought face (handoff 32, 13f).
    let daily: Lenient<[String: DailyCloses]>?
    /// New Home and Positions (handoff 6 Nov 2026, Pass 2): the server's brief, read loosely. `doc` is Home's
    /// page for the moment, `position` the Your position card, `timeValue` the sheet's sold legs.
    let brief: JSONValue?
    /// The legs Home priced the brief on (book-engine inputs): what each leg was sold or bought at, its mark and its
    /// own IV, the walls per expiry. The Positions tab reads them (Sold, in SD; Every leg), as the web does.
    let briefInputs: JSONValue?
}

extension HomePayload {
    /// To do is an owner's (31 Oct 2026): sunny-home keeps it in `home_todo`, which RLS gives only to the book's
    /// owners, and HomeStore lays it over the snapshot. Without it no screen shows To do or points at it.
    var seesTodo: Bool { plan != nil || thisWeek != nil || ways != nil }
}

/// One name's To do as two blocks (block 13c): Sell (next Friday's calls and puts) and Buy (the delta
/// still needed; the quarterly's put walls as data). Every count is the server's, net of what IBKR shows.
nonisolated struct DailyCloses: Decodable, Hashable {
    let d: [String]
    let c: [Double]
}

nonisolated struct NameWays: Decodable, Hashable {
    let sell: Sell
    let buy: Buy
    nonisolated struct Sell: Decodable, Hashable {
        let exp: String
        /// The Thursday before the expiry, and the prices 1.5 weekly SD up and down by then.
        let by: String
        let mv: Double?
        let mvDn: Double?
        let calls: Trade?
        let puts: Trade?
    }
    nonisolated struct Buy: Decodable, Hashable {
        let calls: Need?
        let puts: PutWalls?
    }
    /// A sale: `n` left to sell, `sold` already sold for that Friday. Puts below the 50-day carry
    /// `paused` and the average instead.
    nonisolated struct Trade: Decodable, Hashable {
        let n: Int?
        let sold: Int?
        let rule: String?
        let pick: String?
        let tiles: [Tile]?
        let paused: Bool?
        let s50: Double?
        var isPaused: Bool { paused ?? false }
    }
    /// The delta still needed (shares of delta): `need` = `inn` (hedge calls and shares held) + `left`.
    /// `basis` thu: measured at +1.5 SD by Thursday; now: today's delta under the floor.
    nonisolated struct Need: Decodable, Hashable {
        let exp: String
        let need: Double
        let inn: Double
        let left: Double
        let basis: String
        let pick: String?
        let tiles: [Tile]
    }
    /// The quarterly's put walls, priced; no count, no pick (Nik, 23 Oct 2026: "I can decide").
    nonisolated struct PutWalls: Decodable, Hashable {
        let exp: String
        let held: Int
        let tiles: [Tile]
    }
    /// One way. `id`: at (the rule's strike), w (1st wall), w2 (2nd wall), sd (1.5 SD), sh (shares).
    /// `d` the option's own delta (puts below 0), `d15` it at the move price by Thursday, `de` the delta
    /// a buy is sized on; `n` and `cost` on buys; `g` the gamma at the wall, dollars; `was` the same wall a
    /// week ago.
    nonisolated struct Tile: Decodable, Hashable {
        let id: String
        let k: Double
        let mid: Double?
        let d: Double?
        let d15: Double?
        let de: Double?
        let n: Int?
        let cost: Double?
        let g: Double?
        let was: Double?
    }
    /// The trades on the badge: calls and puts to sell, calls to buy. The put walls are data only.
    var trades: Int {
        ((sell.calls?.n ?? 0) > 0 ? 1 : 0) + (!(sell.puts?.isPaused ?? false) && (sell.puts?.n ?? 0) > 0 ? 1 : 0)
            + ((buy.calls?.left ?? 0) > 0 ? 1 : 0)
    }
}

/// One To do row (block 12b rules, block 13 face): the CALL RULE's roll, buy and sales for a name.
nonisolated struct WeekTask: Decodable, Identifiable, Hashable {
    let id: String
    let t: String
    /// roll · buy · sell · put
    let kind: String
    /// The Position card face the work is on: "sold" or "dg".
    let face: String
    /// The one-line text builds before handoff 30 show, the date in it.
    let action: String
    /// The face's two lines: "Sell 13 $36.5 puts", then "Oct 30 · fills puts to 13".
    let act: String?
    let why: String?
    let cost: Double
    let credit: Bool
    /// Dollar delta the task adds (a sale takes some away: negative).
    let delta: Double
    /// Where the name goes short (%), for the order.
    let sh: Double?
    /// This Week (rolls and sales) or Buy inventory (calls to buy).
    var buy: Bool { kind == "buy" }
}

/// Calls sold against room (one per LEAP) and puts sold against the put cap, for the week being worked.
/// `pp`: put sales paused, the last close under the 50-day average `s50` (Nik, 23 Oct 2026).
nonisolated struct TodoBars: Decodable, Hashable {
    let cc: Int, cs: Int, pc: Int, ps: Int
    let pp: Bool?
    let s50: Double?
    var putsPaused: Bool { pp ?? false }
}

/// Delta and Gamma for one name (blocks 13 and 16): an instant jump from today's price.
nonisolated struct DGBook: Decodable, Hashable {
    let px: Double
    /// One weekly SD in %.
    let sd: Double?
    /// Today's delta, shares and dollars.
    let d0: Double
    let d0Usd: Double
    /// A week of premium, dollars.
    let wk: Double
    /// Where it gets thin (under half of today's delta) and goes short, % (nil past 10%).
    let thin: Double?
    let sh: Double?
    /// A normal week's move, %, and whether it leaves less than half of today's delta.
    let m1: Double?
    let needs: Bool
    /// [move %, bought $, sold $, net $, cost $] every 0.5% from 0 to 10%.
    let ser: [[Double]]
    /// Handoff 32 (13g): [move %, bought, sold, net, cost $] (delta in shares) every 0.5% from 10% down to 10% up; today's
    /// long (bought) delta; where net falls under 25% of it going up, % (nil past 10%).
    let ser2: [[Double]]?
    let long0: Double?
    let thin25: Double?

    nonisolated struct Point { let m: Double; let b: Double; let s: Double; let n: Double; let gb: Double }
    func at(_ m: Double) -> Point {
        let r = ser[safe: max(0, min(ser.count - 1, Int((m * 2).rounded())))] ?? []
        return Point(m: m, b: r[safe: 1] ?? 0, s: r[safe: 2] ?? 0, n: r[safe: 3] ?? 0, gb: r[safe: 4] ?? 0)
    }
    /// Stays long · thin · short at move m.
    nonisolated enum State { case long, thin, short }
    func state(_ m: Double) -> State {
        let n = at(m).n
        return n < 0 ? .short : n < d0Usd / 2 * (1 + m / 100) ? .thin : .long
    }
    /// The jump's cost in weeks of premium.
    func weeks(_ m: Double) -> Double { wk > 0 ? at(m).gb / wk : 0 }
    func sdOf(_ m: Double) -> Double? { sd.map { $0 > 0 ? m / $0 : 0 } }
}

/// Six plain points about one name this week (14c), written on the server.
nonisolated struct NameInsights: Decodable, Hashable {
    let name: String
    let day: String?
    let strategy: String?
    let points: [Point]
    nonisolated struct Point: Decodable, Hashable { let lead: String; let body: String }
    /// Handoff 32 (14d): the verdict, its chips, six tagged points in the design's order, and the long term.
    let v2: V2?
    nonisolated struct V2: Decodable, Hashable {
        /// The verdict, its chips and the order count say what to trade: an owner's only (home_todo).
        let verdict: String?
        let chips: [Chip]?
        let points: [P]
        let longTerm: String?
        let orders: Int?
        nonisolated struct Chip: Decodable, Hashable { let k: String; let v: String; let tone: String }
        nonisolated struct P: Decodable, Hashable { let key: String; let kind: String; let tag: String; let lead: String; let body: String; let isNew: Bool? }
    }
}

/// A name's flow profile (rule 5): five inputs over 20 sessions, each with its percentile toward retail; Retail-heavy
/// when at least 3 rank beyond the 70th.
nonisolated struct FlowProfile: Decodable, Hashable {
    let asof: String
    let sessions: Int
    let universe: Int
    let retail: Int
    let profile: String
    let inputs: [Input]
    nonisolated struct Input: Decodable, Hashable { let key: String; let name: String; let value: Double?; let pct: Double?; let retail: Bool }
    var label: String { profile == "retail-heavy" ? "Retail-heavy" : "Institution-heavy" }
}

/// Insights, the All page (14d): the verdict, the counts, what changed per name (most pressing first), the rest folded.
/// The verdict, the To do count and each row's `todo` are an owner's (home_todo, 31 Oct 2026).
nonisolated struct InsightsAll: Decodable, Hashable {
    let verdict: String?
    let todo: Int?
    let watch: Int
    let quiet: Int
    let rows: [Row]
    let folded: [String]
    nonisolated struct Row: Decodable, Hashable { let t: String; let key: String; let tag: String; let lead: String; let body: String; let todo: Bool? }
}

/// Aftershock: the universe, the last scans and the last two weeks of crashes,
/// biggest drop first within a day (crash-scan, read by sunny-home).
nonisolated struct Aftershock: Decodable, Equatable {
    let universe: Int
    let scans: [Scan]
    let events: [Event]
    let nextScanDay: String?

    nonisolated struct Scan: Decodable, Equatable { let day: String; let crashes: Int; let scannedAt: String? }
    nonisolated struct Event: Decodable, Equatable, Identifiable {
        var id: String { ticker + day }
        let ticker: String
        let day: String
        let prevClose: Double
        let close: Double
        let dropPct: Double
        /// The trading day after the crash, and its close once it is in.
        let day2: String?
        let day2Close: Double?
        let day2Pct: Double?
    }
}

/// The last five sessions that have opened, 10:00 to 16:00 New York, seven
/// closes a session per ticker (nil where no quote), and the sessions still to
/// come in the next week (a sold card runs its empty hours into the expiry).
nonisolated struct Hours: Decodable {
    let days: [String]
    let ahead: [String]
    let px: [String: [Double?]]
}

nonisolated struct CalendarDay: Decodable, Hashable {
    let date: String
    let kind: String          // closed | early_close
    let closes: String?       // "13:00:00" on an early close
    let name: String
}

nonisolated struct Fresh: Decodable {
    let marks: String?
    let quotes: String?
    let market: String?
    let trades: String?
    let accountClose: String?
}

nonisolated struct PricesEst: Decodable {
    /// "pre" or "post".
    let session: String
    /// The newest pre-market or after-hours trade the estimates use.
    let at: String?
}

nonisolated struct Account: Decodable {
    let ok: Bool
    let value: Double?
    let today: Today?
    let marketValue: Double?
    let margin: Double?
    let cash: Double?
    let unrealized: Double?
    /// Open P&L (Nik, 17 Nov 2026): the open positions against what they were opened at, an open sale's premium
    /// included. Replaces Unrealized in the stat row. Optional: servers before sunny-home 2026-11-17.1 have none.
    let openPl: Double?
    let timeValueSold: Double?
    let month: Period?
    let book: Period?
    let ibkrClose: IbkrClose?

    nonisolated struct Today: Decodable { let amount: Double; let pct: Double?; let vs: String; let staleAnchor: Bool }
    nonisolated struct Period: Decodable { let from: String; let realized: Double?; let commission: Double; let interest: Double }
    nonisolated struct IbkrClose: Decodable { let date: String; let value: Double; let accounts: Int }
}

nonisolated struct Tape: Decodable, Identifiable {
    var id: String { symbol }
    let symbol: String
    let label: String
    let state: String?
    let price: Double?
    let prevClose: Double?
    let changePct: Double?
    let change: Double?
    let pre: Double?
    let prePct: Double?
    let post: Double?
    let postPct: Double?
    /// The last regular close (before the open: the 16:00 close moves run from).
    let regular: Double?
    let regularAt: String?
    let at: String?
}

/// A front-month future for an index card: its price now (`at`, Yahoo ~10 min
/// behind) and its 16:00 price on `baseDate`, the base the card divides by.
nonisolated struct Future: Decodable {
    let card: String
    let symbol: String
    let pill: String
    let price: Double?
    let at: String?
    let base: Double?
    let baseDate: String?
}

nonisolated struct LastWeek: Decodable {
    let weekStart: String
    let from: String
    let to: String
    let rows: [Row]
    let vix: Vix?
    nonisolated struct Row: Decodable, Identifiable { var id: String { symbol }; let symbol: String; let changePct: Double?; let pricedMovePct: Double?; let close: Double? }
    nonisolated struct Vix: Decodable { let close: Double; let changePct: Double? }
}

// MARK: - Portfolio and Watchlist (blocks 10, 11)

/// % moves per range: today, 1 to 4 weeks.
nonisolated struct Moves: Decodable {
    let d: Double?, w1: Double?, w2: Double?, w3: Double?, w4: Double?
    func at(_ r: Int) -> Double? { [d, w1, w2, w3, w4][max(0, min(4, r))] }
}
nonisolated struct Holding: Decodable, Identifiable {
    var id: String { ticker }
    let ticker: String
    let spot: Double?
    let exposure: Double
    let shareValue: Double?
    let optionValue: Double?
    let ranges: Moves
}
nonisolated struct Watch: Decodable, Identifiable {
    var id: String { ticker }
    let ticker: String
    let price: Double?
    let ranges: Moves
}

// MARK: - Inventory and the Writes sheet (block 14)

nonisolated struct Inventory: Decodable {
    let by: [By]
    let weeks: [Week]
    let callsMax: Int
    let putsMax: Int
    let callsSold: Int
    let putsSold: Int
    let creditOpen: Double
    nonisolated struct By: Decodable, Identifiable {
        var id: String { ticker }
        let ticker: String
        let callsMax: Int, callsSold: Int, putsMax: Int, putsSold: Int
        let creditOpen: Double
        /// Contracts rolled out of this week's Friday (block 14, handoff 24).
        let rolled: Int?
    }
    /// A week's bar: the most contracts on at once, of which `*Rolled` were
    /// closed early and reopened later (they stay here, hatched).
    nonisolated struct Week: Decodable {
        let week: String; let fri: String; let calls: Int; let puts: Int
        let callsRolled: Int?; let putsRolled: Int?
        let rolledTo: String?; let rolledNames: [String]?
    }
}

nonisolated struct Writes: Decodable {
    let expiry: String?
    let names: [Name]
    /// Names with no chain cached for that Friday (left out of `names`).
    let missing: [String]?
    nonisolated struct Name: Decodable, Identifiable {
        var id: String { ticker }
        let ticker: String
        let expiry: String
        let spot: Double?
        let sd: Double?
        /// The write plan (plan, expected, calls, puts, written, delta, bar) and the package's suggestions are
        /// an owner's (home_todo, 31 Oct 2026): a viewer's payload has none of them.
        let plan: [Plan]?
        let expected: Double?
        let already: [Already]
        let collected: Double
        let calls: Count?
        let puts: PutCount?
        let written: Bool?
        let delta: Delta?
        let bar: Bar?
        let earnings: Earn?
        /// The Planner (block 14b): LEAPs held, and the next report even when
        /// it falls after the expiry.
        let leaps: Int?
        let nextEarnings: Earn?
        /// The package (handoff 25): what is held, next week's plan and the fix,
        /// in share-equivalent delta. `now` is the Delta tile's number.
        let pkg: Pkg?
        /// The weekly read rule and Our thesis (block 14c): NKE only for now.
        /// Lenient, so a change in its shape never costs the whole payload.
        let readRule: Lenient<ReadRule>?
        /// Delta and Gamma (handoff 28): the face, the Home map and the Insights delta point.
        let dg: Lenient<DGBook>?
        /// This week's insights (14c).
        let insights: Lenient<NameInsights>?
        /// Every other name's Thesis page (handoff 27): the 0.6 SD Planner rule with the name's reads.
        let thesis: Lenient<ReadRule>?
        nonisolated struct Pkg: Decodable {
            /// LEAP shares (contracts × 100): the denominator of every %.
            let base: Double?
            /// 10 the week the name reports (every band edge moves up), else 0.
            let e: Double?
            let now: Double?
            let nowPct: Double?
            /// What is held: a viewer gets this alone (the rest is the Planner's, an owner's).
            let held: [Held]
            let sug: [Sug]?
            let fix: [Sug]?
            let after0: Double?
            let after0Pct: Double?
            let leapValue: Double?
            let budget: Double?
            let w: Double?
            /// The chain's IV at the money (the Week view's range).
            let iv: Double?
            /// The plan repriced 1.5 SD up on the Thursday before the expiry (Nik, 20 Oct 2026):
            /// the price, the day, and net delta there before any fix.
            let safe: Safe?
            /// The quarterly call: 1.5 SD to its expiry.
            let q: Quarterly?
            nonisolated struct Safe: Decodable, Hashable { let sd: Double; let px: Double; let by: String; let d15: Double; let pct: Double }
            nonisolated struct Quarterly: Decodable, Hashable { let k: Double; let exp: String; let mid: Double; let sd: Double }
            /// ty: lc LEAP · sc call sold · lp hedge put · sp put sold · oc upside call.
            /// `stays`: still on at the plan's Friday. `d`: signed delta, shares.
            nonisolated struct Held: Decodable, Hashable {
                let ty: String; let n: Int; let k: Double; let exp: String; let d: Double; let stays: Bool
                let tenor: String?; let roll: String?
                /// Signed delta at +1.5 SD on the Thursday before the expiry, shares.
                let d15: Double?
            }
            nonisolated struct Sug: Decodable, Identifiable, Hashable {
                let id: String; let ty: String; let act: String; let tenor: String?
                let n: Int; let k: Double; let exp: String; let mid: Double; let d: Double
                let d15: Double?
            }
        }
        nonisolated struct Plan: Decodable { let type: String; let n: Int; let strike: Double; let mid: Double?; let delta: Double?; let note: String; let credit: Double }
        nonisolated struct Already: Decodable { let type: String; let n: Int; let strike: Double; let credit: Double }
        nonisolated struct Count: Decodable { let sold: Int; let of: Int }
        nonisolated struct PutCount: Decodable { let sold: Int; let of: Int; let bought: Int }
        nonisolated struct Delta: Decodable { let now: Double; let after: Double }
        nonisolated struct Bar: Decodable {
            let put: Double?, spot: Double?, call: Double?, sd1: Double?, breakeven: Double?
            let toPutPct: Double?, toSd1Pct: Double?
        }
        nonisolated struct Earn: Decodable { let date: String; let time: String? }
    }
}

// MARK: - Theta and Delta (blocks 15, 16)

nonisolated struct History: Decodable {
    let from: String?
    let days: [String]
    let theta: Series
    let delta: Series
    nonisolated struct Series: Decodable {
        /// Nil on a day with nothing to average (a book with no options).
        let avg2w: [Double?]
        let now: Double?
        let trend: String?
        /// Delta only: the hedge puts' delta each day (16 Oct 2026).
        let hedge: [Double?]?
        /// Delta only: net delta left each day, % of LEAP shares, and its parts.
        let netPct: [Double?]?
        let net: [Double?]?
        let shares: [Double?]?
    }
}

nonisolated struct Risk: Decodable {
    let theta: Theta
    let delta: Delta
    nonisolated struct Theta: Decodable {
        let long: Double
        let short: Double
        let by: [By]
        nonisolated struct By: Decodable { let ticker: String; let net: Double; let collect: Double; let lose: Double }
    }
    /// Short = everything sold, calls and puts, as sizes; long = every call
    /// bought (LEAPs and upside calls); hedge = the puts bought (Nik, 16 Oct 2026).
    /// Net delta left = calls bought - calls sold + puts sold - hedge puts, as
    /// a % of the shares the LEAPs control (`pct`, `pctNow`).
    nonisolated struct Delta: Decodable {
        let long: Double
        let sold: Double
        let hedge: Double?
        let net: Double?
        let shares: Double?
        let pctNow: Double?
        let by: [By]
        nonisolated struct By: Decodable, Identifiable {
            var id: String { ticker }
            let ticker: String; let pct: Double; let long: Double; let sold: Double; let hedge: Double?
            let net: Double?; let shares: Double?
            /// sell · fine · watch · buy_back, judged on next week (16 Oct 2026).
            let tag: String?
            /// red (net short) · orange (under 20%, 30% the week it reports) · nil.
            let alert: String?
            let earningsWeek: Bool?
        }
    }
}

// MARK: - Payback (block 18)

nonisolated struct Payback: Decodable {
    let now: Now
    /// [day, time value target, time value paid back, intrinsic target, intrinsic paid back,
    /// all realized since the first LEAP]
    let series: [[Scalar]]
    /// Optional (16 Nov 2026): a book's first LEAP day has one point and no pace, and a non-optional field made the
    /// whole Home fail to decode for book N ("Can't reach Sunny"). sunny-home now also sends 0 for these two.
    let paceTv: Double?
    let paceIntr: Double?
    /// The combined pace (all realized plus the intrinsic change), a week.
    let paceAll: Double?
    /// Made (realized plus premium in hand), a week, over the last five weeks.
    let paceMade: Double?
    let newLeapDays: [String]?
    /// Handoff 32 (18): one base with Yield (the LEAPs held now at their average cost), made after closing costs and
    /// hedges (the hedge cost spread to date on hedges still held comes off), settled and open, the two paces.
    let base: Double?
    let made: Double?
    let settled: Double?
    let open: Double?
    let closing: Double?
    let hedges: Double?
    let paceStart: Double?
    /// The last 4 weeks' pace (server `pace_recent`).
    let paceRecent: Double?
    let leapsValue: Double?
    /// [day, capital in LEAPs, made]
    let series2: [[Scalar]]?
    nonisolated struct Now: Decodable { let d: String; let inT: Double; let tvT: Double; let inPaid: Double; let tvPaid: Double
                            let allReal: Double?; let held: Double? }
}

// MARK: - Sold vs Bought, Performance, Allocation (blocks 19-21)

nonisolated struct SoldVsBought: Decodable {
    /// [day, longs' change in value (unrealized), shorts realized]
    let days: [[Scalar]]
    let openCredit: Double
}

nonisolated struct Performance: Decodable {
    /// [yyyy-MM, ticker, type, $]
    let realized: [[Scalar]]
    let unrealized: [[Scalar]]
}

nonisolated struct Allocation: Decodable {
    let cash: Double?
    let holdings: [Holding]
    nonisolated struct Holding: Decodable, Identifiable { var id: String { ticker }; let ticker: String; let now: Double; let invested: Double }
}

// MARK: - Yield (block 17)

nonisolated struct YieldWeek: Decodable {
    let week: String
    let fri: String
    let month: String
    let invested: Double
    let callsSold: Double, callsBack: Double, putsSold: Double, putsBack: Double
    let callsSoldTv: Double?, callsBackTv: Double?, putsSoldTv: Double?, putsBackTv: Double?
    /// Handoff 32 (17): the LEAPs base at the week's end (this week: today) and the week's hedge charge.
    let leaps: Double?
    let hedge: Double?
}

// MARK: - Account chart (block 02b)

nonisolated struct Chart: Decodable {
    let from: String
    let to: String
    let lastClose: String?
    let liveLast: Bool
    let days: [String]
    let nav: [Double?]
    let margin: [Double?]
    let realizedCum: [Double?]
    let unrealized: [Double?]
    /// Open P&L per day (IBKR value minus cost basis); nil before sunny-home 2026-11-17.1.
    let openPl: [Double?]?
    let timeValue: [Double?]
    let interestCum: [Double?]
    let commissionCum: [Double?]
    let dividendsCum: [Double?]
    /// Deposits less withdrawals, running total: never a gain (data answer, 6 Nov 2026). Older builds: none.
    let depositsCum: [Double]?
    let capitalLong: [Double?]
    let sharesValue: [Double?]
    let groups: [String: Group]
    let sharesTickers: [Int]
    let closed: [[Scalar]]
    let dividends: Dividends

    nonisolated struct Group: Decodable { let line: [Double]; let real: [Double]; let unreal: [Double]; let open: [Double]?; let tv: [Double] }
    nonisolated struct Dividends: Decodable {
        let paid: [[Scalar]]
        /// [pay date, ticker] for each name that paid (02b "Payers").
        let payers: [[String]]?
        let yieldPct: Double?
        let next: Next?
        nonisolated struct Next: Decodable { let ticker: String; let exDate: String; let payDate: String?; let amount: Double? }
    }
}

// MARK: - Deck (blocks 03-07)

nonisolated struct Deck: Decodable {
    let earnings: [Earning]
    let season: Season?
    let reports: [Report]?
    let thetaChecks: [ThetaCheck]?

    nonisolated struct Earning: Decodable, Identifiable {
        var id: String { ticker + date }
        let ticker: String
        let date: String
        let time: String?          // amc | bmo | nil
        let estimated: Bool
        let callsOn: Int
        let putsOn: Int
        let shares: Double
        let exposure: Double
        let pricedMovePct: Double?
    }
    nonisolated struct Season: Decodable {
        let quarter: String
        let starts: String
        let ends: String
        let showThrough: String
        let names: Int
        let last: String?
        let only: Only?
        nonisolated struct Only: Decodable { let ticker: String; let date: String }
    }

    /// A weekly or monthly report (block 06), as saved on its day.
    nonisolated struct Report: Decodable {
        let kind: String                 // weekly | monthly
        let label: String
        let mark: String
        let pending: String?
        let period: Period?
        let kept: Double?
        let realized: Double?
        let lines: [Line]?
        let commission: Double?
        let trades: Int?
        let commissionEach: Double?
        let interest: Double?
        let borrowed: Double?
        let unrealizedNow: Double?
        let best: Best?
        let comingUp: ComingUp?

        nonisolated struct Period: Decodable { let from: String; let to: String }
        nonisolated struct Line: Decodable { let leg: String; let how: String; let exp: String?; let amount: Double; let kind: String }
        nonisolated struct Best: Decodable { let leg: String; let amount: Double; let how: String; let exp: String?; let keptPct: Double? }
        nonisolated struct ComingUp: Decodable {
            let earnings: [Earn]?
            let market: [Market]?
            let macro: [Macro]?
            let exDividend: [ExDiv]?
            let longs: [Long]?
            nonisolated struct Earn: Decodable { let date: String; let ticker: String; let time: String? }
            nonisolated struct Market: Decodable { let date: String; let kind: String; let name: String; let closes: String? }
            nonisolated struct Macro: Decodable { let date: String; let time: String?; let name: String }
            nonisolated struct ExDiv: Decodable { let date: String; let ticker: String; let amount: Double?; let callsSold: Int? }
            nonisolated struct Long: Decodable { let leg: String; let expiry: String; let months: Int; let sinceBoughtPct: Double? }
        }
    }

    /// A LEAP whose theta drags (block 07), with the roll that fixes it.
    nonisolated struct ThetaCheck: Decodable, Identifiable {
        var id: String { leg }
        let ticker: String
        let leg: String
        let trigger: String              // growth | ratio
        let foundOn: String
        let cardToday: Bool
        let thetaNow: Double?
        let thetaThen: Double?
        let growthPct: Double?
        let ratioNow: Double?
        let ratioWithout: Double?
        let roll: Roll?

        nonisolated struct Roll: Decodable {
            let error: String?
            let close: Side?
            let open: Side?
            let netDebit: Double?
            let commissionFees: Double?
            let thetaDay: Pair?
            let timeValueLeft: Pair?
            let iv: Pair?
            let delta: Pair?
            let openInterest: Pair?
            let bookRatio: Ratio?
            nonisolated struct Side: Decodable { let expiry: String; let strike: Double; let contracts: Int; let price: Double? }
            nonisolated struct Pair: Decodable { let old: Double?; let new: Double? }
            nonisolated struct Ratio: Decodable { let now: Double?; let after: Double? }
        }
    }
}

// MARK: - Mixed arrays ([date, group, flag, amount])

nonisolated enum Scalar: Decodable {
    case s(String), n(Double), null
    init(from d: Decoder) throws {
        let c = try d.singleValueContainer()
        if c.decodeNil() { self = .null }
        else if let v = try? c.decode(Double.self) { self = .n(v) }
        else { self = .s(try c.decode(String.self)) }
    }
    var string: String? { if case .s(let v) = self { return v }; return nil }
    var number: Double? { if case .n(let v) = self { return v }; return nil }
}

/// Decodes to nil instead of failing the payload.
nonisolated struct Lenient<T: Decodable>: Decodable {
    let value: T?
    init(from d: Decoder) throws { value = try? T(from: d) }
}

/// A name's weekly read rule (sunny-home `read_rule`; docs/STRATEGIES.md, NKE
/// weekly rule): the seven reads, the steps off the 0.6 SD baseline, the
/// pick and the one call strike every card uses.
nonisolated struct ReadRule: Decodable {
    let of: Int
    let calls: Int
    let spot: Double
    let sd: Double?
    let baseline: Double?
    let pickSd: Double?
    /// "0.6 SD", "1 SD", or the skip.
    let pick: String?
    let strike: Double?
    let strikePct: Double?
    /// The share sold at the money when a read steps closer (0 otherwise).
    let atmShare: Double?
    let steps: [Step]
    let reads: Reads
    /// The receipt, when the server writes it (the CALL RULE, 20 Oct 2026): label, value, tone ("red"/"ink").
    let lines: [Line]?

    nonisolated struct Step: Decodable { let read: String; let label: String; let step: String }
    nonisolated struct Line: Decodable { let label: String; let value: String; let tone: String? }
    nonisolated struct Read: Decodable {
        let read: String
        let fact: String
        let value: Double?
        let analyst: Double?
        let model: Double?
    }
    nonisolated struct Reads: Decodable {
        let fundamentals: Read?
        let technicals: Read?
        let iv: Read?
        let history: Read?
        let momentum: Read?
        let events: Read?
        let breakout: Read?
        let inputs: Inputs?
        let thesis: Facts?
    }
    nonisolated struct Inputs: Decodable {
        let iv: Double?
        let rich: Double?
        let hv20Ex: Double?
        let ivRank: Double?
        let exDiv: String?
        let exDivEstimated: Bool?
        let nextEarnings: String?
    }
    /// The prices behind the reads: moving averages, the 5-day-ago close, the
    /// month's range, the 12-month move, the usual IV.
    nonisolated struct Facts: Decodable {
        let sma10: Double?
        let sma50: Double?
        let sma100: Double?
        let sma200: Double?
        let sma200Ago: Double?
        let close5: Double?
        let mLo: Double?
        let mHi: Double?
        let chg252: Double?
        let ivUsual: Double?
        // .convertFromSnakeCase turns sma200_21 into sma20021.
        nonisolated enum CodingKeys: String, CodingKey {
            case sma10, sma50, sma100, sma200, close5, mLo, mHi, chg252, ivUsual
            case sma200Ago = "sma20021"
        }
    }
}
