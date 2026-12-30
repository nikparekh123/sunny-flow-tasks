// Calls sold: what the calls open now were sold for, what they are worth, the last day, and how each end date closes.
import SwiftUI

struct SoldPage: View {
    let a: Acct
    @State private var day = false
    @State private var end: Int?
    /** 0 so far, 1 ahead. It stays where he puts it. */
    @State private var view = 0
    @State private var chart = SoldChart()
    @State private var open: Set<String> = []
    @State private var order: [String] = []
    var body: some View {
        let s = Pages.shared.slot(a, "timevalue", TimeModel.self)
        PageTop(title: "Calls sold") {
            if let d = s.m { if d.none { Text("No calls sold right now.").f(.text, C.ink2) } else { page(d) } }
        }.keeps(a, "timevalue", TimeModel.self)
    }
    @ViewBuilder private func page(_ d: TimeModel) -> some View {
        SoldPicture(c: chart, d: d, hide: AppState.shared.hide).accessibilityElement(children: .ignore).accessibilityLabel(says(d)).padding(.top, 4)
            .onChange(of: d.ahead == nil) { _, gone in chart.view = gone ? 0 : view }   // without prices there is nothing ahead to show
        if d.ahead != nil { SoldSwitch(v: view) { turn($0) }.padding(.top, 26).padding(.bottom, 24) } else { Color.clear.frame(height: 14) }
        Text("All of it becomes yours if each stock stays under its strike.\(left(d))").f(.text, C.ink2).wraps().frame(maxWidth: 260, alignment: .leading)
        let up = d.dayR.filter { $0.v < 0 }, dn = d.dayR.filter { $0.v > 0 }
        Hair().padding(.top, 22)
        line(d.dayL, dn.isEmpty && up.isEmpty ? "No change" : [dn.isEmpty ? "" : "\(dn.count) made money", up.isEmpty ? "" : dn.isEmpty ? "\(up.count) lost money" : "\(up.count) lost"].filter { !$0.isEmpty }.joined(separator: ", "), Fmt.usd(d.dayV, plus: true), d.dayV == 0 ? C.ink : C.pop(d.dayV), day) { day.toggle() }
        Fold(on: day) { VStack(spacing: 0) {
            if !up.isEmpty { sub("Lost \(then(d))", up); ForEach(up) { r in one(r.n, r.k, Fmt.usd(r.v, plus: true), C.pop(r.v)) } }
            if !dn.isEmpty { sub("Made money \(then(d))", dn).padding(.top, up.isEmpty ? 0 : 16); ForEach(dn) { r in one(r.n, r.k, Fmt.usd(r.v, plus: true), C.pop(r.v)) } }
        }.padding(.bottom, 16) }
        if !d.co.isEmpty { sold(d) }
        H3("When they end").padding(.top, 26).padding(.bottom, 10)
        ForEach(d.ends) { e in
            Hair()
            line(e.l, e.under, Fmt.usd(e.v), C.ink, end == e.id, dot: !e.look.isEmpty) { end = end == e.id ? nil : e.id; chart.mark = end; if d.ahead != nil { view = 1; chart.view = 1 } }
            Fold(on: end == e.id) {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(e.r) { r in one(r.n, r.k, Fmt.usd(r.v), C.ink, dot: e.look.contains(r.n)) }
                    ForEach(e.why, id: \.self) { Text($0).f(.text, C.mute).wraps().padding(.top, 8).padding(.trailing, 26) }
                }.padding(.bottom, e.look.isEmpty ? 12 : 16)
            }
        }
        if let p = d.puts { Hair(); HStack(alignment: .firstTextBaseline, spacing: 8) { Text("Puts you bought for \(Fmt.usd(p.paid))").f(.text, C.mute).wraps(); Spacer(minLength: 0); Text("\(Fmt.usd(p.worth)) now").f(.name).oneLine() }.padding(.trailing, 26).padding(.vertical, 8).frame(minHeight: 56).accessibilityElement(children: .combine) }
    }
    private func turn(_ i: Int) { view = i; chart.view = i; if i == 0 { withAnimation(Move.go(Move.fold)) { end = nil }; chart.mark = nil } }
    private func left(_ d: TimeModel) -> String { let n = d.ahead?.miss ?? 0; return n == 0 ? "" : " \(n) \(n == 1 ? "call has" : "calls have") no price now and \(n == 1 ? "is" : "are") left out of Ahead." }
    private func then(_ d: TimeModel) -> String { d.dayL == "Today" ? "today" : "on \(d.dayL)" }
    private func calls(_ n: Double) -> String { Fmt.many(whole(n), "call", "calls") }
    /** One row a company, the biggest gain first, a tap opens its calls. The order is made when he comes, so a new price never moves a row. */
    @ViewBuilder private func sold(_ d: TimeModel) -> some View {
        let first = d.co.sorted { $0.gain == $1.gain ? $0.nm < $1.nm : $0.gain > $1.gain }, at = Dictionary(order.enumerated().map { ($1, $0) }, uniquingKeysWith: { x, _ in x }), L = order.isEmpty ? first : first.enumerated().sorted { (at[$0.element.nm] ?? 999, $0.offset) < (at[$1.element.nm] ?? 999, $1.offset) }.map(\.element), end = d.dayL == "Today" ? "today" : d.dayL
        let day = { (v: Double) in abs(v) < 0.5 ? "no change \(end == "today" ? end : "on " + end)" : "\(Fmt.usd(v, plus: true)) \(end)" }, gain = d.co.reduce(0) { $0 + $1.gain }
        H3("What you sold").padding(.top, 26).padding(.bottom, 10).onAppear { if order.isEmpty { order = first.map(\.nm) } }
        ForEach(L) { o in let on = open.contains(o.nm)
            Hair()
            Button { withAnimation(Move.go(Move.fold)) { if on { open.remove(o.nm) } else { open.insert(o.nm) } } } label: {
                HStack(spacing: 14) {
                    pair(o.nm, o.L.isEmpty ? "none open now" : "\(calls(o.n)), sold for \(Fmt.usd(o.sold))", o.L.isEmpty ? "" : Fmt.usd(o.gain, plus: true), tone(o.gain), day(o.day))
                    LineIcon(d: "M2.5 4.5 6 8l3.5-3.5", size: 12, w: 1.6, color: C.mute, box: 12).rotationEffect(.degrees(on ? 180 : 0)).opacity(o.L.isEmpty ? 0 : 1)
                }.frame(minHeight: 76)
            }.buttonStyle(Press()).disabled(o.L.isEmpty).accessibilityValue(o.L.isEmpty ? "" : on ? "Open" : "Closed")
            Fold(on: on) { VStack(spacing: 0) { ForEach(o.L) { x in one(Fmt.strike(x.k), "\(x.e), \(calls(x.n))", Fmt.usd(x.gain, plus: true), tone(x.gain)) } }.padding(.bottom, 12) }
        }
        Hair()
        pair("All together", "", Fmt.usd(gain, plus: true), tone(gain), day(d.dayV)).padding(.trailing, 26).frame(minHeight: 64)
    }
    private func tone(_ v: Double) -> Color { abs(v) < 0.5 ? C.mute : C.pop(v) }
    /** The name and what he sold at the left, his gain and the day at the right. Too long for one line, the day goes under them. */
    private func pair(_ a: String, _ s: String, _ v: String, _ c: Color, _ day: String) -> some View {
        func left(_ x: String) -> some View { VStack(alignment: .leading, spacing: 0) { Text(a).f(.name).oneLine(); if !x.isEmpty { Text(x).f(.text, C.mute).oneLine() } } }
        return ViewThatFits(in: .horizontal) {
            HStack(spacing: 12) { left(s); Spacer(minLength: 0); VStack(alignment: .trailing, spacing: 0) { if !v.isEmpty { Text(v).f(.name, c).oneLine() }; Text(day).f(.text, C.mute).oneLine() } }
            VStack(alignment: .leading, spacing: 0) { HStack(spacing: 12) { Text(a).f(.name).oneLine(); Spacer(minLength: 0); Text(v).f(.name, c).oneLine() }; if !s.isEmpty { Text(s).f(.text, C.mute).wraps() }; Text(day).f(.text, C.mute).wraps() }.padding(.vertical, 8)
        }.accessibilityElement(children: .combine)
    }
    private func says(_ d: TimeModel) -> String { "You sold calls for \(Fmt.usd(d.sold)). They are worth \(Fmt.usd(d.worth)) now\(d.sold > d.worth ? ", so \(Fmt.usd(d.sold - d.worth)) is yours" : ""). The rest is time value, gone by \(d.ends.last?.l ?? "") if each stock stays under its strike.\(d.ahead.map { " \(Fmt.usd($0.M[0])) of it becomes yours in the next month, if the stocks stay here." } ?? "")\(d.ahead.flatMap { SoldMost($0.M, $0.last, Days.D(Days.now())) }.map { " Three quarters of it by \($0.by)." } ?? "")" }
    private func line(_ t: String, _ s: String, _ v: String, _ c: Color, _ on: Bool, dot: Bool = false, _ go: @escaping () -> Void) -> some View {
        Button { withAnimation(Move.go(Move.fold)) { go() } } label: {
            HStack(spacing: 0) { VStack(alignment: .leading, spacing: 0) { HStack(spacing: 8) { Text(t).f(.name); if dot { Look() } }; Text(s).f(.text, C.mute) }.multilineTextAlignment(.leading).wraps(); Spacer(minLength: 14); Text(v).f(.name, c).oneLine().padding(.trailing, 14); LineIcon(d: "M2.5 4.5 6 8l3.5-3.5", size: 12, w: 1.6, color: C.mute, box: 12).rotationEffect(.degrees(on ? 180 : 0)) }.padding(.vertical, 10).frame(minHeight: 76)
        }.buttonStyle(Press()).accessibilityValue(on ? "Open" : "Closed")
    }
    private func sub(_ t: String, _ r: [TimeModel.Row]) -> some View { HStack(alignment: .firstTextBaseline, spacing: 8) { Text(t).f(.text, C.mute).wraps(); Spacer(minLength: 0); Text(Fmt.usd(r.reduce(0) { $0 + $1.v }, plus: true)).f(.text, C.mute).oneLine() }.padding(.trailing, 26) }
    private func one(_ n: String, _ k: String, _ v: String, _ c: Color, dot: Bool = false) -> some View { HStack(alignment: .firstTextBaseline, spacing: 8) { HStack(spacing: 8) { Text(n).f(.name).oneLine(); if dot { Look() } }; Text(k).f(.text, C.mute).wraps(); Spacer(minLength: 0); Text(v).f(.name, c).oneLine() }.padding(.trailing, 26).padding(.vertical, 6).frame(minHeight: 48).accessibilityElement(children: .combine) }
}

