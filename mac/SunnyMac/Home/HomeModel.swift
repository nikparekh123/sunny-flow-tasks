// Home's big chart: which story stands there, its two sentences, the numbers under it, and the hand that goes back in time through it. The stories
// take turns by themselves, by the clock (Deck): never while the mouse is on the chart, and not for half a minute after he picked one. After every
// five of them the account value stands there for four seconds, with the account's own day.
import SwiftUI

struct Foot: Equatable { let n: String, v: String, c: Color }

@Observable final class HomeModel {
    static let shared = HomeModel()
    /** One mark for each story, at the top right. `on` lights at once, `cur` is what the chart shows. */
    private(set) var marks: [Mark] = []
    private(set) var on = Mark.index
    private(set) var cur = Mark.index
    /** The story on the chart. Nothing for the three charts Sunny draws from its own numbers. */
    private(set) var s: Story?
    private(set) var tale = Tale()
    /** The old one fades before the new one draws itself. */
    private(set) var shown = true
    /** The second sentence is there: a little after the first. */
    private(set) var more = true
    /** The account value stands in place of a story. */
    private(set) var rest = false
    @ObservationIgnored private var round = 0
    /** Where the hand is, 0 to 1. */
    private(set) var t = 1.0
    private(set) var g = 0.0
    /** The line that is lit, on the chart and under it; the others step back. */
    private(set) var hot: Int?
    /** What is still to come, under the mouse. */
    private(set) var ring: String?
    /** Goes up when the drawing has to go on: the view's display link then runs until everything stands still. */
    private(set) var stir = 0
    /** Goes up when he asked for a story from further down the page. */
    private(set) var up = 0
    @ObservationIgnored private var to = 1.0
    @ObservationIgnored private var hand = false
    /** The mouse is on the chart or on the marks. */
    @ObservationIgnored var here = false
    /** He has scrolled past it. */
    @ObservationIgnored var far = false
    @ObservationIgnored private var heaps = Heaps()
    @ObservationIgnored private var told: [Story] = []
    @ObservationIgnored private var acct = Acct.T
    @ObservationIgnored private var turn = 0
    @ObservationIgnored private var next = Date.distantFuture
    /** Where the words at the ends of the lines stand, for the mouse. */
    @ObservationIgnored var ends: [(j: Int, y: CGFloat)] = []
    static let first = 12.0, each = 11.0, picked = 30.0

    private var app: AppState { .shared }
    var live: Bool { t > 0.995 }
    private var d: DayModel { DayStore.shared.d }
    private var home: J? { Pages.shared.slot(app.acct, "home", Raw.self).m?.j }

