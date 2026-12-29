// What the big chart on Home says at every moment of the day: three stories, the sentence over them, the numbers under them. The hand moves
// through the day, and every word and number goes back in time with it.
import SwiftUI

/** One line of a story, already at 221 even points. */
struct Tale {
    struct L { let n: String, c: Color, w: CGFloat; var dots = false, pop = false, step = false; let v: [Double]
        func at(_ t: Double) -> Double { let x = min(1, max(0, t)) * Double(v.count - 1), i = min(v.count - 2, Int(x)); return step ? v[min(v.count - 1, Int(x + 1e-6))] : v[i] + (v[i + 1] - v[i]) * (x - Double(i)) } }
    struct Ev { let t: Double, n: String, tk: String, say: String }
    let k: Int, L: [L], ev: [Ev], soon: [(Double, String, String, Color)], end: Double, start: String, now: String
    var fill = false, pct = false
}
struct Foot: Equatable { let n: String, v: String, c: Color }

@Observable final class HomeModel {
    static let shared = HomeModel()
    static let names = ["Your day", "Against the market", "Time value"], n = 220
    /** The stories run by themselves, over the whole of Home (Nik, 29 December). The three charts of his day are one press away. */
    private(set) var told = true
    func tell() { guard !told else { return }; pick(0); withAnimation(Move.go(Move.fade)) { told = true } }
    private(set) var i = 0
    /** Where the hand is, 0 to 1, and where it glides to. */
    private(set) var t = 1.0
    private(set) var g = 0.0
    private(set) var playing = false
    /** Where the mouse rests over the chart. It shows a thin line and the value there, the words stay. */
    var over: Double? { didSet { if over != oldValue { stir += 1 } } }
    /** Goes up when the drawing has to go on: the view's display link then runs until everything stands still. */
    private(set) var stir = 0
    @ObservationIgnored private var to = 1.0
    @ObservationIgnored var down = false
    @ObservationIgnored private var tick: Double?

    private var app: AppState { .shared }
    var live: Bool { t > 0.995 }
    private var d: DayModel { DayStore.shared.d }
    private var home: J? { Pages.shared.slot(app.acct, "home", Raw.self).m?.j }

    // ---- moving ----
    /** One picture further. False when nothing moves any more. */
    func frame(_ dt: Double) -> Bool {
        var mv = false
        if Move.less { g = 1 } else if g < 1 { g = min(1, g + dt / 1.1); mv = true }
        if playing { t = min(1, t + dt / 9); to = t; mv = true; if t >= 1 { playing = false }; ticks() }
        else if t != to { let k = Move.less ? 1 : 1 - exp(-dt * (down ? 26 : 9)); let x = t + (to - t) * k; t = abs(to - x) < 0.0012 ? to : x; mv = true }
        return mv
    }
    func set(_ x: Double, at once: Bool = false) {
        playing = false; var x = min(1, max(0, x)); if x > 0.985 { x = 1 }
        var on: Double?; for e in tale.ev where abs(x - e.t) < 0.009 { x = e.t; on = e.t }
        if on != tick { tick = on; if on != nil { Haptic.tick() } }
        to = x; if once { t = x }; stir += 1
    }
    /** Two fingers sideways. */
    func slide(_ dx: Double) { set(to + dx / 1600) }
    /** While the day plays, the trackpad ticks at every moment too. */
    private func ticks() { let on = tale.ev.last { t >= $0.t && t - $0.t < 0.01 }?.t; if on != tick { tick = on; if on != nil { Haptic.tick() } } }
    func pick(_ x: Int) { if x < 0 || x > 2 { return tell() }; if told { withAnimation(Move.go(Move.fade)) { told = false } }; over = nil; i = x; t = 1; to = 1; g = 0; playing = false; stir += 1 }
    func play() { if t > 0.995 { t = 0; to = 0 }; playing.toggle(); stir += 1 }
    /** The moment before or after; without moments, a step of 4%. */
    func key(_ dir: Int) {
        let A = [0] + tale.ev.map(\.t) + [1]; if tale.ev.isEmpty { return set(to + Double(dir) * 0.04) }
        if let x = dir < 0 ? A.last(where: { $0 < to - 0.005 }) : A.first(where: { $0 > to + 0.005 }) { set(x) }
    }
    func begin() { if g >= 1 { return }; stir += 1 }

