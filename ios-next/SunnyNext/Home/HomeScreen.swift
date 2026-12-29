// Home on the phone: the chart fills most of the screen and stands still. The rows slide over it and it fades away behind them.
import SwiftUI

struct HomeScreen: View, Equatable {
    let on: Bool
    nonisolated static func == (a: Self, b: Self) -> Bool { a.on == b.on }
    @State private var app = AppState.shared
    @State private var nav = Nav.shared
    @State private var banner = Banner()
    @State private var sc = Scrolled()
    @State private var pos = ScrollPosition(y: Debug.y)
    @State private var menu = false
    @Environment(\.scenePhase) private var phase
    var body: some View {
        let a = app.every, m = app.moment, home = Pages.shared.slot(a, "home", HomeModel.self), rows = Pages.shared.slot(a, "phone", PhoneModel.self), time = Pages.shared.slot(a, "timevalue", TimeModel.self), now = Pages.shared.slot(a, "marketnow", StoriesModel.self), all = Pages.shared.slot(a, "market", StoriesModel.self)
        GeometryReader { g in
            let H = g.size.height, st = max(360, min(680, H - 326))
            ZStack(alignment: .top) {
                BannerView(b: banner).frame(height: st).background(alignment: .bottom) { Fun(on: on).frame(height: st + 60) }.modifier(FadeUnder(sc: sc, st: st)).padding(.top, 104).silent(true)   // a picture; its words are on the button over it
                ScrollView {
                    VStack(spacing: 0) {
                        Color.clear.frame(height: 104 + st + 8).contentShape(Rectangle())
                            .onTapGesture { p in if p.y > 104 + st - 36, p.x < 170, let d = Dots.hit(p.x - 20, banner) { banner.go(d) } else { banner.next() } }
                            .accessibilityElement().accessibilityLabel(says(home.m, m)).accessibilityAddTraits(.isButton).accessibilityHint("Shows the next story")
                        Rows(p: rows.m, sold: time.m?.line(app.hide) ?? "Time value", m: m, hide: app.hide, w: g.size.width).equatable()
                    }.padding(.bottom, 112).containerRelativeFrame(.horizontal)
                }
                .scrollIndicators(.hidden).scrollPosition($pos)
                .onScrollGeometryChange(for: CGFloat.self) { ($0.contentOffset.y + $0.contentInsets.top).rounded() } action: { _, y in sc.y = max(0, y); hold() }
                HomeHead(sc: sc, st: st, home: home, a: a, m: m, menu: $menu)
            }
        }
        .ignoresSafeArea()
        .keeps(a, "home", HomeModel.self, on: on).keeps(a, "phone", PhoneModel.self, on: on).keeps(a, "timevalue", TimeModel.self, on: on).keeps(a, "marketnow", StoriesModel.self, on: on).keeps(a, "market", StoriesModel.self, on: on)
        .onChange(of: key(home, now, all, a, m), initial: true) { if let h = home.m { banner.feed = h.feed(m, a, app.hide, now: HomeModel.late(now.at) ? [] : now.m?.S ?? [], all: all.m?.S ?? []) } }
        .onChange(of: on, initial: true) { hold() }.onChange(of: nav.pile.isEmpty) { hold() }.onChange(of: phase) { hold() }
        .onChange(of: app.top) { withAnimation(Move.go(Move.page)) { pos.scrollTo(edge: .top) } }
        .task(id: "\(m.rawValue)\(on)") { while m == .open, on, !Task.isCancelled { banner.seconds(Days.left()); try? await Task.sleep(for: .seconds(1)) }; banner.seconds("") }   // the last ten minutes count down by the second
    }
    private func key(_ s: Slot<HomeModel>, _ n: Slot<StoriesModel>, _ l: Slot<StoriesModel>, _ a: Acct, _ m: Moment) -> String { "\([s.at, n.at, l.at].map { $0?.timeIntervalSince1970 ?? 0 })\(a.rawValue)\(m.rawValue)\(app.phase.rawValue)\(app.hide)" }
    private func hold() { banner.hold(!on || sc.y > 330 || !nav.pile.isEmpty || phase == .background) }
    private func says(_ h: HomeModel?, _ m: Moment) -> String {
        guard let h else { return "Home" }; let f = h.feed(m, app.every, app.hide, now: Pages.shared.slot(app.every, "marketnow", StoriesModel.self).m?.S ?? [])
        return (f.turns.map { t in [t.name, app.hide ? "amounts hidden" : Fmt.full(t.value), t.today.replacingOccurrences(of: "▲ ", with: "up ").replacingOccurrences(of: "▼ ", with: "down ")].filter { !$0.isEmpty }.joined(separator: ", ") } + ([f.heaps.odd].compactMap { $0 } + (f.heaps.clock[app.phase.rawValue] ?? []).prefix(5) + f.heaps.home.prefix(5) + f.heaps.now.prefix(5)).filter { !app.hide || !$0.usd }.map { Fmt.words($0.w) }).joined(separator: ". ")
    }
}
/** As the page moves up the chart fades, blurs, and is gone where the rows are. */
private struct FadeUnder: ViewModifier {
    let sc: Scrolled, st: CGFloat
    /** The kind of story stands above the picture and fades with it. */
    private static let up: CGFloat = 24
    func body(content: Content) -> some View {
        let y = sc.y, t = min(1, max(0, y / 340)), e = t * t * (3 - 2 * t), sh = y * 0.1, edge = st + 8 - y + sh
        content.mask(alignment: .top) { if y > 1 { VStack(spacing: 0) { Color.black.frame(height: max(0, edge - 130 + Self.up)); LinearGradient(colors: [.black, .clear], startPoint: .top, endPoint: .bottom).frame(height: max(0, min(124, edge - 6))); Color.clear }.offset(y: -Self.up) } else { Color.black.padding(-60) } }
            .opacity(1 - 0.94 * e).blur(radius: (e * 10).rounded() / 2).offset(y: -sh)
    }
}
private struct HomeHead: View {
    let sc: Scrolled, st: CGFloat, home: Slot<HomeModel>, a: Acct, m: Moment
    @Binding var menu: Bool
    @State private var app = AppState.shared
    var body: some View {
        let h = home.m, k = HomeModel.part(m)
        ZStack(alignment: .top) {
            HeadBack(sc: sc, st: st)
            if menu { Color.black.opacity(0.001).contentShape(Rectangle()).onTapGesture { shut() }.accessibilityHidden(true) }
            HStack(spacing: 0) {
                HeadValue(sc: sc, value: h?.accts[a.rawValue].map { app.hide ? Fmt.dots : Banner.cash($0) } ?? "", small: h.map { $0.small($0.of[""], $0.of[""]?.line[k] != nil ? k : "pre", app.hide) } ?? "")
                Button { withAnimation(Move.go(.timingCurve(0.22, 1, 0.36, 1, duration: 0.28))) { menu.toggle() } } label: { Glyph(d: Ic.dots).fill(C.icon).frame(width: 20, height: 20).frame(width: 44, height: 44) }.buttonStyle(Press()).accessibilityLabel("More")
                Button { app.hide.toggle() } label: { ZStack { LineIcon(d: Ic.eye, size: 20, w: 1.8, color: C.mute); if app.hide { LineIcon(d: Ic.slash, size: 20, w: 1.8, color: C.mute) } }.opacity(app.hide ? 1 : 0.8).frame(width: 44, height: 44) }.buttonStyle(Press()).accessibilityLabel(app.hide ? "Show numbers" : "Hide numbers")
                Bell()
            }.padding(.leading, 20).padding(.trailing, 10).frame(height: 44).padding(.top, 60)
            if menu { MoreMenu(shut: shut).padding(.trailing, 16).padding(.top, 106).frame(maxWidth: .infinity, alignment: .trailing).transition(.opacity.combined(with: .offset(y: 8))) }
        }
    }
    private func shut() { withAnimation(Move.go(Move.fade)) { menu = false } }
}
private struct HeadBack: View {
    let sc: Scrolled, st: CGFloat
    /** The bar and its line come in as the rows reach it. */
    var body: some View { let p = min(1, max(0, (sc.y - (st - 44)) / 40)); TopBack(line: true).opacity(p).allowsHitTesting(p > 0.9) }
}
private struct HeadValue: View {
    let sc: Scrolled, value: String, small: String
    var body: some View { HeadLine(value: value, small: small).opacity(min(1, max(0, (sc.y - 300) / 120))).allowsHitTesting(false).accessibilityHidden(true) }
}
/** The value and the day, next to the three buttons: when it is too long the percent goes first, then "this month". */
private struct HeadLine: View {
    let value: String, small: String
    var body: some View { ViewThatFits(in: .horizontal) { line(small); line(small.noShare); line(small.split(separator: " ").prefix(2).joined(separator: " ")) }.frame(maxWidth: .infinity, alignment: .leading) }
    private func line(_ small: String) -> some View {
        let up = small.hasPrefix("▲"), dn = small.hasPrefix("▼")
        return HStack(spacing: 0) {
            Text(value); if up || dn { Triangle(up: up).fill(up ? C.green : C.red).frame(width: 9, height: 8).padding(.leading, 8) }
            Text(" " + (up || dn ? String(small.dropFirst(2)) : small))
        }.font(Size.text.font(fixed: true)).foregroundStyle(C.ink2).oneLine()
    }
}
/** The bell stands at the same spot on every page. Its dot says there is something new. */
struct Bell: View {
    @State private var news = News.shared
    var body: some View {
        Button { Nav.shared.open(.activity) } label: {
            LineIcon(d: Ic.bell, size: 20, w: 1.8, color: C.icon).frame(width: 44, height: 44).overlay(alignment: .topLeading) { if news.unread > 0 { Circle().fill(C.red).frame(width: 7, height: 7).offset(x: 25, y: 10) } }
        }.buttonStyle(Press()).accessibilityLabel(news.unread > 0 ? "Activity, \(news.unread) new" : "Activity")
    }
}
@Observable final class News { static let shared = News(); var unread = 0 }

