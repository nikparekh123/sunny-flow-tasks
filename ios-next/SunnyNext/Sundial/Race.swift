// One company's steps, drawn as a race standing up: the goal on top with the profit there, the steps under it, today at the bottom,
// and under today what is done. In a row of Coverage and in the opened position. It only shows. Nothing here can place an order.
import SwiftUI

/** A checkered flag on every strike. The last one is white, the ones on the way are gray and smaller. */
struct Flag: View {
    let last: Bool
    var body: some View {
        let k: CGFloat = last ? 4 : 3, w = k * 5, h = k * 3, H: CGFloat = last ? 28 : 21, c = last ? C.ink : C.mute
        Canvas { g, _ in
            g.stroke(Path(CGRect(x: 0.5, y: 1.5, width: w - 1, height: h - 1)), with: .color(c), lineWidth: 1)
            for y in 0..<3 { for x in 0..<5 where (x + y) % 2 == 0 { g.fill(Path(CGRect(x: CGFloat(x) * k, y: 1 + CGFloat(y) * k, width: k, height: k)), with: .color(c)) } }
            g.fill(Path(roundedRect: CGRect(x: w, y: 0, width: 2, height: H), cornerRadius: 1), with: .color(c))
        }.frame(width: w + 2, height: H).accessibilityHidden(true)
    }
}
struct Ladder: View {
    let s: S1, hide: Bool; var bg = C.card
    @State private var all = false
    private static let rail = Color.white.opacity(0.16)
    var body: some View {
        let o = s.o, W = o.steps.filter { $0.st != .reached }, near = Array(W.prefix(3)), rest = Array(W.dropFirst(3)), top = near.last?.p ?? s.i.px, far = rest.isEmpty ? [] : o.sets.filter { $0.k > top }, close = rest.isEmpty ? o.sets : o.sets.filter { $0.k <= top }
        VStack(spacing: 0) {
            if let g = o.goal {
                line(72, up: nil, down: Self.rail) { Flag(last: true).padding(.vertical, 4).background(bg).frame(width: 24, alignment: .center) } two: { two(S1.pr(g.p), "Goal", C.ink, C.ink2) } end: { Text(Fmt.usd(g.all, plus: true)).f(.line, g.all < 0 ? C.loss : C.gain).oneLine() }
            }
            if !rest.isEmpty {
                Button { withAnimation(Move.go(Move.fold)) { all.toggle() } } label: {
                    HStack(spacing: 0) {
                        Color.clear.frame(width: 42); Text(all ? "Show less" : "\(rest.count) more \(rest.count == 1 ? "step" : "steps")").f(.name, C.ink2); Spacer(minLength: 0)
                        LineIcon(d: "M5 9l7 7 7-7", size: 16, w: 2.4, color: C.mute).rotationEffect(.degrees(all ? 180 : 0))
                    }.frame(minHeight: 56).background(alignment: .leading) { Path { p in p.move(to: CGPoint(x: 12, y: 8)); p.addLine(to: CGPoint(x: 12, y: 80)) }.stroke(Self.rail, style: StrokeStyle(lineWidth: 2, dash: [4, 5])).frame(width: 24).clipped().accessibilityHidden(true) }.contentShape(Rectangle())
                }.buttonStyle(Press()).accessibilityValue(all ? "Open" : "Closed")
                if all { rows(rest, far).transition(.opacity) }
            }
            rows(near, close); rows(s.hit, [])
            line(68, up: Self.rail, down: o.done.isEmpty ? nil : C.ink) { Circle().fill(C.ink).frame(width: 14, height: 14).frame(width: 24) } two: { two(S1.pr(StepsRules.whole(s.i.px)), "Today", C.ink, C.ink2) } end: { EmptyView() }
            rows(o.done, [])
        }
    }
    private enum One: Identifiable { case step(Step), strike(SetK); var p: Double { switch self { case .step(let x): x.p; case .strike(let k): k.k } }; var id: String { switch self { case .step(let x): "s\(x.n)"; case .strike(let k): "k\(k.k)" } } }
    private func rows(_ A: [Step], _ K: [SetK]) -> some View {
        let L = (A.map(One.step) + K.filter { $0.k != s.o.goal?.p }.map(One.strike)).sorted { $0.p > $1.p }
        return ForEach(L) { x in
            switch x {
            case .step(let x):
                let on = x.st == .reached || x.st == .next, r = x.p / s.i.px, c = x.st == .done ? C.ink : Self.rail
                line(68, up: c, down: c) { StepDot(st: x.st, s: 24, n: x.n, bg: bg).background(Circle().fill(bg).padding(-4)) } two: { two(S1.pr(x.p), S1.and(x.q, x.u), x.st == .done ? C.mute : C.ink, on ? C.ink2 : C.mute) }
                    end: { if x.st == .reached { ViewThatFits(in: .horizontal) { Text(s.over(x.p).isEmpty ? "Reached" : S1.cap(s.over(x.p))).f(.text, C.yellow, .m).oneLine(); Text("Reached").f(.text, C.yellow, .m).oneLine() } } else { let far = Fmt.fix((r - 1) * 100, r >= 2 ? 0 : 1) + "%"; ViewThatFits(in: .horizontal) { Text(x.st == .done ? "Done" : r < 1 ? "Above it now" : far + " away").f(.text, C.mute).oneLine(); Text(x.st == .done ? "Done" : r < 1 ? "Above" : far).f(.text, C.mute).oneLine() } } }
            case .strike(let k):
                line(48, up: Self.rail, down: Self.rail) { Flag(last: false).padding(.vertical, 3).background(bg).frame(width: 24, alignment: .leading) } two: { Text("\(S1.pr(k.k)) strike").f(.name, C.ink2).oneLine() } end: { Text("\(Fmt.com(k.q)) missing").f(.text, C.mute).oneLine() }
            }
        }
    }
    /** Every stop is two clean lines: the price, and under it what it is. It never breaks inside "282 shares, 3 puts". */
    private func two(_ a: String, _ b: String, _ c: Color, _ d: Color) -> some View { VStack(alignment: .leading, spacing: 0) { Text(a).f(.name, c); Text(b).f(.text, d) }.oneLine() }
    /** One line of the race. The rail runs behind it from the line above to the line below. */
    private func line<M: View, T: View, E: View>(_ h: CGFloat, up: Color?, down: Color?, @ViewBuilder mark: () -> M, @ViewBuilder two: () -> T, @ViewBuilder end: () -> E) -> some View {
        HStack(spacing: 0) { mark().frame(width: 42, alignment: .leading); two().layoutPriority(1); Spacer(minLength: 8); end() }
            .frame(minHeight: h).background(alignment: .leading) { VStack(spacing: 0) { (up ?? .clear); (down ?? .clear) }.frame(width: 2).padding(.leading, 11).accessibilityHidden(true) }.accessibilityElement(children: .combine)
    }
}
/** Everything about one company's steps, for the phone. The name stands above it. */
struct StepDetail: View, Equatable {
    let s: S1, hide: Bool; var bg = C.card
    nonisolated static func == (a: Self, b: Self) -> Bool { a.s == b.s && a.hide == b.hide }
    var body: some View {
        let o = s.o, t = s.hit.first ?? s.next, past = o.state == "past"
        VStack(alignment: .leading, spacing: 0) {
            Group {
                if past, let k = o.sets.first { head("Past the strike", true, S1.pr(k.k), ["\(Fmt.com(o.miss)) shares still missing", s.over(k.k)].filter { !$0.isEmpty }.joined(separator: ", ")) }
                else if let t, !s.quiet { let r = t.st == .reached; head(r ? "Reached" : "Next step", r, S1.pr(t.p), [S1.and(t.q, t.u), r ? s.over(t.p) : S1.away(o.away)].filter { !$0.isEmpty }.joined(separator: ", ")) }
                else { Text(o.say).f(.text, C.ink2).wraps() }
                if o.out > 0 { Text("Over the limit, so every step is smaller. \(Fmt.com(o.out)) shares are left out.").f(.text, C.ink2).wraps().padding(.top, 12) }
            }
            Hair().padding(.top, 18)
            let L = [("Calls sold", o.cs), ("Shares held", s.i.sh)] + (s.i.cb > 0 ? [("Calls bought", s.i.cb)] : []) + [("Missing", o.miss)]
            let one = { (x: (String, Double)) in VStack(alignment: .leading, spacing: 2) { Text(x.0).f(.text, C.mute); Text(Fmt.com(x.1)).f(.name) }.oneLine().accessibilityElement(children: .combine) }
            // side by side, or two and two when the phone is narrow or the text larger
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: 0) { ForEach(Array(L.enumerated()), id: \.offset) { i, x in if i > 0 { Spacer(minLength: 10) }; one(x) } }
                Grid(alignment: .topLeading, horizontalSpacing: 28, verticalSpacing: 12) { ForEach(Array(stride(from: 0, to: L.count, by: 2)), id: \.self) { i in GridRow { one(L[i]); if i + 1 < L.count { one(L[i + 1]) } } } }
            }.padding(.top, 16)
            Hair().padding(.top, 14); Ladder(s: s, hide: hide, bg: bg).padding(.top, 6)
            if !o.steps.isEmpty { Hair().padding(.top, 6); HStack(alignment: .firstTextBaseline, spacing: 0) { Text("Cost of the shares").f(.text, C.mute); Spacer(minLength: 12); Text(Fmt.usd(o.cost)).f(.name).oneLine() }.padding(.top, 14).accessibilityElement(children: .combine) }
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
    private func head(_ a: String, _ y: Bool, _ b: String, _ c: String) -> some View { VStack(alignment: .leading, spacing: 0) { Text(a).f(.text, y ? C.yellow : C.mute, y ? .m : .r); Text(b).f(.num).padding(.top, 2); Text(c).f(.text, C.ink2).wraps() }.accessibilityElement(children: .combine) }
}
