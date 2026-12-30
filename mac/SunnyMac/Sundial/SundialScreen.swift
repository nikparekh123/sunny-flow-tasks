// Sundial: its five pages and whose numbers. Today is the Mac's own: every company at the left, the opened one beside it. The other four are the web's.
import SwiftUI

struct SundialScreen: View {
    @State private var app = AppState.shared
    @State private var low = false
    @State private var last = SundialTab.today
    @Environment(\.showing) private var showing
    var body: some View {
        let v = app.at.tab == .sundial && app.at.top ? app.at.view : last   // the page he left keeps its place while it fades
        ZStack(alignment: .top) {
            Place(on: v == .today) { Today() }.padding(.top, Dist.top(low) + Dist.today)
            Place(on: v != .today, key: v == .today ? "" : v.name, web: .sundial) { WebBox(p: .sundial) }.padding(.top, Dist.web)
            Top(low: low)
        }.frame(maxWidth: .infinity, maxHeight: .infinity)
        .onGeometryChange(for: Bool.self) { $0.size.height < Dist.low } action: { low = $0 }
        .onChange(of: app.at, initial: true) { _, a in
            guard a.tab == .sundial, a.co == nil else { return }; if a.view == .today { MineStore.shared.again() } else { Webs.shared.go(.sundial, "/sundial/" + a.view.word) }
            if a.view != last { last = a.view; if a.view != .today { Webs.shared.top(.sundial) }; Ride.shared.back() }   // another tab starts at its top, and the name and whose numbers are back
        }
    }
}
/** The name, whose numbers, and the tabs in one track, all on one line at the left. The hedge at the right end of the tabs. */
private struct Top: View {
    let low: Bool
    @State private var app = AppState.shared
    @Namespace private var ns
    @State private var side = Dist.wide
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 4) {
                Text("Sundial").f(.title).oneLine().frame(height: 26).accessibilityAddTraits(.isHeader)
                if app.accts.count > 1 { HStack(spacing: 18) { ForEach(app.accts, id: \.self) { a in Who(a: a, on: app.acct == a) { app.acct = a } } }.fixedSize() }
            }.frame(height: Dist.head, alignment: .top).geometryGroup().modifier(Goes(from: Dist.top(low)))
            HStack(spacing: 32) {
                HStack(spacing: 0) { ForEach(SundialTab.allCases, id: \.self) { v in One(v: v, on: app.at.view == v, ns: ns) } }.padding(4).background(Color(0x2A2B2E), in: Capsule()).animation(Move.go(Move.glide), value: app.at.view)
                HedgeButton()
            }.frame(height: 40).geometryGroup()
        }.padding(.horizontal, side).padding(.top, Dist.top(low)).modifier(Rides(room: Dist.top(low) + Dist.head - Dist.stays)).onGeometryChange(for: CGFloat.self) { Dist.side($0.size.width) } action: { side = $0 }
    }
    /** It goes up as far as the page is scrolled, never further than its room. */
    private struct Rides: ViewModifier {
        let room: CGFloat
        @State private var ride = Ride.shared
        func body(content: Content) -> some View { content.offset(y: -min(room, ride.y)) }
    }
    /** The name and whose numbers go up under the line of the toolbar, cut there. */
    private struct Goes: ViewModifier {
        let from: CGFloat
        @State private var ride = Ride.shared
        func body(content: Content) -> some View { let y = ride.y, gone = y >= 60; content.clipShape(Under(cut: y > 0 ? Dist.bar - from + y : -400)).opacity(gone ? 0 : 1).allowsHitTesting(!gone).accessibilityHidden(gone) }
    }
    private struct Under: Shape { var cut: CGFloat; var animatableData: CGFloat { get { cut } set { cut = newValue } }; func path(in r: CGRect) -> Path { Path(CGRect(x: r.minX - 60, y: r.minY + cut, width: r.width + 1200, height: max(0, r.height - cut) + 60)) } }
    private struct One: View {
        let v: SundialTab, on: Bool, ns: Namespace.ID
        @State private var over = false
        var body: some View {
            Button { AppState.shared.go(.sundial, v) } label: { Text(v.name).f(.text, on ? C.page : over ? C.ink : C.icon, .m).oneLine().frame(width: 112, height: 32).background { if on { Capsule().fill(C.ink).matchedGeometryEffect(id: "p", in: ns) } }.contentShape(Capsule()) }
                .buttonStyle(Press(to: 1)).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).accessibilityAddTraits(on ? .isSelected : [])
        }
    }
    private struct Who: View {
        let a: Acct, on: Bool, go: () -> Void
        @State private var over = false
        var body: some View { Button(action: go) { Text(a.name).f(.text, on || over ? C.ink : C.mute, .m).oneLine().frame(height: 24) }.buttonStyle(Press()).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).help("\(a.name)  \u{2325}\((AppState.shared.accts.firstIndex(of: a) ?? 0) + 1)").accessibilityAddTraits(on ? .isSelected : []) }
    }
}
/** What the list, the menu bar and the red number share: which companies need a look, and why. */
struct Row1: Identifiable, Equatable { let t: String, nm: String, px: Double, mv: Double, step: Bool, go: String; var id: String { t } }
enum Book {
    static func model(_ a: Acct) -> SundialModel? { Pages.shared.slot(a, "sundial", SundialModel.self).m }
    static func steps(_ d: SundialModel, _ t: String, _ nm: String, px: Double? = nil) -> [S1] { S1.of(d.steps[t], t, nm, MineStore.shared.set[t] ?? d.views[t] ?? .none, px: px) }
    static func row(_ n: Pos, _ d: SundialModel) -> Row1 {
        let m = MineStore.shared.set[n.t] ?? d.views[n.t] ?? .none, lo = m.lo ?? 0, hi = m.hi ?? 0, has = lo > 0 && hi >= lo
        let go = !has ? "No fair value" : n.px < lo ? Cards.sg((lo / n.px - 1) * 100) + " to go" : n.px > hi ? Cards.sg((n.px / hi - 1) * 100).replacingOccurrences(of: "+", with: "") + " past it" : "At fair value"
        return Row1(t: n.t, nm: n.nm, px: n.px, mv: n.mv, step: S1.awake(steps(d, n.t, n.nm)), go: go)
    }
    /** Steps that a close reached and that are not done yet. The red number on the Dock is only this. */
    static func reached(_ a: Acct) -> [(S1, Step)] { guard let d = model(a) else { return [] }; return d.names.flatMap { n in steps(d, n.t, n.nm).flatMap { s in s.hit.map { (s, $0) } } } }
    /** For "Copy the numbers": a table, or one company. */
    static func lines(_ only: String? = nil) -> [[String]] {
        let a = AppState.shared.acct; guard let d = model(a) else { return [] }; let s = AppState.shared.moment == .open ? Live.shared.now : nil
        let N = d.names.map { $0.live(s, a) }.filter { only == nil || $0.t == only }
        if only != nil, N.isEmpty, let q = Live.shared.now?.px[only!] { return [["Company", "Price", "Today"], [Found.names()[only!] ?? only!, Fmt.price(q.px), Fmt.pct1(q.mv)]] }
        return [["Company", "Price", "Today", "Shares", "Calls bought", "Calls sold", "Puts bought", "Delta"]] + N.map { [$0.nm, Fmt.price($0.px), Fmt.pct1($0.mv), Fmt.num($0.sh), Fmt.num($0.cb), Fmt.num($0.cs), Fmt.num($0.ph), Fmt.num($0.d)] }
    }
}

