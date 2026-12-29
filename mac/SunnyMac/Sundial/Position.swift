// The opened position beside the list: its steps, and what the whole position makes at any price on any day. It only shows.
import SwiftUI

struct Position: View {
    let n: Pos, d: SundialModel, /** its place by size, and of how many */ at: Int, of: Int, tight: Bool
    @State private var app = AppState.shared
    @State private var mine = MineStore.shared
    @State private var facts = Facts.shared
    @State private var day: Int?
    @State private var zoom: Int?
    @State private var since = false
    var body: some View {
        let my = mine.set[n.t] ?? d.views[n.t] ?? .none, all = Book.steps(d, n.t, n.nm, px: app.moment == .open ? n.px : nil), side: CGFloat = tight ? 28 : Dist.beside, gap = Cards.gap(n, my, mine.rg.isEmpty ? d.rg : mine.rg)
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Button { app.company(n.t) } label: { HStack(alignment: .firstTextBaseline, spacing: 7) { Text(n.nm).f(.title); Glyph(d: "M6 2.500L11.500 8 6 13.500", box: 16).stroke(C.mute, style: StrokeStyle(lineWidth: 1.9, lineCap: .round, lineJoin: .round)).frame(width: 16, height: 16).alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] + 7 } } }.buttonStyle(Press()).accessibilityLabel("\(n.nm). Opens its page").accessibilityAddTraits(.isHeader)
                Text(Fmt.price(n.px)).f(.text, C.mute).rolls(Fmt.price(n.px), by: n.px)
                HStack(alignment: .firstTextBaseline, spacing: 5) { Triangle(up: n.mv >= 0).fill(n.mv >= 0 ? C.green : C.red).frame(width: 11, height: 9.5); Text("\(Fmt.fix(abs(n.mv), 1))% \(d.sess == Days.today() ? "today" : "on \(Days.weekday(d.sess))")").f(.text) }
                Spacer(minLength: 12)
                HStack(alignment: .firstTextBaseline, spacing: 8) { ViewMarks(v: my.v, w: 11); Text(View5.name(my.v) ?? "No view set").f(.text, nil, .m); Text("Position \(at) of \(of)").f(.text, C.mute).padding(.leading, 10) }.accessibilityElement(children: .combine)
            }.oneRow().frame(maxWidth: .infinity, minHeight: 30, alignment: .leading).padding(EdgeInsets(top: tight ? 28 : 32, leading: side, bottom: tight ? 16 : 20, trailing: side))
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    First(n: n, d: d, my: my, S: all, tight: tight)
                    Box(h: "Coverage required for \(n.nm)", tight: tight) { cover(all) }
                    if n.opens, !n.legs.isEmpty || n.sh != 0 { Box(h: "Payoff chart", tight: tight) { pay(my) } }
                    Box(h: "Other data that matters", tight: tight) { Cells(L: other(my, all, gap), n: tight ? 3 : 4) }
                    Box(h: "Notes", tight: tight) { Notes5(n: n, d: d) }
                }.padding(EdgeInsets(top: 4, leading: side, bottom: tight ? 56 : 64, trailing: side)).frame(maxWidth: .infinity, alignment: .leading)
            }.tells("today")
        }.contextMenu { CoMenuView(t: n.t) }.task(id: app.acct) { Pages.shared.warm(app.acct.rawValue, "company:\(n.t)") }.keeps(app.acct, "company:\(n.t)").keeps(app.acct, "blend")
    }
    /** The steps of every account that misses shares, or the one sentence that says why there are none. */
    @ViewBuilder private func cover(_ all: [S1]) -> some View {
        let S = all.filter { $0.o.miss > 0 && !$0.o.steps.isEmpty }
        if S.isEmpty { Text(covered(all)).f(.text, C.ink2).wraps() }
        ForEach(S, id: \.b) { s in VStack(alignment: .leading, spacing: 0) { if S.count > 1 { Text(s.who).f(.text, nil, .m).padding(.bottom, 2) }; StepsWide(s: s, hide: app.hidden) }.padding(.top, S.count > 1 && s.b != S[0].b ? 34 : -10) }
    }
    private func covered(_ all: [S1]) -> String {
        if n.cs == 0 { return "No calls sold, so nothing to cover." }
        if all.contains(where: { $0.o.state == "noview" }) { return "Set your view for \(n.nm) and its steps show here." }
        let one = n.cs == 1, a = one ? "Your 1 call is covered by" : "All \(Fmt.com(n.cs)) calls are covered by", sh = "your \(S1.shs(n.sh))", cb = n.cb == 1 ? "the 1 call you bought" : "the \(Fmt.com(n.cb)) calls you bought"
        return a + " " + (n.sh == 0 ? cb : n.sh >= n.cs * 100 || n.cb == 0 ? sh : "\(sh) and \(cb)") + ". Nothing to add."
    }
    /** His other numbers. One that is not known is not there. */
    private func other(_ my: Mine, _ all: [S1], _ gap: Gap?) -> [Cell] {
        func gain(_ l: String, _ g: Gain?) -> Cell? { g.map { Cell(l: l, v: Fmt.usd($0.d, plus: true), c: C.pop($0.d), s: Cards.sg($0.p)) } }
        let S = all.filter { $0.o.miss > 0 && !$0.o.steps.isEmpty }, G = S.compactMap(\.o.goal), fv = Say.Fair(my, n.px), p = n.prot ?? 0, h = Say.hedge(n)
        var L: [Cell?] = [n.upD.map { Cell(l: "Since bought", v: Fmt.usd($0, plus: true), c: C.pop($0), s: n.up.map { Fmt.pct1($0) } ?? "") }, n.cb > 0 ? gain("Profit on calls bought", n.cbG) : nil, n.cs > 0 ? gain("Profit on calls sold", n.csG) : nil, n.ph > 0 ? gain("Profit on puts", n.phG) : nil, Cell(l: "Delta", v: Fmt.num(n.d), off: gap?.off ?? 0)]
        if !S.isEmpty, fv != .none { L += [Cell(l: "Worth", v: Cards.span(my.lo ?? 0, my.hi ?? 0)), Cell(l: "To fair value", v: fv.box)] }
        L += [n.tg.map { Cell(l: "Analysts", v: Fmt.strike($0 < 20 ? ($0 * 100).rounded() / 100 : $0.rounded()), s: Cards.sg(($0 / n.px - 1) * 100)) }, n.fall.map { Cell(l: "If it falls 20%", v: Fmt.usd($0, plus: true)) }]
        if n.sh != 0 { L += [Cell(l: "Calls protect", v: p != 0 ? Fmt.pct1(p, plus: false) : "None", s: p != 0 && p < 100 ? "to \(Fmt.strike((n.px * (1 - p / 100)).rounded()))" : ""), Cell(l: "Hedge, if the market falls", v: h, s: h == "No help" ? "" : Fmt.usd(n.hb, plus: true))] }
        if !S.isEmpty { L.append(Cell(l: "Cost of the shares to add", v: Fmt.usd(S.reduce(0) { $0 + $1.o.cost }))) }
        if !G.isEmpty { L += [Cell(l: "Shares you hold, at the goal", v: Fmt.usd(G.reduce(0) { $0 + $1.held }, plus: true)), Cell(l: "Shares added, at the goal", v: Fmt.usd(G.reduce(0) { $0 + $1.add }, plus: true)), Cell(l: "Left to earn on the calls", v: Fmt.usd(G.reduce(0) { $0 + $1.left }, plus: true)), Cell(l: "Puts and interest", v: Fmt.usd(G.reduce(0) { $0 + $1.fee }, plus: true))] }
        return L.compactMap { $0 }
    }
    @ViewBuilder private func pay(_ my: Mine) -> some View {
        let m = Payoff(n, Days.D(Days.now())), at = min(day ?? m.end, m.end), r = zoom ?? m.wide, L = m.line(at, r, since ? m.so : 0), g = Cards.gap(n, my, mine.rg.isEmpty ? d.rg : mine.rg), W = g.map { m.ways($0) } ?? []
        PayChart(m: m, L: L, t: at, r: r, plus: since ? m.so : 0, since: $since, hide: app.hidden)
        controls(m, at, r).padding(.top, 18)
        facts(m, L).padding(.top, 28)
        if let g, !W.isEmpty { back(g, W, View5.name(my.v) ?? "").padding(.top, 30) }
    }
    private func controls(_ m: Payoff, _ at: Int, _ r: Int) -> some View {
        let q = m.day(at), zt = r > 92 ? "\(Fmt.minus)92% to +\(r)%" : "±\(r)%"
        return HStack(alignment: .top, spacing: 40) {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) { Text("\(Days.wdays[q.w]) \(q.mdy)").f(.note, nil, .m); Text(at == 0 ? "today" : "in " + Fmt.many(at, "day", "days")).f(.note, C.mute) }.oneLine()
                Slider(value: Binding { Double(at) } set: { x in let v = whole(x.rounded()), w = m.day(v).w, y = v != 0 && v < m.end ? max(0, v - (w == 6 ? 1 : w == 0 ? 2 : 0)) : v; day = y == m.end ? nil : y }, in: 0...Double(m.end)).controlSize(.small).accessibilityLabel("Date").accessibilityValue(q.mdy)
                HStack { Text("Today"); Spacer(); Text(m.day(m.end).mdy) }.f(.tag, C.mute)
            }
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) { Text("Zoom").f(.note, C.mute); Text(zt).f(.note, nil, .m); Spacer(); Button("Reset") { day = nil; zoom = nil }.buttonStyle(.plain).f(.note, C.ink, .m).opacity(at != m.end || r != m.wide ? 1 : 0).disabled(at == m.end && r == m.wide) }.oneRow()
                Slider(value: Binding { Double(r) } set: { zoom = whole(($0 / 5).rounded() * 5) }, in: 10...120).controlSize(.small).accessibilityLabel("Zoom").accessibilityValue(zt)
                HStack { Text("Closer"); Spacer(); Text("Wider") }.f(.tag, C.mute)
            }
        }
    }
    private func facts(_ m: Payoff, _ L: Payoff.Line) -> some View {
        func one(_ l: String, _ v: String, _ s: String, _ x: String = "") -> some View { VStack(alignment: .leading, spacing: 1) { Text(l).f(.note, C.mute).oneLine(); Text(v).f(.part).wraps(); Text(s).f(.note, C.mute).wraps(); if !x.isEmpty { Text(x).f(.note).wraps() } }.frame(maxWidth: .infinity, alignment: .topLeading).accessibilityElement(children: .combine) }
        let a = one("Most you can make", L.mx.map { Fmt.usd($0, plus: true) } ?? "No limit", L.mxs), b = one("Most you can lose", L.mn.map { Fmt.usd($0, plus: true) } ?? "No limit", L.mns, L.mnp), c = one("You break even at", L.be, L.bes), d = There.Delta(m: m, one: { AnyView(one($0, $1, $2)) }), e = There.Decay(m: m, one: { AnyView(one($0, $1, $2)) })
        return Grid(alignment: .topLeading, horizontalSpacing: 18, verticalSpacing: 22) { if tight { GridRow { a; b; c }; GridRow { d; e; Color.clear.frame(height: 1) } } else { GridRow { a; b; c; d; e } } }
    }
    private func back(_ g: Gap, _ W: [Payoff.Way], _ view: String) -> some View {
        func s(_ v: Int) -> String { v < 0 ? "\(Fmt.minus)\(-v)" : "\(v)" }
        return VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) { Text("\(Fmt.num(abs(g.off))) delta too \(g.off > 0 ? "high" : "low")").f(.text, nil, .s); Text("You have \(s(g.have))%. \(view) is \(s(whole(g.want.lo))) to \(s(whole(g.want.hi)))%.").f(.note, C.mute) }
            HStack(alignment: .top, spacing: 40) { ForEach(Array(W.enumerated()), id: \.offset) { i, w in VStack(alignment: .leading, spacing: 1) { Text(i > 0 ? "Or " + w.a.prefix(1).lowercased() + w.a.dropFirst() : w.a).f(.text, nil, .m); Text((w.b.isEmpty ? "B" : w.b + ", b") + "rings you to \(s(w.to))%").f(.note, C.mute) } } }
        }.wraps().padding(18).frame(maxWidth: .infinity, alignment: .leading).background(C.low, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}
