// The hedge, opened: what a fall costs with it and without it, and four facts. The same numbers as on the web. It only shows, nothing in it can trade.
import SwiftUI

struct HedgeWindow: View {
    @State private var app = AppState.shared
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        let d = Book.model(app.acct), h = d?.hz ?? Book.model(app.every)?.hz
        VStack(alignment: .leading, spacing: 0) {
            if let h, h.book.count == 9, h.made.count == 9 { HedgeInside(h: h, keys: true) } else { Text("Hedge").f(.title); Text("No hedge is known right now.").f(.text, C.ink2).padding(.top, 6) }
            HStack { Spacer(); Button("Done") { dismiss() }.keyboardShortcut(.defaultAction).controlSize(.large) }.padding(.top, 26)
        }.padding(28).frame(width: 880, alignment: .leading).background(C.card).preferredColorScheme(.dark)
    }
}
/** What it says, in its window and beside Sundial's list. */
struct HedgeInside: View {
    let h: Hedge
    /** In its window the arrow keys move the fall at once. Beside the list they stay the list's. */
    var keys = false
    @State private var a = 10.0
    @State private var drawn: CGFloat = Move.less ? 1 : 0
    @FocusState private var on: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 0) { inside(h) }.onAppear { if keys { on = true }; if !Move.less { withAnimation(.timingCurve(0.4, 0, 0.2, 1, duration: 1.3).delay(0.16)) { drawn = 1 } } }
    }
    private static func at(_ L: [Double], _ a: Double) -> Double { let k = min(7, Int(a / 2.5)), t = a / 2.5 - Double(k); return L[k] + (L[k + 1] - L[k]) * t }
    @ViewBuilder private func inside(_ h: Hedge) -> some View {
        // losses are drawn downwards from today's zero. When the hedge makes more than the book loses, its line rises above it
        let N0 = h.book.map { -$0 }, N1 = zip(h.book, h.made).map { -($0 + $1) }, start = h.z == "start", v0 = Self.at(N0, a), v1 = Self.at(N1, a), low = Fmt.fix(a, a == a.rounded() ? 0 : 1)
        Text(h.name).f(.title).accessibilityAddTraits(.isHeader)
        Text(Fmt.words(h.long)).f(.text, C.ink2).wraps().padding(.top, 4)
        HStack(alignment: .top, spacing: 40) {
            VStack(alignment: .leading, spacing: 0) {
                Text("If \(h.tk) falls \(low)% in a day").f(.note, C.mute).oneLine()
                Text(Fmt.usd(-(start ? v0 : v1), plus: true)).f(.big, nil, .s).oneLine().padding(.top, 2)
                Text("\(Fmt.usd(-(start ? v1 : v0), plus: true)) \(start ? "with the hedge on" : "without the hedge")").f(.text, C.mute).oneLine().padding(.top, 2)
                Spacer(minLength: 20)
                Text(h.k).f(.text, h.z == "on" ? C.mute : C.yellow).wraps()
                if !h.stay { HStack(spacing: 3) { ForEach(0..<20, id: \.self) { i in Capsule().fill(start || h.z != "close" && i < h.gone ? .white.opacity(0.12) : h.z == "close" ? .white.opacity(0.3) : h.z == "on" ? C.green : C.yellow).frame(height: 4) } }.padding(.top, 12).accessibilityHidden(true) }
            }.frame(width: 230, alignment: .leading)
            chart(h, N0, N1, v0, v1, start)
        }.frame(height: 270).padding(.top, 26)
        Hair().padding(.top, 26)
        HStack(alignment: .top, spacing: 24) { ForEach(Array(h.R.enumerated()), id: \.offset) { _, r in VStack(alignment: .leading, spacing: 2) { Text(r.l).f(.note, C.mute); Text(Fmt.words(r.v)).f(.part); Text(Fmt.words(r.s)).f(.note, C.mute) }.wraps().frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine) } }.padding(.top, 22)
    }
    private func chart(_ h: Hedge, _ N0: [Double], _ N1: [Double], _ v0: Double, _ v1: Double, _ start: Bool) -> some View {
        let top = min(0, (N0 + N1).min() ?? 0), low = max(1, (N0 + N1).max() ?? 1), H: CGFloat = 236
        return GeometryReader { g in
            let W = g.size.width, X = { (q: Double) in CGFloat(q / 20) * W }, Y = { (v: Double) in 7 + CGFloat((v - top) / (low - top)) * (H - 14) }, y0 = Y(v0), y1 = Y(v1), gap = Fmt.usd(v0 - v1, plus: true), gw = Size.text.width(gap, .s)
            ZStack(alignment: .topLeading) {
                Canvas { c, _ in
                    let P = { (L: [Double]) -> Path in var p = Path(); p.addLines(L.enumerated().map { CGPoint(x: X(Double($0) * 2.5), y: Y($1)) }); return p }; var s = P(N1); for i in N0.indices.reversed() { s.addLine(to: CGPoint(x: X(Double(i) * 2.5), y: Y(N0[i]))) }; s.closeSubpath()
                    c.fill(s, with: .linearGradient(Gradient(colors: [C.green.opacity(0.02), C.green.opacity(start ? 0.14 : 0.3)]), startPoint: .zero, endPoint: CGPoint(x: W, y: 0)))
                    c.stroke(P(N0), with: .color(C.mute), style: StrokeStyle(lineWidth: 2, lineJoin: .round)); c.stroke(P(N1), with: .color(C.ink), style: StrokeStyle(lineWidth: 2.6, lineCap: .round, lineJoin: .round, dash: start ? [1, 7] : []))
                }.frame(height: H).mask(alignment: .leading) { Rectangle().frame(width: (W + 12) * drawn).padding(.vertical, -12) }
                Rectangle().fill(C.green.opacity(0.6)).frame(width: 2, height: abs(y0 - y1)).position(x: X(a), y: (y0 + y1) / 2)
                Circle().fill(C.ink.opacity(0.14)).frame(width: 24, height: 24).position(x: X(a), y: y1); Circle().fill(C.ink).frame(width: 14, height: 14).position(x: X(a), y: y1); Circle().fill(C.mute).frame(width: 8, height: 8).position(x: X(a), y: y0)
                Text(gap).f(.text, C.green, .s).oneLine().position(x: X(a) + (X(a) + 14 + gw > W ? -14 - gw / 2 : 14 + gw / 2), y: (y0 + y1) / 2)
                ForEach([0, 5, 10, 15, 20], id: \.self) { q in Text(q == 0 ? "\(h.tk) now" : "\u{2212}\(q)%").f(.note, C.mute).oneLine().frame(width: 80, alignment: q == 0 ? .leading : q == 20 ? .trailing : .center).position(x: q == 0 ? 40 : q == 20 ? W - 40 : X(Double(q)), y: H + 20) }
                MouseAt { p in if let p { move(p.x, W) } }.frame(height: H).accessibilityHidden(true)
            }.contentShape(Rectangle()).gesture(DragGesture(minimumDistance: 0).onChanged { move($0.location.x, W) })
        }.frame(height: 270).focusable().focusEffectDisabled().focused($on).onMoveCommand { m in if m == .left || m == .down { a = max(1, a - 0.5) } else if m == .right || m == .up { a = min(20, a + 0.5) } }
            .accessibilityElement(children: .ignore).accessibilityLabel("How far \(h.tk) falls").accessibilityValue("\(Fmt.fix(a, 1)) percent, \(Fmt.usd(-(start ? v0 : v1), plus: true))").accessibilityAdjustableAction { a = min(20, max(1, a + ($0 == .increment ? 0.5 : -0.5))) }
    }
    private func move(_ x: CGFloat, _ W: CGFloat) { a = (min(20, max(1, Double(x / max(1, W)) * 20)) * 2).rounded() / 2 }
}
