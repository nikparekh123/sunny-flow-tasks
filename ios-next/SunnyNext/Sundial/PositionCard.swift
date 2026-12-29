// One position as a tall card. It is drawn again only when its own numbers, view or notes change.
import SwiftUI

struct CardIn: Equatable {
    let n: Pos, m: Mine, rg: [Int: Keep], hz: String?, lead: BigBy, iv: Bool, hot: Bool, when: String, hide: Bool
}
struct PositionCard: View, Equatable {
    let i: CardIn
    @Environment(\.dynamicTypeSize) private var dyn
    nonisolated static func == (a: Self, b: Self) -> Bool { a.i == b.i }
    static let tall: CGFloat = 506
    var body: some View {
        let n = i.n, c = CardText(n, i.m, i.rg, i.hz, when: i.when), g = Cards.gap(n, i.m, i.rg), k = Type.grow(dyn), dl = i.lead == .delta && !i.iv
        let f = i.iv && n.ivX != nil ? Big(l: "IV against its usual", dot: false, v: Fmt.fix(n.ivX!, 1) + "×", c: C.ink, s: "IV \(whole(n.iv.rounded()))% now, usual \(whole((n.ivU ?? 0).rounded()))%", l2: "Delta", v2: Fmt.num(n.d), c2: n.d < 0 ? C.red : C.ink) : dl ? c.delta : c.fair
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                top(c.tags).frame(maxWidth: .infinity, minHeight: 21 * k, alignment: .leading)
                ViewThatFits(in: .horizontal) { name(n, true); name(n, false) }.frame(maxWidth: .infinity, minHeight: 32 * k, alignment: .leading).padding(.top, 12)
                ViewThatFits(in: .horizontal) { since(n, true); since(n, false) }.padding(.top, 6)
                // larger text: three rows instead of three columns, so no label and no price runs off the card
                if k > 1 { VStack(alignment: .leading, spacing: 3) { ForEach(Array(c.q.enumerated()), id: \.offset) { _, q in wide(q) } }.padding(.top, 18) }
                else { Shares3(k: k) { ForEach(Array(c.q.enumerated()), id: \.offset) { _, q in block(q) } }.padding(.top, 28) }
            }.padding(EdgeInsets(top: 22, leading: 22, bottom: 0, trailing: 22))
            Spacer(minLength: 12)
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    HStack(alignment: .firstTextBaseline, spacing: 7) { if f.dot { Circle().fill(C.yellow).frame(width: 7, height: 7).padding(.bottom, 2) }; Text(f.l).f(.text, C.mute).oneLine(); if dl, let g { mark(g) } }
                    Spacer(minLength: 0)
                    HStack(alignment: .firstTextBaseline, spacing: 5) { Text(f.l2).f(.text, C.mute); Text(f.v2).f(.text, f.c2, .m); if !dl, !i.iv, let g { mark(g) } }.oneLine()
                }
                Text(f.v).f(.big, f.c).oneLine()
                keep(f.s, dl ? nil : g).padding(.top, 4)
                VStack(spacing: 2) {
                    row("Analysts, on average", "Analysts", c.tg, c.tgC, c.tgP); row("If it falls 20%", "", c.fall, C.ink, ""); row("Calls protect", "", c.prot, c.protC, c.protTo); row("Hedge, if the market falls", "Hedge, in a fall", c.hb, c.hbC, "")
                }.padding(.top, 14)
            }.padding(22).frame(maxWidth: .infinity, alignment: .leading).background(C.low)
        }
        .frame(height: Self.tall * k).background(C.card).clipShape(RoundedRectangle(cornerRadius: 28))
        .accessibilityElement(children: .ignore).accessibilityLabel(c.say)
    }
    /** His view, and at the right the one warning. The longest way to say it that fits in the line. */
    private func top(_ T: [String]) -> some View {
        // with very large text the warning goes under his view: it is never left out
        ViewThatFits(in: .horizontal) { ForEach(T, id: \.self) { t in HStack(spacing: 8) { ViewTag(v: i.m.v); Spacer(minLength: 0); note(t) } }; VStack(alignment: .leading, spacing: 6) { ViewTag(v: i.m.v); if let t = T.last { note(t) } } }
    }
    private func note(_ t: String) -> some View { HStack(spacing: 7) { Circle().fill(C.yellow).frame(width: 7, height: 7); Text(t).f(.text).oneLine() } }
    /** Name, price and the day's move on one line. When they do not fit, the day's move goes. The name never does. */
    private func name(_ n: Pos, _ day: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            // its place by the size of the position stands before the name
            Text("\(Text("\(n.rk). ").font(Size.part.font(.m)).foregroundStyle(C.mute))\(Text(n.nm))").f(.part); Text(Fmt.price(n.px)).f(.text, nil, .m)
            if day { HStack(alignment: .firstTextBaseline, spacing: 4) { if n.mv != 0 { Triangle(up: n.mv > 0).fill(n.mv > 0 ? C.green : C.red).frame(width: 9, height: 8).alignmentGuide(.firstTextBaseline) { $0[.bottom] + 1 } }; Text(Fmt.pct1(abs(n.mv), plus: false)).f(.text, nil, .m) } }
        }.oneLine()
    }
    private func since(_ n: Pos, _ usd: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 4) { Text("Since bought").f(.text, C.mute); Text(n.up == nil ? "Not in yet" : Fmt.pct1(n.up)).f(.text, n.up == nil ? C.mute : C.tone(n.up), .m); if usd, let u = n.upD { Text("(\(Fmt.usd(u, plus: true)))").f(.text, C.mute) } }.oneLine()
    }
    /** What it is worth at the left and the delta to keep at the right. When both do not fit, Keep goes to the next line. */
    @ViewBuilder private func keep(_ s: String, _ g: Gap?) -> some View {
        let a = Text(s).f(.text, C.mute).oneLine()
        if let g {
            let b = Text("Keep " + (Fmt.num(g.lo) == Fmt.num(g.hi) ? Fmt.num(g.lo) : "\(Fmt.num(g.lo)) to \(Fmt.num(g.hi))")).f(.text, C.mute).oneLine()
            ViewThatFits(in: .horizontal) { HStack(spacing: 0) { a; Spacer(minLength: 10); b }; VStack(alignment: .leading, spacing: 0) { a; b } }
        } else { a }
    }
    private func block(_ q: Block) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(q.l).f(.text, C.mute); Text(q.v).f(.line, q.c); Text(q.s.isEmpty ? " " : q.s).f(.text, C.mute)
            if !q.g.isEmpty { VStack(alignment: .leading, spacing: 0) { ForEach(q.g.components(separatedBy: "\n"), id: \.self) { Text($0).f(.text, q.gc, .m) } }.padding(.top, 5) }
        }.oneLine()
    }
    private func wide(_ q: Block) -> some View {
        let gain = Text(q.g.replacingOccurrences(of: "\n", with: " ")).f(.text, q.gc, .m).oneLine(), l = Text(q.l).f(.text, C.mute).oneLine()
        let v = HStack(alignment: .firstTextBaseline, spacing: 6) { Text(q.v).f(.name, q.c).oneLine(); if !q.s.isEmpty { Text(q.s).f(.text, C.mute).oneLine() } }
        return ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 8) { l; if !q.g.isEmpty { gain }; Spacer(minLength: 0); v }
            VStack(alignment: .leading, spacing: 0) { HStack(alignment: .firstTextBaseline, spacing: 8) { l; Spacer(minLength: 0); v }; if !q.g.isEmpty { gain } }
        }
    }
    /** A label at the left, its value at the right. When a line is too narrow the gray words beside the value go, then the label is said shorter. */
    private func row(_ l: String, _ short: String, _ v: String, _ c: Color, _ s: String) -> some View {
        func one(_ l: String, _ s: String) -> some View { HStack(alignment: .firstTextBaseline, spacing: 0) { Text(l).f(.text, C.mute); Spacer(minLength: 8); HStack(alignment: .firstTextBaseline, spacing: 6) { Text(v).f(.text, c, .m); if !s.isEmpty { Text(s).f(.text, C.mute) } } }.lineLimit(1) }
        return ViewThatFits(in: .horizontal) { one(l, s); one(l, ""); one(short.isEmpty ? l : short, "") }
    }
    /** One small mark beside delta: an arrow for the way it has to go, a check when it is where he wants it. */
    private func mark(_ g: Gap) -> some View { LineIcon(d: g.ok ? "M2 6.4l2.7 2.7L10 3.4" : g.off > 0 ? "M6 1.8v8.4M2.6 6.8L6 10.2l3.4-3.4" : "M6 10.2V1.8M2.6 5.2L6 1.8l3.4 3.4", size: 12, w: 1.8, color: g.ok ? C.gain : i.hot ? C.yellow : C.mute, box: 12).alignmentGuide(.firstTextBaseline) { $0[.bottom] - 1 } }
}
/** The three facts of a card, in the same columns on every card: 78, 92 and the rest, 8 between them. Only when something is wider than
    its column (his larger text) do they share the room by what each needs. */
