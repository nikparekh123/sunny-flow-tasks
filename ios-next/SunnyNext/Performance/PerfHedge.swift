// The Hedge tab: did the hedge do its job? The words, what his companies made with it and without it, every time it was on,
// and four numbers. It reads its own package (`performance`), which knows each day of his companies and of the hedge.
import SwiftUI

nonisolated struct PerfHedge: PageModel {
    struct Run: Sendable { let a: Int, e: Int, on: Bool, d: String, qq: Double? }
    struct Span: Sendable { let k: String, title: String, cap: String, base: Double, st: [Double], he: [Double], runs: [Run], from: String, to: String }
    let P: [Span]
    init(_ j: J) { P = j["P"].a.map { p in let h = p["H"]; return Span(k: p["k"].s, title: p["title"].s, cap: p["cap"].s, base: p["base"].d, st: h["st"].nums, he: h["he"].nums, runs: h["runs"].a.map { Run(a: $0["a"].i, e: $0["e"].i, on: $0["on"].yes, d: $0["d"].s, qq: $0["qq"].n) }, from: h["from"].s, to: h["to"].s) } }
}
/** Everything the tab says about one span of time, in dollars or in percent of the book. */
nonisolated struct PerfHedgeSays: Sendable {
    struct Line: Sendable { let n: String, d: String, what: String, tone: Int, qq: Double?, st: Double, he: Double }
    var verdict = "", rows: [Line] = [], saved = 0.0, cost = 0.0, net = 0.0, cover = 0, falls = false, with: [Double] = [0], alone: [Double] = [0]
    static func pct(_ a: Double, _ b: Double) -> Int { abs(b) < 1e-9 ? 0 : Int((abs(a) / abs(b) * 100).rounded()) }
    init(_ p: PerfHedge.Span, _ fm: (Double, Bool) -> String) {
        for i in p.st.indices { alone.append(alone[i] + p.st[i]); with.append(with[i] + p.st[i] + (i < p.he.count ? p.he[i] : 0)) }
        var lost = 0.0, gave = 0.0, paid = 0.0, fell = 0.0
        for (n, r) in p.runs.enumerated() where r.a <= r.e && r.e < p.st.count {
            var s0 = 0.0, h0 = 0.0; for i in r.a...r.e { s0 += p.st[i]; h0 += p.he[i]; if p.st[i] < 0 { lost += p.st[i]; gave += p.he[i] } else { paid += p.he[i] } }; fell += s0
            func share(_ a: Double, _ b: Double) -> String { let q = Self.pct(a, b); return q > 100 || abs(b) < 1e-9 ? "more than" : "\(q)% of" }
            let w = s0 < 0 && h0 > 0 ? ("Took back \(share(h0, s0)) the fall", 1) : s0 < 0 ? ("Did not work: both fell", -1) : h0 < 0 ? ("Cost \(share(h0, s0)) the gain", 0) : ("Added to the gain", 0)
            rows.append(Line(n: "Hedge \(n + 1)\(r.on ? " · on now" : "")", d: r.d, what: w.0, tone: w.1, qq: r.qq, st: s0, he: h0))
        }
        saved = gave; cost = paid; falls = lost < 0; net = gave + paid; cover = gave > 0 ? Self.pct(gave, lost) : 0; let N = fm(net, true), pw = rows.count == 1 ? "one hedge period" : "\(rows.count) hedge periods"
        if rows.isEmpty { verdict = "No hedge was on in this period." } else if lost >= 0 { verdict = net > 0 ? "Nothing to insure yet. Your companies did not fall while the hedge was on, and it added to the gain: \(N)." : "Nothing to insure yet. Your companies did not fall while the hedge was on, so it has only been a cost: \(N)." } else if net > 0, gave > 0 {
            verdict = "The hedge worked. Across \(pw) it saved you \(fm(gave, false)) of the \(fm(-lost, false)) your companies lost while it was on. After what it \(paid > 0 ? "added" : "cost") on the way up, you are \(N) better off: it covered \(cover)% of the falls."
        } else if net > 0 { verdict = "The hedge did not rise when your companies fell, but it added \(fm(paid, false)) while they rose. Net \(N)." } else if fell < 0 { verdict = "It has not worked in this period. Your companies lost \(fm(-fell, false)) while it was on and the hedge did not rise with them. Net \(N)." } else if gave > 0 {
            verdict = "It did its job, at a price. Across \(pw) it took back \(fm(gave, false)) (\(cover)%) of the \(fm(-lost, false)) your companies lost while it was on, but cost \(fm(-paid, false)) while they rose. Net \(N)."
        } else { verdict = "It has not worked in this period. Your companies lost \(fm(-lost, false)) while it was on and the hedge did not rise with them. Net \(N)." }
    }
}

