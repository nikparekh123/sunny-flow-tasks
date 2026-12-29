// A company's page on the phone: the chart stands still and fades while the page slides over it, then his position, the last
// report, the business, its health, the price, for and against, and news. A part without its numbers is left out.
import SwiftUI

struct CompanyPage: View, Equatable {
    let t: String
    nonisolated static func == (a: Self, b: Self) -> Bool { a.t == b.t }
    @State private var app = AppState.shared
    @State private var nav = Nav.shared
    @State private var chart = CompanyChart()
    @State private var sc = Scrolled()
    @State private var pos = ScrollPosition(y: Debug.y)
    @State private var kept: CompanyModel?
    @Environment(\.scenePhase) private var phase
    static let STAGE: CGFloat = 520
    var body: some View {
        let a = app.acct, slot = Pages.shared.slot(a, "company:\(t)", CompanyModel.self), d = slot.m ?? (slot.missing ? nil : kept)
        ZStack(alignment: .top) {
            CompanyChartView(b: chart).frame(height: Self.STAGE).modifier(Sinks(sc: sc)).padding(.top, TopBack.START)
            ScrollView {
                VStack(spacing: 0) {
                    Color.clear.frame(height: TopBack.START + Self.STAGE + 22).contentShape(Rectangle()).onTapGesture { chart.next() }
                        .accessibilityElement().accessibilityLabel(says(d)).accessibilityAddTraits(.isButton).accessibilityHint("Shows the next story")
                    if let d { CompanyParts(d: d, hide: app.hide).equatable() }
                    else if slot.missing { Text("We couldn’t find \(t).").f(.text, C.mute).frame(maxWidth: .infinity, alignment: .leading) }
                }.padding(.horizontal, 20).padding(.bottom, 60).containerRelativeFrame(.horizontal)
            }
            .scrollIndicators(.hidden).scrollPosition($pos)
            .task { if Debug.y > 0 { try? await Task.sleep(for: .seconds(1)); pos.scrollTo(y: Debug.y) } }
            .onScrollGeometryChange(for: CGFloat.self) { ($0.contentOffset.y + $0.contentInsets.top).rounded() } action: { _, y in sc.y = max(0, y); hold() }
            TopBack(line: sc.line); head(d)
        }
        .background(C.page).ignoresSafeArea()
        .keeps(a, "company:\(t)", CompanyModel.self)
        .onChange(of: "\(slot.at?.timeIntervalSince1970 ?? 0)\(a.rawValue)\(app.hide)", initial: true) { if let m = slot.m { kept = m; chart.feed = .init(key: "\(a)/\(m.t)/\(m.st.map(\.id).joined())", value: Fmt.price(m.price), today: m.day, you: m.you, st: m.st, hide: app.hide) } }
        .onChange(of: nav.pile.last?.route, initial: true) { hold() }.onChange(of: phase) { hold() }.onDisappear { chart.hold(true) }
    }
    private func hold() { chart.hold(sc.y > Self.STAGE * 0.8 || nav.pile.last?.route != .company(t) || phase == .background) }
    private func says(_ d: CompanyModel?) -> String { guard let d else { return t }; return ([d.n, Fmt.price(d.price), d.day.replacingOccurrences(of: "▲ ", with: "up ").replacingOccurrences(of: "▼ ", with: "down ")].joined(separator: ", ")) + ". " + d.st.map { Fmt.words($0.w) }.joined(separator: ". ") }
    private func head(_ d: CompanyModel?) -> some View {
        HStack(spacing: 0) {
            Button { nav.back() } label: { LineIcon(d: Ic.back, size: 24, w: 2.2, color: C.ink).frame(width: 44, height: 44) }.buttonStyle(Press()).accessibilityLabel("Back")
            // the bet stands beside the name when there is room for it
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: 12) { Text(d?.n ?? "").f(.part).oneLine(); if let b = d?.bet, !b.isEmpty { Text(b).f(.text, C.mute).oneLine() } }
                Text(d?.n ?? "").f(.part).oneLine()
                Text(d?.n ?? "").f(.name).wraps()
            }.padding(.leading, 4).accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
        }.frame(height: 44).padding(.top, 60).padding(.horizontal, 12)
    }
}
/** As the page moves up the chart fades, blurs, and is gone where the page is. */
private struct Sinks: ViewModifier {
    let sc: Scrolled
    func body(content: Content) -> some View {
        let H = CompanyPage.STAGE, y = sc.y, t = min(1, max(0, y / (H * 0.86))), e = t * t * (3 - 2 * t), sh = y * 0.1, edge = H + 22 - y + sh
        content.mask(alignment: .top) { if y > 1 { VStack(spacing: 0) { Color.black.frame(height: max(0, edge - 150)); LinearGradient(colors: [.black, .clear], startPoint: .top, endPoint: .bottom).frame(height: max(0, min(142, edge - 8))); Color.clear } } else { Color.black.padding(-60) } }
            .opacity(1 - e).blur(radius: (e * 10).rounded() / 2).offset(y: -sh)
    }
}

