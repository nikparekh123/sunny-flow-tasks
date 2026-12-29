// The words and sizes of Forecast, apart from the drawing so they can be compared with the web, answer for answer.
import SwiftUI

let named: [String: (String, String, String)] = ["qqq": ("QQQ", "Nasdaq 100", Fc.idx), "spy": ("SPY", "S&P 500", Fc.idx), "iwm": ("IWM", "Russell 2000", Fc.idx), "usd": ("Dollar", "US dollar", Fc.usd), "y10": ("10-year rate", "in points", Fc.y10), "gld": ("Gold", "spot", Fc.gld), "slv": ("Silver", "spot", Fc.slv), "oil": ("Oil", "WTI", Fc.oil)]
nonisolated enum Fc {
    static let idx = "M3 17l5-5 4 3 8-9M15 6h5v5", usd = "M12 3v18M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.3-4.5 3.2c0 4.3 9 2.3 9 6.6 0 1.9-2 3.2-4.5 3.2s-4.5-1.3-4.5-3", y10 = "M6 18L18 6M7.5 10a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM16.5 18.4a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z"
    static let gld = "M9 6h6l2 5H7l2-5zM4 13h6l2 5H2l2-5zM14 13h6l2 5H12l2-5z", slv = "M12 4c4 0 7 1.3 7 3s-3 3-7 3-7-1.3-7-3 3-3 7-3zM5 7v5c0 1.7 3 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3 3 7 3s7-1.3 7-3v-5", oil = "M12 3c3.5 4.5 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.500-6.500 6-11z", shield = "M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"
    static let plus = "M12 6v12M6 12h12", less = "M6 12h12", grow = Animation.timingCurve(0.22, 0.9, 0.24, 1, duration: 0.42)
    /** The shares of the bets are whole numbers that add up to 100, so a tiny bet arrives as 0. */
    static func part(_ w: Double) -> String { w < 1 ? "Under 1" : Fmt.fix(w, 0) }
    static func amt(_ d: Driver, _ v: Double, sign: Bool = true) -> String { (!sign || v == 0 ? "" : v < 0 ? Fmt.minus : "+") + (d.pts ? Fmt.fix(abs(v), 2) + " pt" : Fmt.fix(abs(v), 0) + "%") }
    static func name(_ p: ForecastModel, _ t: String) -> String { p.cs.first { $0.t == t }?.n ?? t }
    static func label(_ p: ForecastModel, _ d: Driver) -> String { d.k == .bet ? (d.own ? "On their own" : d.n ?? d.tk.prefix(2).map { name(p, $0) }.joined(separator: ", ")) : d.k == .all ? "Whole book" : named[d.id]?.0 ?? d.id }
    static func some(_ p: ForecastModel, _ d: Driver, _ max: Int) -> String { let a = d.tk.map { name(p, $0) }; return a.count > max + 1 ? "\(a.prefix(max).joined(separator: ", ")) and \(a.count - max) more" : a.joined(separator: ", ") }
    /** "+1.4%" beside the web's sp(). */
    static func sp(_ v: Double) -> String { Cards.sg(v, 1) }
}
/** The words of one answer, apart from the drawing so they can be compared with the web's. */
struct FcSaid {
    let said: String, verb: String, head: String, about: String, state: String, hot: Bool, link: String, note: String, weak: Bool, rows: [(String, String)], mine: String
    init(_ p: ForecastModel, _ D: Driver, _ amt: Double, _ span: Calc.Span, _ R: Calc.Result, hg: Bool, a: Acct) {
        let h = p.hedge!, can = h.state != .none, many = D.k == .bet && D.many; said = D.k == .bet ? (D.own ? "Those on their own" : D.n ?? Calc.and(D.tk.prefix(2).map { Fc.name(p, $0) })) : Fc.label(p, D)
        let LIM = Fmt.hidden ? "$25K" : Fmt.usd(25000).replacingOccurrences(of: ".0", with: ""), deep = R.book < -25000, still = R.net < -25000
        verb = amt < 0 ? (many ? "fall" : "falls") : amt > 0 ? (many ? "rise" : "rises") : many ? "do not move" : "does not move"
        head = "\(said) \(verb)" + (amt != 0 ? " \(Fc.amt(D, amt, sign: false)) \(span.say)" : ""); hot = deep || (hg && still)
        let rel = D.link.map { abs($0) }, W = rel.map { $0 < 0.1 ? "None" : $0 < 0.3 ? "Weak" : $0 < 0.6 ? "Medium" : "Strong" } ?? "", low = (D.id == "usd" || D.id == "y10" ? "the " : "") + Fc.label(p, D).lowercased(), left = h.state == .start ? 20 : h.left
        about = D.k == .factor ? "How the book has usually moved when \(low) moved, over six months." : D.k == .index ? "\(Fc.label(p, D)) moves and each company follows by its own link." : D.k == .all ? "All \(p.n) companies move together" : Fc.some(p, D, 6)
        state = hg ? (still ? "Past \(LIM) even hedged" : deep ? "Past \(LIM) unhedged" : "Inside \(LIM)") : deep ? "Past \(LIM)\(can ? " without the hedge" : "")" : "Inside \(LIM)"
        rows = (!can ? [] : hg ? [("No hedge", Fmt.usd(R.book, plus: true)), ("The hedge adds", Fmt.usd(R.hedge, plus: true))] : [("With the hedge", Fmt.usd(R.net, plus: true)), ("The hedge would add", Fmt.usd(R.hedge, plus: true))]) + (W.isEmpty ? [] : [("Link to the book", "\(W) (\(Fmt.fix(D.link!, 2).replacingOccurrences(of: "-", with: Fmt.minus)))")])
        link = W.isEmpty ? "" : W == "Strong" ? "Strong link." : W == "Medium" ? "Medium link." : W == "Weak" ? "Weak link. Not reliable." : "No link. Not reliable."; weak = rel.map { $0 < 0.3 } ?? false
        let mk = D.mkt ?? 0
        note = (rel == nil ? (D.k == .index ? "The other two indexes show their usual move beside the one you moved." : "How the other bets and the indexes follow is their usual link to what you moved.")
            : rel! < 0.3 ? "The book and \(low) have barely moved together over six months, so do not act on these numbers." : mk >= 0.5 ? "\(mk >= 0.8 ? "Almost all" : "Most") of this is the market moving with \(low), not \(low) itself." : "Much of this is \(low) itself, not the market moving with it.")
            + (span.n == 1 ? "" : " Over a longer stretch your options have less time left" + (hg && R.cut ? ", and the hedge only runs its \(left) trading day\(left == 1 ? "" : "s")\(h.state == .start ? "" : " left")." : "."))
        mine = p.own > 0 ? "\(Fc.sp((hg ? R.net : R.book) / p.own * 100)) of the \(a == .T ? "accounts’" : "account’s") own money" : ""
    }
}