    // ---- which story ----
    /** New numbers, another account or another part of the day. What he is looking at stays; only its numbers are new. */
    func fresh() {
        if !DayStore.shared.ready, marks.isEmpty, DayStore.shared.d.ticks.isEmpty { return }   // the first chart is his day, so it waits for it
        heaps = Feeds.make() ?? Heaps(); marks = Rack.make(heaps, app.acct); let other = acct != app.acct; acct = app.acct; if other { told = [] }
        guard let m = marks.first(where: { $0.id == cur }) else { if let f = marks.first { on = f.id; put(f, best(f)) }; return }
        if other { return put(m, m.pool.first { $0.id == s?.id } ?? best(m)) }
        if let n = m.pool.first(where: { $0.id == s?.id }) { s = Deck.tell(n, after: told, keep: s?.by) }; tale = chart(m.id, s); stir += 1
    }
    /** Of the stories of one company or one subject: one he has not seen, else the first. */
    private func best(_ m: Mark) -> Story? { m.pool.first { Deck.fresh($0) } ?? m.pool.first }
    /** A mark he pressed. Pressed again it goes on to the next story about the same. */
    func pick(_ id: String) {
        guard let m = marks.first(where: { $0.id == id }) else { return }; hold(Self.picked); round = 0
        if id != on || rest { return show(m, best(m)) }; guard m.pool.count > 1, let i = m.pool.firstIndex(where: { $0.id == s?.id }) else { return }
        let L = m.pool[(i + 1)...] + m.pool[..<i]; show(m, L.first { Deck.fresh($0) } ?? L.first)
    }
    /** The mark before or after. */
    func step(_ k: Int) { guard !marks.isEmpty else { return }; let i = marks.firstIndex { $0.id == on } ?? 0; pick(marks[(i + k + marks.count) % marks.count].id) }
    /** Margin, Interest and Fees further down the page. False when there is no such story. */
    func ask(_ kind: String) -> Bool { guard let m = marks.first(where: { $0.id == "money:" + kind }) else { return false }; up += 1; hold(Self.picked); if m.id != on { show(m, best(m)) }; return true }
    private func show(_ m: Mark, _ st: Story?, value: Bool = false) {
        on = m.id; turn += 1; let k = turn; if Move.less { return put(m, st, value: value) }
        shown = false   // every part fades by itself (Fades); it is gone before the next one comes, so no fade is ever turned around halfway
        Task { try? await Task.sleep(for: .seconds(0.24)); guard k == turn else { return }; put(m, st, value: value); try? await Task.sleep(for: .seconds(0.02)); if k == turn { shown = true } }
    }
    private func put(_ m: Mark, _ st0: Story?, value: Bool = false) {
        let st = st0.map { Deck.tell($0, after: told) }
        cur = m.id; s = st; rest = value; tale = chart(m.id, st); t = 1; to = 1; g = Move.less ? 1 : 0; hot = nil; ring = nil; hand = false; stir += 1
        soon?.cancel(); more = Move.less; if !Move.less { soon = Task { try? await Task.sleep(for: .seconds(0.52)); if !Task.isCancelled { more = true } } }
        if value { return }; let x = st ?? Story(id: m.id, w: "", l: [], a: m.kind); told.append(x); if told.count > 200 { told.removeFirst(80) }; if st != nil { Deck.told(x) }
    }
    @ObservationIgnored private var soon: Task<Void, Never>?
    func hold(_ sec: Double) { next = Date().addingTimeInterval(sec) }
    /** While Home is on screen: a look a second whether it is time for the next one. */
    func run() async {
        if next == .distantFuture || next < Date() { hold(Self.first) }
        while !Task.isCancelled {
            try? await Task.sleep(for: .seconds(1), tolerance: .milliseconds(200)); if Task.isCancelled || Move.less { continue }
            guard Date() >= next else { continue }; if here || !(Debug.url != nil || NSApp.occlusionState.contains(.visible)) || far { hold(4); continue }
            round += 1; if round % 5 == 0, !rest, let m = marks.first(where: { $0.id == Mark.index }) { show(m, nil, value: true); hold(4); continue }
            if rest { round = 0 }; later(); hold(Self.each)
        }
    }
    private func later() {
        var H = heaps, L = told; let P = app.phase
        // the charts Sunny draws itself take their turn with the server's stories
        if let m = marks.first(where: { $0.id == Mark.accounts }) { let w = words(m.id, 1); H.home.insert(Story(id: m.id, w: w, l: [], k: true, day: d.day, sig: w, a: m.kind), at: 0) }
        H.home += marks.filter { $0.g == 3 }.flatMap(\.pool)
        if let f = L.first, f.id == Mark.index, let y = (H.clock[P.rawValue] ?? []).first(where: { $0.id.hasSuffix(":you") }) { L[0] = y }   // the day begins with the indexes: that was his account's own story
        for _ in 0..<6 { guard let n = Deck.next(H, after: L, hide: app.hidden, phase: P) else { return }; let k = Rack.of(n).id; if rest || k != cur || n.id != s?.id, let m = marks.first(where: { $0.id == k }), rest || k != cur || m.pool.count > 1 { return show(m, [Mark.index, Mark.accounts, Mark.time].contains(k) ? nil : n) }; L.append(n) }
    }