private struct MoreMenu: View {
    let shut: () -> Void
    @State private var app = AppState.shared
    var body: some View {
        VStack(spacing: 0) {
            row("Notifications", C.ink2) { shut(); Nav.shared.open(.alerts) } end: { LineIcon(d: Ic.right, size: 16, w: 2, color: C.mute) }
            row("Snow and confetti", C.ink2) { withAnimation(Move.go(Move.fade)) { app.fun.toggle() } } end: { Toggled(on: app.fun) }.accessibilityValue(app.fun ? "On" : "Off")
            row("Sign out", C.loss) { shut(); Session.shared.leave() } end: { EmptyView() }
        }.padding(6).frame(width: 220).background(C.raised, in: RoundedRectangle(cornerRadius: 18)).shadow(color: .black.opacity(0.5), radius: 20, y: 16)
    }
    private func row<E: View>(_ t: String, _ c: Color, _ go: @escaping () -> Void, @ViewBuilder end: () -> E) -> some View {
        Button(action: go) { HStack { Text(t).f(.text, c); Spacer(minLength: 0); end() }.padding(.horizontal, 12).frame(minHeight: 46) }.buttonStyle(RowPress(radius: 12))
    }
}
struct Toggled: View { let on: Bool; var body: some View { Capsule().fill(on ? C.gain : .white.opacity(0.14)).frame(width: 38, height: 24).overlay(alignment: .leading) { Circle().fill(on ? C.page : C.ink2).frame(width: 18, height: 18).offset(x: on ? 17 : 3) }.accessibilityHidden(true) } }

