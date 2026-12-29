// Sundial: its four pages and whose numbers. Today is the Mac's own: every company at the left, the opened one beside it. The other three are the web's.
import SwiftUI

struct SundialScreen: View {
    @State private var app = AppState.shared
    @Environment(\.showing) private var showing
    var body: some View {
        VStack(spacing: 0) {
            SubBar()
            ZStack(alignment: .top) {
                Place(on: showing && app.at.view == .today) { Today() }
                Place(on: showing && app.at.view != .today, key: app.at.view.name) { WebBox(p: .sundial).overlay(alignment: .top) { Veil(top: Dist.tabs + Dist.tabsHigh, a: 0, b: 28) } }
            }.frame(maxWidth: .infinity, maxHeight: .infinity)
        }.padding(.top, Dist.tabs)
        .onChange(of: app.at, initial: true) { _, a in if a.tab == .sundial, a.co == nil, a.view != .today { Webs.shared.go(.sundial, "/sundial/" + a.view.name.lowercased()) } }
    }
}
/** Today, Forecast, Planner, Coverage at the left. Together, Sunny, Nicolay at the right. */
private struct SubBar: View {
    @State private var app = AppState.shared
    @Namespace private var ns
    @State private var side = Dist.wide
    var body: some View {
        HStack(spacing: 0) {
            HStack(spacing: 0) { ForEach(SundialTab.allCases, id: \.self) { v in One(v: v, on: app.at.view == v, ns: ns) } }.animation(Move.go(Move.glide), value: app.at.view)
            Spacer(minLength: 20)
            if app.accts.count > 1 { HStack(spacing: 18) { ForEach(app.accts, id: \.self) { a in Who(a: a, on: app.acct == a) { app.acct = a } } } }
        }.padding(.leading, side - 14).padding(.trailing, side).frame(height: Dist.tabsHigh).modifier(StepsBack()).onGeometryChange(for: CGFloat.self) { Dist.side($0.size.width) } action: { side = $0 }
    }
    private struct One: View {
        let v: SundialTab, on: Bool, ns: Namespace.ID
        @State private var over = false
        var body: some View {
            Button { AppState.shared.go(.sundial, v) } label: { Text(v.name).f(.text, on ? .white : over ? C.ink : C.mute, .m).oneLine().padding(.horizontal, 14).frame(height: 32).background { if on { Capsule().fill(C.light).matchedGeometryEffect(id: "p", in: ns) } }.contentShape(Capsule()) }
                .buttonStyle(Press(to: 1)).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).accessibilityAddTraits(on ? .isSelected : [])
        }
    }
    private struct Who: View {
        let a: Acct, on: Bool, go: () -> Void
        @State private var over = false
        var body: some View { Button(action: go) { Text(a.name).f(.text, on || over ? C.ink : C.mute, .m).oneLine().frame(height: 28) }.buttonStyle(Press()).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).help("\(a.name)  \u{2325}\((AppState.shared.accts.firstIndex(of: a) ?? 0) + 1)").accessibilityAddTraits(on ? .isSelected : []) }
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
    @State private var app = AppState.shared
    @State private var live = Live.shared
    @State private var mine = MineStore.shared
    @State private var q = ""
    /** The order of the list, made when he comes to it and kept while he looks: a new price never moves a row. */
    @State private var need: [String] = []
    @State private var rest: [String] = []
    @State private var made = ""
    @FocusState private var focus: Field?
    @Environment(\.showing) private var showing
    private enum Field { case list, find }
    var body: some View {
        let d = Book.model(app.acct), s = app.moment == .open ? live.now : nil, N = (d?.names ?? []).map { $0.live(s, app.acct) }, by = Dictionary(N.map { ($0.t, $0) }, uniquingKeysWith: { a, _ in a }), t = q.trimmingCharacters(in: .whitespaces).lowercased()
        let hit = { (k: String) in by[k].map { t.isEmpty || $0.nm.lowercased().contains(t) || k.lowercased() == t } ?? false }, A = need.filter(hit), B = rest.filter(hit), all = (t.isEmpty ? [String?.none] : []) + (A + B).map { Optional($0) }
        HStack(spacing: 0) {
            VStack(spacing: 0) {
                HStack(spacing: 10) {
                    Glyph(d: "M6 10.500a4.500 4.500 0 1 0 0 -9 4.500 4.500 0 0 0 0 9zM9.300 9.300L12.600 12.600", box: 14).stroke(C.mute, style: StrokeStyle(lineWidth: 1.5, lineCap: .round)).frame(width: 14, height: 14)
                    TextField("", text: $q, prompt: Text("Find a company").foregroundStyle(C.mute)).textFieldStyle(.plain).font(Size.text.font()).foregroundStyle(C.ink).focused($focus, equals: .find).accessibilityLabel("Find a company").onSubmit { if let f = (A + B).first { app.pick = f; focus = .list } }
                    if !q.isEmpty { Button { q = "" } label: { LineIcon(d: Ic.cross, size: 9, w: 1.8, color: C.mute, box: 14).frame(width: 20, height: 20).contentShape(Rectangle()) }.buttonStyle(Press()).accessibilityLabel("Clear") }
                }.padding(.horizontal, 14).frame(height: 36).background(C.low, in: Capsule()).padding(EdgeInsets(top: 28, leading: 28, bottom: 14, trailing: 20))
                ScrollViewReader { r in
                    ScrollView {
                        VStack(alignment: .leading, spacing: 0) {
                            if t.isEmpty { Button { pick(nil) } label: { Text("Today, all together").f(.text, nil, .s).padding(.leading, 26).padding(.trailing, 12).frame(maxWidth: .infinity, alignment: .leading).frame(height: 44).over(12, on: app.pick == nil ? C.picked : nil) }.buttonStyle(Press(to: 1)).id("-") }
                            group("Look at these", A, by, d); group(need.isEmpty ? "All companies" : "Everything else", B, by, d)
                            if A.isEmpty, B.isEmpty, d != nil, !t.isEmpty { Text("No company with that name.").f(.text, C.mute).padding(.horizontal, 26).padding(.vertical, 20) }
                        }.padding(EdgeInsets(top: 0, leading: 20, bottom: 40, trailing: 12))
                    }.tells("today").focusable().focusEffectDisabled().focused($focus, equals: .list)
                        .onChange(of: app.pick) { _, k in if Move.less { r.scrollTo(k ?? "-") } else { withAnimation(Move.menu) { r.scrollTo(k ?? "-") } } }
                }
            }.frame(width: 372).overlay(alignment: .trailing) { Rectangle().fill(C.hair).frame(width: 1) }
            ZStack(alignment: .topLeading) {
                if let k = app.pick, let n = by[k], let d { Position(n: n, d: d).id("\(k)\(app.acct.rawValue)").transition(Opened.one) } else if let d { DayRead(d: d).id("-").transition(Opened.one) }
            }.frame(maxWidth: .infinity, maxHeight: .infinity).background(app.pick == nil ? .clear : C.card).clipped()
        }
        .onKeyPress(keys: [.upArrow, .downArrow], phases: [.down, .repeat]) { e in
            let i = all.firstIndex(of: app.pick) ?? 0, k = min(all.count - 1, max(0, i + (e.key == .downArrow ? 1 : -1))); guard all.indices.contains(k) else { return .ignored }; pick(all[k], focus: false); return .handled
        }
        .onKeyPress(.return) { guard focus != .find, let k = app.pick else { return .ignored }; app.company(k); return .handled }
        .onKeyPress(.escape) { if !q.isEmpty { q = ""; return .handled }; return .ignored }
        .onChange(of: "\(app.acct.rawValue)\(d?.sess ?? "")\(showing)\(d?.names.count ?? 0)", initial: true) { _, k in if showing, let d, made != k { made = k; order(d, N); mine.seed(d) }; if showing { focus = .list } }
        .onChange(of: app.pick) { if let k = app.pick, by[k] == nil, d != nil { app.pick = nil } }
        .onChange(of: app.acct) { if let k = app.pick, !(Book.model(app.acct)?.names.contains { $0.t == k } ?? true) { app.pick = nil } }
        .keeps(app.acct, "sundial", on: showing)
    }
    private func pick(_ k: String?, focus f: Bool = true) { withAnimation(Move.go(Move.open)) { app.pick = k }; if f { focus = .list } }
    /** Steps reached first, then what moved 5% or more, the largest first. The rest as Sundial ranks them. */
    private func order(_ d: SundialModel, _ N: [Pos]) {
        let R = N.map { Book.row($0, d) }, L = R.filter { $0.step || abs($0.mv) >= 5 }.sorted { $0.step != $1.step ? $0.step : abs($0.mv) > abs($1.mv) }.map(\.t); need = L; rest = R.map(\.t).filter { !L.contains($0) }
    }
    @ViewBuilder private func group(_ n: String, _ L: [String], _ by: [String: Pos], _ d: SundialModel?) -> some View {
        if !L.isEmpty, let d {
            HStack(spacing: 5) { Text(n).f(.note, C.mute); Text("\(L.count)").f(.note, C.dim) }.oneLine().padding(EdgeInsets(top: 18, leading: 26, bottom: 6, trailing: 12)).accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
            ForEach(L, id: \.self) { k in if let n = by[k] { Line(r: Book.row(n, d), on: app.pick == k) { pick(k) }.id(k) } }
        }
    }
    private struct Line: View {
        let r: Row1, on: Bool, go: () -> Void
        var body: some View {
            let up = r.mv >= 0
            HStack(spacing: 10) {
                Circle().fill(r.step ? C.yellow : .clear).frame(width: 7, height: 7).frame(width: 8)
                VStack(alignment: .leading, spacing: 0) { Text(r.nm).f(.text, nil, .s); Text(Fmt.price(r.px) + (r.step ? ", step reached" : "")).f(.note, C.mute) }.oneLine()
                Spacer(minLength: 4)
                VStack(alignment: .trailing, spacing: 0) { HStack(spacing: 5) { Triangle(up: up).fill(up ? C.green : C.red).frame(width: 11, height: 9.5); Text(Fmt.fix(abs(r.mv), 1) + "%").f(.text, nil, .m) }; Text(r.go).f(.note, C.mute) }.oneLine()
            }.padding(.leading, 8).padding(.trailing, Dist.inRow).frame(height: Dist.row).over(14, on: on ? C.picked : nil)
                .onTapGesture(count: 2) { AppState.shared.company(r.t) }.simultaneousGesture(TapGesture().onEnded { go() })
                .contextMenu { CoMenuView(t: r.t) }
                .accessibilityElement(children: .ignore).accessibilityLabel("\(r.nm), \(Fmt.price(r.px)), \(up ? "up" : "down") \(Fmt.fix(abs(r.mv), 1)) percent, \(r.step ? "step reached, " : "")\(r.go)").accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton).accessibilityAction { go() }
        }
    }
}
/** What was opened rises six points and fades in. What was there is simply gone. */
enum Opened { static var one: AnyTransition { Move.less ? .identity : .asymmetric(insertion: .modifier(active: Up(p: 0), identity: Up(p: 1)).animation(Move.open), removal: .identity) }
    struct Up: ViewModifier { let p: Double; func body(content: Content) -> some View { content.opacity(p).offset(y: 6 * (1 - p)) } }
}
/** Sundial's read of the day, the five parts, and what to look at. */
private struct DayRead: View {
    let d: SundialModel
    @State private var app = AppState.shared
    @State private var live = Live.shared
    var body: some View {
        let on = app.moment == .open && live.now?.today ?? false, a = app.acct, V = on ? live.now!.parts(a) : (d.legs["d"]?.v.map { $0 ?? 0 } ?? []), all = on ? live.now!.made(a) : d.legs["d"]?.tot ?? 0, mx = max(1, (V + [all]).map(abs).max() ?? 1)
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("Sundial\u{2019}s read, " + stamp).f(.note, C.mute).oneLine()
                Text(Fmt.words(d.read(live.now))).f(.big).wraps().frame(maxWidth: 820, alignment: .leading).padding(.top, 8).accessibilityAddTraits(.isHeader)
                VStack(spacing: 0) {
                    ForEach(Array((V + [all]).enumerated()), id: \.offset) { i, v in
                        if i > 0 { Hair(color: C.ring) }
                        HStack(spacing: 20) {
                            Text(i < V.count ? Part.names[i] : last).f(.text, i < V.count ? C.ink2 : C.ink).oneLine().frame(width: 190, alignment: .leading)
                            Bar(k: v / mx, up: v >= 0)
                            Text(Fmt.usd(v, plus: true)).f(.part, nil, .m).oneLine().frame(minWidth: 84, alignment: .trailing)
                        }.frame(height: 46).accessibilityElement(children: .combine)
                    }
                }.frame(maxWidth: 860).padding(.top, 34)
                VStack(alignment: .leading, spacing: 12) {
                    ForEach(Array(d.marks.enumerated()), id: \.offset) { _, m in
                        HStack(alignment: .firstTextBaseline, spacing: 10) { Circle().fill(m.2 == "r" ? C.red : m.2 == "y" ? C.yellow : C.dim).frame(width: 6, height: 6).alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] + 5 }; Text(m.0).f(.text, C.mute).oneLine(); Text(m.1).f(.text, nil, .m).wraps() }.accessibilityElement(children: .combine)
                    }
                }.padding(.top, 30)
            }.padding(EdgeInsets(top: 40, leading: Dist.beside, bottom: Dist.part, trailing: Dist.beside)).frame(maxWidth: .infinity, alignment: .leading)
        }.tells("today")
    }
    private var today: Bool { d.sess == Days.today() }
    private var last: String { today ? "Today, all five together" : "\(Days.weekday(d.sess)), all five together" }
    private var stamp: String { let at = Pages.shared.slot(app.acct, "sundial", SundialModel.self).at; return today ? at.map { Days.clock($0) } ?? "" : Days.weekday(d.sess) }
    /** From the middle: to the left in red, to the right in green. Numbers change, the bar follows without a movement of its own. */
    private struct Bar: View {
        let k: Double, up: Bool
        var body: some View { GeometryReader { g in let w = g.size.width, b = max(w * 0.004, w / 2 * abs(k)); ZStack(alignment: .topLeading) { Capsule().fill(.white.opacity(0.07)).frame(height: 4).offset(y: 4); Capsule().fill(up ? C.green : C.red).frame(width: b, height: 4).offset(x: up ? w / 2 : w / 2 - b, y: 4); Rectangle().fill(C.ink2).frame(width: 1, height: 12).offset(x: w / 2) } }.frame(height: 12).accessibilityHidden(true) }
    }
}