private let blue = Color(red: 186 / 255, green: 193 / 255, blue: 212 / 255), line = Color(red: 154 / 255, green: 165 / 255, blue: 193 / 255), box = Color(red: 118 / 255, green: 131 / 255, blue: 165 / 255)

struct PerfHedgePage: View {
    let a: Acct, on: Bool
    @State private var perf = Perf.shared
    @State private var app = AppState.shared
    var body: some View {
        let s = Pages.shared.slot(a, "performance", PerfHedge.self), hide = app.hide, pc = perf.hp, p = s.m.flatMap { m in m.P.first { $0.k == perf.hk } ?? m.P.first { $0.k == "month" } ?? m.P.first }
        VStack(alignment: .leading, spacing: 16) {
            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: 2) { Text("Performance").f(32, .b, 38, tr: -0.01).accessibilityAddTraits(.isHeader); Text("\(p.map(Self.span) ?? "This month") · \(a == .T ? "All companies" : a.name)").f(16, .r, 22, C.mute) }; Spacer(minLength: 0)
                Button { Self.filter() } label: { LineIcon(d: "M2 6h6M13 6h3M2 12h2.5M9.5 12H16M8.4 6a2.1 2.1 0 1 0 4.2 0a2.1 2.1 0 1 0 -4.2 0M4.9 12a2.1 2.1 0 1 0 4.2 0a2.1 2.1 0 1 0 -4.2 0", size: 18, w: 1.7, color: C.ink, box: 18).frame(width: 44, height: 44).background(C.raised, in: Circle()) }.buttonStyle(Press()).accessibilityLabel("Choose what to show")
            }
            if let p {
                let fm = { (v: Double, plus: Bool) in pc ? (p.base > 0 ? Fmt.pct(v / p.base * 100, plus: plus) : "None") : Fmt.sign(v.rounded(), plus) + (hide ? Fmt.dots : Fmt.short(abs(v))) }
                PerfHedgeCard(p: p, h: PerfHedgeSays(p, fm), fm: fm)
            } else if s.missing { Text("Performance could not load. Check your connection, then try again.").f(16, .r, 22, C.mute).fixedSize(horizontal: false, vertical: true) }
        }.frame(maxWidth: .infinity, alignment: .leading).keeps(a, "performance", PerfHedge.self, on: on)
    }
    /** The span in words. After a month or a year has ended it is called by its name. */
    static func span(_ p: PerfHedge.Span) -> String { switch p.k { case "day": "The last session"; case "month": p.cap == "Made this month" ? "This month" : p.title; case "year": p.cap == "Made this year" ? "This year" : p.title; case "all": "Since the start"; default: "Since the hedge went on" } }
    static func filter() { Sheets.shared.show(.fit) { PerfHedgeFilter() } }
}
private struct PerfHedgeCard: View {
    let p: PerfHedge.Span, h: PerfHedgeSays, fm: (Double, Bool) -> String
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 8) { Circle().fill(Color(0xDFE1E5)).frame(width: 8, height: 8); Text("Did the hedge do its job?").f(15, .r, 20, blue) }
                Text(h.verdict.glued).f(18, .s, 24, tr: -0.01).fixedSize(horizontal: false, vertical: true)
            }.padding(.vertical, 14).padding(.horizontal, 20).frame(maxWidth: .infinity, alignment: .leading).background(box.opacity(0.16), in: RoundedRectangle(cornerRadius: 18)).accessibilityElement(children: .combine)
            VStack(alignment: .leading, spacing: 8) {
                Flow(gap: 14, line: 4) {
                    HStack(spacing: 7) { Capsule().fill(C.ink).frame(width: 16, height: 2.5); Text(p.runs.isEmpty ? "Your companies" : "Your companies with the hedge").f(15, .s, 20) }
                    if !p.runs.isEmpty {
                    HStack(spacing: 7) { PerfDash().stroke(C.mute, style: StrokeStyle(lineWidth: 1.5, dash: [3, 1.6])).frame(width: 16, height: 1.5); Text("Your companies alone").f(15, .r, 20, C.ink2) }
                    HStack(spacing: 7) { RoundedRectangle(cornerRadius: 3).fill(box.opacity(0.28)).frame(width: 12, height: 12); Text("What the hedge added or cost").f(15, .r, 20, C.ink2) }
                    }
                }.accessibilityHidden(true)
                PerfHedgeChart(p: p, h: h, tw: fm(h.with.last ?? 0, true), ts: fm(h.alone.last ?? 0, true)).frame(height: 250).id(p.k)
                HStack { Text(Self.cap(p.from)); Spacer(); Text(Self.cap(p.to)) }.f(15, .r, 20, C.mute).accessibilityHidden(true)
            }
            if !h.rows.isEmpty { table }
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 8), GridItem(.flexible())], spacing: 8) {
                box4("Saved when stocks fell", fm(h.saved, true), C.tone(h.saved)); box4("Cost when stocks rose", fm(h.cost, true), C.tone(h.cost)); box4("Net from the hedge", fm(h.net, true), C.tone(h.net)); box4("Falls it covered", h.falls ? "\(h.cover)%" : "none yet", C.ink)
            }
        }.padding(.vertical, 18).padding(.horizontal, 16).background(C.card, in: RoundedRectangle(cornerRadius: 24))
    }
    private static func cap(_ s: String) -> String { s.prefix(1).uppercased() + s.dropFirst() }
    private var table: some View {
        VStack(spacing: 0) {
            PerfCols { Text("Each hedge period").f(15, .r, 20, C.mute); Text("QQQ").f(15, .r, 20, C.mute); Text("Your companies").f(15, .r, 20, C.mute).lineLimit(2).minimumScaleFactor(0.75); Text("The hedge").f(15, .s, 20, blue) }.padding(.vertical, 10).padding(.horizontal, 16).accessibilityHidden(true)
            ForEach(Array(h.rows.enumerated()), id: \.offset) { _, r in
                Hair()
                PerfCols {
                    VStack(alignment: .leading, spacing: 1) { Text(r.n).f(15, .s, 20); Text(r.d).f(15, .r, 20, C.mute); Text(r.what).f(15, .r, 20, r.tone > 0 ? C.gain : r.tone < 0 ? C.loss : C.ink2) }
                    num(Fmt.pct(r.qq), r.qq ?? 0); num(fm(r.st, true), r.st); num(fm(r.he, true), r.he)
                }.padding(.vertical, 8).padding(.horizontal, 16).accessibilityElement(children: .ignore).accessibilityLabel("\(r.n), \(r.d). \(r.qq == nil ? "" : "QQQ \(Fmt.pct(r.qq)), ")your companies \(fm(r.st, true)), the hedge \(fm(r.he, true)). \(r.what).")
            }
        }.overlay(RoundedRectangle(cornerRadius: 18).strokeBorder(C.hair))
    }
    private func num(_ t: String, _ v: Double) -> some View { Text(t).f(15, .s, 20, C.tone(v)).lineLimit(1).minimumScaleFactor(0.7) }
    private func box4(_ l: String, _ v: String, _ c: Color) -> some View { VStack(alignment: .leading, spacing: 4) { Text(l).f(15, .r, 20, C.mute).frame(maxWidth: .infinity, minHeight: 28, alignment: .topLeading); Text(v).f(16, .b, 22, c) }.padding(.vertical, 9).padding(.horizontal, 12).overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(C.hair)).accessibilityElement(children: .combine) }
}
private struct PerfDash: Shape { nonisolated func path(in r: CGRect) -> Path { var p = Path(); p.move(to: CGPoint(x: 0, y: r.midY)); p.addLine(to: CGPoint(x: r.width, y: r.midY)); return p } }
/** The four columns of the table: a little more room for "companies" than in the design. */
private struct PerfCols: Layout {
    private static let fr: [CGFloat] = [1.42, 0.68, 0.98, 0.92]
    private func w(_ t: CGFloat) -> [CGFloat] { Self.fr.map { max(0, t - 30) * $0 / 4 } }
    func sizeThatFits(proposal p: ProposedViewSize, subviews s: Subviews, cache: inout ()) -> CGSize { let t = p.width ?? 302, W = w(t); return CGSize(width: t, height: zip(s, W).map { $0.sizeThatFits(ProposedViewSize(width: $1, height: nil)).height }.max() ?? 0) }
    func placeSubviews(in b: CGRect, proposal: ProposedViewSize, subviews s: Subviews, cache: inout ()) { var x = b.minX; for (v, q) in zip(s, w(b.width)) { let z = ProposedViewSize(width: q, height: nil), h = v.sizeThatFits(z).height; v.place(at: CGPoint(x: x, y: b.minY + (b.height - h) / 2), proposal: z); x += q + 10 } }
}