/** The card when something needs him, and the rows. Their order never changes, only their answers do. Every row is 82 high and its gray
    line is always one line (Nik, 28 Dec, D12): two facts when they fit up to the arrow, else the first one. All gray lines have one size:
    15, or larger with his own text size as far as every line still fits. */
private struct Rows: View, Equatable {
    let p: PhoneModel?, sold: String, m: Moment, hide: Bool, w: CGFloat
    nonisolated static func == (a: Self, b: Self) -> Bool { a.m == b.m && a.sold == b.sold && a.hide == b.hide && a.w == b.w && a.p?.key == b.p?.key }
    @Environment(\.dynamicTypeSize) private var dyn
    var body: some View {
        let t = p?.at(m), room = w - 128, n = t?.need
        let S: [Row: String] = [
            .sold: Self.line(sold, "", room), .now: Self.line(t?.now?.say, t?.now?.brief, room), .book: Self.line(t?.book.say, "", room), .movers: Self.line(t?.movers.say, "", room), .markets: Self.line(t?.markets.say, "", room),
            .economy: Self.line(p?.econ?.say, p?.econ?.brief, room), .next: Self.line(t?.next.say, t?.next.brief, room), .money: Self.line(hide ? "Realized and unrealized" : p.map { Fmt.words($0.money.say) }, "", room)]
        let under = n.map { Self.line($0.s, "", room) }, most = (S.values + [under ?? ""]).map { Type.width($0, 15, .r) }.max() ?? 0
        let size = min(15 * Type.grow(dyn), max(15, (15 * (room - 1) / max(1, most) * 2).rounded(.down) / 2))
        VStack(spacing: 0) {
            if let n, let under {
                Button { Nav.shared.open(.company(n.to)) } label: {
                    HStack(spacing: 14) { Circle().fill(n.c == "r" ? C.red : n.c == "g" ? C.green : C.yellow).frame(width: 9, height: 9).frame(width: 22); words(n.t, under, size, 2); chev }.padding(.vertical, 12).padding(.leading, 16).padding(.trailing, 14).frame(minHeight: 72)
                        .background(C.card, in: RoundedRectangle(cornerRadius: 18))
                }.buttonStyle(Press(to: 0.75)).padding(.top, 8).padding(.horizontal, 16)
            }
            VStack(spacing: 0) {
                row(.sold, Ic.sold, S, size); if m == .open { row(.now, Ic.now, S, size) }
                row(.book, Ic.book, S, size); row(.movers, Ic.movers, S, size); row(.markets, Ic.markets, S, size)
                row(.economy, Ic.economy, S, size); row(.next, Ic.next, S, size); row(.money, Ic.money, S, size)
            }.padding(.top, 10).padding(.horizontal, 16)
        }
    }
    /** The whole line, else its first fact, else the short way to say it. A date holds a comma too, so a line with a short way is never cut at one. */
    nonisolated static func line(_ s: String?, _ brief: String?, _ room: CGFloat) -> String {
        guard let s, !s.isEmpty else { return " " }
        let b = brief ?? "", cut = [", ", ". "].compactMap { s.range(of: $0)?.lowerBound }.min() ?? s.endIndex, first = b.isEmpty ? String(s[..<cut]) : b
        return MainActor.assumeIsolated { Type.width(s, 15, .r) } <= room - 1 ? s : first
    }
    private var chev: some View { LineIcon(d: Ic.right, size: 16, w: 2.4, color: C.dim) }
    /** The gray line's size is worked out above, so it does not grow a second time here. */
    private func words(_ a: String, _ b: String, _ size: CGFloat, _ gap: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: gap) { Text(a).home(18, .s, 23).wraps(); Text(b).home(size, .r, 20, C.mute).environment(\.dynamicTypeSize, .large).lineLimit(1) }.frame(maxWidth: .infinity, alignment: .leading).multilineTextAlignment(.leading)
    }
    private func row(_ r: Row, _ ic: String, _ S: [Row: String], _ size: CGFloat) -> some View {
        Button { Nav.shared.open(.row(r)) } label: { HStack(spacing: 14) { FillIcon(d: ic, size: 22, color: C.mute); words(r.title, S[r] ?? " ", size, 4); chev }.padding(.leading, 16).padding(.trailing, 14).frame(height: 82) }.buttonStyle(RowPress())
    }
}
