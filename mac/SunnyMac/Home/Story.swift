// A story on Home, as the server tells it: up to four ways to tell it (a headline and a second sentence), one to four real lines, and what it is about.
import SwiftUI

nonisolated struct Series: Sendable {
    var n: String, p: [Double], v: String? = nil, x: [Double]? = nil, u: String = "", lev = false
    /** The value at x (0 to 1). Many points: straight from one to the next. A few: a soft curve through each of them. */
    func at(_ x0: Double) -> Double {
        let c = p.count; if c < 2 || lev { return p.first ?? 0 }
        let x1 = Ease.cl(x0); var i = 0, t = 0.0
        if let X = x, X.count == c { var a = 0, b = c - 1; while b - a > 1 { let m = (a + b) / 2; if X[m] <= x1 { a = m } else { b = m } }; i = a; let h = X[i + 1] - X[i]; t = h > 0 ? Ease.cl((x1 - X[i]) / h) : 1 } else { let f = x1 * Double(c - 1); i = min(c - 2, Int(f)); t = f - Double(i) }
        let b = p[i], z = p[i + 1]; if c > 60 { return b + (z - b) * t }
        let d1 = z - b, d0 = i > 0 ? b - p[i - 1] : d1, d2 = i < c - 2 ? p[i + 2] - z : d1
        func m(_ p: Double, _ q: Double) -> Double { p * q <= 0 ? 0 : 2 * p * q / (p + q) }
        let m0 = m(d0, d1), m1 = m(d1, d2), t2 = t * t, t3 = t2 * t
        return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * z + (t3 - t2) * m1
    }
    func label(_ v: Double) -> String {
        func neg(_ t: String) -> String { v < 0 && t.contains(where: { "123456789".contains($0) }) ? Fmt.minus + t : t }
        func one(_ v: Double) -> String { let t = Fmt.fix(abs(v), 1); return t.hasSuffix(".0") ? String(t.dropLast(2)) : t }
        switch u {
        case "K": return Fmt.sign(v.rounded(), false) + Fmt.short(abs(v * 1000))
        case "n": return Fmt.fix(v, 1)
        case "$": let t = Fmt.fix(abs(v), 2); return neg("$" + (t.hasSuffix(".00") ? String(t.dropLast(3)) : t))
        case "B": return neg("$\(one(v))B")
        case "M": return neg("$\(Int(abs(v).rounded()))M")
        case "m": return neg("\(one(v))M")
        case "c": return neg(Fmt.com(abs(v)))
        case "p": return neg("\(one(v))%")
        case "1": return Fmt.fix(v, 1) + "%"
        case "2": return Fmt.fix(v, 2) + "%"
        default: return Fmt.pct1(v)
        }
    }
}
/** One way to tell a story: its letter (R read, T trend, B behind it, Y your book, S beside, N next), the headline and the second sentence. */
nonisolated struct Way: Sendable { let by: String, h: String, s: String }
nonisolated struct Story: Sendable, Identifiable {
    var id: String, w: String, c = "w", l: [Series], o: String? = nil, t = "", sp = 0.0, mk: String? = nil, usd = false, till: Date? = nil
    /** The finder's: its subject, its company, the session it is about; `sig` changes when it counts as a new story. */
    var k = false, g: String? = nil, co: String? = nil, day: Days.D? = nil, sig = ""
    /** What it is about (Earnings): its mark says so. The ways to tell it and the one Deck took. Just happened (now), the morning after (yest), coming up (next) with its day and time. */
    var a = "", v: [Way] = [], h = "", s = "", by = "", j = "", nx: (String, String)? = nil, open = false
    /** when its package was made: the last reading of a story about today */ var made: Date? = nil
    var en: (String, String)? = nil, band: (Double, String)? = nil, stop = 0.0
    var odd: Bool { en != nil && !open }
}

/** The page a story is about, for the menu of a right click. */
enum Lead { case calls, page(Tab), forecast, company(String)
    static func of(_ m: Mark, _ s: Story?) -> Lead? { [Mark.index, Mark.accounts].contains(m.id) ? .page(.performance) : m.id == Mark.time ? .calls : s.flatMap(of) }
    static func of(_ s: Story) -> Lead? {
        if s.a == "Calls sold" { return .calls }; if let c = s.co, Found.held(c) { return .company(c) }
        switch s.a { case "Sectors": return .page(.research); case "Your bets", "The hedge", "Your hedge": return .forecast; case "Your account", "Your goal", "This year", "Income", "Margin", "Interest", "Fees": return .page(.performance); default: return nil }
    }
    func go() { let a = AppState.shared; switch self { case .calls: a.calls(); case .page(let t): a.go(t); case .forecast: a.go(.sundial, .forecast); case .company(let t): a.company(t) } }
}