/** The sizes of the columns: how tall, what is striped, which side of the line. */
struct Bars {
    static let H: CGFloat = 330
    struct Side { var h: CGFloat = 0, ghost = false, inn: CGFloat = 0, v = "", s = "" }
    struct B { let l: String, s: String; var up = Side(), dn = Side(); let big: Bool, lit: Bool, tone: Int }
    let Z: Double, ng: Double, ps: Double, ixM: Double, ngI: Double, ease: Double
    /** The columns of one answer. The line at zero slides to give the taller side more room, and back to the middle as the move gets small. */
    static func of(_ p: ForecastModel, _ D: Driver, _ amt: Double, _ R: Calc.Result, hg: Bool) -> (Z: Double, book: [B], ix: [B]) {
        let h = p.hedge!, can = h.state != .none
        // the web's room at zero also counts the columns of the bets, which the phone leaves out
        let vals = [R.book] + p.drivers.filter { $0.k == .bet }.map { R.byBet[$0.id] ?? 0 } + (can ? [R.hedge, R.net] : []), ng = max(0, vals.map { -$0 }.max() ?? 0), ps = max(0, vals.max() ?? 0), ixM = max(0.01, R.ix.map { abs($0) }.max() ?? 0), ngI = max(0, R.ix.map { -$0 }.max() ?? 0), psI = max(0, R.ix.max() ?? 0), ease = min(1, abs(amt) / (D.mx * 0.25))
        let zt = max(0.22, min(0.78, max(ng + ps > 0 ? ng / (ng + ps) : 0, ngI > 0 && psI == 0 ? 0.22 : 0))), Z = 0.5 + (zt - 0.5) * ease, m = Bars(Z: Z, ng: ng, ps: ps, ixM: ixM, ngI: ngI, ease: ease)
        let book: [B] = !can ? [m.bar("Your book", "no hedge needed", R.book, big: true)] : hg ? [m.bar("The hedge", "\(Fmt.com(h.has != 0 ? h.has : h.asked)) delta of QQQ", R.hedge, lit: true), m.bar("Your book", "striped is no hedge", R.net, big: true, ghost: R.book)] : [m.bar("The hedge", "off", R.hedge, off: true), m.bar("Your book", "no hedge", R.book, big: true)]
        return (Z, book, [("QQQ", "Nasdaq 100", "qqq"), ("SPY", "S&P 500", "spy"), ("IWM", "Russell 2000", "iwm")].enumerated().map { i, x in m.bar(x.0, x.1, R.ix[i], lit: D.id == x.2, pct: true) })
    }
    func bar(_ l: String, _ s: String, _ v: Double, lit: Bool = false, big: Bool = false, pct: Bool = false, ghost: Double? = nil, off: Bool = false) -> B {
        let nil0 = pct ? 0.05 : 0.5; var r = B(l: l, s: s, big: big, lit: lit || big, tone: !big ? 0 : v <= -nil0 ? -1 : v >= nil0 ? 1 : 0)
        func fr(_ x: Double) -> Double { pct ? abs(x) / ixM * (x < 0 ? (ngI > 0 ? min(1, ngI / ixM) : 1) : 1) : x < 0 ? (ng > 0 ? -x / ng : 0) : ps > 0 ? x / ps : 0 }
        func txt(_ x: Double) -> String { pct ? Fc.sp(x) : Fmt.usd(x, plus: true) }
        func mk(_ x: Double, _ gh: Bool, _ inn: Double, _ V: String, _ S: String) -> Side { let pane = (x < 0 ? Z : 1 - Z) * Self.H, h = (max(0, pane - (big ? 62 : 30)) * min(1, fr(x)) * ease).rounded(); return Side(h: abs(x) >= nil0 ? max(4, h) : h, ghost: gh, inn: inn, v: V, s: S) }
        func put(_ x: Double, _ s: Side) { if x < 0 { r.dn = s } else { r.up = s } }
        if off { put(v, mk(v, true, 0, "", "would add \(txt(v))")); return r }
        guard let g = ghost, abs(g) >= 50 else { put(v, mk(v, false, 0, txt(v), "")); return r }
        let gs = "no hedge \(txt(g))"
        if (v < 0) != (g < 0) { put(v, mk(v, false, 0, txt(v), "")); put(g, mk(g, true, 0, "", gs)) } else if abs(g) > abs(v) { put(v, mk(g, true, abs(v) / abs(g), txt(v), gs)) } else { put(v, mk(v, false, 0, txt(v), gs)) }
        return r
    }
}
private func holds(_ h: Hedge) -> String { let o = [h.calls > 0 ? Fmt.many(h.calls, "call", "calls") : "", h.puts > 0 ? Fmt.many(h.puts, "put", "puts") : ""].filter { !$0.isEmpty }; return "short \(Fmt.com(h.short))" + (o.isEmpty ? "" : " with \(Calc.and(o))") }

