// What if on the phone: with or without the hedge, one thing that moves, how much, over how long. The answer is worked out here (Calc).
import SwiftUI

struct WhatIf: View {
    let p: ForecastModel, a: Acct, hide: Bool
    @State private var pick = Debug.drv
    @State private var hgOn = true
    @State private var tf = "d"
    @State private var am: [String: Double] = [:]
    private var D: Driver { p.drivers.first { $0.id == pick } ?? p.drivers[0] }
    private func set(_ v: Double) { am[D.id] = max(-D.mx, min(D.mx, (v * 100).rounded() / 100)) }
    var body: some View {
        if let h = p.hedge, !p.drivers.isEmpty {
            let D = D, amt = am[D.id] ?? D.at, span = Calc.spans.first { $0.k == tf } ?? Calc.spans[0], can = h.state != .none, hg = can && hgOn, R = Calc.whatIf(p, D, amt, span.n), S = FcSaid(p, D, amt, span, R, hg: hg, a: a)
            VStack(alignment: .leading, spacing: 16) {
                VStack(alignment: .leading, spacing: 10) { Text("What if").f(22, .s, 28, tr: -0.01).accessibilityAddTraits(.isHeader); Text(can ? "Choose with or without the hedge, pick what moves, slide how much." : "Pick what moves, slide how much.").f(14, .r, 20, C.mute).fixedSize(horizontal: false, vertical: true) }
                picks(h, D, can, hg)
                VStack(alignment: .leading, spacing: 10) {
                    VStack(alignment: .leading, spacing: 2) { Text(S.said + (amt != 0 ? " \(S.verb)" : "")).f(12, .r, 16, C.mute).lineLimit(1).fit(0.8); Text(Fc.amt(D, amt)).f(32, .s, 38, tr: -0.03).lineLimit(1) }
                    VStack(spacing: 4) {
                        HStack(spacing: 16) { pm(Fc.less, "Less") { set(amt - D.step) }; Slider1(v: Binding(get: { whole((amt / D.step).rounded()) }, set: { set(Double($0) * D.step) }), r: -whole(D.mx / D.step)...Int(D.mx / D.step), label: "How much it moves", say: Fc.amt(D, amt), round: true); pm(Fc.plus, "More") { set(amt + D.step) } }
                        GeometryReader { g in ForEach(Array((D.pts ? [-1, -0.5, 0, 0.5, 1] : [-20, -10, 0, 10, 20.0]).enumerated()), id: \.offset) { i, v in Text(v != 0 ? Fc.amt(D, v) : "0").f(12, .r, 14, C.mute).fixedSize().position(x: 12 + (g.size.width - 24) * CGFloat(i) / 4, y: 7) } }.frame(height: 14).padding(.horizontal, D.pts ? 52 : 48).accessibilityHidden(true)
                    }
                }.padding(.horizontal, 18).padding(.vertical, 16).frame(maxWidth: .infinity, alignment: .leading).background(C.card, in: RoundedRectangle(cornerRadius: 22)).overlay(RoundedRectangle(cornerRadius: 22).strokeBorder(.white.opacity(0.05)))
                ScrollView(.horizontal) { HStack(spacing: 8) { ForEach(Calc.spans, id: \.k) { s in
                    let on = s.k == tf
                    Button { withAnimation(Move.go(Fc.grow)) { tf = s.k } } label: { VStack(alignment: .leading, spacing: 2) { Text(s.l).f(15, .s, 20); Text(Calc.how(amt, D, s.n)).f(12, .r, 16, C.mute) }.lineLimit(1).fit(0.9).padding(.leading, 16).padding(.trailing, 8).padding(.vertical, 12).frame(width: 104, alignment: .leading).modifier(Card1(on: on, r: 18)) }.buttonStyle(Press()).accessibilityAddTraits(on ? .isSelected : [])
                } }.padding(.horizontal, 18) }.scrollIndicators(.hidden).padding(.horizontal, -18).accessibilityElement(children: .contain).accessibilityLabel("Over how long")
                answer(h, D, amt, span, can, hg, R, S)
                Text("\(Text(S.link.isEmpty ? "" : S.link + " ").fontWeight(.semibold))\(Fmt.words(S.note))").f(14, .r, 20, S.weak ? C.ink2 : C.mute).fixedSize(horizontal: false, vertical: true)
            }.accessibilityElement(children: .contain).accessibilityLabel("What if")
        }
    }
    private func pm(_ d: String, _ l: String, _ go: @escaping () -> Void) -> some View { Button { withAnimation(Move.go(Fc.grow)) { go() } } label: { LineIcon(d: d, size: 14, w: 2.4, color: C.ink).frame(width: 32, height: 32).background(.white.opacity(0.1), in: Circle()).contentShape(Circle().inset(by: -8)) }.buttonStyle(Press()).accessibilityLabel(l) }

