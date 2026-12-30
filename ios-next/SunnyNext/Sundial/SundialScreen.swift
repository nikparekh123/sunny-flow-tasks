// Sundial on the phone: Today, Forecast, Planner and Coverage. A tab stays alive once it was opened, in the place he left it.
import SwiftUI

/** When IBKR was last asked, for each account. */
nonisolated struct SyncModel: PageModel { let at: [Date]; init(_ j: J) { at = j["sync"].a.compactMap { $0["at"].str.flatMap { Days.date($0) } } } }

struct SundialScreen: View, Equatable {
    let on: Bool
    nonisolated static func == (a: Self, b: Self) -> Bool { a.on == b.on }
    @State private var app = AppState.shared
    @State private var seen: Set<SundialTab> = [AppState.shared.sundial]
    @State private var sc = Scrolled()
    @State private var ys: [SundialTab: CGFloat] = [:]
    @Environment(\.scenePhase) private var phase
    var body: some View {
        let a = app.acct, s = Pages.shared.slot(a, "sundial", SundialModel.self), t = app.sundial
        ZStack(alignment: .top) {
            tab(.today) { TodayTab(a: a, y: move(.today)).equatable() }
            tab(.forecast) { ForecastTab(a: a, y: move(.forecast)).equatable() }
            tab(.planner) { PlannerTab(a: a, y: move(.planner)).equatable() }
            tab(.coverage) { CoverageTab(a: a, y: move(.coverage)).equatable() }
            SundialTop(sc: sc, on: on)
        }
        .ignoresSafeArea()
        .keeps(a, "sundial", SundialModel.self, on: on).keeps(a, "forecast", ForecastModel.self, on: on && t != .coverage).keeps(a, "activity", SyncModel.self, on: on && t == .today).keeps(a, "look", LookModel.self, on: on && t == .planner)
        .onChange(of: s.at, initial: true) { if let m = s.m { MineStore.shared.seed(m) } }
        .onChange(of: t) { _, n in seen.insert(n); sc.y = ys[n] ?? 0 }
        .task(id: "\(on)\(phase == .active)") { if on, phase == .active { try? await Task.sleep(for: .seconds(0.45)); if !Task.isCancelled { await MineStore.shared.pull() } } }
        .task { Pages.shared.warm(a, "sundial", SundialModel.self); Pages.shared.warm(a, "activity", SyncModel.self); Pages.shared.warm(a, "forecast", ForecastModel.self); Pages.shared.warm(a, "look", LookModel.self); for t in SundialTab.allCases { try? await Task.sleep(for: .seconds(0.6)); seen.insert(t) } }   // the other pages are made one by one before he presses them
    }
    @ViewBuilder private func tab<V: View>(_ t: SundialTab, @ViewBuilder _ v: () -> V) -> some View { if seen.contains(t) || app.sundial == t { v().swap(app.sundial == t, up: on && app.sundial == t) } }
    private func move(_ t: SundialTab) -> (CGFloat) -> Void { { y in ys[t] = y; if app.sundial == t { sc.y = y } } }
}
/** Tells a page of Sundial that it comes on screen, or leaves, without drawing it again. */
struct Comes: View {
    let t: SundialTab, go: (Bool, Bool) -> Void
    @State private var app = AppState.shared
    var body: some View { Color.clear.onChange(of: app.at(t), initial: true) { was, n in go(was, n) }.accessibilityHidden(true) }
}
/** "IBKR checked", and at the right end of that line the hedge check's circle. While the check runs it opens over the line, as wide as the card. */
private struct TodayCheck: View {
    let text: String, live: Bool, c: Check?, go: () -> Void
    @State private var app = AppState.shared
    @State private var ck = Checker.shared
    var body: some View {
        let runs = c.map { ck.c?.id == $0.id && ck.k > 0 && ck.k < $0.rest } ?? false
        HStack(spacing: 8) { Circle().fill(live ? C.gain : C.mute).frame(width: 8, height: 8); Text(text).f(.text, C.icon).wraps() }.opacity(text.isEmpty || runs ? 0 : 1).animation(Move.go(.easeOut(duration: 0.25)), value: runs)
            .padding(.trailing, 44).frame(maxWidth: .infinity, minHeight: 32, alignment: .leading).overlay { CheckStrip(c: c, on: app.at(.today), go: go) }
    }
}
/** Only this small view asks whether the page is scrolled. */
private struct SundialTop: View { let sc: Scrolled, on: Bool; var body: some View { PhoneTop(line: sc.line, on: on) } }