#if DEBUG
extension CompanyPage { static func parts(_ d: CompanyModel) -> some View { CompanyParts(d: d, hide: false) } }
#endif
private struct CompanyParts: View, Equatable {
    let d: CompanyModel, hide: Bool
    @Environment(\.dynamicTypeSize) private var dyn
    nonisolated static func == (a: Self, b: Self) -> Bool { a.hide == b.hide && a.d.t == b.d.t && a.d.price == b.d.price && a.d.day == b.d.day && a.d.pos.map(\.v) == b.d.pos.map(\.v) && a.d.pos.map(\.usd) == b.d.pos.map(\.usd) && a.d.rep?.atS == b.d.rep?.atS && a.d.sits.map(\.1) == b.d.sits.map(\.1) }
    var body: some View {
        VStack(alignment: .leading, spacing: 32) {
            if !d.pos.isEmpty { place }
            if let r = d.rep {
                if !r.last.isEmpty { LastReport(r: r) }
                if !r.biz.isEmpty || r.kept != nil || !r.mix.isEmpty { Business(r: r) }
                if !r.score.isEmpty { Health(s: r.score) }
                if !r.ratio.isEmpty || r.fair != nil || r.analysts != nil { Part("The price") { VStack(spacing: 10) { if !r.ratio.isEmpty { Ratio(r: r) }; if let f = r.fair { worth(f, r.high) }; if let a = r.analysts { analysts(a) } } } }
                if !r.pro.isEmpty || !r.con.isEmpty { Part("For and against") { VStack(spacing: 10) { if !r.pro.isEmpty { says("For", C.gain, r.pro) }; if !r.con.isEmpty { says("Against", C.loss, r.con) } } } }
                if !r.news.isEmpty { news(r.news) }
            } else { price }
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
    private var place: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 10, alignment: .topLeading), GridItem(.flexible(), alignment: .topLeading)], alignment: .leading, spacing: 16) {
            ForEach(d.pos, id: \.l) { p in
                VStack(alignment: .leading, spacing: 2) {
                    Text(p.l).f(.text, C.mute)
                    Text(p.usd.map { Fmt.usd($0, plus: true) } ?? p.v).f(.name, p.x == 0 ? C.ink : p.x > 0 ? C.gain : C.loss)
                    if !p.s.isEmpty { Text(p.s).f(.text, C.mute) }
                }.fixedSize(horizontal: false, vertical: true).accessibilityElement(children: .combine)
            }
        }
    }
    /** The report's own number: from his put to the highest target, with now and the report as dots. */
    private func worth(_ fair: Double, _ high: Double?) -> some View {
        let many = d.sits.contains { $0.0 == "Your puts" }, D = ([d.put.map { (many ? "Your puts" : "Your put", $0) }, ("Now", d.price), ("The report", fair), high.map { ("Highest target", $0) }].compactMap { $0 }).sorted { $0.1 < $1.1 }
        let L = along(D), a = L.first { $0.l == "Now" }!.at, z = L.first { $0.l == "The report" }!.at
        return Card { Text("The report says").f(.name); Text("$" + tidy(fair)).f(.num).oneLine(); PriceLine(L: L, from: a, to: z, tone: fair >= d.price ? C.gain : C.loss, here: "The report", whole: true).padding(.top, 10).padding(.horizontal, 6) }
    }
    private func analysts(_ a: (buy: Double, hold: Double, sell: Double, up: Int?, cut: Int?)) -> some View {
        let n = max(1, a.buy + a.hold + a.sell)
        return Card { Text("Analysts").f(.name); Text("\(whole((a.buy / n * 100).rounded()))% buy").f(.num).oneLine(); Pieces(f: [(a.buy, C.gain), (a.hold, Color(0x46484E)), (a.sell, C.loss)], h: 14).accessibilityLabel("\(whole(a.buy)) of \(whole(n)) say buy, \(whole(a.hold)) say hold, \(whole(a.sell)) say sell"); if let u = a.up, let c = a.cut { Text("\(u) raised, \(c) cut").f(.text, C.mute) } }
    }
    private func says(_ t: String, _ c: Color, _ L: [String]) -> some View {
        Card(gap: 4) {
            Text(t).f(.name).padding(.bottom, 4)
            VStack(alignment: .leading, spacing: 0) { ForEach(Array(L.enumerated()), id: \.offset) { i, x in if i > 0 { Hair(color: C.ring) }; HStack(alignment: .firstTextBaseline, spacing: 12) { Circle().fill(c).frame(width: 7, height: 7).alignmentGuide(.firstTextBaseline) { $0[.bottom] }.accessibilityHidden(true); Text(x).f(.text).wraps() }.padding(.vertical, 13) } }
        }
    }
    private func news(_ N: [CompanyModel.News]) -> some View {
        Part("News") {
            VStack(spacing: 0) {
                ForEach(Array(N.enumerated()), id: \.offset) { i, n in
                    if i > 0 { Hair(color: C.ring) }
                    HStack(alignment: .center, spacing: 12) {
                        HStack(alignment: .firstTextBaseline, spacing: 12) { Text(n.d).f(.text, C.mute).oneLine().frame(width: 54 * Type.grow(dyn), alignment: .leading); Text(n.h).f(.text).wraps().frame(maxWidth: .infinity, alignment: .leading) }
                        Circle().fill(n.c == 1 ? C.gain : n.c == -1 ? C.loss : Color(0x46484E)).frame(width: 7, height: 7).accessibilityLabel(n.c == 2 ? "coming" : n.c > 0 ? "good" : n.c < 0 ? "bad" : "neither")
                    }.padding(.vertical, 13).accessibilityElement(children: .combine)
                }
            }.padding(.horizontal, 16).padding(.vertical, 8).background(C.card, in: RoundedRectangle(cornerRadius: 22))
        }
    }
    /** No report yet: his puts, what he paid, now, the first call he sold. The stretch from what he paid to now has a color. */
    private var price: some View {
        let L = along(d.sits), from = L.first { $0.l == "You paid" || $0.l == "Your calls" }?.at, now = L.first { $0.l == "Now" }?.at ?? 0
        return Part("The price") { VStack(spacing: 10) {
            Card { Text("Where it sits").f(.name); PriceLine(L: L, from: from ?? now, to: now, tone: now >= (from ?? now) ? C.gain : C.loss, here: "", whole: false).padding(.top, 22).padding(.horizontal, 6) }
            if let s = d.side { Card { Text(s.t).f(.name); Text(s.v).f(.num, s.none ? C.ink2 : C.ink).wraps(); Text(s.s).f(.text, C.mute).wraps() } }
        } }
    }
}
/** A share price: cents only when it is small, so $9.43 is not shown as $9. */
private func tidy(_ v: Double) -> String { v < 20 ? { $0.hasSuffix(".00") ? String($0.dropLast(3)) : $0 }(Fmt.fix(v, 2)) : Fmt.com(v) }