/** With the hedge and without it. The space between the two lines is what it added or cost. */
private struct PerfHedgeChart: View {
    let p: PerfHedge.Span, h: PerfHedgeSays, tw: String, ts: String
    @State private var shown = false
    var body: some View {
        ZStack {
            VStack { Hair(); Spacer(); Hair() }
            Canvas { g, z in draw(g, z) }.mask(alignment: .leading) { GeometryReader { q in Rectangle().frame(width: shown ? q.size.width + 6 : 0).padding(.vertical, -4).offset(x: -3) } }
            Canvas { g, z in tags(g, z) }.opacity(shown ? 1 : 0).animation(Move.go(.easeOut(duration: 0.3).delay(1.1)), value: shown)
        }
        .onAppear { if !shown { withAnimation(Move.go(.timingCurve(0.3, 0.7, 0.2, 1, duration: 1.1).delay(0.25))) { shown = true } } }
        .accessibilityElement(children: .ignore).accessibilityLabel(p.runs.isEmpty ? "Your companies \(ts)" : "Your companies with the hedge \(tw), alone \(ts)")
    }
    private func scale(_ z: CGSize) -> (X: (Int) -> CGFloat, Y: (Double) -> CGFloat) {
        let n = max(1, p.st.count), A = h.with + h.alone + [0], lo = A.min() ?? 0, hi = max(A.max() ?? 1, lo + 1e-9), H = z.height
        return ({ z.width * CGFloat($0) / CGFloat(n) }, { 30 + CGFloat((hi - $0) / (hi - lo)) * (H - 44) })
    }
    private func draw(_ g: GraphicsContext, _ z: CGSize) {
        let (X, Y) = scale(z), H = z.height
        func dash(_ a: CGPoint, _ b: CGPoint, _ c: Color) { var q = Path(); q.move(to: a); q.addLine(to: b); g.stroke(q, with: .color(c), style: StrokeStyle(lineWidth: 1, dash: [3, 3])) }
        for (i, r) in p.runs.enumerated() where r.a <= r.e && r.e < p.st.count {
            let x = X(r.a), w = X(r.e + 1) - x; g.fill(Path(CGRect(x: x, y: 0, width: w, height: H)), with: .color(.white.opacity(0.06))); dash(CGPoint(x: x + 0.5, y: 0), CGPoint(x: x + 0.5, y: H), line); dash(CGPoint(x: x + w - 0.5, y: 0), CGPoint(x: x + w - 0.5, y: H), line)
            let t = "Hedge \(i + 1)", tw = Type.width(t, 15, .s); if x + 6 + tw > z.width { Ink.text(g, t, 15, .s, blue, x: x - 6, y: 16, align: 1) } else if w > tw + 10 || p.runs.count == 1 { Ink.text(g, t, 15, .s, blue, x: x + 6, y: 16) }
        }
        dash(CGPoint(x: 0, y: Y(0)), CGPoint(x: z.width, y: Y(0)), .white.opacity(0.2))
        var gap = Path(), al = Path(), wi = Path(); for i in h.alone.indices { let c = CGPoint(x: X(i), y: Y(h.alone[i])), d = CGPoint(x: X(i), y: Y(h.with[i])); if i == 0 { al.move(to: c); wi.move(to: d); gap.move(to: d) } else { al.addLine(to: c); wi.addLine(to: d); gap.addLine(to: d) } }
        for i in h.alone.indices.reversed() { gap.addLine(to: CGPoint(x: X(i), y: Y(h.alone[i]))) }; gap.closeSubpath()
        g.fill(gap, with: .color(box.opacity(0.28)), style: FillStyle(eoFill: false)); g.stroke(al, with: .color(C.mute), style: StrokeStyle(lineWidth: 1.5, lineJoin: .round, dash: [5, 4])); g.stroke(wi, with: .color(C.ink), style: StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round))
    }
    /** The two amounts at the end: the higher line has its words above, the lower one under it. */
    private func tags(_ g: GraphicsContext, _ z: CGSize) {
        let (X, Y) = scale(z), yw = Y(h.with.last ?? 0), ya = Y(h.alone.last ?? 0), up = yw <= ya, two = !p.runs.isEmpty
        /** The highest and the lowest point of both lines above or under these words. */
        func near(_ t: String) -> (CGFloat, CGFloat) { let x0 = z.width - Type.width(t, 15, .r) - 16; var a = min(yw, ya), b = max(yw, ya); func see(_ v: Double, _ w: Double) { let y = [Y(v), Y(w)]; a = min(a, y.min()!); b = max(b, y.max()!) }
            for i in h.with.indices { if X(i) >= x0 { see(h.with[i], h.alone[i]) } else if i + 1 < h.with.count, X(i + 1) > x0 { let k = Double((x0 - X(i)) / (X(i + 1) - X(i))); see(Ease.mix(h.with[i], h.with[i + 1], k), Ease.mix(h.alone[i], h.alone[i + 1], k)) } }; return (a, b) }
        let hi = near(!two ? ts : up ? "with the hedge \(tw)" : "alone \(ts)").0, lo = near(up ? "alone \(ts)" : "with the hedge \(tw)").1
        // clear of the lines: one above and one under, or both on the side that has room, in the order of the lines
        let least = two ? 20.0 : 1, high = hi - 22 >= least, low = lo + 24 <= z.height, far = near(["alone \(ts)", "with the hedge \(tw)"].max { Type.width($0, 15, .r) < Type.width($1, 15, .r) }!)
        let over: CGFloat, under: CGFloat
        if high, low || !two { over = hi - 22; under = lo + 6 } else if high { over = max(least, far.0 - 42); under = over + 20 } else if low { under = min(z.height - 20, far.1 + 26); over = under - 20 } else { under = min(max(yw, ya) + 6, z.height - 21); over = max(1, min(min(yw, ya) - 22, under - 20)) }
        func tag(_ t: String, _ y: CGFloat, _ c: Color) { let w = Type.width(t, 15, .r) + 12, r = CGRect(x: z.width - w, y: y, width: w, height: 18); g.fill(Path(roundedRect: r, cornerRadius: 5), with: .color(C.card)); Ink.text(g, t, 15, .r, c, x: r.minX + 6, y: y + 13) }
        if p.runs.isEmpty { tag(ts, over, C.ink) } else { tag("alone \(ts)", up ? under : over, C.ink2); tag("with the hedge \(tw)", up ? over : under, C.ink) }
    }
}