    // ---- moving ----
    /** One picture further. False when nothing moves any more. */
    func frame(_ dt: Double) -> Bool {
        var mv = false
        if Move.less { g = 1 } else if g < 1 { g = min(1, g + dt / 1.1); mv = true }
        if t != to { let k = Move.less ? 1 : 1 - exp(-dt * (hand ? 22 : 8)); let x = t + (to - t) * k; t = abs(to - x) < 0.0012 ? to : x; mv = true }
        return mv
    }
    /** The mouse goes back in time with the chart. */
    func set(_ x: Double) { if tale.still || tale.L.isEmpty { return }; hand = true; lit(nil); if ring != nil { ring = nil }; let x = min(1, max(0, x)), y = x > (tale.due != nil ? tale.cut - 0.008 : 0.985) ? 1 : x; if y != to { to = y; stir += 1 } }
    /** On the right of the line: back to now, and what is there lights up. */
    func right(_ line: Int?, _ r: String?) { if to != 1 { to = 1; stir += 1 }; lit(line); if ring != r { ring = r; stir += 1 } }
    func leave() { hand = false; right(nil, nil); here = false; if next < Date().addingTimeInterval(4) { hold(4) } }
    func lit(_ j: Int?) { if hot != j { hot = j; stir += 1 } }
    /** With the arrow keys, 4% at a time. */
    func key(_ dir: Int) { if tale.still { return }; hand = false; hold(Self.picked); let top = tale.due != nil ? tale.cut : 1, x = min(1, max(0, min(to, top) + Double(dir) * 0.04)); to = x > (top < 1 ? top - 0.008 : 0.985) ? 1 : x; stir += 1 }

    // ---- the three charts from his own numbers ----
    private func chart(_ id: String, _ st: Story?) -> Tale {
        switch id { case Mark.index: indexes; case Mark.accounts: accounts; case Mark.time: time; default: st.map { Tale($0) } ?? Tale() }
    }
    private func day(_ L: [Tale.Line]) -> Tale {
        let d = d; var x = Tale(); x.L = L; x.end = d.over ? 0.86 : 0.8; x.soon = Tale.ahead(d); x.start = "9:30 AM"; x.now = d.over ? Days.clock(at: d.last) : "Now \(Days.clock(at: d.last))"; let e = d.last; x.at = { Days.clock(at: $0 * e) }; return x
    }
    private static func pc(_ v: Double) -> String { Fmt.pct1(v) }
    private static func share(_ d: DayModel, _ last: Double) -> [Double] { let b = max(1, d.base), c = Curve(d.ticks.map { ($0.m, $0.made / b * 100) }); return Tale.soft(Tale.grid { c.at($0 * last) }) }
    private func index(_ t: String, _ last: Double) -> Tale.Line? { let d = d; return d.ix[t] == nil ? nil : .init(n: t, c: C.ink2, w: 1.25, dots: true, v: Tale.grid { d.index(t, $0 * last) ?? 0 }, say: Self.pc) }
    private var indexes: Tale {
        let d = d; guard d.ticks.count > 1 else { return Tale() }; let v = Self.share(d, d.last)
        return day([.init(n: "You", c: C.ink, w: 2.25, pop: C.pop(v[Tale.n]), v: v, say: Self.pc)] + ["SPY", "QQQ", "IWM"].compactMap { index($0, d.last) })
    }
    private var accounts: Tale {
        let d = d, a = DayStore.shared.of(.S), b = DayStore.shared.of(.N); guard d.ticks.count > 1, a.ticks.count > 1, b.ticks.count > 1 else { return Tale() }
        return day([.init(n: Acct.S.name, c: C.ink, w: 2.25, v: Self.share(a, d.last), say: Self.pc), .init(n: Acct.N.name, c: C.ink2, w: 2.25, v: Self.share(b, d.last), say: Self.pc)] + [index("QQQ", d.last)].compactMap { $0 })
    }
    /** What he sold his calls for, and what their time is worth, since the first one. */
    private var time: Tale {
        guard let j = Pages.shared.slot(app.acct, "timevalue", Raw.self).m?.j, j["x"].a.count > 1 else { return Tale() }
        let x = j["x"].nums, s = j["ls"].nums, w = j["lw"].nums, c = Curve(zip(x, w).map { ($0, $1) }), say = { (v: Double) in Fmt.usd(v) }
        func step(_ t: Double) -> Double { var v = 0.0; for (k, a) in x.enumerated() where a <= t + 1e-9 && k < s.count { v = s[k] }; return v }
        var T = Tale(); T.L = [.init(n: "Sold for", c: C.ink2, w: 1.5, step: true, v: Tale.grid(step), say: say), .init(n: "Worth now", c: C.ink, w: 2.25, v: Tale.grid { c.at($0) }, say: say)]
        T.fill = 1; T.start = j["since"].s; T.now = "Now"; T.at = { [weak self] t in self.map { let q = $0.date(t); return "\(Days.months[q.m - 1]) \(q.y)" } ?? "" }; return T
    }
    /** The day of the time value's axis at `t`. */
    private func date(_ t: Double) -> Days.D {
        let j = Pages.shared.slot(app.acct, "timevalue", Raw.self).m?.j, p = (j?["since"].s ?? "").split(separator: " "), a = p.count == 2 ? Days.D(Int(p[1]) ?? 2026, (Days.months.firstIndex(of: String(p[0])) ?? 8) + 1, 1) : Days.D(Days.now()), z = Days.D(Days.now()); return a.plus(whole(Double(z.n - a.n) * t))
    }