/** The steps of one account, wide: what was reached, the race, the table, and what it adds up to. */
struct StepsWide: View, Equatable {
    let s: S1, hide: Bool
    @State private var w = DotWait()
    nonisolated static func == (a: Self, b: Self) -> Bool { a.s == b.s && a.hide == b.hide }
    var body: some View {
        let o = s.o, past = o.state == "past"
        VStack(alignment: .leading, spacing: 0) {
            lead
            if !o.steps.isEmpty {
                if !o.say.isEmpty { HStack(alignment: .firstTextBaseline, spacing: 8) { Circle().fill(o.tone == "r" ? C.red : o.tone == "y" ? C.yellow : C.mute).frame(width: 7, height: 7).alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] + 5 }; Text(note).f(.text, o.tone.isEmpty ? C.ink2 : C.ink, o.tone.isEmpty ? .r : .m).wraps() }.padding(.top, 16) }
                Race(s: s, w: w).padding(.top, 26).padding(.horizontal, 8)
                if o.sets.count > 1 { table.padding(.top, 18) }
            }
        }
    }
    /** What was reached, and the next step with how far it is. */
    @ViewBuilder private var lead: some View {
        let o = s.o, a = s.hit.last.map { x in "Reached \(S1.pr(x.p))" + { $0.isEmpty ? "" : ", \($0)" }(s.over(x.p)) } ?? "", b = s.next.map { "Next \(S1.pr($0.p)), \(S1.away(o.away))" } ?? ""
        if !a.isEmpty || !b.isEmpty { HStack(spacing: 14) { if !a.isEmpty { Text(a).f(.text, C.yellow, .m) }; if !b.isEmpty { Text(b).f(.text, C.mute) } }.oneLine().padding(.bottom, 4) } else if s.quiet { Text(o.say).f(.text, C.ink2).wraps() }
    }
    /** On the day it closed above, the next close is the one that can take it back. */
    private var note: String { s.o.state == "past" ? s.o.say.replacingOccurrences(of: #", [0-9,]+ shares? still missing"#, with: "", options: .regularExpression) : !s.hit.isEmpty && s.over(s.top) == "closed above it today" ? s.o.say.replacingOccurrences(of: ". If it closes below today,", with: " today. If the next close is below it,") : s.o.say }
    private var table: some View {
        VStack(spacing: 0) {
            ForEach(Array((s.o.steps + s.o.done).enumerated()), id: \.offset) { _, x in
                let on = x.st == .reached || x.st == .next, lit = w.lit == x.n, c = lit ? C.yellow : on ? C.ink : x.st == .done ? C.mute : C.ink2
                Hair(color: C.ring)
                HStack(spacing: 0) {
                    StepDot(st: x.st, s: 24, n: x.n, lit: lit).frame(width: 44, alignment: .leading)
                    cell(S1.pr(x.p), c, .s); cell(S1.shs(x.q), on ? C.ink : C.ink2, .r); cell(S1.pts(x.u), C.mute, .r); cell(x.st == .done ? "" : x.st == .reached ? s.over(x.p) : S1.away((x.p / s.i.px - 1) * 100), C.mute, .r)
                    Text(x.st == .done ? "Done" : x.st == .reached ? "Reached" : x.st == .next ? "Next" : "Waiting").f(.text, x.st == .reached ? C.yellow : on ? C.ink : C.mute, on ? .s : .r).oneLine().frame(width: 80, alignment: .trailing)
                }.frame(height: 43).background(RowLight(on: lit)).overlay(MouseAt { w.row(x.n, $0 != nil) }).accessibilityElement(children: .combine)
            }
        }
    }
    private func cell(_ t: String, _ c: Color, _ w: Type.W) -> some View { Text(t).f(.text, c, w).oneLine().frame(maxWidth: .infinity, alignment: .leading) }
}
/** A race: today is where the runner is, a numbered stop for each step, a flag at each strike. */
private struct Race: View {
    let s: S1, w: DotWait
    /** The line grows first, then the steps come one by one. */
    @State private var come = true
    var body: some View {
        let o = s.o, px = s.i.px, one = o.sets.count == 1, all = (o.done + o.steps).sorted { $0.p < $1.p }, g = o.goal, last = max(o.sets.map(\.k).max() ?? px, g?.p ?? 0), lo = min(px, o.sets.map(\.f).min() ?? px, all.first?.p ?? px), hi = max(px, last), LY: CGFloat = 74
        GeometryReader { z in
            let W = z.size.width, X = { (p: Double) in hi > lo ? CGFloat((p - lo) / (hi - lo)) * W : 0 }, nx = X(px), S = stops(all, X, W, one), K = strikes(o, g, last, X, nx, W), N = one ? names(S, X, W) : []
            ZStack(alignment: .topLeading) {
                Capsule().fill(.white.opacity(0.14)).frame(width: W, height: 2).offset(y: LY - 1); Capsule().fill(C.ink).frame(width: max(0, nx), height: 2).grows(.leading).offset(y: LY - 1)
                ForEach(K, id: \.0) { k, name in
                    let L = k == last; Flag(last: L).modifier(OneByOne(i: S.count, on: come)).offset(x: X(k) - (L ? 22 : 16), y: LY - (L ? 28 : 21))
                    if name { Group { if L { HStack(alignment: .firstTextBaseline, spacing: 6) { Text("Goal").f(.text, C.mute); Text(S1.pr(k)).f(.part) } } else { Text(S1.pr(k)).f(.text, C.ink2, .s) } }.oneLine().modifier(At(x: X(k), w: W)).offset(y: L ? 14 : 24) }
                }
                ForEach(Array(S.enumerated()), id: \.offset) { i, x in
                    StepDot(st: x.st, s: 24, n: x.n, lit: w.lit == x.n).background(Circle().fill(C.card).padding(-4)).overlay { if w.card == x.n { Circle().stroke(C.ink, lineWidth: 2).padding(-3) } }.modifier(OneByOne(i: i, on: come)).offset(x: X(x.p) - 12, y: LY - 12)
                    if one { VStack(spacing: 0) { Text(S1.pr(x.p)).f(.text, x.st == .waiting ? C.ink2 : C.ink, .s); Text(S1.shs(x.q)).f(.note, x.st == .waiting ? C.mute : C.ink2); Text(S1.pts(x.u)).f(.note, C.mute) }.oneLine().modifier(OneByOne(i: i, on: come)).modifier(At(x: N[i], w: W)).offset(y: LY + 20) }
                }
                Circle().fill(C.ink).frame(width: 14, height: 14).background(Circle().fill(C.card).padding(-4)).offset(x: min(W - 14, max(0, nx - 7)), y: LY - 7)
                VStack(spacing: 0) { Text("Today").f(.note, C.mute); Text(S1.pr(StepsRules.whole(px))).f(.text, nil, .s) }.oneLine().modifier(At(x: nx, w: W)).offset(y: o.sets.contains { abs(X($0.k) - nx) < W * 0.07 } ? 3 : 21)
                // the card stands over its dot, whatever is there
                if let x = S.first(where: { $0.n == w.card }) { DotCard(x: x).modifier(At(x: X(x.p) + 40, w: W + 80)).offset(x: -40).frame(height: 0, alignment: .bottom).offset(y: LY - 26).transition(.opacity).id(x.n) }
            }.frame(width: W, height: z.size.height, alignment: .topLeading).overlay(MouseAt { p in w.on(p.flatMap { p in S.min { abs(X($0.p) - p.x) < abs(X($1.p) - p.x) }.flatMap { max(abs(X($0.p) - p.x), abs(LY - p.y)) <= 12 ? $0.n : nil } }) })
            .onChange(of: z.frame(in: .global).minY) { w.off() }.onDisappear { w.off() }
        }.frame(height: LY + (one ? 82 : 24)).seen { var t = Transaction(); t.disablesAnimations = true; withTransaction(t) { come = false }; Task { try? await Task.sleep(for: .milliseconds(30)); come = true } }.accessibilityElement(children: .ignore).accessibilityLabel(S1.tell([s], s.nm))
    }
    /** Where the names under the line stand: under their stop. Two that would touch move apart by just what is missing, half each. */
    private func names(_ S: [Step], _ X: (Double) -> CGFloat, _ W: CGFloat) -> [CGFloat] {
        let w = S.map { max(Size.text.width(S1.pr($0.p), .s), Size.note.width(S1.shs($0.q)), Size.note.width(S1.pts($0.u))) }; var c = S.map { X($0.p) }
        for _ in 0..<4 { for i in c.indices { c[i] = min(W - w[i] / 2, max(w[i] / 2, c[i])); if i > 0 { let d = (w[i - 1] + w[i]) / 2 + 12 - (c[i] - c[i - 1]); if d > 0 { c[i - 1] -= d / 2; c[i] += d / 2 } } } }
        return c
    }
    /** Two steps very close are one stop. The list below names both. */
    private func stops(_ A: [Step], _ X: (Double) -> CGFloat, _ W: CGFloat, _ one: Bool) -> [Step] { var seen: CGFloat = -99; return A.filter { x in let y = X(x.p); if !one, x.st == .waiting, y - seen < max(26, W * 0.022) { return false }; seen = y; return true } }
    /** A strike name that would touch another one stays out. Its flag stays. */
    private func strikes(_ o: StepOut, _ g: Goal?, _ last: Double, _ X: (Double) -> CGFloat, _ nx: CGFloat, _ W: CGFloat) -> [(Double, Bool)] {
        var F = o.sets.map(\.k); if let g, !F.contains(g.p) { F.append(g.p) }; var taken = [(nx, CGFloat(28))]
        return F.sorted(by: >).map { k in let w = (k == last ? Size.text.width("Goal") + 6 + Size.part.width(S1.pr(k)) : Size.text.width(S1.pr(k), .s)) / 2, x = min(W - w, max(w, X(k))), ok = taken.allSatisfy { abs($0.0 - x) > $0.1 + w + 8 }; if ok { taken.append((x, w)) }; return (k, ok) }
    }
}
/** The light on a row under the mouse, soft at both ends. */
private struct RowLight: View { let on: Bool; var body: some View { LinearGradient(stops: [.init(color: .white.opacity(0), location: 0), .init(color: .white.opacity(0.045), location: 0.12), .init(color: .white.opacity(0.045), location: 0.88), .init(color: .white.opacity(0), location: 1)], startPoint: .leading, endPoint: .trailing).opacity(on ? 1 : 0).animation(.easeOut(duration: 0.15), value: on) } }
/** Centred on a point of the line, and inside its ends. */
private struct At: ViewModifier { let x: CGFloat, w: CGFloat; @State private var me: CGFloat = 60; func body(content: Content) -> some View { content.onGeometryChange(for: CGFloat.self) { $0.size.width } action: { me = $0 }.offset(x: max(0, min(w - me, x - me / 2))) } }

/** The price under the pointer. Only the chart, its words and two facts read it, so the rest of the panel stays still. */
@Observable final class There { static let shared = There(); var x: Double?; var t = 0
    struct Delta: View { let m: Payoff, one: (String, String, String) -> AnyView; @State private var h = There.shared; var body: some View { let x = h.x ?? m.n.px; one("Your delta there", Fmt.num(m.at(x, h.t).1), "at \(Payoff.px(x))") } }
    struct Decay: View { let m: Payoff, one: (String, String, String) -> AnyView; @State private var h = There.shared; var body: some View { let x = h.x ?? m.n.px, last = h.t >= m.end, a = last ? m.n.px : x, b = last ? 0 : h.t; one("Time value, each day", m.L.isEmpty ? Fmt.usd(0) : Fmt.usd(m.at(a, b + 1).0 - m.at(a, b).0, plus: true), m.L.isEmpty ? "no options" : last || h.t == 0 ? "right now" : "on that date") } }
}
struct PayChart: View {
    let m: Payoff, L: Payoff.Line, t: Int, r: Int, plus: Double
    @Binding var since: Bool
    let hide: Bool
    @State private var h = There.shared
    @State private var pop: Mark?
    struct Mark: Equatable { let K: Double, c: Bool, sold: Bool }
    struct Lab { var c: Bool, q: Double, lo: Double, hi: Double, o: Int, x: CGFloat = 0, w: CGFloat = 0, t = "", v = "" }
    private let H: CGFloat = 330, T: CGFloat = 34
    private var B: CGFloat { H - 50 }
    var body: some View {
        let x = min(L.hi, max(L.lo, h.x ?? m.n.px)), a = m.at(x, t), v = a.0 + plus, q = m.day(t), other = since ? a.0 : a.0 + m.so
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .top, spacing: 24) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(Fmt.usd(v, plus: true)).f(.big).oneLine()
                    Text("If \(m.n.nm) is at \(em(Payoff.px(x))) on \(Days.wdays[q.w]) \(q.mdy) · \(since ? "from today" : "since bought") \(em(Fmt.glue(Fmt.usd(other, plus: true))))").f(.note, C.mute).wraps()
                }
                Spacer(minLength: 0)
                Switch2(L: [(false, "From today"), (true, "Since bought")], on: $since, name: "Counted from").padding(.top, 4)
            }
            GeometryReader { g in
                let G = Geo(L, g.size.width, T, B), labs = labels(G), D = m.L.filter { $0.e >= t && $0.K > L.lo && $0.K < L.hi }
                ZStack(alignment: .topLeading) {
                    Base(m: m, L: L, t: t, plus: plus, G: G, T: T, B: B, H: H, labs: labs, hide: hide).equatable().draws()
                    point(G, x, v, a.1)
                    if let p = pop { note(p, G) }
                }
                .contentShape(Rectangle())
                .onContinuousHover { p in switch p { case .active(let p): if pop == nil { h.x = price(p, G) }; case .ended: if pop == nil { h.x = nil } } }
                .onTapGesture { p in tap(p, G, labs, D) }
                .gesture(DragGesture(minimumDistance: 2).onChanged { pop = nil; h.x = price($0.location, G) })
            }.frame(height: H).padding(.top, 10)
        }
        .onChange(of: t, initial: true) { h.t = t; h.x = nil; pop = nil }.onChange(of: r) { h.x = nil; pop = nil }.onDisappear { h.x = nil }
        .accessibilityElement(children: .contain).accessibilityLabel("What it makes. If \(m.n.nm) is at \(Payoff.px(x)) on \(q.mdy): \(Fmt.usd(v, plus: true))")
    }
    private func price(_ p: CGPoint, _ G: Geo) -> Double { let w = min(1, max(0, p.x / G.w)); return abs(G.X(m.n.px) - p.x) < 4 ? m.n.px : L.lo + Double(w) * (L.hi - L.lo) }
    /** The minus stays with its number at the end of a line. */
    private func em(_ s: String) -> Text { Text(s.replacingOccurrences(of: Fmt.minus, with: Fmt.minus + "\u{2060}")).font(Size.note.font(.m)).foregroundStyle(C.ink) }
    struct Geo { let w: CGFloat, lo: Double, hi: Double, a: Double, b: Double, T: CGFloat, B: CGFloat
        init(_ L: Payoff.Line, _ w: CGFloat, _ T: CGFloat, _ B: CGFloat) { self.w = max(1, w); lo = L.lo; hi = L.hi; let x = min(0, L.pts.map(\.1).min() ?? 0), y = max(0, L.pts.map(\.1).max() ?? 0), p = (y - x == 0 ? 1 : y - x) * 0.08; a = x - p; b = y + p; self.T = T; self.B = B }
        func X(_ v: Double) -> CGFloat { CGFloat((v - lo) / (hi - lo)) * w }
        func Y(_ v: Double) -> CGFloat { T + CGFloat((b - v) / (b - a)) * (B - T) }
    }
    /** A strike can be tapped, on its dot or its label. A tap beside it closes what was open, or shows the price there. */
    private func tap(_ p: CGPoint, _ G: Geo, _ labs: [Lab], _ D: [Payoff.O]) {
        var k: Mark?
        if p.y > B + 4, let c = labs.filter({ abs($0.x - p.x) <= $0.w }).min(by: { abs($0.x - p.x) < abs($1.x - p.x) }) { k = Mark(K: c.q < 0 ? c.hi : c.lo, c: c.c, sold: c.q < 0) }
        else if let l = D.min(by: { abs(G.X($0.K) - p.x) < abs(G.X($1.K) - p.x) }), abs(G.X(l.K) - p.x) <= 22, abs(G.Y(m.at(l.K, t).0 + plus) - p.y) <= 22 { k = Mark(K: l.K, c: l.c, sold: l.q < 0) }
        withAnimation(Move.go(Move.fade)) { if k == nil || k == pop { pop = nil; h.x = nil } else { pop = k; h.x = min(L.hi, max(L.lo, k!.K)) } }
    }
    private func labels(_ G: Geo) -> [Lab] {
        func half(_ c: Lab) -> CGFloat { max(Size.tag.width(c.t), Size.tag.width(c.v, .s)) / 2 + 6 }
        func name(_ c: Lab) -> Lab { var c = c; let n = whole(abs(c.q)); c.t = "\(c.q < 0 ? "Sold" : "Bought") \(n) \(c.c ? "call" : "put")\(n == 1 ? "" : "s")"; c.v = (c.o < 0 ? "← " : "") + (c.lo == c.hi ? Payoff.px(c.lo) : "\(Payoff.px(c.lo)) to \(Payoff.px(c.hi))") + (c.o > 0 ? " →" : ""); c.x = c.o != 0 ? (c.o > 0 ? G.w + 6 : -6) : (G.X(c.lo) + G.X(c.hi)) / 2; c.w = half(c); return c }
        var A = m.L.filter { $0.e >= t }.map { l in name(Lab(c: l.c, q: l.q, lo: l.K, hi: l.K, o: l.K <= L.lo ? -1 : l.K >= L.hi ? 1 : 0)) }.sorted { $0.lo < $1.lo }
        // the same kind, too close to read: joined into one label
        var g = 1; while g < A.count { let p = A[g - 1], n = A[g]; if p.c == n.c, p.q * n.q > 0, p.o == n.o, n.x - p.x < p.w + n.w { A.replaceSubrange(g - 1...g, with: [name(Lab(c: p.c, q: p.q + n.q, lo: p.lo, hi: n.hi, o: p.o))]); g = 1 } else { g += 1 } }
        // nothing is dropped: a label that would touch the price now, or its neighbour, steps aside
        var now = Lab(c: true, q: 0, lo: 0, hi: 0, o: 0); now.t = "Now"; now.v = Payoff.px(m.n.px); now.x = G.X(m.n.px); now.w = half(now)
        var l = Array(A.filter { $0.x < now.x }.reversed()), r = A.filter { $0.x >= now.x }, e0 = now.x - now.w, e1 = now.x + now.w
        for i in l.indices { l[i].x = max(l[i].w - 6, min(l[i].x, e0 - l[i].w)); e0 = l[i].x - l[i].w }
        for i in r.indices { r[i].x = max(r[i].x, e1 + r[i].w); e1 = r[i].x + r[i].w }
        var z = G.w + 6; for i in r.indices.reversed() { r[i].x = min(r[i].x, z - r[i].w); z = r[i].x - r[i].w }
        // no room on the right: the price now and what is left of it give way
        if let f = r.first, f.x - f.w < now.x + now.w { now.x = f.x - f.w - now.w; var e = now.x - now.w; for i in l.indices { l[i].x = max(l[i].w - 6, min(l[i].x, e - l[i].w)); e = l[i].x - l[i].w } }
        return l + r + [now]
    }
    /** The line and everything that stays still while the finger moves. */
    private struct Base: View, Equatable {
        let m: Payoff, L: Payoff.Line, t: Int, plus: Double, G: Geo, T: CGFloat, B: CGFloat, H: CGFloat, labs: [Lab], hide: Bool
        nonisolated static func == (a: Self, b: Self) -> Bool { a.m.n == b.m.n && a.t == b.t && a.plus == b.plus && a.G.lo == b.G.lo && a.G.hi == b.G.hi && a.G.w == b.G.w && a.hide == b.hide }
        var body: some View {
            Canvas { c0, _ in
                var g = c0; g.translateBy(x: 20, y: 20)   // the drawing may reach a little past its frame
                let z = G.Y(0), mv = m.n.iv / 100 * (Double(t) / 365).squareRoot(), l = max(0, G.X(m.n.px * (1 - mv))), r = min(G.w, G.X(m.n.px * (1 + mv)))
                if t > 0 {
                    g.fill(Path(CGRect(x: l, y: T, width: max(0, r - l), height: B - T)), with: .linearGradient(Gradient(stops: [.init(color: .white.opacity(0), location: 0), .init(color: .white.opacity(0.06), location: 0.25), .init(color: .white.opacity(0.06), location: 0.75), .init(color: .white.opacity(0), location: 1)]), startPoint: CGPoint(x: 0, y: T), endPoint: CGPoint(x: 0, y: B)))
                    if r - l > 170 { let low = G.Y(m.at(max(L.lo, m.n.px * (1 - mv)), t).0 + plus) > (T + B) / 2; g.draw(Text("Expected move ±\(Fmt.fix(mv * 100, 0))%").font(Size.tag.font()).foregroundStyle(C.mute), at: CGPoint(x: l + 12, y: low ? T + 16 : B - 16), anchor: .leading) }
                }
                // cut the line where it crosses zero, so each side has its own colour
                var S: [(Bool, [CGPoint])] = []; for (i, p) in L.pts.enumerated() { let s = p.1 >= 0, q = CGPoint(x: G.X(p.0), y: G.Y(p.1)); if S.isEmpty { S.append((s, [q])); continue }; if s != S[S.count - 1].0 { let o = L.pts[i - 1], c = CGPoint(x: G.X(o.0 + (p.0 - o.0) * o.1 / (o.1 - p.1)), y: z); S[S.count - 1].1.append(c); S.append((s, [c])) }; S[S.count - 1].1.append(q) }
                for s in S { var a = Path(); a.addLines(s.1); a.addLine(to: CGPoint(x: s.1.last!.x, y: z)); a.addLine(to: CGPoint(x: s.1[0].x, y: z)); a.closeSubpath(); g.fill(a, with: .linearGradient(Gradient(colors: [.white.opacity(0.2), .white.opacity(0.03)]), startPoint: CGPoint(x: 0, y: s.0 ? T : B), endPoint: CGPoint(x: 0, y: z))) }
                g.fill(Path(CGRect(x: 0, y: z - 0.5, width: G.w, height: 1)), with: .color(.white.opacity(0.22)))
                for s in S { var a = Path(); a.addLines(s.1); g.stroke(a, with: .color(s.0 ? C.green : C.red), style: StrokeStyle(lineWidth: 2.25, lineCap: .round, lineJoin: .round)) }
                for o in m.L where o.e >= t && o.K > L.lo && o.K < L.hi { let c = Path(ellipseIn: CGRect(x: G.X(o.K) - 3.5, y: G.Y(m.at(o.K, t).0 + plus) - 3.5, width: 7, height: 7)); g.fill(c, with: .color(C.card)); g.stroke(c, with: .color(C.ink), lineWidth: 1.5) }
                for c in labs { let now = c.q == 0; g.draw(Text(c.t).font(Size.tag.font()).foregroundStyle(C.mute), at: CGPoint(x: c.x, y: B + 19)); g.draw(Text(c.v).font(Size.tag.font(now ? .s : .m)).foregroundStyle(now ? C.ink : Color(0xC7C9CE)), at: CGPoint(x: c.x, y: B + 35.5)) }
            }.frame(width: G.w + 40, height: H + 40).padding(-20).allowsHitTesting(false)
        }
    }
    @ViewBuilder private func point(_ G: Geo, _ x: Double, _ v: Double, _ dl: Double) -> some View {
        let X = G.X(x), Y = G.Y(v), on = h.x != nil, up = dl >= 0, now = abs(x / m.n.px - 1) < 0.0004, d = (x / m.n.px - 1) * 100
        let side: (Bool, Bool) = { var left = X > G.w * 0.72, below = up != left; if below, Y > B - 44, left ? X + 110 < G.w : X > 110 { left.toggle(); below = false }; return (left, below) }()
        if on {
            Rectangle().fill(Color(0xF1F2F4)).frame(width: 1.5, height: B - T).position(x: X, y: (T + B) / 2)
            Text(Payoff.px(x) + (now ? "" : "  ·  \(d < 0 ? "↓" : "↑")\(Fmt.fix(abs(d), 1))%") + "  ·  Δ \(dl < -0.5 ? "short" : "long") \(Fmt.com(abs(dl)))").font(Size.note.font(.m)).foregroundStyle(C.ink).fixedSize().modifier(Keep1(x: X, w: G.w)).frame(width: G.w, alignment: .leading).offset(y: T - 30)
        }
        Circle().fill(.white.opacity(0.12)).frame(width: 26, height: 26).position(x: X, y: Y)
        Circle().fill(.white).frame(width: 12, height: 12).overlay(Circle().stroke(C.card, lineWidth: 2.5)).position(x: X, y: Y)
        if on, pop == nil { Text(Fmt.usd(v, plus: true)).font(Size.part.font()).foregroundStyle(C.ink).fixedSize().frame(width: 120, alignment: side.0 ? .trailing : .leading).position(x: X + (side.0 ? -78 : 78), y: max(T + 11, min(B - 13, Y + (side.1 ? 27 : -27)))) }
    }
    /** Centred over the finger, and inside the edges. */
    private struct Keep1: ViewModifier { let x: CGFloat, w: CGFloat; @State private var me: CGFloat = 180; func body(content: Content) -> some View { content.onGeometryChange(for: CGFloat.self) { $0.size.width } action: { me = $0 }.offset(x: max(0, min(w - me, x - me / 2))) } }
    private func note(_ p: Mark, _ G: Geo) -> some View {
        let u = m.used(p.K, p.c, p.sold), K = min(L.hi, max(L.lo, p.K)), Y = G.Y(m.at(K, t).0 + plus)
        return VStack(alignment: .leading, spacing: 0) { HStack(spacing: 7) { if u.2 { Circle().fill(C.red).frame(width: 7, height: 7) }; Text(u.0).f(.note, nil, .m) }; Text(u.1).f(.note, C.ink2) }.padding(.horizontal, 14).padding(.vertical, 10).background(Color(0x303136), in: RoundedRectangle(cornerRadius: 14)).shadow(color: .black.opacity(0.35), radius: 12, y: 8).fixedSize().modifier(Keep1(x: G.X(K), w: G.w)).frame(width: G.w, alignment: .leading).offset(y: Y - 76 >= -18 ? Y - 76 : Y + 20).allowsHitTesting(false).transition(.opacity).id("\(p.K)\(p.c)\(p.sold)")
    }
}