private struct Shares3: Layout {
    let k: CGFloat
    private func cols(_ s: Subviews, _ W: CGFloat) -> [CGFloat] {
        guard s.count == 3 else { return s.map { _ in (W - 8 * CGFloat(max(0, s.count - 1))) / CGFloat(max(1, s.count)) } }
        let c: [CGFloat] = [78, 92, W - 186], need = s.map { $0.sizeThatFits(.unspecified).width.rounded(.up) }
        if zip(need, c).allSatisfy({ $0 <= $1 }) { return c }
        let left = max(0, W - 16 - need.reduce(0, +)) / 3; return need.map { $0 + left }
    }
    func sizeThatFits(proposal p: ProposedViewSize, subviews s: Subviews, cache: inout ()) -> CGSize { CGSize(width: p.width ?? 282, height: s.map { $0.sizeThatFits(.unspecified).height }.max() ?? 0) }
    func placeSubviews(in b: CGRect, proposal: ProposedViewSize, subviews s: Subviews, cache: inout ()) { var x = b.minX; for (v, w) in zip(s, cols(s, b.width)) { v.place(at: CGPoint(x: x, y: b.minY), proposal: .unspecified); x += w + 8 } }
}
/** How a company does against its industry, and what the economy does to it. The words come from the server. */
nonisolated enum Econ6 {
    static let names = ["Ahead of its industry", "In step with its industry", "Behind its industry", "Helped by rates, oil or spending", "Hurt by rates, prices or spending", "Its industry is slowing"]
    static let color = [Color(0x7BA386), C.mute, C.yellow, Color(0x7BA386), Color(0xDA9092), C.yellow]
}