    // ---- the words ----
    /** "today", or "on Monday" while the last full day stands there. */
    private var when: String { past ? "on \(Days.wlong[d.day.w])" : "today" }
    private var past: Bool { d.day != Days.D(Days.now()) }
    private static func one(_ v: Double) -> Double { let x = (v * 10).rounded() / 10; return x == 0 ? 0 : x }
    static func full(_ s: String) -> String { s.isEmpty || ".!?".contains(s.last!) ? s : s + "." }
    var say: String { if let s { return Self.full(Fmt.words(s.h.isEmpty ? s.w : s.h)) }; return marks.isEmpty ? (DayStore.shared.none ? "The day shows here from the next open." : " ") : words(cur, t) }
    /** The sentence of one of the three, at a moment. */
    private func words(_ id: String, _ t: Double) -> String {
        let T = id == cur ? tale : chart(id, nil), live = t > 0.995, were = past || !live; guard T.L.count > 1 else { return " " }
        switch id {
        case Mark.index:
            if t < 0.02 { return "Everyone starts at zero." }
            // with one digit behind the point, as the numbers under it: the same number is never "ahead"
            let y = Self.one(T.L[0].at(t)), O = T.L.dropFirst(), b = O.filter { Self.one($0.at(t)) < y }.map(\.n), e = O.filter { Self.one($0.at(t)) == y }.map(\.n), a = O.filter { Self.one($0.at(t)) > y }.map(\.n), be = were ? "were" : "are"
            let A = b.count == O.count ? "You \(be) ahead of all three" : a.count == O.count ? "All three \(be) ahead of you" : e.count == O.count ? "You \(be) level with all three" : b.isEmpty ? "You \(be) level with \(e.joined(separator: " and ")), behind \(a.joined(separator: " and "))" : "You \(be) ahead of \(b.joined(separator: " and "))\(e.isEmpty ? "" : ", level with \(e.joined(separator: " and "))")"
            return A + (live && past ? " \(when)." : ".")
        case Mark.accounts:
            if t < 0.02 { return "Both start at zero." }
            let x = Self.one(T.L[0].at(t)), y = Self.one(T.L[1].at(t)), a = x >= y, hi = T.L[a ? 0 : 1].n, lo = T.L[a ? 1 : 0].n, u = max(x, y), z = min(x, y), be = were ? "was" : "is", end = live && past ? " \(when)." : "."
            if x == y { return "\(T.L[0].n) and \(T.L[1].n) \(were ? "were" : "are") level" + end }
            return (u > 0 && z < 0 ? "\(hi) \(be) up, \(lo) \(be) down" : z >= 0 ? "\(hi) \(be) up more than \(lo)" : "\(lo) \(be) down more than \(hi)") + end
        default:
            let s = T.L[0].at(t), y = s - T.L[1].at(t), mon = Days.mlong[date(t).m - 1]
            if s <= 0 { return "The first calls were just sold." }
            if live { return y >= 0 ? "\(Fmt.usd(y)) is yours so far, of the \(Fmt.usd(s)) you sold." : "The calls cost \(Fmt.usd(-y)) more now than you sold them for." }
            return y >= 0 ? "By \(mon), \(Fmt.usd(y)) of the \(Fmt.usd(s)) was yours." : "In \(mon), the calls cost \(Fmt.usd(-y)) more than you sold them for."
        }
    }
    /** The second sentence. For the three charts Sunny draws itself it is about now, so it steps back while the hand is at another moment. */
    var also: String {
        if rest { return "" }; if let s { return Fmt.words(s.s) }; guard live, tale.L.count > 1 else { return "" }; let H = heaps
        func does(_ l: Tale.Line) -> String { let v = Self.one(l.at(1)); return "\(l.n == "You" ? past ? "You were" : "You are" : "\(l.n) \(past ? "was" : "is")") \(v == 0 ? "level" : "\(v > 0 ? "up" : "down") \(Fmt.fix(abs(v), 1))%")" }
        switch cur {
        case Mark.index:
            if !past, let t = H.at, Days.now().timeIntervalSince(t) < 600, let w = (H.clock[app.phase.rawValue] ?? []).first(where: { $0.id.hasSuffix(":you") })?.v.first(where: { $0.by == "B" }) { return Fmt.words(w.s) }
            return tale.L.first { $0.n == "QQQ" }.map { "\(does(tale.L[0])), \(does($0))." } ?? ""
        case Mark.accounts: return "\(does(tale.L[0])), \(does(tale.L[1]))."
        case Mark.time:
            let s = tale.L[0].at(1), y = s - tale.L[1].at(1); if s <= 0 { return "" }
            if let w = H.home.first(where: { $0.id == "36" })?.v.first(where: { $0.by == "T" }), w.h.contains("against") == (y < 0) { return Fmt.words(w.s) }
            return y >= 0 ? "They are worth \(Fmt.usd(s - y)) now." : "You sold them for \(Fmt.usd(s))."
        default: return ""
        }
    }
    /** Over the sentence: the account and today, or the time he went back to. */
    struct Under: Equatable { let a: String, v: String, n: Double, up: Bool, made: String, then: Bool }
    var under: Under {
        let who = app.acct.name
        if live { let v = made, x = value; return Under(a: who, v: x > 0 && !rest ? Fmt.full(x) : "", n: x, up: v >= 0, made: d.ticks.count < 2 ? "" : "\(Fmt.usd(abs(v))) \(when)", then: false) }
        if cur == Mark.index { let v = d.made(t * d.last); return Under(a: tale.at(t), v: Fmt.full(d.base + v), n: 0, up: v >= 0, made: "\(Fmt.usd(abs(v))) at that moment", then: true) }
        return Under(a: tale.at(t).isEmpty ? " " : tale.at(t), v: "", n: 0, up: true, made: "", then: true)
    }
    /** The account now: live while the market is open, else the page's own number, with the prices after hours in it. */
    var value: Double { if let s = Live.shared.now, s.today, app.moment == .open { return s.value(app.acct) }; return home?["accts"][app.acct.rawValue].n ?? (d.base + made) }
    var made: Double { d.made(d.last) }
    /** Under the chart: every line by name, with its number at the hand. */
    var foot: [Foot] {
        let T = tale; var F = T.L.map { l in Foot(n: l.n == "Worth now" && !live ? "Worth then" : l.n, v: l.said(t), c: l.c) }
        if cur == Mark.time, T.L.count == 2 { let v = T.L[0].at(t) - T.L[1].at(t); F.append(Foot(n: "Yours so far", v: Fmt.usd(v, plus: true), c: v >= 0 ? C.green : C.red)) }
        return F
    }
    var lead: Lead? { marks.first { $0.id == cur }.flatMap { Lead.of($0, s) } }
    /** What a mark says when the mouse rests on it. */
    func tip(_ m: Mark) -> (String, String) { if let x = m.id == cur ? s : best(m) { return (x.a, Self.full(Fmt.words(!x.h.isEmpty ? x.h : x.v.first?.h ?? x.w))) }; return (m.kind, words(m.id, 1)) }
    /** What "Copy the numbers" takes. */
    func lines() -> [[String]] { [[say, also], [under.a, under.v, (under.up ? "+" : Fmt.minus) + under.made]] + foot.map { [$0.n, $0.v] } + Six.rows(home, app.acct).map { [$0.0, $0.1, $0.2] } }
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