/** The yellow dot of something that needs a look. The words next to it say it too. */
private struct Look: View { var body: some View { Circle().fill(C.yellow).frame(width: 8, height: 8).accessibilityHidden(true) } }

/** So far or Ahead, under the chart. */
private struct SoldSwitch: View {
    let v: Int, set: (Int) -> Void
    var body: some View {
        HStack(spacing: 0) { ForEach(0..<2, id: \.self) { i in
            Button { set(i) } label: { Text(i == 0 ? "So far" : "Ahead").f(.text, v == i ? C.page : C.ink2, .m).oneLine().frame(width: 80, height: 44).contentShape(Rectangle()) }.buttonStyle(Press(to: 1)).accessibilityAddTraits(v == i ? .isSelected : [])
        } }
        .background(alignment: .leading) { Capsule().fill(C.ink).frame(width: 80, height: 36).offset(x: v == 0 ? 0 : 80) }
        .padding(.horizontal, 4).background(Color(0x2A2B2E), in: Capsule()).animation(Move.go(.timingCurve(0.32, 0.72, 0, 1, duration: 0.38)), value: v).frame(maxWidth: .infinity)
    }
}

/** Two scenes. Up to now: sold for and worth now, the space between green while buying them back costs less. From now on: dotted, what
    they cost on each later day if the stocks stay where they are, and under it a bar for what becomes his each month. A thin line stands where three quarters of it is his (SoldMost). The switch
    picks the scene; nothing changes by itself, and nothing is drawn while nothing moves. */
