// One position as a tall card. It is drawn again only when its own numbers, view or notes change.
import SwiftUI

struct CardIn: Equatable {
    let n: Pos, m: Mine, rg: [Int: Keep], hz: String?, lead: BigBy, iv: Bool, hot: Bool, when: String, hide: Bool
}
struct PositionCard: View, Equatable {
    let i: CardIn
    @Environment(\.dynamicTypeSize) private var dyn
    nonisolated static func == (a: Self, b: Self) -> Bool { a.i == b.i }
    static let tall: CGFloat = 556
    var body: some View {
        let n = i.n, c = CardText(n, i.m, i.rg, i.hz, when: i.when), g = Cards.gap(n, i.m, i.rg), k = Type.grow(dyn), dl = i.lead == .delta && !i.iv
        let f = i.iv && n.ivX != nil ? Big(l: "IV against its usual", dot: false, v: Fmt.fix(n.ivX!, 1) + "×", c: C.ink, s: "IV \(whole(n.iv.rounded()))% now, usual \(whole((n.ivU ?? 0).rounded()))%", l2: "Delta", v2: Fmt.num(n.d), c2: n.d < 0 ? C.red : C.ink) : dl ? c.delta : c.fair
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                ViewThatFits(in: .horizontal) { HStack(spacing: 10) { tag; Spacer(minLength: 10); warn(c.tag) }; VStack(alignment: .leading, spacing: 4) { tag; warn(c.tag) } }.lineLimit(1).frame(minHeight: 20 * k, alignment: .topLeading)
                HStack(spacing: 10) {
                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        Text(n.nm).f(23, .s, 32, tr: -0.02); Text(Fmt.price(n.px)).f(15, .m, 20)
                        HStack(alignment: .firstTextBaseline, spacing: 4) { if n.mv != 0 { Triangle(up: n.mv > 0).fill(n.mv > 0 ? C.green : C.red).frame(width: 9, height: 8) }; Text(Fmt.pct(abs(n.mv), plus: false)).f(15, .m, 20) }
                    }.lineLimit(1).fit(0.72)
                    Spacer(minLength: 0)
                    Text("\(n.rk)").f(16, .s, 22).padding(.horizontal, 9).frame(minWidth: 32, minHeight: 32).background(.white.opacity(0.08), in: Capsule())
                }.padding(.top, 12)
                HStack(spacing: 4) { Text("Since bought").f(15, .r, 20, C.mute); Text(n.up == nil ? "Not in yet" : Fmt.pct1(n.up)).f(15, .s, 20, n.up == nil ? C.mute : C.tone(n.up)); if let u = n.upD { Text("(\(Fmt.usd(u, plus: true)))").f(15, .r, 20, C.mute) } }.fit(0.8).padding(.top, 8)
                Shares3 { ForEach(Array(c.q.enumerated()), id: \.offset) { _, q in block(q) } }.padding(.top, 28)
            }.lineLimit(1).padding(EdgeInsets(top: 26, leading: 22, bottom: 22, trailing: 22))
            Spacer(minLength: 0)
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    HStack(spacing: 7) { if f.dot { Circle().fill(C.yellow).frame(width: 7, height: 7) }; Text(f.l).f(15, .r, 20, C.mute); if dl, let g { mark(g) } }
                    Spacer(minLength: 0)
                    HStack(spacing: 5) { Text(f.l2).f(15, .r, 20, C.mute); Text(f.v2).f(15, .s, 20, f.c2); if !dl, !i.iv, let g { mark(g) } }
                }
                Text(f.v).f(60, .s, 62, tr: -0.04, f.c).fit(0.7)
                HStack(spacing: 10) { Text(f.s); Spacer(minLength: 0); if !dl, let g { Text("Keep " + (Fmt.num(g.lo) == Fmt.num(g.hi) ? Fmt.num(g.lo) : "\(Fmt.num(g.lo)) to \(Fmt.num(g.hi))")) } }.f(15, .r, 20, C.mute).fit(0.85).padding(.top, 4)
                VStack(spacing: 3) {
                    row("Analysts, on average", c.tg, c.tgC, c.tgP); row("If it falls 20%", c.fall, C.ink, ""); row("Calls protect", c.prot, c.protC, c.protTo); row("Hedge, if the market falls", c.hb, c.hbC, "")
                }.padding(.top, 14)
            }.lineLimit(1).padding(EdgeInsets(top: 22, leading: 22, bottom: 24, trailing: 22)).frame(maxWidth: .infinity, alignment: .leading).background(C.low)
        }
        .frame(height: Self.tall * k).background(C.card).clipShape(RoundedRectangle(cornerRadius: 28))
        .accessibilityElement(children: .ignore).accessibilityLabel(c.say)
    }
    @ViewBuilder private func warn(_ t: String) -> some View { if !t.isEmpty { HStack(spacing: 7) { Circle().fill(C.yellow).frame(width: 7, height: 7); Text(t).f(15, .r, 20) }.fixedSize() } }
    @ViewBuilder private var tag: some View {
        ViewTag(v: i.m.v, size: 15, w: .s, none: "No view set")
    }
    private func block(_ q: Block) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(q.l).f(15, .r, 20, C.mute); Text(q.v).f(18, .s, 24, tr: -0.015, q.c).padding(.top, 2); Text(q.s.isEmpty ? " " : q.s).f(15, .r, 20, C.mute); Text(q.g.isEmpty ? " " : q.g.replacingOccurrences(of: Fmt.minus + "$", with: Fmt.minus + "\u{2060}$")).f(15, .s, 20, q.gc).lineLimit(2).fixedSize(horizontal: false, vertical: true).padding(.top, 6)
        }.fit(0.9).frame(maxWidth: .infinity, alignment: .leading)
    }
    private func row(_ l: String, _ v: String, _ c: Color, _ s: String) -> some View { HStack(spacing: 6) { Text(l).f(15, .r, 20, C.mute); Spacer(minLength: 4); Text(v).f(15, .s, 20, c); if !s.isEmpty { Text(s).f(15, .r, 20, C.mute) } }.fit(0.72) }
    /** One small mark beside delta: an arrow for the way it has to go, a check when it is where he wants it. */
    private func mark(_ g: Gap) -> some View { LineIcon(d: g.ok ? "M2 6.4l2.7 2.7L10 3.4" : g.off > 0 ? "M6 1.8v8.4M2.6 6.8L6 10.2l3.4-3.4" : "M6 10.2V1.8M2.6 5.2L6 1.8l3.4 3.4", size: 12, w: 1.8, color: g.ok ? C.gain : i.hot ? C.yellow : C.mute, box: 12) }
}
/** The three facts of a card. The middle one, which holds a range of strikes, is wider. */
private struct Shares3: Layout {
    private func w(_ i: Int, _ n: Int, _ W: CGFloat) -> CGFloat { let u = (W - 8 * CGFloat(n - 1)) / (n == 3 ? 3.3 : CGFloat(max(1, n))); return n == 3 && i == 1 ? u * 1.3 : u }
    func sizeThatFits(proposal p: ProposedViewSize, subviews s: Subviews, cache: inout ()) -> CGSize { let W = p.width ?? 281; return CGSize(width: W, height: s.indices.map { s[$0].sizeThatFits(ProposedViewSize(width: w($0, s.count, W), height: nil)).height }.max() ?? 0) }
    func placeSubviews(in b: CGRect, proposal: ProposedViewSize, subviews s: Subviews, cache: inout ()) { var x = b.minX; for i in s.indices { let q = w(i, s.count, b.width); s[i].place(at: CGPoint(x: x, y: b.minY), proposal: ProposedViewSize(width: q, height: nil)); x += q + 8 } }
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
    static func height(_ notes: Int, _ open: Bool, _ can: Bool, _ k: CGFloat) -> CGFloat { notes == 0 && !open ? (can ? 44 : 0) : 10 + CGFloat(notes) * 40 + (open ? 184 * k : 0) + 44 }
    var body: some View {
        if L.isEmpty && !open { if can { Button { flip() } label: { Text("Add a note").f(15, .r, 20, C.mute).frame(height: 44) }.buttonStyle(Press()).accessibilityLabel("Add a note for \(n.nm)").padding(.leading, 22).frame(maxWidth: .infinity, alignment: .leading) } } else {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(L) { y in line(y) }
                if open {
                    VStack(alignment: .leading, spacing: 10) {
                        Flow(gap: 6, line: 6) { ForEach(ready.filter { r in !L.contains { y in Said.read(y.x).map { $0.a == r.a && $0.u == r.u } ?? false } }, id: \.t) { r in
                            Button { withAnimation(Move.go(Move.fold)) { MineStore.shared.add(book, n.t, r.t) } } label: { Text(r.t).f(15, .m, 20).padding(.horizontal, 12).frame(height: 34).background(.white.opacity(0.08), in: Capsule()) }.buttonStyle(Press())
                        } }
                        TextField("", text: $typed, prompt: Text("Or type it").foregroundStyle(C.mute)).font(Type.font(15, .r)).foregroundStyle(C.ink).tint(C.ink).focused($typing).submitLabel(.done).autocorrectionDisabled()
                            .padding(.horizontal, 14).frame(height: 44).background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 12)).accessibilityLabel("Type a note for \(n.nm)")
                            .onSubmit { let t = Said.tidy(typed); if !t.isEmpty { withAnimation(Move.go(Move.fold)) { MineStore.shared.add(book, n.t, t) }; typed = "" } }
                    }.padding(EdgeInsets(top: 8, leading: 6, bottom: 4, trailing: 6))
                }
                if can { Button { flip() } label: { Text(open ? "Close" : "Add another").f(15, .r, 20, C.mute).frame(height: 44) }.buttonStyle(Press()).padding(.leading, open ? 6 : 38) }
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
            Text(y.x).f(15, .m, 20, y.d ? C.mute : C.ink).strikethrough(y.d).lineLimit(2).fit(0.8).frame(maxWidth: .infinity, alignment: .leading)
            if open, let x, !y.d, can {
                HStack(spacing: 2) { small("M2 6h8", "Fewer") { MineStore.shared.edit(y.id, x.less.t) }; small("M2 6h8M6 2v8", "More") { MineStore.shared.edit(y.id, x.more.t) } }.padding(2).background(.white.opacity(0.07), in: Capsule())
            }
            if can { Button { MineStore.shared.end(y.id, done: false) } label: { Text("Remove").f(15, .r, 20, C.mute).padding(.horizontal, 8).frame(height: 40) }.buttonStyle(Press()).accessibilityLabel("Remove \(y.x)") }
        }.lineLimit(1).frame(height: 40)
    }
    private func small(_ d: String, _ l: String, _ go: @escaping () -> Void) -> some View { Button(action: go) { LineIcon(d: d, size: 12, w: 1.6, color: C.ink, box: 12).frame(width: 34, height: 32) }.buttonStyle(Press()).accessibilityLabel(l) }
}
struct Tick: View { let on: Bool; var body: some View { ZStack { if on { Circle().fill(C.ink) }; Circle().strokeBorder(on ? C.ink : C.mute, lineWidth: 1.5); LineIcon(d: "M2 5.2l2 2 4-4.4", size: 10, w: 1.6, color: on ? C.page : C.ink.opacity(0.45), box: 10) }.frame(width: 20, height: 20).animation(Move.fade, value: on) } }