/** The words of the hedge card. */
struct HedgeWords {
    var st = "", t = "", s = "", cnt = ""
    private init(st: String, t: String, s: String, cnt: String = "") { self.st = st; self.t = t; self.s = s; self.cnt = cnt }
    init(_ p: ForecastModel, _ h: Hedge) {
        let A = Fmt.com(h.asked), end = h.end.map { Days.md($0) } ?? "", whose = p.holder.map { ", in \($0)’s account" } ?? "", has = Fmt.com(h.has); func days(_ n: Int) -> String { Fmt.many(n, "trading day", "trading days") }
        func fell() -> String { Cards.sg(abs(h.fell?.q ?? 3), 1).replacingOccurrences(of: "+", with: "") }
        switch h.state {
        case .run:
            let more = Fmt.half(h.has - h.asked)
            self = Self(st: "\(h.drift ? "The hedge has drifted" : "Hedge on") / \(h.stay ? "until you end it" : "\(days(h.left)) left")", t: "Hold \(A) delta of QQQ", s: "You have \(has): \(holds(h))\(whose). " + (h.drift ? "That is \(Fmt.com(abs(more))) \(more > 0 ? "more" : "less") than it should be." : h.stay ? "It stays on until you end it." : "Close it on \(end), unless a new −3% day starts the 20 again."), cnt: h.stay ? "On for \(days(h.gone))" : "\(h.gone) of 20 trading days · \(h.left) left")
        case .start: self = Self(st: "Hedge suggested / worked out by the system", t: "Hedge \(A) delta of QQQ", s: "QQQ fell \(fell()) on \(h.fell.map { Days.md($0.d) } ?? ""). The hedge stays on until \(end). This turns to Hedge on by itself once IBKR shows it.", cnt: "\(h.gone) of 20 trading days gone · \(h.left) left")
        case .close: self = Self(st: "Close the hedge", t: "Close the QQQ hedge", s: "20 trading days done and no new −3% day. You still have \(has): \(holds(h))\(whose). This clears by itself once IBKR shows it closed.", cnt: "20 of 20 trading days")
        case .none:
            if h.other { self = Self(st: "No hedge needed here", t: "Nothing to do", s: "The hedge for both accounts is in the other account."); return }
            let f = h.tr >= 0 ? h.fell : nil
            self = Self(st: "No hedge needed", t: "Nothing to do", s: f != nil && h.gone <= 20 ? "QQQ fell \(fell()) on \(Days.md(f!.d)), but no day of the past year would cost this account \(Fmt.usd(22500)) or more, so it needs no hedge." : "No −3% day in the last \(days(h.quiet)).", cnt: f.map { "\(days(h.gone)) since \(Days.md($0.d))" } ?? "")
        }
    }
}