/** How long, and in what. A tap changes the page behind it at once. */
private struct PerfHedgeFilter: View {
    @State private var perf = Perf.shared
    @State private var app = AppState.shared
    var body: some View {
        let P = Pages.shared.slot(app.acct, "performance", PerfHedge.self).m?.P.map(\.k) ?? []
        VStack(alignment: .leading, spacing: 24) {
            group("How long", [("day", "Day"), ("month", "Month"), ("year", "Year"), ("all", "Since start"), ("hedge", "Since the hedge")].filter { P.isEmpty || P.contains($0.0) }, { perf.hk == $0 }) { perf.hk = $0 }
            group("Show it in", [("d", "Dollars"), ("p", "Percent")], { perf.hp == ($0 == "p") }) { perf.hp = $0 == "p" }
            HStack(spacing: 8) {
                Button { perf.hk = "month"; perf.hp = false } label: { Text("Reset").f(16, .m, 22, C.ink2).frame(maxWidth: .infinity, minHeight: 52) }.buttonStyle(Press())
                Button { Sheets.shared.close() } label: { Text("Done").f(16, .s, 22, C.page).frame(maxWidth: .infinity, minHeight: 52).background(C.ink, in: Capsule()) }.buttonStyle(Press(to: 0.8))
            }
        }.padding(.top, 16).padding(.horizontal, 20).padding(.bottom, 34).frame(maxWidth: .infinity, alignment: .leading)
    }
    private func group(_ t: String, _ A: [(String, String)], _ on: @escaping (String) -> Bool, _ go: @escaping (String) -> Void) -> some View {
        VStack(alignment: .leading, spacing: 10) { Text(t).f(16, .r, 22, C.mute).accessibilityAddTraits(.isHeader); Flow { ForEach(A, id: \.0) { k, n in Chip(t: n, on: on(k)) { go(k) } } } }
    }
}
