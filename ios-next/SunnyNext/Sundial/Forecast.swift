// Forecast on the phone: one sentence with words to press, the answer big, one slider and three bars. Then the most he can lose,
// then the hedge. The sums are the web's (Calc). Nothing here places an order.
import SwiftUI

struct ForecastTab: View, Equatable {
    let a: Acct, y: (CGFloat) -> Void
    nonisolated static func == (a: Self, b: Self) -> Bool { a.a == b.a }
    @State private var app = AppState.shared
    @State private var ck = Checker.shared
    var body: some View {
        let d = Pages.shared.slot(a, "forecast", ForecastModel.self).m
        TabScroll(y: y) {
            Text("Forecast").f(32, .b, 38, tr: -0.01).accessibilityAddTraits(.isHeader)
            if let d, let h = d.hedge, !d.drivers.isEmpty {
                Asked(p: d, h: h, hide: app.hide)
                Most(p: d, h: h, hide: app.hide).padding(.top, 52)
                TheHedge(p: d, h: h, hide: app.hide).padding(.top, 44)
                    .onChange(of: d.check, initial: true) { _, n in ck.give(n) }.background { Comes(t: .forecast) { was, n in if n { ck.look(true) } else if was != n { ck.look(false) } } }
            } else { VStack(alignment: .leading, spacing: 18) { RoundedRectangle(cornerRadius: 12).fill(C.card).frame(height: 70); RoundedRectangle(cornerRadius: 12).fill(C.card).frame(width: 220, height: 60); RoundedRectangle(cornerRadius: 12).fill(C.card).frame(height: 190) }.padding(.top, 18) }
        }
    }
}
/** What he asked, and the answer. */
private struct Asked: View {
    let p: ForecastModel, h: Hedge, hide: Bool
    @State private var pick = Debug.drv
    @State private var hgOn = true
    @State private var tf = "d"
    @State private var am: [String: Double] = [:]
    private var D: Driver { p.drivers.first { $0.id == pick } ?? p.drivers[0] }
    private func set(_ v: Double) { am[D.id] = max(-D.mx, min(D.mx, (v * 100).rounded() / 100)) }
    var body: some View {
        let D = D, amt = am[D.id] ?? D.at, span = Calc.spans.first { $0.k == tf } ?? Calc.spans[0], can = h.state != .none, hg = can && hgOn, R = Calc.whatIf(p, D, amt, span.n), v = hg ? R.net : R.book
        VStack(alignment: .leading, spacing: 0) {
            Sentence(p: p, D: D, amt: amt, span: span, can: can, hg: hg) { w in
                switch w { case .what: Sheets.shared.show(.part(0.76)) { PickWhat(p: p, on: D.id) { pick = $0 } }; case .time: Sheets.shared.show(.fit) { PickTime(D: D, amt: amt, on: tf) { tf = $0 } }; case .hedge: withAnimation(Move.go(Move.fold)) { hgOn.toggle() } }
            }.padding(.top, 16)
            Text(Fmt.usd(v, plus: true)).f(60, .s, 66, tr: -0.045).lineLimit(1).fit(0.6).contentTransition(.numericText(value: v)).padding(.top, 18)
            Text(under(D, amt, span, v)).f(17, .r, 24, C.ink2).fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 14) { pm(false) { set(amt - D.step) }; Slider1(v: Binding(get: { whole((amt / D.step).rounded()) }, set: { set(Double($0) * D.step) }), r: -whole(D.mx / D.step)...max(1, whole(D.mx / D.step)), label: "How much it moves", say: Fc.amt(D, amt), round: true); pm(true) { set(amt + D.step) } }.padding(.top, 20)
            if can {
                let m = max(abs(R.book), abs(R.hedge), abs(R.net), 1)
                VStack(spacing: 18) {
                    bar("Without the hedge", R.book, m, hg ? C.mute : C.pop(R.book))
                    bar(hg ? (R.hedge < 0 ? "The hedge takes" : "The hedge gives back") : (R.hedge < 0 ? "The hedge would take" : "The hedge would give back"), R.hedge, m, hg ? C.pop(R.hedge) : C.dim)
                    bar("With the hedge", R.net, m, hg ? C.pop(R.net) : C.dim)
                }.padding(.top, 22)
            }
        }
    }
    /** How much of his own money it is, how usual such a move is, and a warning when the link is too weak to lean on. */
    private func under(_ D: Driver, _ amt: Double, _ s: Calc.Span, _ v: Double) -> String {
        let how = Calc.how(amt, D, s.n), r = D.link.map { abs($0) }
        return (p.own > 0 ? "\(Fc.sp(v / p.own * 100)) of the book. " : "") + (amt == 0 ? "" : how + (how == "Normal" ? " for " : " ") + s.say.replacingOccurrences(of: "over ", with: "in ").replacingOccurrences(of: how == "Normal" ? "in " : "~", with: "") + ".") + (r.map { $0 < 0.1 ? " No link, so do not lean on it." : $0 < 0.3 ? " A weak link, so do not lean on it." : "" } ?? "")
    }
    private func pm(_ more: Bool, _ go: @escaping () -> Void) -> some View { Button { withAnimation(Move.go(Fc.grow)) { go() } } label: { LineIcon(d: more ? "M2 8h12M8 2v12" : "M2 8h12", size: 16, w: 2, color: C.ink, box: 16).frame(width: 44, height: 44).background(C.raised, in: Circle()) }.buttonStyle(Press()).accessibilityLabel(more ? "One more" : "One less") }
    private func bar(_ l: String, _ v: Double, _ m: Double, _ c: Color) -> some View {
        VStack(spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 12) { Text(l).f(17, .r, 24, C.ink2).contentTransition(.opacity); Spacer(minLength: 0); Text(Fmt.usd(v, plus: true)).f(18, .s, 24) }.lineLimit(1)
            GeometryReader { g in ZStack(alignment: .leading) { Capsule().fill(.white.opacity(0.08)); Capsule().fill(c).frame(width: g.size.width * max(0.015, min(1, abs(v) / m))) } }.frame(height: 8).accessibilityHidden(true)
        }.accessibilityElement(children: .combine)
    }
}
/** "If Nvidia and Broadcom fall 10% in a day with the hedge": the underlined words open a panel or turn over. */
private struct Sentence: View {
    enum W: String { case what, time, hedge }
    let p: ForecastModel, D: Driver, amt: Double, span: Calc.Span, can: Bool, hg: Bool, tap: (W) -> Void
    var body: some View {
        let many = D.k == .bet && D.many, it = D.id == "usd" || D.id == "y10" ? "the " + Fc.label(p, D).lowercased() : named[D.id].map { D.k == .factor ? $0.0.lowercased() : $0.0 } ?? (D.own ? "those on their own" : D.k == .bet ? D.n ?? Calc.and(D.tk.prefix(2).map { Fc.name(p, $0) }) : "the whole book")
        let verb = amt < 0 ? (many ? "fall" : "falls") : amt > 0 ? (many ? "rise" : "rises") : many ? "do not move" : "does not move"
        var s = AttributedString("If "); s += press(it, .what); s += AttributedString(" \(verb) ")
        if amt != 0 { var n = AttributedString(Fc.amt(D, amt, sign: false)); n.foregroundColor = C.ink; s += n; s += AttributedString(" ") }
        s += press(span.say, .time); if can { s += AttributedString(" "); s += press(hg ? "with" : "without", .hedge); s += AttributedString(" the hedge") }
        return Text(s).f(24, .m, tr: -0.015, C.mute).lineSpacing(9).tint(C.ink).fixedSize(horizontal: false, vertical: true)
            .environment(\.openURL, OpenURLAction { u in if let w = W(rawValue: u.host() ?? "") { tap(w) }; return .handled })
    }
    private func press(_ t: String, _ w: W) -> AttributedString { var a = AttributedString(t.contains(" and ") ? t : t.replacingOccurrences(of: " ", with: "\u{00A0}")); a.link = URL(string: "say://\(w.rawValue)"); a.foregroundColor = C.ink; a.underlineStyle = Text.LineStyle(pattern: .solid, color: C.dim); return a }
}
/** One line of a panel: the name, what it is, and a fact on the right. */
private struct PickRow: View {
    let l: String, s: String, r: String, on: Bool, go: () -> Void
    var body: some View {
        Button { go(); Sheets.shared.close() } label: {
            HStack(spacing: 12) { VStack(alignment: .leading, spacing: 1) { Text(l).f(18, .s, 23); if !s.isEmpty { Text(s).f(15, .r, 20, C.mute) } }.fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, alignment: .leading); if !r.isEmpty { Text(r).f(16, .r, 22, C.mute).fixedSize() } }
                .multilineTextAlignment(.leading).padding(.horizontal, 12).padding(.vertical, 8).frame(minHeight: s.isEmpty ? 54 : 62).background(on ? Color(0x2C2D31) : .clear, in: RoundedRectangle(cornerRadius: 16))
        }.buttonStyle(RowPress()).accessibilityAddTraits(on ? .isSelected : [])
    }
}
private struct PickWhat: View {
    let p: ForecastModel, on: String, go: (String) -> Void
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                part("Your bets", [.bet, .all]); part("The market", [.index]); part("What else moves it", [.factor])
            }.padding(EdgeInsets(top: 4, leading: 20, bottom: 40, trailing: 20))
        }.scrollIndicators(.hidden)
    }
    private func part(_ t: String, _ k: [Driver.Kind]) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(t).f(15, .r, 20, C.mute).padding(.top, 14).accessibilityAddTraits(.isHeader)
            VStack(spacing: 0) { ForEach(p.drivers.filter { k.contains($0.k) }) { d in PickRow(l: title(d), s: sub(d), r: right(d), on: d.id == on) { go(d.id) } } }.padding(.horizontal, -12)
        }
    }
    private func title(_ d: Driver) -> String { d.id == "usd" || d.id == "y10" ? "The " + Fc.label(p, d).lowercased() : d.k == .bet && !d.own ? d.n ?? Calc.and(d.tk.prefix(2).map { Fc.name(p, $0) }) : Fc.label(p, d) }
    private func sub(_ d: Driver) -> String {
        switch d.k {
        case .bet: if d.own || d.n != nil { return Fc.some(p, d, 2) }; let rest = d.tk.dropFirst(2).map { Fc.name(p, $0) }; return rest.isEmpty ? "" : rest.count > 2 ? "With \(rest[0]) and \(rest.count - 1) more" : "With " + Calc.and(Array(rest))
        case .all: return "All \(p.n) companies together"
        case .index: return d.id == "iwm" ? "Small companies" : named[d.id]?.1 ?? ""
        case .factor: return ""
        }
    }
    private func right(_ d: Driver) -> String { d.k == .bet ? "\(Fc.part(d.w ?? 0))% of the book" : d.link.map { let r = abs($0); return r < 0.1 ? "No link" : r < 0.3 ? "Weak link" : r < 0.6 ? "Medium link" : "Strong link" } ?? "" }
}
private struct PickTime: View {
    let D: Driver, amt: Double, on: String, go: (String) -> Void
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Over how long").f(15, .r, 20, C.mute).padding(.top, 14).accessibilityAddTraits(.isHeader)
            VStack(spacing: 0) { ForEach(Calc.spans, id: \.k) { s in PickRow(l: s.l, s: "", r: Calc.how(amt, D, s.n), on: s.k == on) { go(s.k) } } }.padding(.horizontal, -12)
        }.padding(EdgeInsets(top: 4, leading: 20, bottom: 40, trailing: 20))
    }
}
private struct Line2: View { let l: String, v: String; var c = C.ink, last = false; var body: some View { VStack(spacing: 0) { HStack(spacing: 12) { Text(l).f(17, .r, 24, C.ink2).fixedSize(horizontal: false, vertical: true); Spacer(minLength: 0); Text(v).f(18, .s, 24, c).multilineTextAlignment(.trailing) }.frame(minHeight: 52); if !last { Hair() } }.accessibilityElement(children: .combine) } }
private struct Most: View {
    let p: ForecastModel, h: Hedge, hide: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("The most you can lose").f(22, .s, 28, tr: -0.01).accessibilityAddTraits(.isHeader)
            Text(Fmt.usd(-p.lose)).f(44, .s, 50, tr: -0.035).lineLimit(1).fit(0.7).padding(.top, 8)
            Text("If every price fell to zero with your puts on.").f(17, .r, 24, C.ink2).fixedSize(horizontal: false, vertical: true).padding(.top, 2)
            GeometryReader { g in let k = p.worth > 0 ? CGFloat(min(1, max(0, p.keep / p.worth))) : 0, w = g.size.width - 3
                HStack(spacing: 3) { UnevenRoundedRectangle(topLeadingRadius: 5, bottomLeadingRadius: 5, bottomTrailingRadius: 2, topTrailingRadius: 2).fill(C.dim).frame(width: w * k); UnevenRoundedRectangle(topLeadingRadius: 2, bottomLeadingRadius: 2, bottomTrailingRadius: 5, topTrailingRadius: 5).fill(C.red) }
            }.frame(height: 10).padding(.top, 18).accessibilityElement().accessibilityLabel("Your puts keep \(Fmt.usd(p.keep)) of \(Fmt.usd(p.worth))")
            VStack(spacing: 0) { Line2(l: "Your puts keep", v: Fmt.usd(p.keep), last: h.state == .none); if h.state != .none { Line2(l: h.state == .start ? "The suggested hedge, if QQQ falls 10%" : "The hedge, if QQQ falls 10%", v: Fmt.usd(p.q10, plus: true), last: true) } }.padding(.top, 6)
        }
    }
}
private struct TheHedge: View {
    let p: ForecastModel, h: Hedge, hide: Bool
    var body: some View {
        let w = HedgeWords(p, h), on = h.state == .run || h.state == .close, hot = h.state == .run && !h.drift ? C.green : C.yellow, start = h.since.map { Days.md($0) } ?? ""
        VStack(alignment: .leading, spacing: 0) {
            Text("The hedge").f(22, .s, 28, tr: -0.01).accessibilityAddTraits(.isHeader)
            Text(line(w)).f(17, .r, 24, C.ink2).fixedSize(horizontal: false, vertical: true).padding(.top, 6)
            if h.state != .none {
                let left = h.stay ? 20 : max(0, min(20, h.left))
                HStack(spacing: 4) { ForEach(0..<20, id: \.self) { i in RoundedRectangle(cornerRadius: 3).fill(i < 20 - left ? .white.opacity(0.14) : hot).frame(height: 10) } }.padding(.top, 18).accessibilityHidden(true)
                HStack(spacing: 12) {
                    Text(h.stay ? "On until you end it" : h.state == .close ? "20 trading days done" : Fmt.many(h.left, "trading day left", "trading days left")).f(17, .r, 24); Spacer(minLength: 0)
                    Text(h.stay ? "Since \(start)" : h.end.map { "Ends \(Days.md($0))" } ?? "").f(17, .r, 24, C.mute)
                }.padding(.top, 8).accessibilityElement(children: .combine)
            }
            Hair().padding(.top, 14)
            if let c = p.check { last(c) }
            if on, !h.days.isEmpty || h.sum != nil {
                let b = h.sum?.b ?? h.days.reduce(0) { $0 + $1.b }, g = h.sum?.h ?? h.days.reduce(0) { $0 + $1.h }
                Line2(l: "The stocks since \(start)", v: Fmt.usd(b, plus: true), c: C.tone(b)); Line2(l: "The hedge since \(start)", v: Fmt.usd(g, plus: true), c: C.tone(g)); Line2(l: "Together", v: Fmt.usd(b + g, plus: true), c: C.tone(b + g))
            }
        }
    }
    private func line(_ w: HedgeWords) -> String {
        switch h.state {
        case .none: w.t + ". " + w.s
        case .start: "\(w.t). \(w.s)"
        case .close: "\(w.t). \(w.s)"
        case .run: "\(w.t). You have \(Fmt.com(h.has))." + (h.drift ? " That is \(Fmt.com(abs(Fmt.half(h.has - h.asked)))) \(h.has > h.asked ? "more" : "less") than it should be." : "")
        }
    }
    /** The last check of the hedge: what it found. When something should change, it says what and why. */
    @ViewBuilder private func last(_ c: Check) -> some View {
        let N = ["Close", "Keep", "Add", "Take some off"], word = N.indices.contains(c.a) ? N[c.a] : "Keep"
        Line2(l: "Last check, \(c.when)", v: word, c: c.change ? C.yellow : C.ink, last: c.change)
        if c.change { VStack(alignment: .leading, spacing: 2) { Text(c.t).f(17, .s, 24); Text(Fmt.words(c.r)).f(16, .r, 22, C.ink2) }.fixedSize(horizontal: false, vertical: true).padding(.bottom, 14).accessibilityElement(children: .combine); Hair() }
    }
}