    // ---- what moves ----
    private func picks(_ h: Hedge, _ D: Driver, _ can: Bool, _ hg: Bool) -> some View {
        ScrollView(.horizontal) {
            HStack(alignment: .top, spacing: 20) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Hedge").f(12, .r, 16, C.mute)
                    VStack(alignment: .leading, spacing: 0) {
                        LineIcon(d: Fc.shield, size: 18, w: 2, color: hg ? C.green : C.mute).frame(width: 30, height: 30).background(.white.opacity(0.08), in: Circle())
                        Text(hg ? "With the hedge" : can ? "Without the hedge" : "No hedge").f(15, .s, 19, tr: -0.01).padding(.top, 9)
                        Text(!can ? "The system asks for none in this account." : h.state == .run && !h.drift ? "Your \(Fmt.com(h.has)) delta of QQQ is enough today. Shares and calls are up to you." : "\(Fmt.com(h.asked)) delta of QQQ, worked out by the system. \(h.short != 0 ? "You have \(Fmt.com(h.has)): shares" : "Shares") and calls are up to you.").f(12, .r, 14, C.mute).fixedSize(horizontal: false, vertical: true).padding(.top, 9)
                        Spacer(minLength: 10)
                        HStack(spacing: 0) { ForEach([true, false], id: \.self) { x in Button { withAnimation(Move.go(Fc.grow)) { hgOn = x } } label: { Text(x ? "With" : "Without").f(12, .s, 16, hg == x ? C.card : C.ink).frame(maxWidth: .infinity, minHeight: 28).background(hg == x ? C.ink : .clear, in: Capsule()).contentShape(Rectangle().inset(by: -8)) }.buttonStyle(Press()).disabled(x && !can).opacity(x && !can ? 0.4 : 1).accessibilityAddTraits(hg == x ? .isSelected : []) } }.padding(3).background(.white.opacity(0.1), in: Capsule())
                    }.padding(EdgeInsets(top: 14, leading: 12, bottom: 12, trailing: 12)).frame(width: 204, alignment: .leading).frame(minHeight: 176, maxHeight: .infinity).modifier(Card1(on: false, r: 20, lit: hg))
                }
                ForEach([("Your bets", [Driver.Kind.bet, .all], 204.0), ("The market", [.index], 132), ("Factors", [.factor], 132)], id: \.0) { g in
                    VStack(alignment: .leading, spacing: 8) { Text(g.0).f(12, .r, 16, C.mute); HStack(spacing: 6) { ForEach(p.drivers.filter { g.1.contains($0.k) }) { d in one(d, d.id == D.id, g.2) } } }
                }
            }.fixedSize(horizontal: false, vertical: true).padding(.horizontal, 18).padding(.vertical, 2)
        }.scrollIndicators(.hidden).padding(.horizontal, -18)
    }
    private func one(_ d: Driver, _ on: Bool, _ w: CGFloat) -> some View {
        let ic = named[d.id], l = Fc.label(p, d)
        return Button { withAnimation(Move.go(Fc.grow)) { pick = d.id } } label: {
            VStack(alignment: .leading, spacing: 0) {
                if let ic { LineIcon(d: ic.2, size: 18, w: 2, color: C.ink2).frame(width: 30, height: 30).background(.white.opacity(0.08), in: Circle()).padding(.bottom, 9) }
                Text(l).f(15, .s, 19, tr: -0.01).fixedSize(horizontal: false, vertical: true)
                if ic == nil { Text(d.k == .all ? Fmt.usd(p.worth) : "\(Fc.part(d.w ?? 0))% of the book").f(12, .s, 14, C.mute).padding(.top, 2) }
                Spacer(minLength: 10)
                Text(ic?.1 ?? (d.k == .all ? "All \(p.n) companies move together" : Fc.some(p, d, 3))).f(12, .r, 14, C.mute).fixedSize(horizontal: false, vertical: true)
            }.multilineTextAlignment(.leading).padding(EdgeInsets(top: 14, leading: 12, bottom: 13, trailing: 12)).frame(width: w, alignment: .leading).frame(minHeight: 176, maxHeight: .infinity).modifier(Card1(on: on, r: 20))
        }.buttonStyle(Press()).accessibilityLabel(l + (d.k == .bet ? ": \(d.tk.map { Fc.name(p, $0) }.joined(separator: ", "))" : "")).accessibilityAddTraits(on ? .isSelected : [])
    }

    // ---- the answer ----
    private func answer(_ h: Hedge, _ D: Driver, _ amt: Double, _ span: Calc.Span, _ can: Bool, _ hg: Bool, _ R: Calc.Result, _ S: FcSaid) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 28) {
                VStack(alignment: .leading, spacing: 10) { Text(S.state).f(13, .s, 18, S.hot ? C.ink : C.mute); Text(Fmt.words(S.head)).f(28, .s, 32, tr: -0.02).fixedSize(horizontal: false, vertical: true); Text(S.about).f(13, .r, 18, C.mute).fixedSize(horizontal: false, vertical: true) }
                VStack(alignment: .leading, spacing: 4) {
                    Text(hg ? (h.state == .start ? "With the hedge" : "With the hedge on") : can ? "Without the hedge" : "Your book").f(13, .r, 18, C.mute)
                    Text(Fmt.usd(hg ? R.net : R.book, plus: true)).f(60, .s, 62, tr: -0.04).lineLimit(1).fit(0.6)
                    Text(S.mine).f(13, .r, 18, C.mute)
                    VStack(spacing: 3) { ForEach(S.rows, id: \.0) { r in HStack { Text(r.0).f(14, .r, 20, C.mute); Spacer(minLength: 10); Text(r.1).f(14, .s, 20) }.lineLimit(1).fit(0.75) } }.padding(.top, 12)
                }
            }.padding(EdgeInsets(top: 28, leading: 28, bottom: 26, trailing: 28)).frame(maxWidth: .infinity, alignment: .leading).background(C.low).accessibilityElement(children: .combine)
            columns(D, amt, hg, R)
        }.background(C.card).clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous)).overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).strokeBorder(.white.opacity(0.05)))
    }
    private func columns(_ D: Driver, _ amt: Double, _ hg: Bool, _ R: Calc.Result) -> some View {
        let c = Bars.of(p, D, amt, R, hg: hg), Z = c.Z, book = c.book, ix = c.ix
        return ScrollView(.horizontal) {
            HStack(alignment: .top, spacing: 0) {
                ForEach([("Whole book", book), ("The indexes, in percent", ix)], id: \.0) { g in
                    VStack(alignment: .leading, spacing: 16) { Text(g.0).f(12, .r, 16, C.mute); HStack(alignment: .top, spacing: 0) { ForEach(g.1, id: \.l) { b in Column(b: b, zt: ((1 - Z) * Bars.H).rounded(), zb: (Z * Bars.H).rounded()) } } }
                        .padding(EdgeInsets(top: 0, leading: 18, bottom: 0, trailing: 4)).containerRelativeFrame(.horizontal) { w, _ in w * 0.96 }.overlay(alignment: .leading) { if g.0 != "Whole book" { Rectangle().fill(.white.opacity(0.1)).frame(width: 1) } }
                }
            }.scrollTargetLayout().padding(.vertical, 20)
        }.scrollIndicators(.hidden).scrollTargetBehavior(.viewAligned)
    }
}
/** A card that can be picked: a bright outline and a lighter ground when it is. Its size never changes. */
struct Card1: ViewModifier {
    let on: Bool, r: CGFloat; var lit = false
    func body(content: Content) -> some View { content.background(on || lit ? C.low : C.card, in: RoundedRectangle(cornerRadius: r)).overlay(RoundedRectangle(cornerRadius: r).strokeBorder(on ? C.ink : .white.opacity(0.05), lineWidth: on ? 2 : 1)).contentShape(RoundedRectangle(cornerRadius: r)) }
}
private struct Column: View {
    let b: Bars.B, zt: CGFloat, zb: CGFloat
    private var w: CGFloat { b.big ? 58 : 40 }
    var body: some View {
        VStack(spacing: 0) {
            VStack(spacing: 0) { half(b.up, true); half(b.dn, false) }.background { Capsule().fill(.white.opacity(0.045)).frame(width: w) }
            Text(b.l).f(13, .s, 18).lineLimit(1).fit(0.8).padding(.top, 12)
            Text(b.s).f(12, .r, 14, C.mute).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
        }.frame(maxWidth: .infinity).accessibilityElement(children: .ignore).accessibilityLabel(b.l).accessibilityValue([b.up.v, b.dn.v, b.up.s, b.dn.s, b.s].filter { !$0.isEmpty }.joined(separator: ", "))
    }
    private func half(_ x: Bars.Side, _ up: Bool) -> some View {
        let sh = UnevenRoundedRectangle(topLeadingRadius: up ? w / 2 : 0, bottomLeadingRadius: up ? 0 : w / 2, bottomTrailingRadius: up ? 0 : w / 2, topTrailingRadius: up ? w / 2 : 0)
        return VStack(spacing: 8) {
            if up { Spacer(minLength: 0); words(x, up) }
            ZStack(alignment: up ? .bottom : .top) { if x.ghost { Stripes().clipShape(sh) } else { paint(up, sh) }; if x.inn > 0 { paint(up, sh).frame(height: x.h * x.inn) } }.frame(width: w, height: x.h)
            if !up { words(x, up); Spacer(minLength: 0) }
        }.frame(maxWidth: .infinity).frame(height: up ? zt : zb).overlay(alignment: .bottom) { if up { Rectangle().fill(.white.opacity(0.3)).frame(height: 1) } }
    }
    private func paint(_ up: Bool, _ s: UnevenRoundedRectangle) -> some View { let c = up ? C.green : C.red, a = b.lit ? 1 : 0.5; return s.fill(LinearGradient(colors: [c.opacity(a), c.opacity((b.big ? 0.7 : 0.35) * a)], startPoint: up ? .top : .bottom, endPoint: up ? .bottom : .top)).background(b.big ? C.low : .clear, in: s) }
    @ViewBuilder private func words(_ x: Bars.Side, _ up: Bool) -> some View {
        let V = Text(x.v).f(b.big ? 26 : 16, .s, b.big ? 26 : 16, tr: -0.02, b.tone < 0 ? C.red : b.tone > 0 ? C.green : C.ink).fixedSize(), N = Text(x.s).f(12, .r, 14, C.mute).fixedSize()
        VStack(spacing: 3) { if up { if !x.s.isEmpty { N }; if !x.v.isEmpty { V } } else { if !x.v.isEmpty { V }; if !x.s.isEmpty { N } } }
    }
}
/** The stripes that stand for "without the hedge". */
private struct Stripes: View { var body: some View { Canvas { g, s in g.fill(Path(CGRect(origin: .zero, size: s)), with: .color(.white.opacity(0.06))); var p = Path(), x = -s.height; while x < s.width { p.move(to: CGPoint(x: x, y: s.height)); p.addLine(to: CGPoint(x: x + s.height, y: 0)); x += 7 * 1.414 }; g.stroke(p, with: .color(.white.opacity(0.4)), lineWidth: 1.5) } } }