private struct Part<V: View>: View {
    let t: String, s: String; @ViewBuilder let v: V
    init(_ t: String, _ s: String = "", @ViewBuilder _ v: () -> V) { self.t = t; self.s = s; self.v = v() }
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Group { if s.isEmpty { h } else { ViewThatFits(in: .horizontal) { HStack(alignment: .firstTextBaseline, spacing: 10) { h.fixedSize(); Text(s).f(.text, C.mute).fixedSize() }; VStack(alignment: .leading, spacing: 2) { h; Text(s).f(.text, C.mute).wraps() } } } }.accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
            v
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
    private var h: some View { Text(t).f(.part) }
}
private struct Card<V: View>: View {
    var gap: CGFloat = 10, tall = false; @ViewBuilder let v: V
    var body: some View { VStack(alignment: .leading, spacing: gap) { v }.padding(.horizontal, 16).padding(.top, 16).padding(.bottom, 14).frame(maxWidth: .infinity, maxHeight: tall ? .infinity : nil, alignment: .topLeading).background(C.card, in: RoundedRectangle(cornerRadius: 22)) }
}
/** Parts of a whole, side by side. */
private struct Pieces: View {
    let f: [(Double, Color)], h: CGFloat
    var body: some View {
        GeometryReader { g in let F = f.filter { $0.0 > 0 }, all = max(1e-9, F.reduce(0) { $0 + $1.0 }), w = g.size.width - CGFloat(max(0, F.count - 1)) * 3
            HStack(spacing: 3) { ForEach(Array(F.enumerated()), id: \.offset) { _, x in RoundedRectangle(cornerRadius: 4).fill(x.1).frame(width: max(0, w * x.0 / all), height: 14) } }.frame(maxHeight: .infinity, alignment: .bottom)
        }.frame(height: h).accessibilityElement()
    }
}
/** Words under their dots, measured, so two of them never touch. When they do not all fit in one row, every second one goes in a row under it. */
private struct Words: Layout {
    let at: [Double]
    private func place(_ s: Subviews, _ W: CGFloat) -> (P: [CGPoint], h: CGFloat) {
        let z = s.map { $0.sizeThatFits(.unspecified) }, gap: CGFloat = 10, high = z.map(\.height).max() ?? 0, two = z.reduce(0) { $0 + $1.width } + gap * CGFloat(max(0, z.count - 1)) > W + 12
        var P = [CGPoint](repeating: .zero, count: z.count)
        for row in two ? [Array(stride(from: 0, to: z.count, by: 2)), Array(stride(from: 1, to: z.count, by: 2))] : [Array(z.indices)] {
            var x = row.map { i in i == 0 ? -6 : min(W + 6 - z[i].width, max(-6, i == z.count - 1 ? .infinity : W * at[i] - z[i].width / 2)) }
            for k in row.indices.dropFirst() { x[k] = max(x[k], x[k - 1] + z[row[k - 1]].width + gap) }
            for k in row.indices.reversed() { x[k] = min(x[k], (k == row.count - 1 ? W + 6 : x[k + 1] - gap) - z[row[k]].width) }
            for (k, i) in row.enumerated() { P[i] = CGPoint(x: x[k], y: two && i % 2 == 1 ? high + 8 : 0) }
        }
        return (P, two ? high * 2 + 8 : high)
    }
    func sizeThatFits(proposal p: ProposedViewSize, subviews s: Subviews, cache: inout ()) -> CGSize { let W = p.width ?? 300; return CGSize(width: W, height: place(s, W).h) }
    func placeSubviews(in b: CGRect, proposal: ProposedViewSize, subviews s: Subviews, cache: inout ()) { for (v, q) in zip(s, place(s, b.width).P) { v.place(at: CGPoint(x: b.minX + q.x, y: b.minY + q.y), proposal: .unspecified) } }
}
/** The dots on a price line, with their prices and names under them. */
private struct PriceLine: View {
    let L: [Spot], from: Double, to: Double, tone: Color, here: String, whole: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            GeometryReader { g in let w = g.size.width; ZStack(alignment: .topLeading) {
                RoundedRectangle(cornerRadius: 1).fill(.white.opacity(0.12)).frame(width: w, height: 2).offset(y: 6)
                Rectangle().fill(tone).frame(width: abs(to - from) * w, height: 2).offset(x: min(from, to) * w, y: 6)
                ForEach(L, id: \.l) { r in Circle().fill(r.l == "Now" ? C.ink : r.l == here ? C.gain : C.mute).frame(width: 12, height: 12).offset(x: r.at * w - 6, y: 1).zIndex(r.l == "Now" ? 1 : 0) }
            } }.frame(height: 14)
            Words(at: L.map(\.at)) { ForEach(L, id: \.l) { r in VStack(alignment: r.first ? .leading : r.last ? .trailing : .center, spacing: 0) { Text(shown(r)).f(.name); Text(r.l).f(.text, C.mute) }.oneLine() } }
        }.accessibilityElement().accessibilityLabel(L.map { "\($0.l) \(shown($0))" }.joined(separator: ", "))
    }
    private func shown(_ r: Spot) -> String { whole ? Fmt.strike(r.v < 20 ? (r.v * 100).rounded() / 100 : r.v.rounded()) : r.l == "Now" || r.l.hasPrefix("Year") || r.l.hasPrefix("Lowest") || r.l == "Highest" ? Fmt.price(r.v) : Fmt.strike(r.v) }
}
/** The tick is what was expected, or what it was before. The dot is what came in. A longer line is a bigger change. */
private struct LastReport: View {
    let r: CompanyModel.Report
    @Environment(\.dynamicTypeSize) private var dyn
    var body: some View {
        // one width for all values, so the small lines stand under each other
        let W = max(72, r.last.map { (Size.name.width($0.v, .m) * Type.grow(dyn)).rounded(.up) + 1 }.max() ?? 0)
        Part("Last report", (r.lastS.map { "\($0), for the quarter" } ?? "from \(r.atS)") + (r.old.map { ". The file is from \(r.atS), \($0) days old" } ?? "")) {
            VStack(spacing: 0) {
                ForEach(Array(r.last.enumerated()), id: \.offset) { i, q in
                    if i > 0 { Hair(color: C.ring) }
                    HStack(spacing: 14) {
                        VStack(alignment: .leading, spacing: 0) { Text(q.l).f(.name); Text(q.s).f(.text, C.mute) }.wraps().frame(maxWidth: .infinity, alignment: .leading)
                        change(q).frame(width: 64, height: 12).accessibilityHidden(true)
                        Text(q.v).f(.name).oneLine().frame(minWidth: W, alignment: .trailing)
                    }.padding(.vertical, 12).accessibilityElement(children: .combine)
                }
            }.padding(.horizontal, 16).padding(.vertical, 4).background(C.card, in: RoundedRectangle(cornerRadius: 22))
        }
    }
    private func change(_ q: CompanyModel.Last) -> some View {
        let len = 8 + 9 * log(1 + abs(q.x)), up = q.x >= 0, t = up ? 28.0 : 72, x = up ? min(98, t + len) : max(2, t - len), c = q.good ? C.gain : C.loss
        return Canvas { g, _ in
            let k = 0.64; g.fill(Path(roundedRect: CGRect(x: 0, y: 5, width: 64, height: 2), cornerRadius: 1), with: .color(.white.opacity(0.1)))
            g.fill(Path(CGRect(x: min(t, x) * k, y: 5, width: abs(x - t) * k, height: 2)), with: .color(c))
            g.fill(Path(roundedRect: CGRect(x: t * k - 1, y: 1, width: 2, height: 10), cornerRadius: 1), with: .color(C.mute)); g.fill(Ink.disc(x * k, 6, 4), with: .color(c))
        }
    }
}
private struct Business: View {
    let r: CompanyModel.Report
    var body: some View {
        let cards = r.biz.count + (r.kept != nil ? 1 : 0) + (r.mix.isEmpty ? 0 : 1)
        Part("The business") {
            Grid(horizontalSpacing: 10, verticalSpacing: 10) {
                ForEach(0..<((cards + 1) / 2), id: \.self) { k in GridRow { card(k * 2).gridCellColumns(k * 2 + 1 < cards ? 1 : 2); if k * 2 + 1 < cards { card(k * 2 + 1) } } }
            }
        }
    }
    @ViewBuilder private func card(_ i: Int) -> some View {
        if i < r.biz.count { year(r.biz[i]) } else if i == r.biz.count, let k = r.kept { dollar(k) } else { mix }
    }
    private func big(_ t: String) -> some View { Text(t).f(.num).wraps() }
    private func year(_ b: CompanyModel.Biz) -> some View {
        Card(tall: true) { Text(b.l).f(.name).wraps(); big(b.v); Spark(v: b.y.map(\.1)).frame(height: 56).padding(.trailing, 5).accessibilityElement().accessibilityLabel(b.y.map { "\($0.0) \(Fmt.fix($0.1 / 1e9, 1)) billion dollars" }.joined(separator: ", ")); Text(b.s).f(.text, C.mute).wraps() }
    }
    private func dollar(_ kept: Double) -> some View {
        let p = r.parts, q = Color(0x46484E), lost = kept < 0
        return Card(tall: true) { Text("Each $1 of sales").f(.name).wraps(); big("\(whole(abs(kept)))¢ \(lost ? "lost" : "kept")"); Pieces(f: p.map { ($0, q) } + [(max(0, kept), C.gain)], h: 56).accessibilityLabel(p.count > 2 ? "\(whole(p[0])) cents makes it, \(whole(p[1])) cents runs the company, \(whole(p[2])) cents is tax and other" : ""); Text(lost && p.count > 1 ? "\(whole(p[0]))¢ to make it, \(whole(p[1]))¢ to run it" : "The rest is costs, tax").f(.text, C.mute).wraps() }
    }
    /** On one line, or the name under its percent. A word is never broken. */
    private func most(_ p: String, _ n: String) -> some View { ViewThatFits(in: .horizontal) { Text("\(p) \(n)").f(.num).oneLine(); VStack(alignment: .leading, spacing: 0) { Text(p).f(.num); Text(n).f(.num) }.oneLine(); VStack(alignment: .leading, spacing: 0) { Text(p).f(.num).oneLine(); Text(n).f(.name).wraps() } } }
    private var mix: some View {
        let m = r.mix, c = [C.ink2, Color(0x5C5E65), Color(0x46484E), Color(0x35373C)]
        return Card(tall: true) { Text("Sales mix").f(.name); if let a = m.first { most("\(whole(a.1))%", a.0) }; Pieces(f: m.enumerated().map { ($0.element.1, c[min(3, $0.offset)]) }, h: 56).accessibilityLabel(m.map { "\(whole($0.1))% \($0.0)" }.joined(separator: ", ")); if m.count > 1 { Text("\(whole(m[1].1))% is \(m[1].0)").f(.text, C.mute).wraps() } }
    }
}
/** A soft line through a few yearly values, a dot at its end. */
private struct Spark: View {
    let v: [Double]
    var body: some View {
        Canvas { g, z in
            guard v.count > 1 else { return }; let m = max(v.max()!, 0), lo = min(v.min()!, 0), P = v.enumerated().map { CGPoint(x: CGFloat($0.offset) / CGFloat(v.count - 1) * (z.width - 4), y: 52 - ($0.element - lo) / (m - lo == 0 ? 1 : m - lo) * 48) }
            var p = Path(); p.move(to: P[0]); for i in 0..<(P.count - 1) { let h = (P[i + 1].x - P[i].x) / 2; p.addCurve(to: P[i + 1], control1: CGPoint(x: P[i].x + h, y: P[i].y), control2: CGPoint(x: P[i + 1].x - h, y: P[i + 1].y)) }
            g.stroke(p, with: .linearGradient(Gradient(colors: [C.ink.opacity(0.15), C.ink]), startPoint: .zero, endPoint: CGPoint(x: z.width, y: 0)), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round)); g.fill(Ink.disc(P.last!.x, P.last!.y, 3.5), with: .color(C.ink))
        }.padding(.trailing, -4).padding(.vertical, 0)
    }
}
private struct Health: View {
    let s: [(String, Double)]
    var body: some View {
        Part("Financial health", "out of 10, against its sector") {
            VStack(spacing: 0) {
                ForEach(Array(s.enumerated()), id: \.offset) { i, h in
                    if i > 0 { Hair(color: C.ring) }
                    VStack(spacing: 8) {
                        HStack(alignment: .firstTextBaseline) { Text(h.0).f(.text).wraps(); Spacer(minLength: 12); Text(Fmt.fix(h.1, 1)).f(.name).oneLine() }
                        GeometryReader { g in let w = g.size.width - 5, x = w * min(1, h.1 / 10)
                            ZStack(alignment: .topLeading) { Capsule().fill(.white.opacity(0.1)).frame(width: w + 5, height: 2).offset(y: 4); LinearGradient(colors: [C.ink.opacity(0.15), C.ink], startPoint: .leading, endPoint: .trailing).frame(width: x, height: 2).offset(y: 4); Circle().fill(C.ink).frame(width: 8, height: 8).offset(x: x - 4, y: 1) }
                        }.frame(height: 10).accessibilityHidden(true)
                    }.padding(.vertical, 14).accessibilityElement(children: .combine)
                }
            }.padding(.horizontal, 16).padding(.vertical, 4).background(C.card, in: RoundedRectangle(cornerRadius: 22))
        }
    }
}
/** What $1 of earnings, sales or cash costs over five years: solid until this year, dotted for the forecast. */
private struct Ratio: View {
    let r: CompanyModel.Report
    @State private var pick = "pe"
    private static let names = [("pe", "Earnings"), ("ps", "Sales"), ("pfcf", "Cash")]
    private func usd(_ v: Double) -> String { v < 10 ? "$" + Fmt.fix(v, 1) : "$" + Fmt.com(v) }
    var body: some View {
        let keys = Self.names.filter { r.ratio[$0.0] != nil }, k = r.ratio[pick] != nil ? pick : keys.first?.0 ?? "pe", D = r.ratio[k] ?? [], years = Array(Set(keys.flatMap { r.ratio[$0.0]!.map(\.0) }).sorted().suffix(5)), S = D.filter { years.contains($0.0) }
        Card {
            let word = Text("Price for $1 of").f(.name).oneLine(), tabs =
                HStack(spacing: 2) { ForEach(keys, id: \.0) { x in let on = x.0 == k; Button { withAnimation(Move.go(Move.fade)) { pick = x.0 } } label: { Text(x.1).f(.text, on ? C.ink : C.mute, .m).oneLine().padding(.horizontal, 11).padding(.vertical, 6).background(on ? C.raised : .clear, in: Capsule()).frame(minHeight: 44) }.buttonStyle(Press()).accessibilityAddTraits(on ? .isSelected : []) } }
            // a narrow phone or larger text: the three choices go under the words
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 0) { word; Spacer(minLength: 8); tabs.padding(.trailing, -10).padding(.vertical, -12) }.frame(minHeight: 20)
                VStack(alignment: .leading, spacing: 0) { word; tabs.padding(.leading, -11).padding(.bottom, -8) }
            }
            GeometryReader { g in chart(S, years, g.size.width) }.frame(height: 130).padding(.top, 8).padding(.horizontal, 18).id(k).transition(.opacity)
                .accessibilityElement().accessibilityLabel(S.map { "\(usd($0.1)) in \($0.0)" }.joined(separator: ", "))
        }
    }
    private func chart(_ D: [(String, Double)], _ years: [String], _ w: CGFloat) -> some View {
        let n = max(1, years.count - 1), mx = max(1e-9, D.map(\.1).max() ?? 1), xs = years.indices.map { CGFloat($0) / CGFloat(n) * w }
        let P = D.map { d in CGPoint(x: xs[years.firstIndex(of: d.0) ?? 0], y: 92 - d.1 / mx * 64) }, i0 = D.firstIndex { $0.0 == r.now }, now = i0 ?? max(0, D.count - 1), gone = D.last.flatMap { l in years.firstIndex { $0 > l.0 } }
        return ZStack(alignment: .topLeading) {
            Canvas { g, _ in
                var g = g; g.translateBy(x: 6, y: 6)
                func cv(_ a: Int, _ b: Int) -> Path { var p = Path(); guard a < b else { return p }; p.move(to: P[a]); for i in a..<b { let h = (P[i + 1].x - P[i].x) / 2; p.addCurve(to: P[i + 1], control1: CGPoint(x: P[i].x + h, y: P[i].y), control2: CGPoint(x: P[i + 1].x - h, y: P[i + 1].y)) }; return p }
                g.stroke(cv(0, now), with: .color(C.ink2), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round)); g.stroke(cv(now, P.count - 1), with: .color(C.mute), style: StrokeStyle(lineWidth: 2, lineCap: .round, dash: [0.1, 6]))
                for (i, p) in P.enumerated() { g.fill(Ink.disc(p.x, p.y, 4), with: .color(i == now ? C.ink : C.mute)) }
            }.padding(-6)
            ForEach(Array(years.enumerated()), id: \.offset) { i, y in
                let j = D.firstIndex { $0.0 == y }, t = j.map { usd(D[$0].1) } ?? (i == gone ? "No forecast" : "")
                if !t.isEmpty { Text(t).f(.text, j == nil ? C.mute : j == now ? C.ink : C.ink2, .m).oneLine().frame(width: 0).offset(x: xs[i], y: j.map { P[$0].y - 28 } ?? 72) }
                Text(y).f(.text, C.mute).oneLine().frame(width: 0).offset(x: xs[i], y: 112)
            }
        }
    }
}