    // ---- the three stories ----
    private func m(_ t: Double) -> Double { t * d.last }
    private func grid(_ f: (Double) -> Double) -> [Double] { (0...Self.n).map { f(Double($0) / Double(Self.n)) } }
    var tale: Tale {
        let d = d, end = d.over ? 1.0 : 0.8
        if i == 2 { return time }; if d.ticks.count < 2 { return Tale(k: i, L: [], ev: [], soon: [], end: 1, start: "", now: "") }
        let soon: [(Double, String, String, Color)] = d.ahead.enumerated().map { j, a in (a.needs ? (d.ahead.count > 2 ? (j == 0 ? 0.865 : 0.925) : 0.89) : 0.985, a.time, a.name, a.needs ? C.yellow : C.dim) }
        let now = d.over ? Days.clock(at: d.last) : "Now \(Days.clock(at: d.last))"
        if i == 0 {
            let c = Curve(d.ticks.map { ($0.m, $0.made) })
            return Tale(k: 0, L: [.init(n: "", c: C.ink, w: 2.25, pop: true, v: Self.soft(grid { c.at(m($0)) }))], ev: moments, soon: soon, end: end, start: "9:30 AM", now: now)
        }
        let b = max(1, d.base), c = Curve(d.ticks.map { ($0.m, $0.made / b * 100) })
        return Tale(k: 1, L: [.init(n: "You", c: C.ink, w: 2.25, pop: true, v: Self.soft(grid { c.at(m($0)) }))] + ["SPY", "QQQ", "IWM"].filter { d.ix[$0] != nil }.map { t in .init(n: t, c: C.ink2, w: 1.25, dots: true, v: grid { d.index(t, m($0)) ?? 0 }) }, ev: [], soon: soon, end: end, start: "9:30 AM", now: now, pct: true)
    }
    /** Readings five minutes apart meet without a corner. The first and the last stay exact. */
    static func soft(_ v: [Double]) -> [Double] { var a = v; for _ in 0..<5 { var b = a; for i in 1..<max(1, a.count - 1) { b[i] = (a[i - 1] + 2 * a[i] + a[i + 1]) / 4 }; a = b }; return a }
    /** A day in percent of what the account was worth that morning, at even points: his line behind the stories. */
    static func line(_ d: DayModel) -> [Double] { let c = Curve(d.ticks.map { ($0.m, $0.made / max(1, d.base) * 100) }); return soft((0...n).map { c.at(Double($0) / Double(n) * d.last) }) }
    /** The moments of the day. Two that would stand on each other are told as one. */
    private var moments: [Tale.Ev] {
        guard d.last > 0 else { return [] }; var G: [[Turn]] = []
        for x in d.turns { if let f = G.last?.first, (x.m - f.m) / d.last < 0.03 { G[G.count - 1].append(x) } else { G.append([x]) } }
        return G.map { g in
            let t = min(0.985, max(0, g[0].m / d.last)); guard g.count > 1 else { return .init(t: t, n: g[0].nm, tk: g[0].t, say: g[0].say) }
            let far = g.map(\.far).min() ?? 5, up = g.filter(\.up).map(\.nm), dn = g.filter { !$0.up }.map(\.nm), and = { (a: [String]) in a.count < 2 ? a.first ?? "" : a.dropLast().joined(separator: ", ") + " and " + a[a.count - 1] }
            return .init(t: t, n: g.count == 2 ? and(g.map(\.nm)) : "\(g[0].nm) and \(g.count - 1) more", tk: g[0].t, say: (dn.isEmpty ? "\(and(up)) rose" : up.isEmpty ? "\(and(dn)) fell" : "\(and(dn)) fell and \(and(up)) rose") + " more than \(far)%.")
        }
    }
    /** What he sold his calls for, and what their time is worth, since the first one. */
    private var time: Tale {
        guard let j = Pages.shared.slot(app.acct, "timevalue", Raw.self).m?.j, j["x"].a.count > 1 else { return Tale(k: 2, L: [], ev: [], soon: [], end: 1, start: "", now: "") }
        let x = j["x"].nums, s = j["ls"].nums, w = j["lw"].nums, c = Curve(zip(x, w).map { ($0, $1) })
        func step(_ t: Double) -> Double { var v = 0.0; for (k, a) in x.enumerated() where a <= t + 1e-9 && k < s.count { v = s[k] }; return v }
        return Tale(k: 2, L: [.init(n: "Sold for", c: C.ink2, w: 1.5, step: true, v: grid(step)), .init(n: "Worth now", c: C.ink, w: 2.25, v: grid { c.at($0) })], ev: [], soon: [], end: 1, start: j["since"].s, now: "Now", fill: true)
    }
    /** The day of the time value's axis at `t`. */
    private func date(_ t: Double) -> Days.D {
        let j = Pages.shared.slot(app.acct, "timevalue", Raw.self).m?.j, p = (j?["since"].s ?? "").split(separator: " "), a = p.count == 2 ? Days.D(Int(p[1]) ?? 2026, (Days.months.firstIndex(of: String(p[0])) ?? 8) + 1, 1) : Days.D(Days.now()), z = Days.D(Days.now()); return a.plus(whole(Double(z.n - a.n) * t))
    }

