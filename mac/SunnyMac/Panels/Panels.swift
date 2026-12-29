// What opens over the page: Find in the middle, Activity from the right. The page behind gets darker. Escape or a press beside it closes it.
import SwiftUI

struct Panels: View {
    @State private var app = AppState.shared
    var body: some View {
        ZStack(alignment: .topTrailing) {
            if app.activity { Color(0x0A0B0C, 0.5).contentShape(Rectangle()).onTapGesture { app.shut() }.transition(.opacity); ActivityPanel().transition(Move.less ? .identity : .move(edge: .trailing)) }
            if app.find { Color(0x0A0B0C, 0.55).contentShape(Rectangle()).onTapGesture { app.shut() }.transition(.opacity); FindPanel().frame(maxWidth: .infinity).transition(.opacity) }
        }.ignoresSafeArea()
    }
}
/** The system's own glass. The camera of the tests cannot draw it, there it is the plain color under it. */
private struct Pane: ViewModifier {
    func body(content: Content) -> some View { let f = RoundedRectangle(cornerRadius: 26, style: .continuous)
        if Debug.url != nil { content.background(Color(0x28292E, 0.98), in: f).overlay(f.strokeBorder(.white.opacity(0.1))) } else { content.glassEffect(.regular.tint(Color(0x222327, 0.72)), in: f) } }
}
/** Cmd K: a company or a page. The best match first, the arrow keys move, Enter opens. */
struct FindPanel: View {
    struct Hit: Identifiable { let id: String, n: String, r: String, go: () -> Void }
    @State private var q = ""
    @State private var i = 0
    @State private var mouse = false
    @FocusState private var on: Bool
    var body: some View {
        let L = hits
        VStack(spacing: 0) {
            HStack(spacing: 14) {
                LineIcon(d: "M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM10.800 10.800L14.500 14.500", size: 18, w: 1.5, color: C.mute, box: 16)
                TextField("", text: $q, prompt: Text("A company or a page").foregroundStyle(C.mute)).textFieldStyle(.plain).font(Size.part.font(.r)).foregroundStyle(C.ink).focused($on).onSubmit { open(L) }.accessibilityLabel("Find a company or a page")
            }.padding(.horizontal, 22).frame(height: 62)
            Hair(color: .white.opacity(0.1))
            VStack(spacing: 0) {
                if L.isEmpty { Text("Nothing with that name.").f(.text, C.mute).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 14).frame(height: 44) }
                ForEach(Array(L.enumerated()), id: \.element.id) { k, h in
                    HStack { Text(h.n).f(.text, nil, .m); Spacer(minLength: 12); Text(h.r).f(.note, C.ink2) }.lineLimit(1).padding(.horizontal, 14).frame(height: 44).background(.white.opacity(k == i ? 0.12 : 0), in: RoundedRectangle(cornerRadius: 12, style: .continuous)).contentShape(Rectangle())
                        .onContinuousHover { if case .active = $0, mouse { i = k } }.onTapGesture { i = k; open(L) }
                        .accessibilityElement(children: .combine).accessibilityAddTraits(k == i ? [.isButton, .isSelected] : .isButton)
                }
            }.padding(8)
        }
        .frame(width: 600).modifier(Pane()).padding(.top, 112)
        .onAppear { on = true; for a in [AppState.shared.every] { Pages.shared.warm(a.rawValue, "research") }; Task { try? await Task.sleep(for: .milliseconds(350)); mouse = true } }
        .onChange(of: q) { i = 0 }
        .onKeyPress(keys: [.upArrow, .downArrow], phases: [.down, .repeat]) { e in i = min(max(0, L.count - 1), max(0, i + (e.key == .downArrow ? 1 : -1))); return .handled }
        .onKeyPress(.escape) { AppState.shared.shut(); return .handled }
        .accessibilityElement(children: .contain).accessibilityAddTraits(.isModal)
    }
    private func open(_ L: [Hit]) { guard L.indices.contains(i) else { return }; AppState.shared.shut(); L[i].go() }
    private var hits: [Hit] {
        let app = AppState.shared, t = q.trimmingCharacters(in: .whitespaces).lowercased()
        let P = Tab.allCases.map { v in Hit(id: "p\(v)", n: v.name, r: "\u{2318}\(v.rawValue + 1)") { app.go(v) } } + [SundialTab.forecast, .planner, .coverage, .views].map { v in Hit(id: "s\(v)", n: v.name, r: "Page") { app.go(.sundial, v) } }
        let A = Found.all(), C = A.map { x in (x, Hit(id: x.t, n: x.n, r: Fmt.price(x.px)) { app.company(x.t) }) }
        if t.isEmpty { return C.prefix(3).map(\.1) + P.prefix(5) }
        // where the letters stand: the start of the name, the ticker itself, the start of a word, then anywhere
        func at(_ n: String, _ k: String) -> Int? { let n = n.lowercased(), k = k.lowercased(); if k == t { return 0 }; if n.hasPrefix(t) { return 1 }; if n.split(separator: " ").contains(where: { $0.hasPrefix(t) }) { return 2 }; if k.hasPrefix(t) { return 3 }; return n.contains(t) ? 4 : nil }
        return (C.compactMap { x, h in at(x.n, x.t).map { ($0, h) } } + P.compactMap { h in at(h.n, "").map { ($0, h) } }).enumerated().sorted { ($0.element.0, $0.offset) < ($1.element.0, $1.offset) }.prefix(7).map(\.element.1)
    }
}
/** Only trades picked up from IBKR: each account with its last sync, one card per time, the newest first. Nothing can be done from here. */
struct ActivityPanel: View {
    @State private var app = AppState.shared
    @State private var seen = Notices.shared
    @State private var who = Acct.T
    @State private var open: String?
    var body: some View {
        let m = seen.model, q = Days.D(day), all = m?.days.map { $0.of(who) }.filter { $0.n > 0 } ?? [], now = all.first { $0.id == q.iso }, old = all.filter { $0.id < q.iso }.prefix(5), T = m?.days.first { $0.id == q.iso }?.g ?? []
        VStack(spacing: 0) {
            HStack(alignment: .firstTextBaseline) {
                VStack(alignment: .leading, spacing: 4) { Text("Activity").f(.big).accessibilityAddTraits(.isHeader); Text("Trades picked up from IBKR \u{00B7} \(Days.wdays[q.w]) \(q.md)").f(.note, C.mute) }.oneLine()
                Spacer()
                Button { app.shut() } label: { LineIcon(d: Ic.cross, size: 12, w: 1.6, color: C.ink, box: 14).frame(width: 32, height: 32).background(Circle().fill(.white.opacity(0.1))).contentShape(Circle()) }.buttonStyle(Press()).accessibilityLabel("Close").keyboardShortcut(.cancelAction)
            }.padding(EdgeInsets(top: 20, leading: 24, bottom: 16, trailing: 20))
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    if let m {
                        VStack(alignment: .leading, spacing: 6) { ForEach(m.sync, id: \.b) { x in let n = T.filter { $0.b == x.b }.reduce(0) { $0 + $1.n }
                            HStack(spacing: 8) { Circle().fill(late(x.at) ? C.yellow : C.gain).frame(width: 7, height: 7); Text(x.b.name).f(.note, nil, .s); Text("\(n > 0 ? Fmt.many(n, "trade", "trades") : "No trades") today \u{00B7} \(synced(x.at))").f(.note, C.mute) }.oneLine().accessibilityElement(children: .combine) } }
                        if app.accts.contains(.T) { Picker("Whose trades", selection: $who) { Text("All").tag(Acct.T); Text("Sunny").tag(Acct.S); Text("Nicolay").tag(Acct.N) }.pickerStyle(.segmented).labelsHidden().controlSize(.large).tint(C.soft) }
                        HStack(alignment: .firstTextBaseline, spacing: 8) { Text("Today").f(.title); Text(now.map { Fmt.many($0.n, "trade", "trades") } ?? "none").f(.text, C.mute); Spacer(); if let l = m.last, let t = Days.date(l), seen.new(t) { Button { seen.read(l) } label: { Text("Mark all read").f(.note, C.ink2, .m) }.buttonStyle(Press()) } }.oneRow()
                        if let now { VStack(spacing: 10) { ForEach(now.g) { Card(g: $0, new: seen.new($0.t)) } } } else { Text(none).f(.text, C.mute) }
                        VStack(spacing: 10) { ForEach(old) { d in
                            Button { withAnimation(Move.go(Move.open)) { open = open == d.id ? nil : d.id } } label: { HStack(spacing: 8) { Text(Days.wmd(d.id)).f(.text, nil, .s); Spacer(minLength: 8); Text("\(Fmt.many(d.n, "trade", "trades")) \u{00B7} \(Fmt.many(d.c, "company", "companies"))").f(.note, C.mute); if d.g.first.map({ seen.new($0.t) }) ?? false { Dot() } }.oneRow().padding(.horizontal, 18).frame(height: 48).background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(.white.opacity(0.05))).over(18, on: open == d.id ? .white.opacity(0.04) : nil) }.buttonStyle(Press(to: 1)).accessibilityAddTraits(open == d.id ? .isSelected : [])
                            if open == d.id { ForEach(d.g) { Card(g: $0, new: seen.new($0.t)) }.transition(.opacity) }
                        } }
                    }
                }.padding(EdgeInsets(top: 0, leading: 24, bottom: 40, trailing: 24))
            }
        }
        .padding(.top, 56).frame(width: 440).frame(maxHeight: .infinity, alignment: .top).background(Color(0x17181B)).overlay(alignment: .leading) { Rectangle().fill(C.hair).frame(width: 1) }.contentShape(Rectangle())
        .accessibilityElement(children: .contain).accessibilityAddTraits(.isModal).task { await seen.pull() }
    }
    private var none: String { switch app.moment { case .weekend: "Markets are closed."; case .open: "Nothing yet today."; case .pre: "The market opens at 9:30."; case .post: "No trades today." } }
    /** The day belongs to the last session until 4:00 AM. */
    private var day: Date { let t = Days.now(); return app.moment == .post && Days.mins(t) < 240 ? t.addingTimeInterval(-86400) : t }
    private func late(_ t: Date?) -> Bool { app.moment == .open && (t.map { Days.now().timeIntervalSince($0) > 1800 } ?? true) }
    private func synced(_ t: Date?) -> String { guard let t else { return "not synced yet" }; let q = Days.D(t); return "synced \(q == Days.D(Days.now()) ? "" : Days.wdays[q.w] + " ")\(Days.clock(t))" }
    private struct Dot: View { var body: some View { Circle().fill(Color(0x7683A5)).frame(width: 7, height: 7).accessibilityLabel("New") } }
    private struct Card: View {
        let g: ActivityModel.Group, new: Bool
        var body: some View {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 8) { Text(Days.clock(g.t)).f(.note, nil, .s); Text("\(Fmt.many(g.n, "trade", "trades")) \u{00B7} \(g.b.name)").f(.note, C.mute); Spacer(); if new { Dot() } }.oneRow()
                ForEach(Array(g.x.enumerated()), id: \.offset) { i, x in
                    if i > 0 { Hair(color: .white.opacity(0.09)) }
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(alignment: .firstTextBaseline) { Text(x.n).f(.text, nil, .s); Spacer(minLength: 12); Text(Fmt.usd(x.v, plus: true)).f(.text, x.v > 0 ? C.gain : C.ink, .s) }.oneRow()
                        ForEach(x.l, id: \.self) { l in HStack(alignment: .firstTextBaseline, spacing: 8) { Circle().fill(C.mute).frame(width: 4, height: 4).alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] + 4 }; Text(l).f(.note, C.ink2).wraps() } }
                    }.padding(.vertical, 12)
                }
            }.padding(EdgeInsets(top: 14, leading: 18, bottom: 6, trailing: 18)).background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 22, style: .continuous))
        }
    }
}
/** The two small windows of the Help menu. */
struct SheetView: View {
    let s: Sheet
    @Environment(\.dismiss) private var dismiss
    private static let keys: [(String, [(String, String)])] = [
        ("Go", [("Right now, Home, Sundial, Performance, Research", "\u{2318}1 to \u{2318}5"), ("Back from a company", "\u{2318}["), ("Find a company or a page", "\u{2318}K")]),
        ("Show", [("Together, Sunny, Nicolay", "\u{2325}1 to \u{2325}3"), ("Hide amounts", "\u{21E7}\u{2318}H"), ("Copy the numbers", "\u{2318}C"), ("Settings", "\u{2318},")]),
        ("The stories on Home", [("The one before or after", "\u{2191} \u{2193}"), ("Go back in time", "\u{2190} \u{2192}"), ("The next one by hand", "Two fingers")]),
        ("Sundial", [("The company above or below", "\u{2191} \u{2193}"), ("Open its page", "\u{21A9}")]),
        ("Sunny", [("Open from anywhere", "\u{2325} Space"), ("Lock", "\u{2318}L"), ("These keys", "\u{2318}/")])]
    private static let news = ["Home has all the stories, one small mark for each at the top right. Move the mouse on the chart to go back in time.", "Sundial is a list, with the opened position beside it.", "In Performance, drag between two dates to see what each part made.", "Today stands by the clock at the top of the screen, and the Dock counts the steps you reached.", "Touch ID opens it. Without internet you see the last numbers."]
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(s == .keys ? "Keyboard shortcuts" : "What changed").f(.title).padding(.bottom, 18).accessibilityAddTraits(.isHeader)
            if s == .keys {
                VStack(alignment: .leading, spacing: 18) { ForEach(Self.keys, id: \.0) { g in VStack(alignment: .leading, spacing: 0) { Text(g.0).f(.note, C.mute).padding(.bottom, 4); ForEach(g.1, id: \.0) { k in HStack { Text(k.0).f(.text); Spacer(minLength: 24); Text(k.1).f(.text, C.ink2, .m) }.oneRow().frame(height: 30) } } } }
            } else { VStack(alignment: .leading, spacing: 12) { ForEach(Self.news, id: \.self) { Text($0).f(.text, C.ink2).wraps() } } }
            HStack { Spacer(); Button("Done") { dismiss() }.keyboardShortcut(.defaultAction).controlSize(.large) }.padding(.top, 24)
        }.padding(28).frame(width: 460).preferredColorScheme(.dark)
    }
}
/** Performance is the web's page. The drag between two dates is added to its chart. */
struct PerformanceScreen: View { var body: some View { WebBox(p: .performance) } }
