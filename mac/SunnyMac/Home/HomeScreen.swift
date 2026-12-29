// Home: the day on the whole first screen, the six numbers, and under them the web's own Home, in one page that scrolls as one.
import SwiftUI

struct HomeScreen: View {
    @State private var app = AppState.shared
    @State private var webs = Webs.shared
    @Environment(\.showing) private var showing
    var body: some View {
        GeometryReader { g in
            let W = g.size.width, H = g.size.height, small = W < Dist.turn, stage = max(small ? 420 : 520, H - Dist.bar - (small ? 190 : 106))
            ScrollView {
                VStack(spacing: 0) {
                    Stage(side: Dist.side(W)).frame(height: stage)
                    Six().padding(.horizontal, Dist.side(W))
                    WebBox(p: .home).frame(height: max(600, webs.tall))
                }.padding(.top, Dist.bar)
            }
            .scrollIndicators(.automatic).contentMargins(.top, Dist.bar, for: .scrollIndicators)
            .onScrollGeometryChange(for: [Int].self) { [Int($0.contentOffset.y / 20) * 20, Int($0.containerSize.height)] } action: { _, z in let top = CGFloat(z[0]) - stage - Dist.bar - (small ? 190 : 106); Webs.shared.seen(top, CGFloat(z[1])) }
        }
        .keeps(app.acct, "timevalue", on: showing)
        .keeps(app.acct, "home", on: showing)
        .keeps(app.acct, "market", on: showing)
        .keeps(app.acct, "marketnow", on: showing)
        .onChange(of: app.acct) { if !HomeModel.shared.told { HomeModel.shared.pick(HomeModel.shared.i) } }   // another account: its line is drawn anew
        .onChange(of: app.play) { if HomeModel.shared.told || HomeModel.shared.i == 2 { HomeModel.shared.pick(0) }; HomeModel.shared.play() }
    }
}
private struct Stage: View {
    let side: CGFloat
    /** From the top of this part to the sentence: the small word is the first text of the page, the sentence stands under it. */
    static let say = Dist.first - Dist.bar + 24, pic = say + 80
    @State private var h = HomeModel.shared
    @Environment(\.showing) private var showing
    var body: some View {
        ZStack(alignment: .topLeading) {
            if h.told { Apart(v: StoryStage(side: side).environment(\.showing, showing)).transition(.opacity) } else {
                ZStack(alignment: .topLeading) { DayChart(side: side).padding(.top, Self.pic).padding(.bottom, 120); Head().padding(.top, Self.say).padding(.horizontal, side) }.transition(.opacity)
                    .accessibilityElement(children: .contain).accessibilityLabel("Your day. Use the arrow keys to move through it, space to play it")
            }
            Stories().padding(.top, Dist.first - Dist.bar - 2).padding(.trailing, side).frame(maxWidth: .infinity, alignment: .trailing)   // in the row of the small word: a long story has the whole width
            VStack { Spacer(minLength: 0); FootRow() }.padding(.horizontal, side).padding(.bottom, 22)
        }
        .onChange(of: showing, initial: true) { _, s in if s { h.begin() } }
    }
}
/** The small word, the sentence and the line under it. They change with the hand, at once. */
private struct Head: View {
    @State private var h = HomeModel.shared
    var body: some View {
        let u = h.under, w = h.word
        VStack(alignment: .leading, spacing: 6) {
            Text(h.say).f(.big).lineLimit(1).fixedSize().accessibilityAddTraits(.isHeader)
            HStack(alignment: .firstTextBaseline, spacing: 0) {
                Text(u.a).f(.text, u.then ? C.ink : C.mute); if !u.v.isEmpty { Text(u.v).f(.text, C.mute).padding(.leading, 9) }
                if !u.made.isEmpty { Triangle(up: u.up).fill(u.up ? C.green : C.red).frame(width: 13, height: 11).padding(.leading, 9).alignmentGuide(.firstTextBaseline) { $0[.bottom] }; Text(u.made).f(.text, C.mute).padding(.leading, 5) }
            }.oneLine()
        }.overlay(alignment: .topLeading) { ZStack(alignment: .leading) { Text(w).f(.note, C.mute).oneLine().id(w).transition(.opacity) }.animation(Move.go(.easeInOut(duration: 0.25)), value: w).offset(y: -24) }
    }
}
private struct Stories: View {
    @State private var h = HomeModel.shared
    var body: some View { HStack(spacing: 24) { Word(n: "Stories", on: h.told) { h.tell() }; ForEach(0..<3, id: \.self) { i in Word(n: HomeModel.names[i], on: !h.told && h.i == i) { h.pick(i) } } } }
    private struct Word: View {
        let n: String, on: Bool, go: () -> Void
        @State private var over = false
        var body: some View { Button(action: go) { Text(n).f(.text, on || over ? C.ink : C.mute, .m).oneLine() }.buttonStyle(Press()).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).accessibilityAddTraits(on ? .isSelected : []) }
    }
}
struct Triangle: Shape { let up: Bool; nonisolated func path(in r: CGRect) -> Path { Path { p in p.move(to: CGPoint(x: r.minX, y: up ? r.maxY : r.minY)); p.addLine(to: CGPoint(x: r.maxX, y: up ? r.maxY : r.minY)); p.addLine(to: CGPoint(x: r.midX, y: up ? r.minY : r.maxY)); p.closeSubpath() } } }
/** Play, and what the five parts had made at that moment. */
private struct FootRow: View {
    @State private var h = HomeModel.shared
    @State private var b = Teller.shared
    @State private var over = false
    var body: some View {
        let runs = h.told ? !b.paused : h.playing, say = h.told ? (runs ? "Stop the stories" : "Go on with the stories") : runs ? "Pause" : "Play the day"
        HStack(alignment: .center, spacing: 20) {
            Button { if h.told { b.pause() } else { h.play() } } label: {
                ZStack { Circle().fill(over ? C.press : C.low); if runs { HStack(spacing: 3.4) { Capsule().frame(width: 2.6, height: 11); Capsule().frame(width: 2.6, height: 11) }.foregroundStyle(C.ink) } else { Glyph(d: "M3.500 1.800v10.400L12 7z", box: 14).fill(C.ink).overlay(Glyph(d: "M3.500 1.800v10.400L12 7z", box: 14).stroke(C.ink, style: StrokeStyle(lineWidth: 1.2, lineJoin: .round))).frame(width: 14, height: 14) } }.frame(width: 44, height: 44).contentShape(Circle())
            }.buttonStyle(Press(to: 0.8)).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).help(say).accessibilityLabel(say)
            ForEach(Array(h.foot.enumerated()), id: \.offset) { _, f in
                HStack(spacing: 0) {
                    Rectangle().fill(C.hair).frame(width: 1, height: 45)
                    VStack(alignment: .leading, spacing: 1) { HStack(spacing: 7) { Circle().fill(f.c).frame(width: 7, height: 7); Text(f.n).f(.note, C.mute) }; Text(f.v).f(.num) }.oneLine().padding(.leading, 20)
                }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine)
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
        let R = Self.rows(Pages.shared.slot(app.acct, "home", Raw.self).m?.j, app.acct), small = W < 1220
        VStack(spacing: 0) {
            Hair()
            Grid(alignment: .topLeading, horizontalSpacing: 20, verticalSpacing: 18) { if small { GridRow { cells(R[0..<3]) }; GridRow { cells(R[3..<6]) } } else { GridRow { cells(R[0..<6]) } } }.padding(.vertical, 20)
            Hair()
        }.onGeometryChange(for: CGFloat.self) { $0.size.width } action: { W = $0 }
    }
    private func cells(_ R: ArraySlice<(String, String, String)>) -> some View {
        ForEach(Array(R), id: \.0) { r in VStack(alignment: .leading, spacing: 0) { Text(r.0).f(.note, C.mute); Text(r.1.isEmpty ? " " : r.1).f(.num).padding(.top, 1); Text(r.2.isEmpty ? " " : r.2).f(.tag, C.mute) }.oneLine().frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine) }
    }
}
