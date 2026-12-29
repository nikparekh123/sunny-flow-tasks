// Where he is: the pages lying over the tabs, and the panel from the bottom.
import SwiftUI

nonisolated enum Row: String, Sendable, CaseIterable { case sold, now, book, movers, markets, economy, next, money
    var title: String { switch self { case .sold: "Calls sold"; case .now: "Right now"; case .book: "Your book"; case .movers: "Movers"; case .markets: "Markets"; case .economy: "Economy"; case .next: "Coming up"; case .money: "Money" } }
}
nonisolated enum Route: Hashable, Sendable { case row(Row), activity, alerts, company(String) }
/** A page with its own number, so the same company can lie twice in the pile. */
struct Leaf: Identifiable, Equatable { let id: Int; let route: Route }

@Observable final class Nav {
    static let shared = Nav()
    var pile: [Leaf] = []
    /** How far the finger has pulled the top page to the right (0 to 1). */
    var pull: CGFloat = 0
    @ObservationIgnored private var n = 0
    func open(_ r: Route) { guard pile.last?.route != r else { return }; n += 1; let l = Leaf(id: n, route: r); withAnimation(Move.go(Move.page)) { pile.append(l) } }
    func back() { guard !pile.isEmpty else { return }; withAnimation(Move.go(Move.page)) { pull = 0; _ = pile.removeLast() } }
    func home() { withAnimation(Move.go(Move.page)) { pile = []; pull = 0 } }
}
/** Slides the page in from the right, and out the same way. */
private struct Slide: ViewModifier {
    let w: CGFloat, pull: CGFloat, top: Bool, under: Bool
    func body(content: Content) -> some View { content.offset(x: under ? -w * 0.24 * (1 - pull) : top ? w * pull : 0).opacity(under ? 0.35 + 0.65 * pull : 1) }
}
/** How wide a page's content is: the phone less 20 at each side. */
extension EnvironmentValues { @Entry var room: CGFloat = 362 }
struct PageHost<Base: View>: View {
    @ViewBuilder let base: Base
    @State private var nav = Nav.shared
    var body: some View {
        GeometryReader { g in
            let w = g.size.width, n = nav.pile.count
            ZStack {
                base.modifier(Slide(w: w, pull: nav.pull, top: false, under: n > 0)).allowsHitTesting(n == 0).accessibilityHidden(n > 0)
                ForEach(Array(nav.pile.enumerated()), id: \.element.id) { i, l in
                    ZStack { Room(); PageFor(route: l.route).equatable() }
                        .modifier(Slide(w: w, pull: nav.pull, top: i == n - 1, under: i < n - 1))
                        .overlay(alignment: .leading) { if i == n - 1 { Color.clear.frame(width: 22).contentShape(Rectangle()).gesture(edge(w)).ignoresSafeArea() } }
                        .transition(.move(edge: .trailing)).accessibilityHidden(i < n - 1).zIndex(Double(i + 1))
                }
            }.environment(\.room, w - 40)
        }
        .ignoresSafeArea()
    }
    /** A pull from the left edge goes back, as everywhere on the phone. */
    private func edge(_ w: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 6, coordinateSpace: .global)
            .onChanged { v in nav.pull = min(1, max(0, v.translation.width / w)) }
            .onEnded { v in if v.translation.width > w * 0.35 || v.predictedEndTranslation.width > w * 0.7 { nav.back() } else { withAnimation(Move.fold) { nav.pull = 0 } } }
    }
}
struct PageFor: View, Equatable {
    let route: Route
    var body: some View {
        switch route {
        case .row(let r): RowPage(row: r)
        case .activity: ActivityPage().equatable()
        case .alerts: AlertsPage().equatable()
        case .company(let t): CompanyPage(t: t).equatable()
        }
    }
}
struct Later: View { let title: String; var body: some View { PageTop(title: title) { Color.clear.frame(height: 10) } } }

/** A page that slid in: an arrow back, its name in the middle, and the content under it. */
struct PageTop<V: View>: View {
    let title: String
    @ViewBuilder let content: V
    @State private var pos = ScrollPosition(y: Debug.y)
    @State private var line = false
    var body: some View {
        ZStack(alignment: .top) {
            ScrollView { VStack(alignment: .leading, spacing: 0) { content }.padding(.horizontal, 20).padding(.top, TopBack.START).padding(.bottom, 56).containerRelativeFrame(.horizontal, alignment: .leading) }.scrollIndicators(.hidden).scrollPosition($pos)
                .onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > 2 } action: { _, l in line = l }
            TopBack(line: line)
            HStack(spacing: 0) {
                Button { Nav.shared.back() } label: { LineIcon(d: Ic.back, size: 24, w: 2.2, color: C.ink).frame(width: 44, height: 44) }.buttonStyle(Press()).accessibilityLabel("Back")
                Spacer(minLength: 0); Text(title).f(.part).accessibilityAddTraits(.isHeader); Spacer(minLength: 0); Color.clear.frame(width: 44, height: 44)
            }
            .frame(height: 44).padding(.top, 60).padding(.horizontal, 12)
        }
        .ignoresSafeArea()
    }
}
