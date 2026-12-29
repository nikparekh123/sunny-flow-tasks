// Home: one story after the other on the whole first screen, each with its own small mark, the six numbers, and under them the web's own Home, in one
// page that scrolls as one.
import SwiftUI

struct HomeScreen: View {
    @State private var app = AppState.shared
    @State private var webs = Webs.shared
    @State private var spot = ScrollPosition(edge: .top)
    @Environment(\.showing) private var showing
    var body: some View {
        GeometryReader { g in
            let W = g.size.width, H = g.size.height, small = W < Dist.turn, six: CGFloat = small ? 168 : 97, stage = max(640, H - six) - Dist.bar
            ScrollView {
                VStack(spacing: 0) {
                    Stage(side: Dist.side(W), small: small).frame(height: stage)
                    Six().padding(.horizontal, Dist.side(W))
                    WebBox(p: .home).frame(height: max(600, webs.tall))
                }.padding(.top, Dist.bar)
            }
            .scrollPosition($spot).onChange(of: HomeModel.shared.up) { withAnimation(Move.go(Move.ease(0.5))) { spot.scrollTo(edge: .top) } }
            .tells("home").contentMargins(.top, Dist.bar, for: .scrollIndicators)
            .onScrollGeometryChange(for: [Int].self) { [Int($0.contentOffset.y / 20) * 20, Int($0.containerSize.height)] } action: { _, z in
                HomeModel.shared.far = CGFloat(z[0]) > stage * 0.6; let top = CGFloat(z[0]) - stage - Dist.bar - (small ? 190 : 106); Webs.shared.seen(top, CGFloat(z[1]))
            }
        }
        .keeps(app.acct, "timevalue", on: showing)
        .keeps(app.acct, "home", on: showing)
        .keeps(app.acct, "market", on: showing)
        .keeps(app.acct, "marketnow", on: showing)
        .task(id: showing) { if showing { await HomeModel.shared.run() } }
    }
}
private struct Stage: View {
    let side: CGFloat, small: Bool
    /** From the top of this part: the small word is the first text of the page, the chart begins 108 under it. */
    private static let word = Dist.first - Dist.bar, pic = word + 108
    @State private var h = HomeModel.shared
    @Environment(\.showing) private var showing
    var body: some View {
        ZStack(alignment: .topLeading) {
            Color.clear
            // the chart is redrawn up to 120 times a second, in a part of the window of its own
            Apart(v: DayChart(side: side, on: showing)).padding(.top, Self.pic).padding(.bottom, small ? 158 : 92).opacity(h.shown ? 1 : 0)
            Head(side: side).padding(.top, Self.word).opacity(h.shown ? 1 : 0)
            Marks().padding(.top, Self.word - 5).padding(.trailing, side).frame(maxWidth: .infinity, alignment: .trailing)
            FootRow(cols: small ? 3 : 6).opacity(h.shown ? 1 : 0).padding(.horizontal, side).padding(.bottom, 28).frame(maxHeight: .infinity, alignment: .bottom)
            Fresh(on: showing)
        }
        .accessibilityElement(children: .contain).accessibilityLabel("Your stories. Use the up and down arrow keys for the next one, left and right to move through it")
    }
}
/** Listens for new numbers, by itself: nothing else is worked out again when they come. */
private struct Fresh: View { let on: Bool; var body: some View { let s = Feeds.sig; Color.clear.frame(width: 0, height: 0).onChange(of: s, initial: true) { if on { HomeModel.shared.fresh() } }.onChange(of: on) { _, y in if y { HomeModel.shared.fresh() } } } }
/** What it is about, the sentence and the line under it. They change with the hand, at once. */
private struct Head: View {
    let side: CGFloat
    @State private var h = HomeModel.shared
    @State private var over = false
    var body: some View {
        let u = h.under, lead = h.lead, say = h.say
        VStack(alignment: .leading, spacing: 6) {
            Text(h.word.isEmpty ? " " : h.word).f(.note, C.mute).oneLine().frame(height: 18)
            HStack(alignment: .center, spacing: 15) {
                Text(Self.named(say)).f(.big).tint(C.ink).lineLimit(1).fixedSize().accessibilityAddTraits(.isHeader)
                if lead != nil { Button { lead?.go() } label: { Glyph(d: "M1.500 1.500L7 7l-5.500 5.500", box: 14).stroke(over ? C.ink : C.mute, style: StrokeStyle(lineWidth: 1.9, lineCap: .round, lineJoin: .round)).frame(width: 14, height: 14).offset(x: over ? 3 : 0).frame(width: 14, height: 36).contentShape(Rectangle()) }.buttonStyle(Press()).accessibilityLabel("Open what it is about") }
            }.frame(height: 36).contentShape(Rectangle()).onTapGesture { lead?.go() }.onHover { over = $0 && lead != nil }.animation(Move.go(Move.ease(0.22)), value: over)
            HStack(alignment: .firstTextBaseline, spacing: 0) {
                Text(u.a).f(.text, u.then ? C.ink : C.mute); if !u.v.isEmpty { Text(u.v).f(.text, C.mute).rolls(u.v, by: u.n, on: !u.then && h.shown).padding(.leading, 9) }
                if !u.made.isEmpty { Triangle(up: u.up).fill(u.up ? C.green : C.red).frame(width: 13, height: 11).padding(.leading, 9).alignmentGuide(.firstTextBaseline) { $0[.bottom] }; Text(u.made).f(.text, C.mute).rolls(u.made, on: !u.then && h.shown).padding(.leading, 5) }
            }.oneLine().frame(height: 21)
        }.padding(.horizontal, side)
    }
    /** The names of his companies in the sentence open their pages. */
    private static func named(_ s: String) -> AttributedString {
        var a = AttributedString(s); guard let N = Book.model(AppState.shared.every)?.names else { return a }
        for n in N where s.contains(n.nm) {
            var from = a.startIndex; while from < a.endIndex, let r = a[from...].range(of: n.nm) {
                let c = a.characters, before = r.lowerBound == a.startIndex ? nil : c[c.index(before: r.lowerBound)], after = r.upperBound == a.endIndex ? nil : c[r.upperBound]
                if !(before?.isLetter ?? false), !(after?.isLetter ?? false) { a[r].link = URL(string: "sunny://company/\(n.t)") }; from = r.upperBound
            }
        }
        return a
    }
}
/** One small mark for each story, in groups. Resting on one says what it is, a press shows it. */
private struct Marks: View {
    @State private var h = HomeModel.shared
    @State private var over: Int?
    @State private var tip: Int?
    @State private var inside = false
    @State private var soon: Task<Void, Never>?
    private static let w: CGFloat = 8, gap: CGFloat = 8
    var body: some View {
        let M = h.marks, X = Self.places(M)
        HStack(spacing: 0) {
            ForEach(Array(M.enumerated()), id: \.element.id) { i, m in
                Button { h.pick(m.id) } label: { RoundedRectangle(cornerRadius: 1).fill(over == i ? C.yellow : m.id == h.on ? C.ink : C.dim).frame(width: 2, height: 10).frame(width: Self.w, height: 28) }
                    .buttonStyle(.plain).padding(.leading, i > 0 && M[i - 1].g != m.g ? Self.gap : 0).accessibilityLabel(h.tip(m).0 + ". " + h.tip(m).1).accessibilityAddTraits(m.id == h.on ? .isSelected : [])
            }
        }
        .opacity(inside ? 1 : 0.55).animation(.easeOut(duration: 0.2), value: inside).animation(.easeOut(duration: 0.12), value: over).animation(.easeOut(duration: 0.2), value: h.on)
        .overlay(MouseAt { p in
            let i = p.flatMap { p in X.firstIndex { p.x >= $0 && p.x < $0 + Self.w } }; if inside != (p != nil) { inside = p != nil; h.here = inside }; if i != over { if let i { rest(i) } else { away() } }
        } press: { p in away(); if let i = X.firstIndex(where: { p.x >= $0 && p.x < $0 + Self.w }), i < M.count { h.pick(M[i].id) } }.accessibilityHidden(true))
        .overlay(alignment: .topLeading) { if let i = tip, i < M.count { card(h.tip(M[i]), X[i] + Self.w / 2, (X.last ?? 0) + Self.w).id(i).transition(.opacity) } }
        .accessibilityElement(children: .contain).accessibilityLabel("Stories")
    }
    private static func places(_ M: [Mark]) -> [CGFloat] { var x: CGFloat = 0; return M.enumerated().map { i, m in if i > 0 { x += w + (M[i - 1].g != m.g ? gap : 0) }; return x } }
    private func card(_ t: (String, String), _ x: CGFloat, _ all: CGFloat) -> some View {
        let w = min(300, max(Size.note.width(t.0), Size.note.width(t.1))) + 33
        return VStack(alignment: .leading, spacing: 4) { Text(t.0).f(.note, C.mute).oneLine(); Text(t.1).f(.note).wraps() }.padding(EdgeInsets(top: 12, leading: 16, bottom: 13, trailing: 16)).frame(width: w, alignment: .leading)
            .modifier(CardGlass()).fixedSize(horizontal: false, vertical: true).offset(x: min(all - w, x - w / 2), y: 34).allowsHitTesting(false).accessibilityHidden(true)
    }
    private func rest(_ i: Int) { over = i; if tip != nil { withAnimation(Move.go(.easeOut(duration: 0.15))) { tip = i }; return }; soon?.cancel(); soon = Task { try? await Task.sleep(for: .seconds(0.7)); if !Task.isCancelled { withAnimation(Move.go(.easeOut(duration: 0.25))) { tip = i } } } }
    private func away() { over = nil; soon?.cancel(); soon = nil; if tip != nil { withAnimation(Move.go(.easeOut(duration: 0.2))) { tip = nil } } }
}
struct Triangle: Shape { let up: Bool; nonisolated func path(in r: CGRect) -> Path { Path { p in p.move(to: CGPoint(x: r.minX, y: up ? r.maxY : r.minY)); p.addLine(to: CGPoint(x: r.maxX, y: up ? r.maxY : r.minY)); p.addLine(to: CGPoint(x: r.midX, y: up ? r.minY : r.maxY)); p.closeSubpath() } } }
/** Every line by its name and its number at that moment. Pointing at one lights its line. */
private struct FootRow: View {
    let cols: Int
    @State private var h = HomeModel.shared
    var body: some View {
        let F = h.foot
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(minimum: 0), spacing: 20, alignment: .topLeading), count: cols), alignment: .leading, spacing: 16) {
            ForEach(Array(F.enumerated()), id: \.offset) { i, f in
                VStack(alignment: .leading, spacing: 2) { HStack(spacing: 7) { Circle().fill(f.c).frame(width: 7, height: 7); Text(f.n).f(.note, C.mute) }.frame(height: 18); Text(f.v).f(.num).frame(height: 26) }.oneLine()
                    .frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle()).opacity(h.hot == nil || h.hot == i ? 1 : 0.35).animation(.easeOut(duration: 0.15), value: h.hot)
                    .overlay(MouseAt { p in h.here = p != nil; h.lit(p != nil && i < h.tale.L.count ? i : nil) }.accessibilityHidden(true)).accessibilityElement(children: .combine)
            }
        }
    }
}
/** Realized, unrealized, time value, margin, interest, fees. */
struct Six: View {
    @State private var app = AppState.shared
    @State private var W: CGFloat = 1390
    static func rows(_ j: J?, _ a: Acct) -> [(String, String, String)] {
        [("Realized", "realized"), ("Unrealized", "open"), ("Time value", "tv"), ("Margin", "margin"), ("Interest", "interest"), ("Fees", "fees")].map { n, k in
            let x = j?["stats"][k] ?? J(nil), two = a == .T && x["S"].some && x["N"].some; return (n, Fmt.usd(x["v"].n), two ? "Sunny \(Fmt.usd(x["S"].n)) · Nicolay \(Fmt.usd(x["N"].n))" : "")
        }
    }
    var body: some View {
        let R = Self.rows(Pages.shared.slot(app.acct, "home", Raw.self).m?.j, app.acct), small = W < 1200
        VStack(spacing: 0) {
            Hair()
            Grid(alignment: .topLeading, horizontalSpacing: 20, verticalSpacing: 20) { if small { GridRow { cells(R[0..<3]) }; GridRow { cells(R[3..<6]) } } else { GridRow { cells(R[0..<6]) } } }.padding(.vertical, 24)
            Hair()
        }.onGeometryChange(for: CGFloat.self) { $0.size.width } action: { W = $0 }
    }
    private func cells(_ R: ArraySlice<(String, String, String)>) -> some View {
        ForEach(Array(R), id: \.0) { r in One(r: r) { go(r.0) } }
    }
    /** Every number leads somewhere: Time value to every call he sold, the first two to Performance, and what the money costs is told on the chart. */
    private func go(_ n: String) {
        switch n {
        case "Time value": app.calls()
        case "Realized", "Unrealized": app.go(.performance)
        default: if !HomeModel.shared.ask(n) { app.go(.performance) }
        }
    }
    private struct One: View {
        let r: (String, String, String), go: () -> Void
        @State private var over = false
        var body: some View {
            Button(action: go) {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(spacing: 7) { Text(r.0).f(.note, C.mute); Glyph(d: "M1 1l4 4-4 4", box: 10).stroke(over ? C.ink : C.dim, style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round)).frame(width: 10, height: 10).offset(x: over ? 3 : 0) }
                    Text(r.1.isEmpty ? " " : r.1).f(.num).rolls(r.1).padding(.top, 1); Text(r.2.isEmpty ? " " : r.2).f(.tag, C.mute).padding(.top, 4)
                }.oneLine().frame(maxWidth: .infinity, alignment: .leading)
            }.buttonStyle(Press()).onHover { over = $0 }.animation(Move.go(Move.ease(0.22)), value: over).accessibilityElement(children: .combine).accessibilityAddTraits(.isButton)
        }
    }
}