/** A page of Sundial: 120 down, 20 at the sides, and room for the bar. */
struct TabScroll<V: View>: View {
    var side: CGFloat = 20, gap: CGFloat = 0
    let y: (CGFloat) -> Void
    /** A row to bring under the top bar. It empties itself. */
    var go: Binding<String> = .constant("")
    @ViewBuilder let content: V
    @State private var pos = ScrollPosition(y: Debug.y)
    var body: some View {
        ScrollViewReader { to in ScrollView { VStack(alignment: .leading, spacing: gap) { content }.padding(.horizontal, side).padding(.top, TopBack.START).padding(.bottom, 128).coordinateSpace(.named("sun")).containerRelativeFrame(.horizontal, alignment: .leading) }
            .scrollIndicators(.hidden).scrollPosition($pos).scrollDismissesKeyboard(.interactively)
            .onScrollGeometryChange(for: CGFloat.self) { ($0.contentOffset.y + $0.contentInsets.top).rounded() } action: { _, v in y(max(0, v)) }
            .task { if Debug.y > 0 { try? await Task.sleep(for: .seconds(1)); pos.scrollTo(y: Debug.y) } }
            .onChange(of: go.wrappedValue) { _, id in guard !id.isEmpty else { return }; withAnimation(Move.go(.smooth(duration: 0.5))) { to.scrollTo(id, anchor: UnitPoint(x: 0.5, y: 0.15)) }; go.wrappedValue = "" }
        }
    }
}
struct TodayTab: View, Equatable {
    let a: Acct, y: (CGFloat) -> Void
    nonisolated static func == (a: Self, b: Self) -> Bool { a.a == b.a }
    @State private var app = AppState.shared
    @State private var mine = MineStore.shared
    @State private var p = Picks.shared
    @State private var pos = ScrollPosition(y: Debug.y)
    @State private var row = ScrollPosition(idType: String.self)
    @State private var ord = Order()
    /** Where the row of cards begins on the page. */
    @State private var cards: CGFloat = 0
    @FocusState private var typing: Bool
    @Environment(\.dynamicTypeSize) private var dyn
    var body: some View {
        let s = Pages.shared.slot(a, "sundial", SundialModel.self), sync = Pages.shared.slot(a, "activity", SyncModel.self).m, chk = Pages.shared.slot(a, "forecast", ForecastModel.self).m?.check
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 44) {
                    VStack(alignment: .leading, spacing: 28) {
                        head(s.m, sync, chk).frame(maxWidth: .infinity, alignment: .leading)
                        if let d = s.m { ReadCard(d: d, set: mine.set, rg: mine.rg, hide: app.hide, key: "\(a.rawValue)\(s.at?.timeIntervalSince1970 ?? 0)").equatable() }
                    }.padding(.horizontal, 20)
                    if let d = s.m { every(d).onGeometryChange(for: CGFloat.self) { $0.frame(in: .named("sun")).minY.rounded() } action: { cards = $0 } }
                }
            }.padding(.top, TopBack.START).padding(.bottom, 128).containerRelativeFrame(.horizontal, alignment: .leading)
        }
        .scrollIndicators(.hidden).scrollPosition($pos).scrollDismissesKeyboard(.interactively)
        .onScrollGeometryChange(for: CGFloat.self) { ($0.contentOffset.y + $0.contentInsets.top).rounded() } action: { _, v in y(max(0, v)) }
        .task { if Debug.y > 0 { try? await Task.sleep(for: .seconds(1)); pos.scrollTo(y: Debug.y) }; if let t = Debug.pop, app.sundial == .today { try? await Task.sleep(for: .seconds(1)); if t == "filter" { Sheets.shared.show(.fit) { FilterSheet(N: Pages.shared.slot(a, "sundial", SundialModel.self).m?.names ?? []) } } else { Sheets.shared.show(.part(0.75)) { PopUp(t: t, a: a) } } } }
        .onChange(of: a) { was, _ in if p.keep { p.keep = false; return }; if let id = row.viewID(type: String.self), all { p.at[was] = id }; p.f = "all"; p.auto = nil; p.q = ""; p.find = false; back() }
        .onChange(of: "\(p.jump)\(cards > 0)", initial: true) { if p.jump, cards > 0 { p.jump = false; let y = cards; Task { try? await Task.sleep(for: .milliseconds(60)); pos.scrollTo(y: max(0, y - 126)) } } }
        .onChange(of: p.f) { back() }.onChange(of: p.word) { back() }.onChange(of: "\(p.by)\(p.up)") { row.scrollTo(edge: .leading) }
    }
    private var all: Bool { p.f == "all" && p.word.isEmpty }
    /** Another filter or search starts at the first card. Without one, the row goes back to where it was. */
    private func back() { if all, let id = p.at[a] { row.scrollTo(id: id, anchor: .leading) } else { row.scrollTo(edge: .leading) } }

    private func head(_ d: SundialModel?, _ sync: SyncModel?, _ chk: Check?) -> some View {
        let m = app.moment, t = Days.now(), q = Days.D(t), at = sync?.at.min()
        let when = m == .open ? Days.clock(t) : m == .pre ? "before the open" : m == .post ? "at the close" : d.map { "\(Days.weekday($0.sess))’s close" } ?? "", day = at.map { Days.D($0) == q ? "" : Days.wdays[Days.D($0).w] + " " } ?? ""
        return VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 5) {
                Text("Sundial").f(.title).accessibilityAddTraits(.isHeader)
                Text([q.wmd.replacingOccurrences(of: ",", with: ""), when, d.map { Fmt.many($0.names.count, "company", "companies") } ?? ""].filter { !$0.isEmpty }.joined(separator: " · ")).f(.text, C.mute).wraps()
            }
            TodayCheck(text: at.map { "\(m == .open ? "" : "Closed · ")IBKR checked \(day)\(Days.clock($0))" } ?? "", live: m == .open, c: chk) { app.sundial = .forecast }
        }
    }

    // ---- every position ----
    @ViewBuilder private func every(_ d: SundialModel) -> some View {
        let N = d.names, rich = Picks.rich(N), lead = p.auto ?? p.lead ?? mine.first, k = Type.grow(dyn), books = a == .T ? ["S", "N"] : [a.rawValue], hz = d.hedge
        let when = d.sess == Days.today() ? "today" : "on \(Days.weekday(d.sess))", steps = Dictionary(uniqueKeysWithValues: N.map { ($0.t, S1.of(d.steps[$0.t], $0.t, $0.nm, mine.set[$0.t] ?? .none)) }), far = Cards.far(N, mine.set, mine.rg)
        let w = p.word, sorted = p.by != .size || p.up, at = !sorted ? [:] : ord.of("\(a.rawValue)\(p.by)\(p.up)\(p.f)\(N.map { "\($0.t)\(p.by == .view ? "\(mine.set[$0.t]?.v ?? 9)" : "")" }.sorted().joined())") { p.by.put(N, p.up, view: { mine.set[$0]?.v }, ready: { S1.awake(steps[$0] ?? []) }) }
        let of = N.filter { Picks.has(p.f, $0, mine.set, rich) }.sorted { !sorted || !w.isEmpty ? false : (at[$0.t] ?? 999) < (at[$1.t] ?? 999) }
        let L = (w.isEmpty ? of : of.filter { $0.nm.lowercased().contains(w) || $0.t.lowercased().contains(w) }.enumerated().sorted { (first($0.element, w), $0.offset) < (first($1.element, w), $1.offset) }.map(\.element)).sorted { x, z in p.f == "iv" && w.isEmpty ? rich.firstIndex(of: x.t)! < rich.firstIndex(of: z.t)! : false }
        // the hedge is always the first card. A filter is about companies, so it stays out of one; the search finds it by its name
        let hc = p.f == "all" ? d.card.flatMap { $0.found(w) ? $0 : nil } : nil, more = hc == nil ? 0 : 1
        let notes = Dictionary(grouping: mine.notes.filter { books.contains($0.b) }, by: \.t)
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 10) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Every position").f(.part).accessibilityAddTraits(.isHeader)
                        Text(p.f == "all" ? "All \(N.count) · \(sorted ? p.by == .need ? p.by.name : "\(p.by.name), \(p.by.way(p.up))" : lead == .fair ? "To fair value" : "Delta")" : "\(Picks.name(p.f)) · \(of.count)").f(.text, C.mute).wraps()
                    }
                    Spacer(minLength: 0)
                    RoundButton(on: p.find, label: p.find ? "Close the search" : "Find a position", d: p.find ? "M6 6l12 12M18 6L6 18" : "M4 11a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M20 20l-3.8-3.8") { withAnimation(Move.go(Move.fold)) { p.find.toggle() }; if p.find { typing = true } else { p.q = ""; typing = false } }
                    RoundButton(on: false, label: "Choose what to show", d: "M4 8h7M17 8h3M4 16h3M13 16h7M11.200 8a2.800 2.800 0 1 0 5.600 0a2.800 2.800 0 1 0 -5.600 0M7.200 16a2.800 2.800 0 1 0 5.600 0a2.800 2.800 0 1 0 -5.600 0", dot: p.f != "all") { typing = false; Sheets.shared.show(.fit) { FilterSheet(N: N) } }
                }
                if p.find {
                    HStack(spacing: 10) {
                        TextField("", text: $p.q, prompt: Text("Find a position").foregroundStyle(C.mute)).font(Size.text.font()).foregroundStyle(C.ink).tint(C.ink).focused($typing).submitLabel(.search).autocorrectionDisabled().textInputAutocapitalization(.never).accessibilityLabel("Find a position by name or ticker")
                        if !w.isEmpty { Text("\(L.count + more) of \(of.count + more)").f(.text, C.mute).oneLine() }
                    }.padding(.horizontal, 18).frame(height: 48).background(C.raised, in: Capsule()).transition(.opacity)
                }
                NotesLine(names: N, books: books, hit: N.filter { S1.awake(steps[$0.t] ?? []) }, m: app.moment) { slide($0) }
                if !w.isEmpty, L.isEmpty, hc == nil { Text("No position matches “\(p.q.trimmingCharacters(in: .whitespaces))”.").f(.text, C.mute).wraps().padding(.top, 6) }
            }.padding(.horizontal, 20)
            ScrollView(.horizontal) {
                LazyHStack(alignment: .top, spacing: 12) {
                    if let hc { Button { typing = false; app.sundial = .forecast } label: { HedgeCard(c: hc, lead: lead, when: d.sess == Days.today() ? "today" : Days.weekday(d.sess), hide: app.hide).equatable() }.buttonStyle(Press(to: 0.75)).accessibilityHint("Opens the hedge on Forecast").frame(width: 326).id("-hedge") }
                    ForEach(L) { n in
                        let st = steps[n.t] ?? [], no = notes[n.t] ?? [], book = d.book[n.t] ?? (a == .T ? "S" : a.rawValue), can = mine.own.contains(book), i = CardIn(n: n, m: mine.set[n.t] ?? .none, rg: mine.rg, hz: hz, lead: lead, iv: p.f == "iv", hot: far.contains(n.t), when: when, hide: app.hide)
                        VStack(spacing: 0) {
                            Button { open(n, d) } label: { PositionCard(i: i).equatable() }.buttonStyle(Press(to: n.opens ? 0.75 : 1)).disabled(!n.opens)
                            if !st.isEmpty { StepUnder(A: st, acct: a.rawValue, can: n.opens) { open(n, d) }.padding(.top, 10).zIndex(1) }
                            if can || !no.isEmpty { NoteDrawer(n: n, ready: no.isEmpty && !p.open.contains(n.t) ? [] : CardText(n, i.m, mine.rg, hz, when: "").ready, L: no, book: book, can: can, open: Binding { p.open.contains(n.t) } set: { if $0 { p.open.insert(n.t); reveal() } else { p.open.remove(n.t) } }) }
                        }.frame(width: 326).id(n.t)
                    }
                }.scrollTargetLayout()
            }
            .scrollIndicators(.hidden).scrollTargetBehavior(.viewAligned).scrollPosition($row).contentMargins(.horizontal, 20, for: .scrollContent).scrollClipDisabled()
            .frame(height: tall(L, steps, notes, k), alignment: .top)
            .background(alignment: .top) { VStack(spacing: 0) { Color.clear.frame(height: PositionCard.tall * k + 10 + 150); Color.clear.frame(height: 1).id("steps") } }
        }
    }
    private func first(_ n: Pos, _ w: String) -> Int { n.nm.lowercased().hasPrefix(w) || n.t.lowercased().hasPrefix(w) ? 0 : 1 }
    /** The row is as high as its highest column, so nothing under it moves while he swipes. */
    private func tall(_ L: [Pos], _ st: [String: [S1]], _ no: [String: [Note]], _ k: CGFloat) -> CGFloat {
        PositionCard.tall * k + (L.map { n in let A = st[n.t] ?? []; return (A.isEmpty ? 0 : 10 + StepUnder.height(A, k)) + NoteDrawer.height(no[n.t] ?? [], p.open.contains(n.t), true, k) }.max() ?? 0)
    }
    /** A name in the yellow pill: its card slides to the front, and the page goes down to its steps. */
    private func slide(_ t: String) {
        if !all { p.set("all"); p.q = "" }
        withAnimation(Move.go(.smooth(duration: 0.6))) { row.scrollTo(id: t, anchor: .leading); pos.scrollTo(id: "steps", anchor: .center) }
    }
    /** The notes open under the last thing on the page: it slides up, so none of them sits behind the bar. */
    private func reveal() { Task { try? await Task.sleep(for: .milliseconds(80)); withAnimation(Move.go(Move.fold)) { pos.scrollTo(edge: .bottom) } } }
    private func open(_ n: Pos, _ d: SundialModel) { typing = false; Sheets.shared.show(.part(0.75)) { PopUp(t: n.t, a: a) } }
}
