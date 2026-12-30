// The big chart at the top of Home and the words over it, as on the web: the same timing and the phone's own sizes. From top to
// bottom: the account line, the headline, the second sentence, the chart. The account line, the first line of a story and the chart
// never move: their places do not come from the story (Space). The value rests under the account line with
// the account's own line in the chart. Then a story is typed, the value moves into the account line and the lines grow. Ten stories
// run one into the next, then the value comes back, each time the next one's: Together, Sunny, Nicolay. Nothing in a story opens
// anything; only the dots under the chart go to another one. Deck picks the next story when one is needed. Every line is a real series.
// The clock only runs at full speed while something really moves: while a story is being read it looks a few times a second.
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
    var id: String, w: String, /** the way Deck took */ h = "", s = "", by = "", c = "w", l: [Series], o: String? = nil, t = "", sp = 0.0, mk: String? = nil, usd = false, till: Date? = nil
    /** The finder's: its subject, its company, the session it is about; `sig` changes when it counts as a new story. */
    var k = false, g: String? = nil, co: String? = nil, day: Days.D? = nil, sig = ""
    /** The small word above it (Earnings), the ways to tell it, and: just happened (now), the morning after (yest), coming up (next) with its day and time. */
    var a = "", v: [Way] = [], j = "", nx: (String, String)? = nil
    var en: (String, String)? = nil, band: (Double, String)? = nil, stop = 0.0, open = false
    var odd: Bool { en != nil }
}
/** One account's turn at the top: its name, value, small line and own line. */
nonisolated struct Turn: Sendable { var name = "", value: Double? = nil, today = "", you: Series? = nil, youName = "" }
nonisolated struct Feed: Sendable { var key = "", moment = Moment.open, turns = [Turn()], heaps = Heaps(), hide = false }

@Observable final class Banner {
    // what the words over the chart show
    private(set) var head = ""
    /** The whole headline, and the second sentence. */
    private(set) var says = ""
    private(set) var also = ""
    private(set) var alsoOn = false
    private(set) var headStory = false
    private(set) var caret = false
    private(set) var rolls = false
    private(set) var wheel = "$0"
    private(set) var spin = 0
    private(set) var who = ""
    private(set) var before = ""
    private(set) var arrow = 0
    private(set) var after = ""
    private(set) var count = ""
    private(set) var dot = -1
    private(set) var fill = 0.0
    /** Goes up when the picture has to be drawn again. */
    private(set) var pic = 0

    @ObservationIgnored var feed = Feed() { didSet { if feed.key != was { start(); return }; if u < 2.9 { list = [] }   // the first story is picked anew until it starts: the numbers of now may just have come in
        if list.isEmpty { u = min(u, 2); wake() } else if resting || Move.less { pic += 1; wake() } } }
    @ObservationIgnored var room = Space.at(362, 1) { didSet { if room != oldValue { cut = [:]; wake() } } }
    @ObservationIgnored private var was = "-"
    @ObservationIgnored private var list: [Story] = []
    @ObservationIgnored private var heard = -1
    @ObservationIgnored private var u = 0.0
    @ObservationIgnored private var last: CFTimeInterval = 0
    @ObservationIgnored private var link: CADisplayLink?
    @ObservationIgnored private var held = false
    @ObservationIgnored private var resting = false
    @ObservationIgnored private var shownWheel = true
    @ObservationIgnored private(set) var st = State()
    struct State { var n = 0, q = 0.0, over = true, none = true, F1 = true, F2 = true, story = Story(id: "", w: "", l: []), rests = Turn(), moment = Moment.open }

    static let CY = 17.0, S0 = 3.7, S1 = 15.1, GR = 10
    private static let lap: Double = (0..<GR).reduce(0) { $0 + len($1) }
    private static func first(_ n: Int) -> Bool { n % GR == 0 }
    private static func lastOf(_ n: Int) -> Bool { n % GR == GR - 1 }
    private static func len(_ n: Int) -> Double { (lastOf(n) ? CY : S1) - (first(n) ? 0 : S0) }
    private static func begin(_ n: Int) -> Double { Double(n / GR) * lap + (0..<n % GR).reduce(0) { $0 + len($1) } }
    private static func at(_ u: Double) -> (Int, Double) {
        let k = (u / lap).rounded(.down); var n = Int(k) * GR, t = u - k * lap
        while t >= len(n) { t -= len(n); n += 1 }
        return (n, t + (first(n) ? 0 : S0))
    }
    private func start() { was = feed.key; u = Debug.story == nil ? 0 : 10; list = []; heard = -1; shownWheel = true; wake() }
    /** A story is chosen when it starts, so it always has the newest numbers. It stays in its place, so a press on a dot goes back to it. */
    private func story(_ n: Int) -> Story? { while list.count <= n { guard let s = Deck.next(feed.heaps, after: list, hide: feed.hide) else { return nil }; list.append(s) }; return list[n] }