    // ---- the words ----
    /** "today", or "on Monday" while the last full day stands there. */
    private var when: String { let q = Days.D(Days.now()); return d.day == q ? "today" : "on \(Days.wlong[d.day.w])" }
    private var past: Bool { d.day != Days.D(Days.now()) }
    var word: String { i == 2 ? "Calls sold" : i == 1 ? "The indexes" : live ? "Your book" : (tale.ev.last { t >= $0.t - 0.004 } == nil ? "Your book" : "Big move") }
    private static func one(_ v: Double) -> Double { let x = (v * 10).rounded() / 10; return x == 0 ? 0 : x }
    static func p1(_ v: Double) -> String { Fmt.fix(abs(v), 1) + "%" }
    var say: String {
        let d = d, be = past ? "were" : "are"; guard d.ticks.count > 1 || i == 2 else { return DayStore.shared.none ? "The day shows here from the next open." : " " }
        switch i {
        case 0:
            if !live { let e = tale.ev.last { t >= $0.t - 0.004 }; return e.map { Fmt.words($0.say) } ?? "The market opened and you were flat." }
            let v = d.made(d.last) / max(1, d.base) * 100, q = d.index("QQQ", d.last), flat = Self.one(v) == 0
            let than = q.map { q in Self.one(v) == Self.one(q) ? ", the same as QQQ" : v > q ? ", better than QQQ" : ", behind QQQ" } ?? ""
            return "You \(be) \(flat ? "flat" : "\(v < 0 ? "down" : "up") \(Self.p1(v))") \(when)\(than)."
        case 1:
            if t < 0.02 { return "Everyone starts at zero." }
            let y = Self.one(tale.L[0].at(t)), O = tale.L.dropFirst(), b = O.filter { Self.one($0.at(t)) < y }.map(\.n), e = O.filter { Self.one($0.at(t)) == y }.map(\.n), a = O.filter { Self.one($0.at(t)) > y }.map(\.n), be = past || !live ? "were" : "are"; guard !O.isEmpty else { return " " }
            // with one digit behind the point, as the numbers under it: the same number is never "ahead"
            let A = b.count == O.count ? "You \(be) ahead of all three" : a.count == O.count ? "All three \(be) ahead of you" : e.count == O.count ? "You \(be) level with all three" : b.isEmpty ? "You \(be) level with \(e.joined(separator: " and ")), behind \(a.joined(separator: " and "))" : "You \(be) ahead of \(b.joined(separator: " and "))\(e.isEmpty ? "" : ", level with \(e.joined(separator: " and "))")"
            return A + (live && past ? " \(when)." : ".")
        default:
            guard tale.L.count == 2 else { return " " }; let s = tale.L[0].at(t), y = s - tale.L[1].at(t), mon = Days.mlong[date(t).m - 1]
            if s <= 0 { return "The first calls were just sold." }
            if live { return y >= 0 ? "\(Fmt.usd(y)) is yours so far, of the \(Fmt.usd(s)) you sold." : "The calls cost \(Fmt.usd(-y)) more now than you sold them for." }
            return y >= 0 ? "By \(mon), \(Fmt.usd(y)) of the \(Fmt.usd(s)) was yours." : "In \(mon), the calls cost \(Fmt.usd(-y)) more than you sold them for."
        }
    }
    /** Under the sentence: the account and today, or the time he went back to. */
    struct Under: Equatable { let a: String, v: String, up: Bool, made: String, then: Bool }
    var under: Under {
        let who = app.acct.name
        if i == 2, !live { let q = date(t); return Under(a: "\(Days.mlong[q.m - 1]) \(q.y)", v: "", up: true, made: "", then: true) }
        if live, d.ticks.count < 2, i != 2 { return Under(a: who, v: value > 0 ? Fmt.full(value) : "", up: true, made: "", then: false) }
        if live { let v = made, x = value; return Under(a: who, v: x > 0 ? Fmt.full(x) : "", up: v >= 0, made: "\(Fmt.usd(abs(v))) \(when)", then: false) }
        let v = d.made(m(t)); return Under(a: Days.clock(at: m(t)), v: Fmt.full(d.base + v), up: v >= 0, made: "\(Fmt.usd(abs(v))) at that moment", then: true)
    }
    /** The account now: live while the market is open, else the page's own number, with the prices after hours in it. */
    var value: Double { if let s = Live.shared.now, s.today, app.moment == .open { return s.base(app.acct) + s.made(app.acct) }; return home?["accts"][app.acct.rawValue].n ?? (d.base + made) }
    var made: Double { d.made(d.last) }
    var pct: Double { made / max(1, d.base) * 100 }
    var foot: [Foot] {
        let d = d; if i < 2, d.ticks.count < 2 { return Part.names.enumerated().map { Foot(n: $1, v: " ", c: Part.colors[$0]) } }
        switch i {
        case 0: let v = d.parts(m(t)); return Part.names.enumerated().map { Foot(n: $1, v: Fmt.usd(v[$0], plus: true), c: Part.colors[$0]) } + [Foot(n: past && live ? Days.wlong[d.day.w] : live ? "Today" : "All together", v: Fmt.usd(v.reduce(0, +), plus: true), c: C.ink)]
        case 1: return tale.L.map { Foot(n: $0.n, v: Fmt.pct1($0.at(t)), c: $0.pop ? C.ink : C.ink2) }
        default: guard tale.L.count == 2 else { return [] }; let s = tale.L[0].at(t), w = tale.L[1].at(t); return [Foot(n: "Sold for", v: Fmt.usd(s), c: C.ink2), Foot(n: live ? "Worth now" : "Worth then", v: Fmt.usd(w), c: C.ink), Foot(n: "Yours so far", v: Fmt.usd(s - w, plus: true), c: s >= w ? C.green : C.red)]
        }
    }
    /** The time under the hand. */
    func axis(_ t: Double) -> String { if i == 2 { let q = date(t); return "\(Days.months[q.m - 1]) \(q.y)" }; return Days.clock(at: m(t)) }
    /** The number said at the line: the true one, also where the line itself is drawn a little softer. */
    func said(_ l: Tale.L, _ t: Double) -> Double { let v = d.ticks.count > 1 ? d.made(m(t)) : 0; return i == 2 || !l.pop || d.ticks.count < 2 ? l.at(t) : i == 0 ? v : v / max(1, d.base) * 100 }
    func label(_ v: Double) -> String { i == 1 ? Fmt.pct1(v) : i == 2 ? Fmt.usd(v) : Fmt.usd(v, plus: true) }
    /** What "Copy the numbers" takes. */
    func lines() -> [[String]] { [[say], [under.a, under.v, (under.up ? "+" : Fmt.minus) + under.made]] + foot.map { [$0.n, $0.v] } + Six.rows(home, app.acct).map { [$0.0, $0.1, $0.2] } }
    /** For the menu bar's small line: today at 81 even points. */
    var spark: [Double] { let d = DayStore.shared.all, c = Curve(d.ticks.map { ($0.m, $0.made) }); return (0...80).map { c.at(Double($0) / 80 * d.last) } }
}
/** A soft line through real readings that never goes over or under them (Fritsch and Carlson). */
nonisolated struct Curve {
    private let x: [Double], y: [Double], s: [Double]
    init(_ P: [(Double, Double)]) {
        var X: [Double] = [], Y: [Double] = []; for p in P where X.last.map({ p.0 > $0 }) ?? true { X.append(p.0); Y.append(p.1) }
        x = X; y = Y; guard X.count > 2 else { s = [Double](repeating: X.count == 2 ? (Y[1] - Y[0]) / (X[1] - X[0]) : 0, count: X.count); return }
        let h = zip(X.dropFirst(), X).map { $0 - $1 }, d = zip(zip(Y.dropFirst(), Y), h).map { ($0.0 - $0.1) / $1 }; var S = [d[0]]
        for i in 1..<d.count { let a = d[i - 1], b = d[i]; if a * b <= 0 { S.append(0) } else { let w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; S.append((w1 + w2) / (w1 / a + w2 / b)) } }
        S.append(d[d.count - 1]); s = S
    }
    func at(_ t: Double) -> Double {
        guard let f = x.first else { return 0 }; if t <= f || x.count == 1 { return y[0] }; if t >= x[x.count - 1] { return y[y.count - 1] }
        var a = 0, b = x.count - 1; while b - a > 1 { let c = (a + b) / 2; if x[c] <= t { a = c } else { b = c } }
        let h = x[b] - x[a], u = (t - x[a]) / h, u2 = u * u, u3 = u2 * u
        return (2 * u3 - 3 * u2 + 1) * y[a] + (u3 - 2 * u2 + u) * h * s[a] + (-2 * u3 + 3 * u2) * y[b] + (u3 - u2) * h * s[b]
    }
}