struct Today: View {
    enum Field { case list, find }
    @State private var app = AppState.shared
    @State private var live = Live.shared
    @State private var mine = MineStore.shared
    @State private var look = ListLook.shared
    @State private var facts = Facts.shared
    @State private var q = ""
    /** The order of the list, made when he comes to it, sorts it or picks another account, and kept while he looks: a new price never moves a card. */
    @State private var shelves: [Shelf] = []
    @State private var made = ""
    @State private var tight = false
    @State private var last = (t: "", at: 0.0)
    @FocusState private var focus: Field?
    @Environment(\.showing) private var showing
    var body: some View {
        let d = Book.model(app.acct), on = app.moment == .open && live.now?.today ?? false, s = app.moment == .open ? live.now : nil, N = (d?.names ?? []).map { $0.live(s, app.acct) }, by = Dictionary(N.map { ($0.t, $0) }, uniquingKeysWith: { a, _ in a }), at = Shelf.places(N), t = q.trimmingCharacters(in: .whitespaces).lowercased()
        let hit = { (k: String) in by[k].map { t.isEmpty || $0.nm.lowercased().contains(t) || k.lowercased() == t } ?? false }, S = shelves.map { Shelf(n: $0.n, T: $0.T.filter(hit)) }.filter { !$0.T.isEmpty }, T = S.flatMap(\.T), hc = d?.hz?.card.flatMap { $0.found(t) ? $0.live(s, app.acct) : nil }, all = (t.isEmpty ? [String?.none] : []) + (hc == nil ? [] : [HedgeAt.key]) + T.map { Optional($0) }
        HStack(spacing: 0) {
            VStack(spacing: 0) {
                ListTop(q: $q, tight: tight, focus: $focus) { if let f = hc != nil && !t.isEmpty ? HedgeAt.key : T.first { pick(f) } }.padding(EdgeInsets(top: 28, leading: 20, bottom: 14, trailing: 13))
                ScrollViewReader { r in
                    ScrollView {
                        LazyVStack(alignment: .leading, spacing: 0) {
                            if t.isEmpty { Button { pick(nil) } label: { Text("Today\u{2019}s summary").f(.text, nil, .s).padding(.leading, look.rows ? 26 : 20).padding(.trailing, 12).frame(maxWidth: .infinity, alignment: .leading).frame(height: 44).over(14, on: app.pick == nil ? C.picked : nil) }.buttonStyle(Press(to: 1)).id("-").accessibilityAddTraits(app.pick == nil ? .isSelected : []) }
                            if let hc, let d { heading("Your hedge", nil); hedge(hc, d, on).id(HedgeAt.key) }
                            if let d { ForEach(S) { x in
                                heading(x.n, x.T.count)
                                ForEach(Array(x.T.enumerated()), id: \.element) { i, k in if let n = by[k] { one(CardD(n, d, at[k] ?? 0, today: on)).padding(.top, i > 0 && !look.rows ? 18 : 0).id(k) } }
                            } }
                            if S.isEmpty, hc == nil, d != nil, !t.isEmpty { Text("No company with that name.").f(.text, C.mute).padding(.horizontal, look.rows ? 26 : 20).padding(.vertical, 20) }
                        }.padding(EdgeInsets(top: 0, leading: 20, bottom: 40, trailing: 12))
                    }.tells("list")
                        .onChange(of: app.pick) { _, k in if Move.less { r.scrollTo(k ?? "-") } else { withAnimation(Move.menu) { r.scrollTo(k ?? "-") } } }
                        .onChange(of: "\(look.key)\(look.rows)") { r.scrollTo("-", anchor: .top) }
                }
            }.frame(width: tight ? 330 : 372)
                // the keys belong to the list. What takes them lies behind it, so that a press always reaches the card itself
                .background { Color.clear.contentShape(Rectangle()).focusable().focusEffectDisabled().focused($focus, equals: .list).accessibilityHidden(true) }.overlay(alignment: .trailing) { Rectangle().fill(C.hair).frame(width: 1) }
            ZStack(alignment: .topLeading) {
                if app.pick == HedgeAt.key, let h = d?.hz, h.book.count == 9, h.made.count == 9 { HedgePane(h: h, tight: tight).id("hedge\(app.acct.rawValue)").transition(Opened.one) } else if let k = app.pick, let n = by[k], let d { Position(n: n, d: d, at: at[k] ?? 0, of: N.count, tight: tight).id("\(k)\(app.acct.rawValue)").transition(Opened.one) } else if let d { Summary(d: d, tight: tight) { pick($0) }.id("-").transition(Opened.one) }
            }.frame(maxWidth: .infinity, maxHeight: .infinity).clipped()
        }.padding(.leading, tight ? Dist.small - 20 : Dist.wide - 20)   // the find field, the summary and the cards stand on the line of the name and the tabs
        .onGeometryChange(for: Bool.self) { $0.size.width < Dist.turn } action: { tight = $0 }
        .onKeyPress(keys: [.upArrow, .downArrow], phases: [.down, .repeat]) { e in
            guard focus != nil else { return .ignored }   // he is writing a note, or on a slider: those keys are theirs
            let i = all.firstIndex(of: app.pick) ?? 0, k = min(all.count - 1, max(0, i + (e.key == .downArrow ? 1 : -1))); guard all.indices.contains(k) else { return .ignored }; pick(all[k], focus: false); return .handled
        }
        .onKeyPress(.return) { guard focus == .list, let k = app.pick, k != HedgeAt.key else { return .ignored }; app.company(k); return .handled }
        .onKeyPress(.escape) { if !q.isEmpty { q = ""; return .handled }; return .ignored }
        .onChange(of: "\(app.acct.rawValue)\(d?.sess ?? "")\(showing)\(d?.names.count ?? 0)", initial: true) { _, k in if showing, let d, made != k { made = k; shelves = Shelf.of(N, d, look.by, look.up); mine.seed(d) }; if showing { focus = .list } }
        .onChange(of: look.key) { if let d { shelves = Shelf.of(N, d, look.by, look.up) } }
        .onChange(of: app.pick) { if let k = app.pick, d != nil, k == HedgeAt.key ? d?.hz?.card == nil : by[k] == nil { app.pick = nil } }
        .onChange(of: app.acct) { if let k = app.pick, let m = Book.model(app.acct), k == HedgeAt.key ? m.hz?.card == nil : !m.names.contains(where: { $0.t == k }) { app.pick = nil } }
        .task(id: "\(showing)\(Days.today())\(N.count)\(d?.hz?.card?.tk ?? "")") { if showing { await facts.pull(N.map(\.t) + (d?.hz?.card.map { [$0.tk] } ?? [])) } }
        .keeps(app.acct, "sundial", on: showing)
    }
    private func pick(_ k: String?, focus f: Bool = true) { withAnimation(Move.go(Move.open)) { app.pick = k }; if f { focus = .list } }
    private func heading(_ n: String, _ many: Int?) -> some View {
        HStack(spacing: 5) { Text(n).f(.note, C.mute); if let many { Text("\(many)").f(.note, C.dim) } }.oneLine().padding(EdgeInsets(top: 20, leading: look.rows ? 26 : 20, bottom: look.rows ? 6 : 10, trailing: 12)).accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
    }
    private func hedge(_ c: HedgeC, _ d: SundialModel, _ now: Bool) -> some View {
        let w = HedgeSays(c, when: now || d.sess == Days.today() ? "today" : Days.weekday(d.sess)), on = app.pick == HedgeAt.key, M = facts.month(c.tk, c.px, day: now ? Days.today() : d.sess)
        return Button { pick(HedgeAt.key) } label: { Group { if look.rows { HedgeRow(w: w, on: on).equatable() } else { HedgeCard(w: w, month: M, on: on, tight: tight).equatable() } } }
            .buttonStyle(Press(to: 1)).accessibilityElement(children: .ignore).accessibilityLabel(w.say).accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton).accessibilityAction { pick(HedgeAt.key) }
    }
    @ViewBuilder private func one(_ c: CardD) -> some View {
        let on = app.pick == c.t
        // one press opens it here, a second one right after it opens its own page
        Button { let now = ProcessInfo.processInfo.systemUptime, twice = last.t == c.t && now - last.at < NSEvent.doubleClickInterval; last = (c.t, now); if twice { app.company(c.t) } else { pick(c.t) } } label: { Group { if look.rows { CompanyRow(c: c, on: on).equatable() } else { CompanyCard(c: c, on: on, tight: tight).equatable() } }.contentShape(Rectangle()) }
            .buttonStyle(Press(to: 1)).contextMenu { CoMenuView(t: c.t) }
            .accessibilityElement(children: .ignore).accessibilityLabel(c.said).accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton).accessibilityAction { pick(c.t) }
    }
}
/** What was opened rises six points and fades in. What was there is simply gone. */
enum Opened { static var one: AnyTransition { Move.less ? .identity : .asymmetric(insertion: .modifier(active: Up(p: 0), identity: Up(p: 1)).animation(Move.open), removal: .identity) }
    struct Up: ViewModifier { let p: Double; func body(content: Content) -> some View { content.opacity(p).offset(y: 6 * (1 - p)) } }
}