    // ---- the clock ----
    func hold(_ on: Bool) { guard held != on else { return }; held = on; if on { link?.invalidate(); link = nil; last = 0 } else { wake() } }
    func wake() { guard !held else { return }; resting = false; if link == nil { let l = CADisplayLink(target: Weak(self), selector: #selector(Weak.tick(_:))); l.add(to: .main, forMode: .common); link = l; last = 0 } }
    private final class Weak: NSObject { weak var b: Banner?; init(_ b: Banner) { self.b = b }; @objc func tick(_ l: CADisplayLink) { if let b { b.tick(l) } else { l.invalidate() } } }
    private func tick(_ l: CADisplayLink) {
        let t = l.timestamp, dt = last > 0 ? min(0.4, t - last) : 0; last = t; u += dt
        let rm = Move.less, done = step(rm)
        if done { l.invalidate(); link = nil; resting = done; last = 0; return }
        // 60 pictures a second while words are typed or lines grow, 12 while a story is read
        let q = st.q, moving = q < 9.4 && !(st.F1 && q < 2.9) || q > 13.9
        let want: Float = rm ? 4 : moving ? 60 : 12   // with less movement nothing is typed, so a few looks a second are enough
        if l.preferredFrameRateRange.preferred != want { l.preferredFrameRateRange = CAFrameRateRange(minimum: want, maximum: want, preferred: want) }
    }
    private func set<T: Equatable>(_ k: ReferenceWritableKeyPath<Banner, T>, _ v: T) { if self[keyPath: k] != v { self[keyPath: k] = v } }
    static func cash(_ v: Double) -> String { "$" + Fmt.com(v) }
    @ObservationIgnored private var cut: [String: String] = [:]
    /** The small line in one line: when it is too long the percent goes, never the account or a number. */
    private func fits(_ who: String, _ s: String) -> String {
        let k = who + "|" + s; if let c = cut[k] { return c }; if cut.count > 60 { cut = [:] }
        let c = Type.width((who.isEmpty ? "" : who + "  ") + s, room.line, .r) + 6 <= room.w ? s : s.noShare; cut[k] = c; return c
    }

    /** One moment of the story. True when nothing will move until the next press or a new number. */
    private func step(_ rm: Bool) -> Bool {
        let S = feed, pos = Self.at(u), n = pos.0, GR = Self.GR, now = story(n), none = now == nil, over = none, F1 = Self.first(n), F2 = Self.lastOf(n)
        // less movement: nothing is typed and nothing fades, everything is simply there or gone
        let q = over ? 1 : !rm ? pos.1 : pos.1 < 3.35 ? (F1 ? 1 : 10) : pos.1 < 15.1 ? 10 : F2 ? 17 : 10
        let who0 = S.turns, T0 = who0[0], VG = who0[over ? 0 : (n / GR) % who0.count], VH = who0[(n / GR + 1) % who0.count], rests = F1 ? VG : F2 ? VH : T0
        if let now, q > 9.4, heard != n { heard = n; Deck.told(now) }   // the lines are there and the sentence is written: he has seen it
        let N = now ?? Story(id: "", w: "", l: []), says = Self.full(Fmt.words(N.h.isEmpty ? N.w : N.h)), num = S.hide ? nil : T0.value
        func worth(_ t: Turn) -> String { t.value.map { S.hide ? Fmt.dots : Self.cash($0) } ?? "" }
        // the headline: the value goes, the story is typed, and later the other way round
        let (words, isStory) = Self.swap(worth(VG), says, F2 ? worth(VH) : "", q, (3, 3.7, 14, 15.1, 14, 19)), tx = isStory || (!F2 && q > 14)
        set(\.says, says); set(\.head, !tx && num != nil ? "" : words); set(\.headStory, tx)
        // the second sentence is there all at once, softly, when the headline is written. It leaves a little before the headline does
        let more = !over && !N.s.isEmpty && tx && q < 13.9 && (q == 10 || q > 3.9 + Double(says.count) / 19); if tx, !alsoOn || more { set(\.also, Fmt.words(N.s)) }; set(\.alsoOn, more)
        let busy = !over && ((q > 3 && q < 6.4) || (q > 14 && q < 15.8)); set(\.caret, !(over || rm || q < 2.6 || q > 16.3) && (busy || q.truncatingRemainder(dividingBy: 1.1) < 0.6) && (tx || num == nil))
        let on = !tx && num != nil && (q < 3.35 || q > 14.9); if num != nil { let w = q < 9 ? worth(VG) : worth(VH); if on, !shownWheel, !rm { spin += 1 }; set(\.wheel, w) }; set(\.rolls, on); shownWheel = on
        set(\.who, T0.name.isEmpty ? "" : F1 && q < 3.35 ? VG.name : F2 && q > 14.6 ? VH.name : T0.name)
        let small = Self.swap(VG.today, fits(T0.name, "\(worth(T0))  \(T0.today)"), VH.today, F1 || q > 9 ? (F2 || q < 14 ? q : 9) : 9, (3, 3.7, 14.3, 15.1, 60, 40)).0
        if let i = small.firstIndex(where: { $0 == "▲" || $0 == "▼" }) { set(\.before, String(small[..<i])); set(\.arrow, small[i] == "▲" ? 1 : -1); set(\.after, String(small[small.index(after: i)...])) } else { set(\.before, small); set(\.arrow, 0); set(\.after, "") }
        // the picture: only when it differs from the last one
        let prev = st; st = State(n: n, q: q, over: over, none: none, F1: F1, F2: F2, story: N, rests: rests, moment: S.moment)
        let quiet = prev.n == n && prev.over == over && (rm ? prev.q == q : (q > 9.35 && q < 13.95 && prev.q > 9.35) || (F1 && q < 3.35 && prev.q < 3.35 && prev.q > 0)); if !quiet { pic += 1 }
        set(\.dot, over ? -1 : n); let a = F1 ? 0 : Self.S0; set(\.fill, rm ? (q > 9 ? 1 : 0) : Ease.cl((q - a) / ((F2 ? Self.CY : Self.S1) - a)))
        return over || none
    }
    /** New numbers for the picture that is standing. */
    func redraw() { pic += 1 }
    func seconds(_ t: String) { set(\.count, t) }
    static func full(_ s: String) -> String { s.isEmpty || ".!?".contains(s.last!) ? s : s + "." }
    private static func swap(_ o: String, _ nw: String, _ z: String, _ q: Double, _ A: (Double, Double, Double, Double, Double, Double)) -> (String, Bool) {
        func add(_ s: String, _ a: Double, _ cps: Double) -> String { let n = (q - a) * cps; return String(s.prefix(max(0, Int((n + sin(n * 1.7) * 0.45).rounded(.down))))) }
        func del(_ s: String, _ a: Double, _ cps: Double) -> String { String(s.prefix(max(0, s.count - max(0, Int((q - a) * cps))))) }
        if q < A.0 { return (o, false) }; if q < A.1 { return (del(o, A.0, A.4), false) }; if q < A.2 { return (add(nw, A.1, A.5), true) }; if q < A.3 { return (del(nw, A.2, 46), true) }; return (add(z, A.3, A.4), false)
    }
    /** A press on a dot goes to that story. */
    func go(_ m: Int) { guard m >= 0, !list.isEmpty else { return }; u = Self.begin(m) + (Self.first(m) ? Self.S0 : 0); last = 0; wake() }

    // ---- the picture ----
    private struct Tag { var x: CGFloat, y: CGFloat, a: Double, da: Double, n: String, v: String, q = "", old = false, cmp = false, dim = false, pop: Color? = nil, lit = 0.0, lx: CGFloat = 0, open = false, ring = false, l: CGFloat = 0, rows: [String] = []; /** its number and every row under it */ var tall: CGFloat { 28 + 18 * CGFloat(rows.count) } }
    static let SIDE: CGFloat = 98
    func paint(_ g: GraphicsContext, _ size: CGSize, top TOP: CGFloat) {
        let S = st, N = S.story, q = S.q, W = size.width, H = size.height, io = Ease.io, HI = C.ink; guard W > 100, H > 200 else { return }
        let all = N.l, few = Array(all.prefix(3)), cmp = all.count > 2 || !N.t.isEmpty || all.contains { $0.lev }, unit = all.first?.u ?? "", own = !unit.isEmpty || cmp || N.odd || N.k || N.o != nil
        let over = ["open": "today", "post": "today", "pre": "overnight", "weekend": "this week"][S.moment.rawValue]!
        let m = (S.F1 ? io((q - 3.4) / 1.9) : 1) * (S.F2 ? 1 - io((q - 14.1) / 1.5) : 1), k2 = (S.F1 ? 1 : io((q - 3.6) / 0.4)) * (S.F2 ? 1 : 1 - io((q - 14.1) / 0.9)), M2 = S.none ? 0 : m * k2, grow = q < 14 ? io((q - 3.7) / 5.6) : 1
        let x0: CGFloat = 0, x1 = W - Self.SIDE, bot = H - 34, tall = Double(bot - TOP), you = S.rests.you, f = Frame2(x0: x0, x1: x1, top: TOP - 20, bot: H)
        func range(_ A: [Series], _ zero: Bool) -> (Double, Double) { var a = zero ? 0 : 1e12, b = zero ? 0 : -1e12; for s in A { for v in s.p { a = min(a, v); b = max(b, v) } }; return a > b ? (0, 0) : (a, b) }
        func fr(_ s: Double, _ un: Bool = false) -> Double { un ? 0.98 : max(0.7, min(1, 0.66 + s * 0.06)) }
        let R0 = range(you.map { [$0] } ?? [], true), R1 = own || you == nil ? R0 : range([you!] + few, true), a = Ease.mix(R0.0, R1.0, m), b = { $0 == 0 ? 0.01 : $0 }(Ease.mix(R0.1, R1.1, m)), h1 = tall * fr(b - a), t1 = Double(TOP) + (tall - h1) * 0.55
        let RO = range(few, unit.isEmpty || (unit == "K" && !N.t.isEmpty)), sz = RO.1 - RO.0 == 0 ? 1 : RO.1 - RO.0, pd = !unit.isEmpty && N.t.isEmpty ? sz * 0.12 : 0, h2 = tall * fr(sz, !unit.isEmpty), t2 = Double(TOP) + (tall - h2) * 0.55
        let X = { (x: Double) in x0 + (x1 - x0) * CGFloat(x) }, Y = { (y: Double) in CGFloat(t1 + h1 - (y - a) / (b - a == 0 ? 1 : b - a) * h1) }, YO = { (y: Double) in CGFloat(t2 + h2 - (y - RO.0 + pd) / (sz + pd * 2) * h2) }
        func base(_ y: CGFloat, _ al: Double) { guard al > 0.01 else { return }; var p = Path(); p.move(to: CGPoint(x: x0, y: y.rounded() + 0.5)); p.addLine(to: CGPoint(x: x1, y: y.rounded() + 0.5)); g.stroke(p, with: .color(C.mute.opacity(0.2 * al)), lineWidth: 1) }
        func line(_ s: Series, _ to: Double, _ Yy: (Double) -> CGFloat, al: Double, w: CGFloat, fill: Double, neon: Color?, tail: Double, dots: Bool = false, from: Double = 0) -> CGPoint {
            var p = Path(), e = CGPoint.zero, n = 0
            for i in 0...180 { let x = Double(i) / 180; if x > to { break }; if x < from { continue }; e = CGPoint(x: X(x), y: Yy(s.at(x))); if n > 0 { p.addLine(to: e) } else { p.move(to: e) }; n += 1 }
            if to < 1 { e = CGPoint(x: X(to), y: Yy(s.at(to))); if n > 0 { p.addLine(to: e) } else { p.move(to: e) } }
            if fill > 0.003 { Ink.under(g, f, p, e.x, HI, fill) }
            Ink.stroke(g, f, p, HI, al: al, w: w, dots: dots, neon: neon, tail: tail); return e
        }
        var tags: [Tag] = []
        if you != nil { base(Y(0), own ? 1 - m : 1) }; if own, unit.isEmpty { base(YO(0), M2) }
        if let y = you { let pa = Ease.mix(1, own ? 0 : 0.4, m); if pa > 0.004 { let e = line(y, 1, Y, al: pa, w: Ease.mix(2.75, 1.8, m), fill: 0.1 * (1 - m), neon: nil, tail: 0); tags.append(Tag(x: e.x, y: e.y, a: Ease.mix(1, own ? 0 : 0.75, m), da: pa, n: S.rests.youName, v: Fmt.pct1(y.at(1)))) } }
        if M2 > 0.002, !N.t.isEmpty, few.count > 1 {
            // two amounts: green where the first is on the good side of the second, red where it is not
            var gp = Path(); let G0 = max(0.002, grow); for i in 0...120 { let x = G0 * Double(i) / 120, c = CGPoint(x: X(x), y: YO(few[1].at(x))); if i > 0 { gp.addLine(to: c) } else { gp.move(to: c) } }; for i in stride(from: 120, through: 0, by: -1) { let x = G0 * Double(i) / 120; gp.addLine(to: CGPoint(x: X(x), y: YO(few[0].at(x)))) }; gp.closeSubpath()
            let good = N.t == "1" ? H : 0, bad = N.t == "1" ? 0 : H
            for (edge, col, r) in [(good, C.green, 0.26), (bad, C.red, 0.3)] { var cp = Path(); cp.move(to: CGPoint(x: x0, y: edge)); for i in 0...120 { let x = Double(i) / 120; cp.addLine(to: CGPoint(x: X(x), y: YO(few[1].at(x)))) }; cp.addLine(to: CGPoint(x: x1, y: edge)); cp.closeSubpath(); var c = g; c.opacity = M2; c.clip(to: cp); c.fill(gp, with: Ink.across(f, [(0, col.opacity(0.02)), (1, col.opacity(r))])) }
        }
        if M2 > 0.002, let bd = N.band { let ba = X(bd.0), bk = io((grow - bd.0) / 0.25) * M2; g.fill(Path(roundedRect: CGRect(x: ba, y: TOP - 6, width: x1 - ba, height: bot - TOP + 6), cornerRadius: 10), with: .linearGradient(Gradient(colors: [C.mute.opacity(0.13 * bk), C.mute.opacity(0.03 * bk)]), startPoint: CGPoint(x: 0, y: TOP - 6), endPoint: CGPoint(x: 0, y: bot))); if !bd.1.isEmpty { var c = g; c.opacity = bk; Ink.text(c, bd.1, 15, .r, C.mute, x: (ba + x1) / 2, y: TOP + 20, align: 0.5) } }
        if M2 > 0.002 { for (j, s) in few.enumerated() {
            let old = s.lev, lit = io((grow - 0.8) / 0.2) * M2, pop: Color? = j > 0 ? nil : N.c == "g" ? C.green : N.c == "r" ? C.red : N.c == "y" ? C.yellow : nil, to = old ? 1 : min(N.stop > 0 ? N.stop : 1, max(0.002, grow)), sp = old ? 0 : N.sp
            var al = M2 * (j > 0 ? (old ? 0.5 : cmp ? [1, 0.7, 0.5][j] : 0.66) : 1); if old { al *= io(grow / 0.35) }
            let Yy = own ? YO : Y; var p = line(s, sp > 0 ? min(to, sp) : to, Yy, al: al, w: j > 0 && cmp ? 2 : 2.75, fill: old || !N.t.isEmpty || (cmp && j > 0) ? 0 : (j > 0 ? 0.03 : 0.1) * M2, neon: sp > 0 ? nil : pop, tail: lit, dots: old)
            if sp > 0 { let nx = X(sp), ny = YO(s.at(sp)); if to > sp { p = line(s, to, YO, al: al * 0.9, w: 2.5, fill: 0, neon: nil, tail: 0, dots: true, from: sp) }; let na = io((grow - sp) / 0.12) * M2; if na > 0.01, j == 0 { g.fill(Ink.disc(nx, ny, 4), with: .color(HI.opacity(na))); var c = g; c.opacity = na; Ink.text(c, N.mk ?? "today", 15, .r, C.mute, x: nx + 9, y: ny + 22); if N.open { let vt = s.v ?? s.label(s.at(sp)), hw = Type.width(vt, 18, .m) / 2, hit = stride(from: sp - 0.004, to: 0, by: -0.004).prefix { X($0) > nx - hw - 5 }.contains { q in let y = YO(s.at(q)); return y < ny - 8 && y > ny - 36 }; Ink.text(c, vt, 18, .m, HI, x: hit ? nx + 2 : nx, y: ny - 16, align: hit ? 0 : 0.5) /* never on the line: where it runs through that place the number begins at the dot */ } } }
            tags.append(Tag(x: p.x, y: p.y, a: M2 * io((grow - 0.86) / 0.14), da: al, n: N.en?.1 ?? (cmp ? s.n : "\(s.n), \(N.o ?? over)"), v: N.en?.0 ?? s.v ?? s.label(s.at(grow)), q: cmp && j == 0 && N.t.isEmpty ? N.o ?? (unit.isEmpty ? over : "now") : "", old: old, cmp: cmp, dim: cmp && j > 0, pop: pop, lit: lit, lx: N.stop > 0 ? p.x + 14 : 0, open: N.open, ring: j == 0 && N.j == "now"))
        } }
        for t in tags where t.da >= 0.01 && !t.old {
            // the day it comes out: nothing is known yet
            if t.open { if t.a > 0.01 { var c = g; c.opacity = t.a; c.fill(Ink.disc(t.x, t.y, 5.5), with: .color(C.page)); c.stroke(Ink.disc(t.x, t.y, 5.5), with: .color(HI), lineWidth: 1.75) }; continue }
            if t.ring, t.lit > 0.01 { g.stroke(Ink.disc(t.x, t.y, 11), with: .color(HI.opacity(0.7 * t.lit)), lineWidth: 1.5) }   // the point that just came out
            Ink.dot(g, t.x, t.y, HI, al: t.da, neon: t.pop, lit: t.lit)
        }
        // the names at the ends of the lines keep clear of each other
        var P = tags.filter { $0.a > 0.01 }.sorted { $0.y < $1.y }
        for i in P.indices { let t = P[i]; P[i].l = t.y; P[i].rows = Array((t.cmp ? [t.n, t.q] : t.n.components(separatedBy: ", ")).filter { !$0.isEmpty }.flatMap { Self.fold($0, W + 18 - (t.lx > 0 ? t.lx : x1 + 14)) }.prefix(4)) }   // a long name goes on in the next line, it is never cut
        if P.count > 1 { for _ in 0..<60 { for j in 1..<P.count { let ov = P[j - 1].tall * CGFloat(min(1, P[j].a * 1.6, P[j - 1].a * 1.6)) - (P[j].l - P[j - 1].l); if ov > 0 { P[j].l += ov / 2; P[j - 1].l -= ov / 2 } } } }
        if let z = P.last { let lo = z.l + z.tall - 22 - (H - 2); if lo > 0 { for i in P.indices { P[i].l -= lo } } }
        for t in P {
            let lx = t.lx > 0 ? t.lx : x1 + 14; var c = g; c.opacity = t.a; Ink.text(c, t.v, t.open ? 15 : 18, .m, t.dim ? C.ink2 : HI, x: lx, y: t.l + 1)
            if let p = t.pop, t.lit > 0.01 { var d = g; d.opacity = t.a * t.lit; Ink.text(d, t.v, 18, .m, p, x: lx, y: t.l + 1) }
            for (i, s) in t.rows.enumerated() { Ink.text(c, s, 15, .r, C.mute, x: lx, y: t.l + 20 + CGFloat(i) * 18) }
        }
    }
    @ObservationIgnored private static var folds: [String: [String]] = [:]
    private static func fold(_ s: String, _ room: CGFloat) -> [String] {
        let k = "\(Int(room))|\(s)"; if let r = folds[k] { return r }
        var r: [String] = [], cur = ""; for w in s.split(separator: " ") { let t = cur.isEmpty ? String(w) : cur + " " + w; if Type.width(t, 15, .r) <= room || cur.isEmpty { cur = t } else { r.append(cur); cur = String(w) } }; if !cur.isEmpty { r.append(cur) }
        folds[k] = r; return r
    }
}
