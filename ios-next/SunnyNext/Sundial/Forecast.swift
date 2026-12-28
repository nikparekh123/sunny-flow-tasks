// Forecast on the phone: the hedge with its check, the most he can lose, and What if. Nothing here places an order.
import SwiftUI

struct ForecastTab: View {
    let on: Bool, a: Acct, y: (CGFloat) -> Void
    @State private var app = AppState.shared
    var body: some View {
        let d = Pages.shared.slot(a, "forecast", ForecastModel.self).m
        TabScroll(side: 18, y: y) {
            VStack(alignment: .leading, spacing: 2) { Text("Forecast").f(28, .b, 34, tr: -0.01).accessibilityAddTraits(.isHeader); Text("What the book does if the market moves").f(14, .r, 20, C.mute) }.padding(.bottom, 20)
            if let d, d.hedge != nil {
                VStack(alignment: .leading, spacing: 20) { HedgeCard(p: d, on: on, hide: app.hide, m: app.moment); MostCard(p: d, hide: app.hide) }
                WhatIf(p: d, a: a, hide: app.hide).padding(.top, 44)
            } else { VStack(spacing: 20) { RoundedRectangle(cornerRadius: 28).fill(C.card).frame(height: 480); RoundedRectangle(cornerRadius: 20).fill(C.card).frame(height: 150) } }
        }
    }
}
struct HedgeCard: View {
    let p: ForecastModel, on: Bool, hide: Bool, m: Moment
    @State private var ck = Checker.shared
    var body: some View {
        if let h = p.hedge {
            let w = HedgeWords(p, h), none = h.state == .none, on = h.state == .run || h.state == .close, hot = on ? (h.state == .run && !h.drift ? C.green : C.yellow) : none ? C.mute : C.yellow
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(w.st).f(13, .s, 18, none ? C.mute : C.ink)
                    Text(w.t).f(24, .s, 32, tr: -0.02).lineLimit(1).fit(0.8).padding(.top, 8)
                    Text(w.s).f(13, .r, 18, C.mute).fixedSize(horizontal: false, vertical: true).padding(.top, 8)
                    if let c = p.check { foot(c).padding(.top, 10) }
                }.padding(EdgeInsets(top: 24, leading: 26, bottom: 18, trailing: 26)).frame(maxWidth: .infinity, alignment: .leading)
                VStack(alignment: .leading, spacing: 6) {
                    HStack(alignment: .firstTextBaseline) { Text("QQQ, day by day").f(12, .r, 16, C.mute); Spacer(minLength: 8); Text(w.cnt).f(12, .s, 16) }.lineLimit(1).fit(0.75)
                    DayBars(h: h, hot: hot, none: none, day: p.day, wknd: m == .weekend).equatable().frame(height: 112)
                    if on, !h.days.isEmpty { result(h) }
                }.padding(EdgeInsets(top: 22, leading: 28, bottom: 20, trailing: 28)).frame(maxWidth: .infinity, alignment: .leading).background(C.low)
            }
            .background(C.card).overlay { if let c = p.check, let n = ck.c, n.id == c.id { CheckInside(c: c, k: ck.k) } }
            .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous)).overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).strokeBorder(.white.opacity(0.05)))
            .onChange(of: p.check, initial: true) { _, n in ck.give(n) }.onChange(of: self.on, initial: true) { was, n in if n { ck.look(true) } else if was != n { ck.look(false) } }
            .accessibilityElement(children: .contain).accessibilityLabel("The hedge")
        }
    }
    /** The quiet line on the card. A press shows the last answer again. */
    private func foot(_ c: Check) -> some View {
        let k = ck.k, left = c.change && k >= c.rest
        return Button { ck.again() } label: { HStack(spacing: 9) { CheckDial(size: 14, k: k, run: k > 0 && k < c.answer, wait: k <= 0 || k >= c.rest, color: left ? C.yellow : C.ink); Text(left ? "Found: \(Check.low(c.t)) ›" : "Last checked \(c.short), nothing to change").f(13, .r, 18, left ? C.ink : C.mute) }.frame(minHeight: 36, alignment: .leading).contentShape(Rectangle()) }.buttonStyle(Press()).accessibilityHint("Shows the last check")
    }
    private func result(_ h: Hedge) -> some View {
        let book = h.sum?.b ?? h.days.reduce(0) { $0 + $1.b }, hedge = h.sum?.h ?? h.days.reduce(0) { $0 + $1.h }, net = book + hedge, big = (h.days.map { abs($0.b + $0.h) }.max() ?? 0) / 1000, px = big > 0 ? min(4, 16 / big) : 4, day = Dictionary(h.days.map { ($0.d, $0.b + $0.h) }, uniquingKeysWith: { a, _ in a }), n = CGFloat(max(1, h.bars.count))
        return VStack(alignment: .leading, spacing: 4) {
            Hair().padding(.bottom, 8)
            HStack(alignment: .top, spacing: 12) {
                Text("Your result per day, book and hedge together").f(12, .r, 16, C.mute).frame(width: 128, alignment: .leading)
                Text("\(h.state == .close ? "Over the 20 trading days" : "Since \(h.since.map { Days.md($0) } ?? "")"): book \(Fmt.usd(book, plus: true)), hedge \(Fmt.usd(hedge, plus: true)), net \(Text(Fmt.usd(net, plus: true)).font(Type.font(14, .s)).foregroundStyle(net < 0 ? C.loss : C.gain))").f(12, .r, 16, C.mute).frame(maxWidth: .infinity, alignment: .leading)
            }.fixedSize(horizontal: false, vertical: true)
            Canvas { g, s in
                g.fill(Path(CGRect(x: 0, y: 17, width: s.width, height: 1)), with: .color(.white.opacity(0.28)))
                for (i, b) in h.bars.enumerated() { guard let d = b.d, let v = day[d] else { continue }; let z = max(2, (abs(v) / 1000 * px).rounded()), x = (CGFloat(i) + 0.5) / n * s.width; g.fill(Path(roundedRect: CGRect(x: x - 3, y: v >= 0 ? 17 - z : 17, width: 6, height: z), cornerRadius: 3), with: .color(v < 0 ? C.loss : C.gain)) }
            }.frame(height: 34).accessibilityLabel("Each day since the hedge went on: " + h.days.map { "\(Days.md($0.d)) \(Fmt.usd($0.b + $0.h, plus: true))" }.joined(separator: ", "))
        }.padding(.top, 6)
    }
}
/** QQQ's moves day by day with the 3% line, the trading days of the hedge under it, and the dates. */
private struct DayBars: View, Equatable {
    let h: Hedge, hot: Color, none: Bool, day: String, wknd: Bool
    var body: some View {
        Canvas { g, s in
            let W = s.width, n = max(1, h.bars.count), u = W / CGFloat(n), x = { (i: Int) in (CGFloat(i) + 0.5) * u }
            func text(_ t: String, _ px: CGFloat, _ y: CGFloat, _ w: Type.W, _ c: Color, _ a: CGFloat, plate: Bool = false) { let wd = Type.width(t, 12, w), l = min(max(px + a * wd, -6), W + 6 - wd); if plate { g.fill(Path(CGRect(x: l - 3, y: y, width: wd + 6, height: 16)), with: .color(C.low)) }; g.draw(Text(t).font(Type.font(12, w)).foregroundStyle(c), at: CGPoint(x: l, y: y), anchor: .topLeading) }
            g.fill(Path(CGRect(x: 0, y: 30, width: W, height: 1)), with: .color(.white.opacity(0.28)))
            var dash = Path(); dash.move(to: CGPoint(x: 0, y: 72.5)); dash.addLine(to: CGPoint(x: W, y: 72.5)); g.stroke(dash, with: .color(.white.opacity(0.34)), style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
            text("−3%", h.now < n - 4 ? W : 0, 56, .r, C.mute, h.now < n - 4 ? -1 : 0)
            g.fill(Path(CGRect(x: x(h.now), y: 0, width: 1, height: 84)), with: .color(.white.opacity(0.34)))
            for (i, b) in h.bars.enumerated() { let q = i <= h.now ? b.q : nil, z = q.map { max(2, min($0 >= 0 ? 30 : 54, (abs($0) * 14).rounded())) } ?? 0; if let q { g.fill(Path(roundedRect: CGRect(x: x(i) - 3, y: q >= 0 ? 30 - z : 30, width: 6, height: z), cornerRadius: 3), with: .color(i == h.tr ? C.red : Color(0x7C7F86))) } }
            if h.tr >= 0, let f = h.fell { text("\(Days.md(f.d)) \(Cards.sg(f.q, 1))", x(h.tr) + 9, 50, .s, C.ink, 0, plate: true) }
            // the days of the hedge
            let y: CGFloat = 92
            func strip(_ a: Int, _ b: Int, _ c: GraphicsContext.Shading, _ l: Bool, _ r: Bool) { guard b >= a else { return }; let R = CGRect(x: CGFloat(a) * u, y: y, width: CGFloat(b - a + 1) * u, height: 6); g.fill(Path(roundedRect: R, cornerRadii: .init(topLeading: l ? 3 : 0, bottomLeading: l ? 3 : 0, bottomTrailing: r ? 3 : 0, topTrailing: r ? 3 : 0)), with: c) }
            if h.stay { let on0 = max(0, h.bars.firstIndex { $0.d != nil && h.since != nil && $0.d! >= h.since! } ?? 0); strip(on0, n - 1, .color(hot), true, true) }
            else if h.tr >= 0 {
                let faint = GraphicsContext.Shading.color(.white.opacity(0.12)), a = h.tr + 1, last = min(n - 1, h.tr + 20), cut = min(last, h.tr + h.gone)
                strip(a, cut, none || h.state == .run ? faint : h.state == .close ? .color(hot) : .color(hot.opacity(0.4)), true, cut == h.tr + 20); strip(cut + 1, last, !none && h.state == .run ? .color(hot) : faint, h.gone == 0, last == h.tr + 20)
            }
            let td = h.bars.indices.contains(h.now) ? h.bars[h.now].d : nil, close = h.endI - h.now < 6 && h.endI > h.now, ends = !none && h.end != nil && h.endI > h.now
            if h.tr >= 0, let f = h.fell, h.now - h.tr > 4 { text(Days.md(f.d), x(h.tr), 98 + 4, .s, C.ink, -0.5) }
            if let td { text(td == day && !wknd ? "today, \(Days.md(td))" : Days.md(td), x(h.now), 102, .s, C.ink, close && ends ? -0.92 : h.now > n - 4 ? -0.85 : -0.5) }
            if ends { text("ends \(Days.md(h.end!))", x(h.endI), 102, .r, C.mute, close ? -0.08 : h.endI > n - 4 ? -0.62 : -0.5) }
        }.padding(.bottom, -8).accessibilityLabel("QQQ’s moves day by day" + (h.fell.map { ", with the fall of \(Cards.sg($0.q, 1)) on \(Days.md($0.d))" } ?? ""))
    }
}
/** The run, laid over the hedge card: each line fills as it is read, then one of the answers lights up. */
private struct CheckInside: View {
    let c: Check, k: Int
    var body: some View {
        let live = k > 0 && k < c.rest, on = live ? k : 99, run = k > 0 && k < c.answer, ans = k == c.answer, mu = run ? Color(0xC6C8CD) : C.mute
        let why = ans ? Fmt.words(c.r) : run && k > 1 ? Check.cap(c.w) + "." : "", N = ["Close", "Keep", "Add"] + (c.a == 3 ? ["Take some off"] : [])
        let moves = c.funds.prefix(3).map { "\($0.t) \($0.c.map { Fmt.fix($0, 2) } ?? "")" }.joined(separator: " · "), pick = c.sizes.indices.contains(c.pick) ? "\(Check.cap(c.sizes[c.pick].l)), \(Fmt.fix(c.sizes[c.pick].c, 0))%" : ""
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 12) { CheckDial(size: 20, k: k, run: run, wait: !live, color: run ? C.ink : c.change ? C.yellow : C.ink); Text(run ? "Hedge check" : c.change ? "Found a change" : "Ran \(c.when)").f(13, .r, 18, mu) }
                Text(ans && c.change ? c.t : Check.cap(c.say(max(1, min(k, c.answer))))).f(21, .s, 32, tr: -0.02).lineLimit(2).fit(0.8).padding(.top, 14).id(k).transition(.opacity)
                Text(k == 1 ? c.names : why).f(13, .r, 18, mu).fixedSize(horizontal: false, vertical: true).padding(.top, 8)
                Spacer(minLength: 14)
                HStack(spacing: 22) { ForEach(Array(N.enumerated()), id: \.offset) { i, l in let lit = ans && c.a == i; HStack(spacing: 8) { RoundedRectangle(cornerRadius: 1).fill(lit ? (c.a == 1 ? C.ink : C.yellow) : .white.opacity(0.1)).frame(width: 5, height: 5); Text(l).f(13, .r, 18, lit ? C.ink : mu) } } }
            }.padding(EdgeInsets(top: 24, leading: 26, bottom: 20, trailing: 26)).frame(maxWidth: .infinity, alignment: .leading)
            VStack(spacing: 0) {
                ForEach([("Your hedge", Fmt.words(String(c.hedge.prefix { $0 != ":" })), 2), ("Your total book", Fmt.words(c.book), 3), ("Your delta", c.delta, 4), ("Your biggest bet", c.bets.range(of: "%").map { String(c.bets[..<$0.upperBound]) } ?? c.bets, 5), ("Moves with it", moves, c.matched), ("Covers a 10% drop", pick, c.answer)], id: \.0) { r in
                    HStack(alignment: .top, spacing: 12) { Text(r.0).f(13, .r, 18, mu).fixedSize(); Spacer(minLength: 0); Text(r.1).f(13, .r, 18).multilineTextAlignment(.trailing).opacity(on >= r.2 ? 1 : 0) }.padding(.vertical, 7).opacity(on >= r.2 ? 1 : 0.35)
                }
            }.padding(EdgeInsets(top: 10, leading: 26, bottom: 14, trailing: 26)).background(.white.opacity(0.035))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity).background { ZStack { C.card; Glow.line.opacity(k == 1 ? 0.5 : run ? 0.3 : 0).mask(LinearGradient(stops: [.init(color: .black, location: 0.2), .init(color: .clear, location: 0.92)], startPoint: .leading, endPoint: .trailing)) } }
        .opacity(live ? 1 : 0).allowsHitTesting(false).accessibilityHidden(!live).animation(Move.go(.easeInOut(duration: live ? 0.45 : 0.8)), value: k)
    }
}
struct MostCard: View {
    let p: ForecastModel, hide: Bool
    var body: some View {
        let keep = p.worth > 0 ? Fmt.half(p.keep / p.worth * 100) : 0, lose = 100 - keep, st = p.hedge?.state ?? .none
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 1) {
                HStack(alignment: .firstTextBaseline, spacing: 8) { Text("The most you can lose").f(13, .r, 18, C.mute); Text(Fmt.usd(-p.lose)).f(20, .s, 26, tr: -0.02); Text("from today").f(12, .r, 16, C.mute) }.lineLimit(1).fit(0.72)
                Text("Every price at zero while your puts last. " + (st == .none ? "No hedge is on." : "The \(st == .start ? "suggested hedge would be" : "hedge is") extra: \(Fmt.usd(p.q10, plus: true)) if QQQ falls 10%.")).f(12, .r, 16, C.mute).fixedSize(horizontal: false, vertical: true)
            }
            VStack(alignment: .leading, spacing: 8) {
                Flow(gap: 14, line: 4) {
                    ForEach([("Your puts keep", p.keep, Color(0x6B6E75)), ("You could lose", p.lose, C.red)], id: \.0) { r in HStack(spacing: 6) { RoundedRectangle(cornerRadius: 2).fill(r.2).frame(width: 8, height: 8); Text("\(Text(r.0).foregroundStyle(C.mute)) \(Text(Fmt.usd(r.1)).fontWeight(.semibold))").f(12, .r, 16) } }
                    Text("\(Fmt.fix(lose, 0))% of \(Fmt.usd(p.worth)), shares and options").f(12, .r, 16, C.mute)
                }
                GeometryReader { g in HStack(spacing: 2) { Color(0x6B6E75).frame(width: max(0, (g.size.width - 2) * keep / 100)); C.red } }.frame(height: 4).clipShape(Capsule()).opacity(0.75).accessibilityHidden(true)
            }
        }.padding(.horizontal, 22).padding(.vertical, 14).frame(maxWidth: .infinity, alignment: .leading).background(C.card, in: RoundedRectangle(cornerRadius: 20)).overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(.white.opacity(0.08))).accessibilityElement(children: .combine)
    }
}