@Observable final class SoldChart {
    private(set) var pic = 0
    @ObservationIgnored var mark: Int? { didSet { wake() } }
    @ObservationIgnored var view = 0 { didSet { wake() } }
    @ObservationIgnored private(set) var u = 0.0
    @ObservationIgnored private(set) var scene = 0
    @ObservationIgnored private(set) var t = 99.0
    @ObservationIgnored private(set) var fg = 0.0
    @ObservationIgnored private var link: CADisplayLink?
    @ObservationIgnored private var last: CFTimeInterval = 0
    private final class Weak: NSObject { weak var b: SoldChart?; init(_ b: SoldChart) { self.b = b }; @objc func tick(_ l: CADisplayLink) { if let b { b.tick(l) } else { l.invalidate() } } }
    private func go(_ s: Int) { guard s != scene else { return }; scene = s; t = 0; if s == 1 { fg = 0 }; if Move.less { t = 99; fg = 1 } }
    func begin() { if Move.less { u = 99 }; wake() }
    func stop() { link?.invalidate(); link = nil; last = 0 }
    func wake() { if link == nil { let l = CADisplayLink(target: Weak(self), selector: #selector(Weak.tick(_:))); l.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60); l.add(to: .main, forMode: .common); link = l; last = 0 } }
    private func tick(_ l: CADisplayLink) {
        let dt = last > 0 ? min(0.05, l.timestamp - last) : 0; last = l.timestamp
        if view != scene { u = max(u, 5); go(view) } else { u += dt; if t < 99 { t += dt } }
        if scene == 1 { if Move.less { fg = 1 } else if t > 0.8 { fg = min(1, fg + dt / 2.6) } }
        pic += 1; if Move.less || (t > 2.8 && (scene == 1 ? fg >= 1 : u > 4.3)) { stop() }
    }
}
private struct SoldPicture: View {
    let c: SoldChart, d: TimeModel, hide: Bool
    private static func swap(_ o: String, _ n: String, _ t: Double, _ d: Double, _ r: Double) -> String { t < d ? String(o.prefix(max(0, whole((Double(o.count) - t * Double(o.count) / d).rounded(.up))))) : String(n.prefix(max(0, whole((t - d) * r)))) }
    var body: some View {
        let k = c.pic, t = c.t, s = c.scene
        let T = [d.sold >= d.worth ? (Fmt.usd(d.sold - d.worth), "yours so far, of the \(Fmt.usd(d.sold)) you sold") : (Fmt.usd(d.worth - d.sold), "more than the \(Fmt.usd(d.sold)) you sold them for"), (Fmt.usd(d.ahead?.M[0] ?? 0), "yours next month, if the stocks stay here")]
        VStack(alignment: .leading, spacing: 0) {
            Text(t > 90 ? T[s].0 : Self.swap(T[1 - s].0, T[s].0, t, 0.3, 16)).f(.big).oneLine().frame(height: 38, alignment: .leading)
            Text(t > 90 ? T[s].1 : Self.swap(T[1 - s].1, T[s].1, t, 0.3, 46)).f(.text, C.ink2).wraps().frame(minHeight: 21, alignment: .topLeading).padding(.top, 17)
            Canvas { g, z in _ = k; draw(g, z) }.frame(height: 356).padding(.horizontal, -10).padding(.top, 16)
        }.frame(maxWidth: .infinity, alignment: .leading).onAppear { c.begin() }.onDisappear { c.stop() }
    }
    private static func along(_ X: [Double], _ V: [Double], _ t: Double) -> Double { let n = min(X.count, V.count) - 1; if n < 1 { return V.first ?? 0 }; var a = 0, b = n; while b - a > 1 { let m = (a + b) / 2; if X[m] <= t { a = m } else { b = m } }; let h = X[a + 1] - X[a]; return Ease.mix(V[a], V[a + 1], h > 0 ? Ease.cl((t - X[a]) / h) : 1) }
    private func draw(_ g: GraphicsContext, _ size: CGSize) {
        let W = Double(size.width), H = Double(size.height), L = 10.0, u = c.u, A = max(0.2, d.back), B = max(0.2, d.ahead?.last ?? 1), TOPV = max(d.ls.max() ?? 1, d.lw.max() ?? 1, 1) * 1.04
        func sold(_ m: Double) -> Double { Self.along(d.x, d.ls, 1 + m / A) }
        func worth(_ m: Double) -> Double { Self.along(d.x, d.lw, 1 + m / A) }
        func ahead(_ m: Double) -> Double { d.ahead?.at(m) ?? 0 }
        let e = Ease.io(c.t / 1.7), m = c.scene == 1 ? e : 1 - e, wide = W - 2 * L, low = H - 34, bot = low - 126 * m, top = Ease.mix(14, 40, m), grow = Ease.io((u - 0.45) / 3.6), n = Ease.mix(-A, 0, grow), v0 = Ease.mix(-A, 0, m), v1 = Ease.mix(0, B, m), xr = wide - Ease.mix(88, 6, m), past = 1 - m
        func X(_ q: Double) -> Double { L + (q - v0) / (v1 - v0) * xr }
        func Y(_ v: Double) -> Double { bot - v / TOPV * (bot - top) }
        func P(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x, y: y) }
        var ax = Path(); ax.move(to: P(L, bot + 0.5)); ax.addLine(to: P(L + Ease.mix(xr, wide, m), bot + 0.5)); g.stroke(ax, with: .color(.white.opacity(0.12)), lineWidth: 1)
        var p = Path(), f = Path(), a = Path(), ey = 0.0, sy = 0.0; let N = 240
        for i in 0...N { let q = Ease.mix(-A, n, Double(i) / Double(N)), x = X(q); sy = Y(sold(q)); ey = Y(worth(q)); if i > 0 { p.addLine(to: P(x, sy)); f.addLine(to: P(x, ey)); a.addLine(to: P(x, sy)) } else { p.move(to: P(x, sy)); f.move(to: P(x, ey)); a.move(to: P(x, sy)) } }
        for i in stride(from: N, through: 0, by: -1) { let q = Ease.mix(-A, n, Double(i) / Double(N)); a.addLine(to: P(X(q), Y(worth(q)))) }; a.closeSubpath()
        let fr = Frame2(x0: X(-A), x1: X(0), top: 0, bot: H)
        if past > 0.01 {
            for (edge, col, al) in [(bot, C.green, 0.26), (0.0, C.red, 0.3)] { var cp = p; cp.addLine(to: P(X(n), edge)); cp.addLine(to: P(X(-A), edge)); cp.closeSubpath(); var k = g; k.opacity = past; k.clip(to: cp); k.fill(a, with: Ink.across(fr, [(0, col.opacity(0.03)), (1, col.opacity(al))])) }
            g.stroke(p, with: Ink.across(fr, [(0, C.mute.opacity(0.2 * past)), (0.4, C.mute.opacity(0.8 * past)), (1, C.mute.opacity(past))]), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
        }
        let fa = 1 - Ease.cl((m - 0.8) / 0.2); if fa > 0.01 { g.stroke(f, with: Ink.across(fr, [(0, C.ink.opacity(0.2 * fa)), (0.4, C.ink.opacity(0.8 * fa)), (1, C.ink.opacity(fa))]), style: StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round)) }
        if m > 0.01, c.fg > 0 {
            let to = B * c.fg; var q = Path(); for i in 0...N { let z = to * Double(i) / Double(N), pt = P(X(z), Y(ahead(z))); if i > 0 { q.addLine(to: pt) } else { q.move(to: pt) } }
            var un = q; un.addLine(to: P(X(to), bot)); un.addLine(to: P(X(0), bot)); un.closeSubpath(); g.fill(un, with: .color(C.ink.opacity(0.06 * m))); g.stroke(q, with: .color(C.ink.opacity(m)), style: StrokeStyle(lineWidth: 2.5, lineCap: .round, dash: [0.1, 6]))
            if let h = d.ahead, let b = SoldMost(h.M, h.last, Days.D(Days.now())) { b.paint(g, Ease.cl((to - b.at + 0.5) / 0.5) * m, Ease.cl((m - 0.8) / 0.2), start: Fmt.usd(h.g[0]), L: L, R: L + wide, top: top, bot: bot, small: .chart, X: X, Y: { Y(ahead($0)) }) }
            for (j, em) in (d.ahead?.ends ?? []).enumerated() { let k = Ease.cl((to - em + 0.5) / 0.5) * m, on = c.mark == j; if k <= 0 { continue }; if on { var v = Path(); v.move(to: P(X(em), top)); v.addLine(to: P(X(em), bot)); g.stroke(v, with: .color(C.ink.opacity(0.45 * k)), style: StrokeStyle(lineWidth: 1, dash: [3, 4])) }; let o = Ink.disc(X(em), Y(ahead(em)), 4.5); if on { g.fill(o, with: .color(C.ink.opacity(k))) } else { g.fill(o, with: .color(C.page.opacity(k))); g.stroke(o, with: .color(C.ink.opacity(k)), lineWidth: 2) } }
        }
        if m > 0.5, let h = d.ahead { bars(g, h, m, X, low, L, wide, Y(ahead(0))) }
        let sx = X(n), ny = Ease.mix(ey, Y(ahead(0)), n > -1e-6 ? m : 0); if past > 0.01 { g.fill(Ink.disc(sx, sy, 3.5), with: .color(C.ink.opacity(past * 0.6))) }; g.fill(Ink.disc(sx, ny, 4.5), with: .color(C.ink))
        if past > 0.01 {
            var ys = sy, yw = ey; let up = ys <= yw, gp = 46 - abs(yw - ys); if gp > 0 { ys += (up ? -gp : gp) / 2; yw += (up ? gp : -gp) / 2 }
            let over = max(ys, yw) + 18 - bot, under = 14 - min(ys, yw), by = over > 0 ? -over : under > 0 ? under : 0; ys += by; yw += by
            var k = g; k.opacity = past * Ease.cl((u - 0.3) / 0.5)
            Ink.text(k, Fmt.usd(grow > 0.999 ? d.sold : sold(n)), .text, .m, C.ink2, x: sx + 14, y: ys + 1); Ink.text(k, "Sold for", .chart, .r, C.mute, x: sx + 14, y: ys + 18)
            Ink.text(k, Fmt.usd(grow > 0.999 ? d.worth : worth(n)), .text, .m, C.ink, x: sx + 14, y: yw + 1); Ink.text(k, "Worth now", .chart, .r, C.mute, x: sx + 14, y: yw + 18)
            Ink.text(g, d.since, .chart, .r, C.mute.opacity(past), x: L, y: low + 24); Ink.text(g, "Now", .chart, .r, C.mute.opacity(past), x: L + xr, y: low + 24, align: 1)
        }
    }
    /** What becomes his each month. The next one is bright, the others are quiet. A bar comes when the line has passed it, and an amount never touches a bar. */
    private func bars(_ g: GraphicsContext, _ h: TimeModel.Ahead, _ m: Double, _ X: @escaping (Double) -> Double, _ low: Double, _ L: Double, _ wide: Double, _ y1: Double) {
        let B = h.last, mx = max(1, h.M.max() ?? 1), pw = X(1) - X(0), bw = min(30, pw * 0.5), months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]
        let at = { (j: Int) in X(min(Double(j) + 0.5, (Double(j) + B) / 2)) }, up = { (j: Int) in h.M[j] / mx * 66 }
        for (j, v) in h.M.enumerated() {
            let a = Ease.cl((B * c.fg - min(Double(j) + 0.5, B - 0.7)) / 0.7) * Ease.cl((m - 0.5) / 0.5), x = at(j), y = up(j); guard a > 0 else { continue }
            if y > 0.6 { let r = min(4, y); g.fill(UnevenRoundedRectangle(topLeadingRadius: r, topTrailingRadius: r).path(in: CGRect(x: x - bw / 2, y: low - y, width: bw, height: y)), with: .color(C.green.opacity(j == 0 ? a : 0.34 * a))) }
            if v >= 50, j % 3 == 0 {
                let s = Fmt.usd(v), w = Double(Size.text.width(s, j == 0 ? .m : .r)) / 2, cx = max(x, L + w); var top = 0.0
                for i in h.M.indices where abs(at(i) - cx) < w + bw / 2 + 4 { top = max(top, up(i)) }
                Ink.text(g, s, .text, j == 0 ? .m : .r, (j == 0 ? C.ink : C.ink2).opacity(a), x: cx, y: low - top - 8, align: 0.5)
            }
            Ink.text(g, months[(h.m0 + j) % 12], .text, .r, (j == 0 ? C.ink : C.mute).opacity(a), x: x, y: low + 24, align: 0.5)
        }
        var ax = Path(); ax.move(to: CGPoint(x: L, y: low + 0.5)); ax.addLine(to: CGPoint(x: L + wide, y: low + 0.5)); g.stroke(ax, with: .color(.white.opacity(0.12 * m)), lineWidth: 1)
        let s = Fmt.usd(h.g[0]), a = Ease.cl((m - 0.8) / 0.2) * Ease.cl(c.fg * 4), x = X(0) + 14
        Ink.text(g, s, .text, .m, C.ink.opacity(a), x: x, y: y1 - 10); Ink.text(g, "to buy them all back now", .chart, .r, C.mute.opacity(a), x: x + Double(Size.text.width(s, .m)) + 8, y: y1 - 10)
    }
}
