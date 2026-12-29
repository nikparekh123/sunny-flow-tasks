// The one panel from the bottom. It slides up over a darkened page, and goes with its cross, a tap beside it, or a pull down.
//   Sheets.shared.show(.part(0.75)) { MyContent() }     a fixed part of the screen, the content scrolls inside it
//   Sheets.shared.show(.fit) { … }                      as high as its content, at most 88% of the screen
//   Sheets.shared.show(.inset) { … }                    8 points from the edges, as high as its content, the page stays lit
import SwiftUI

nonisolated enum SheetKind: Equatable, Sendable { case part(CGFloat), fit, inset }
@Observable final class Sheets {
    static let shared = Sheets()
    struct Item: Identifiable { let id: Int; let kind: SheetKind; let view: AnyView; let shut: (() -> Void)? }
    private(set) var top: Item?
    @ObservationIgnored private var n = 0
    /** `closed` runs once, however it was closed. */
    func show<V: View>(_ k: SheetKind, closed: (() -> Void)? = nil, @ViewBuilder _ v: () -> V) { n += 1; let i = Item(id: n, kind: k, view: AnyView(v()), shut: closed); top?.shut?(); withAnimation(Move.go(Move.page)) { top = i }; AppState.shared.sheet = true }
    func close() { guard let t = top else { return }; withAnimation(Move.go(Move.page)) { top = nil }; AppState.shared.sheet = false; t.shut?() }
}
struct SheetHost: View {
    @State private var s = Sheets.shared
    @State private var pull: CGFloat = 0
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .bottom) {
                if let t = s.top {
                    Color.black.opacity(t.kind == .inset ? 0.001 : 0.6 * (1 - pull / max(1, g.size.height))).contentShape(Rectangle()).onTapGesture { s.close() }.accessibilityLabel("Close").accessibilityAddTraits(.isButton).transition(.opacity)
                    panel(t, g.size.height).offset(y: pull).transition(.move(edge: .bottom)).id(t.id)
                }
            }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
        }.ignoresSafeArea().onChange(of: s.top?.id) { pull = 0 }
    }
    @ViewBuilder private func panel(_ t: Sheets.Item, _ H: CGFloat) -> some View {
        let inset = t.kind == .inset, shape = UnevenRoundedRectangle(topLeadingRadius: inset ? 30 : 32, bottomLeadingRadius: inset ? 30 : 0, bottomTrailingRadius: inset ? 30 : 0, topTrailingRadius: inset ? 30 : 32, style: .continuous)
        VStack(spacing: 0) {
            if !inset { Capsule().fill(Color(0x3A3C41)).frame(width: 36, height: 5).frame(maxWidth: .infinity).frame(height: 24).contentShape(Rectangle()).gesture(drag).accessibilityHidden(true) }
            t.view
        }
        .modifier(High(k: t.kind, H: H))
        .background(inset ? Color(0x222327) : C.card, in: shape).clipShape(shape)
        .overlay { if inset { shape.strokeBorder(.white.opacity(0.08)) } }
        .padding(inset ? 8 : 0).shadow(color: .black.opacity(inset ? 0.5 : 0), radius: 30, y: 12).accessibilityAddTraits(.isModal)
    }
    private struct High: ViewModifier { let k: SheetKind, H: CGFloat; func body(content: Content) -> some View { switch k { case .part(let p): content.frame(height: H * p, alignment: .top); case .fit: content.frame(maxHeight: H * 0.88).fixedSize(horizontal: false, vertical: true); case .inset: content.frame(maxHeight: H * 0.7).fixedSize(horizontal: false, vertical: true) } } }
    private var drag: some Gesture {
        DragGesture(minimumDistance: 4, coordinateSpace: .global).onChanged { pull = max(0, $0.translation.height) }.onEnded { v in if v.translation.height > 90 || v.predictedEndTranslation.height > 260 { s.close() } else { withAnimation(Move.fold) { pull = 0 } } }
    }
}
/** The round cross of a panel. */
struct CloseX: View { var go: () -> Void = { Sheets.shared.close() }; var body: some View { Button(action: go) { LineIcon(d: Ic.cross, size: 14, w: 1.8, color: C.ink, box: 14).frame(width: 36, height: 36).background(C.raised, in: Circle()).frame(width: 44, height: 44) }.buttonStyle(Press()).accessibilityLabel("Close") } }
/** One of a few choices, as a pill: the picked one is light. */
struct Chip: View {
    let t: String; var n: String = "", on: Bool; let go: () -> Void
    var body: some View { Button(action: go) { HStack(alignment: .firstTextBaseline, spacing: 8) { Text(t).f(.name, on ? C.page : C.ink); if !n.isEmpty { Text(n).f(.text, on ? C.page.opacity(0.6) : C.mute) } }.oneLine().padding(.horizontal, 16).frame(minHeight: 44).background(on ? C.ink : C.raised, in: RoundedRectangle(cornerRadius: 14)) }.buttonStyle(Press()).accessibilityAddTraits(on ? .isSelected : []) }
}
/** Puts its views one after the other and goes on in the next line when a line is full. */
struct Flow: Layout {
    /** `hug`: only as wide as its longest line. */
    var gap: CGFloat = 8, line: CGFloat = 8, hug = false
    private func rows(_ w: CGFloat, _ s: Subviews) -> [(CGPoint, CGSize)] { var x: CGFloat = 0, y: CGFloat = 0, h: CGFloat = 0, o: [(CGPoint, CGSize)] = []; for v in s { let z = v.sizeThatFits(ProposedViewSize(width: w, height: nil)); if x > 0, x + z.width > w + 0.5 { x = 0; y += h + line; h = 0 }; o.append((CGPoint(x: x, y: y), z)); x += z.width + gap; h = max(h, z.height) }; return o }
    func sizeThatFits(proposal p: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize { let w = p.width ?? 362, r = rows(w, subviews); return CGSize(width: !hug && p.width != nil ? p.width! : (r.map { $0.0.x + $0.1.width }.max() ?? 0), height: r.map { $0.0.y + $0.1.height }.max() ?? 0) }
    func placeSubviews(in b: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) { for (v, r) in zip(subviews, rows(b.width, subviews)) { v.place(at: CGPoint(x: b.minX + r.0.x, y: b.minY + r.0.y), proposal: ProposedViewSize(r.1)) } }
}