/** Under the card and its steps: his notes, or the way to add one. */
struct NoteDrawer: View {
    let n: Pos, ready: [Said], L: [Note], book: String, can: Bool
    @Binding var open: Bool
    @State private var typed = ""
    @FocusState private var typing: Bool
    @Environment(\.dynamicTypeSize) private var dyn
    static func height(_ L: [Note], _ open: Bool, _ can: Bool, _ k: CGFloat) -> CGFloat { L.isEmpty && !open ? (can ? 44 : 0) : 10 + L.reduce(0) { $0 + high($1.x, k) } + (open ? 184 * k : 0) + 44 }
    /** A long note goes on in the next line. */
    private static func high(_ x: String, _ k: CGFloat) -> CGFloat { let n = (Size.text.width(x, .m) * k / 150).rounded(.up); return max(40, n * 21 * k + 14) }
    var body: some View {
        if L.isEmpty && !open { if can { Button { flip() } label: { Text("Add a note").f(.text, C.mute).frame(height: 44) }.buttonStyle(Press()).accessibilityLabel("Add a note for \(n.nm)").padding(.leading, 22).frame(maxWidth: .infinity, alignment: .leading) } } else {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(L) { y in line(y) }
                if open {
                    VStack(alignment: .leading, spacing: 10) {
                        Flow(gap: 6, line: 6) { ForEach(ready.filter { r in !L.contains { y in Said.read(y.x).map { $0.a == r.a && $0.u == r.u } ?? false } }, id: \.t) { r in
                            Button { withAnimation(Move.go(Move.fold)) { MineStore.shared.add(book, n.t, r.t) } } label: { Text(r.t).f(.text, nil, .m).oneLine().padding(.horizontal, 12).frame(minHeight: 34).background(.white.opacity(0.08), in: Capsule()) }.buttonStyle(Press())
                        } }
                        TextField("", text: $typed, prompt: Text("Or type it").foregroundStyle(C.mute)).font(Size.text.font()).foregroundStyle(C.ink).tint(C.ink).focused($typing).submitLabel(.done).autocorrectionDisabled()
                            .padding(.horizontal, 14).frame(height: 44).background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 12)).accessibilityLabel("Type a note for \(n.nm)")
                            .onSubmit { let t = Said.tidy(typed); if !t.isEmpty { withAnimation(Move.go(Move.fold)) { MineStore.shared.add(book, n.t, t) }; typed = "" } }
                    }.padding(EdgeInsets(top: 8, leading: 6, bottom: 4, trailing: 6))
                }
                if can { Button { flip() } label: { Text(open ? "Close" : "Add another").f(.text, C.mute).frame(height: 44) }.buttonStyle(Press()).padding(.leading, open ? 6 : 38) }
            }.padding(EdgeInsets(top: 38, leading: 14, bottom: 8, trailing: 14)).frame(maxWidth: .infinity, alignment: .leading)
                .background { let s = UnevenRoundedRectangle(bottomLeadingRadius: 22, bottomTrailingRadius: 22); s.fill(Color(0x17181B)); s.strokeBorder(.white.opacity(0.05)) }
                .padding(.horizontal, 12).padding(.top, -28)
        }
    }
    private func flip() { withAnimation(Move.go(Move.fold)) { open.toggle() }; if !open { typing = false } }
    private func line(_ y: Note) -> some View {
        let x = Said.read(y.x)
        return HStack(spacing: 6) {
            Button { MineStore.shared.end(y.id, done: true) } label: { Tick(on: y.d).frame(width: 32, height: 40) }.buttonStyle(Press()).disabled(!can).accessibilityLabel("Done: \(y.x)")
            Text(y.x).f(.text, y.d ? C.mute : C.ink, .m).strikethrough(y.d).wraps().frame(maxWidth: .infinity, alignment: .leading)
            if open, let x, !y.d, can {
                HStack(spacing: 2) { small("M2 6h8", "Fewer") { MineStore.shared.edit(y.id, x.less.t) }; small("M2 6h8M6 2v8", "More") { MineStore.shared.edit(y.id, x.more.t) } }.padding(2).background(.white.opacity(0.07), in: Capsule())
            }
            if can { Button { MineStore.shared.end(y.id, done: false) } label: { Text("Remove").f(.text, C.mute).oneLine().padding(.horizontal, 8).frame(height: 40) }.buttonStyle(Press()).accessibilityLabel("Remove \(y.x)") }
        }.frame(minHeight: Self.high(y.x, Type.grow(dyn)))
    }
    private func small(_ d: String, _ l: String, _ go: @escaping () -> Void) -> some View { Button(action: go) { LineIcon(d: d, size: 12, w: 1.6, color: C.ink, box: 12).frame(width: 34, height: 32) }.buttonStyle(Press()).accessibilityLabel(l) }
}
struct Tick: View { let on: Bool; var body: some View { ZStack { if on { Circle().fill(C.ink) }; Circle().strokeBorder(on ? C.ink : C.mute, lineWidth: 1.5); LineIcon(d: "M2 5.2l2 2 4-4.4", size: 10, w: 1.6, color: on ? C.page : C.ink.opacity(0.45), box: 10) }.frame(width: 20, height: 20).animation(Move.fade, value: on) } }
