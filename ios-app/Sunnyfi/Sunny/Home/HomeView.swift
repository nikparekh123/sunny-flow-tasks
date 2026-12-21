//
//  HomeView.swift
//  Sunny
//
//  The app's two tabs (handoff 30, block 12a): Home and Positions, in the
//  native tab bar, each with its own scroll. Home in Home order: status and
//  the account (01, 02, 02b), the deck (03-07), quick nav (08), Today (09),
//  then Book · Risk · Income · Results. Positions is its own screen (12).
//  20 pt margins, 20 between blocks, the screen gradient under everything,
//  live every 30 s while a session runs.
//

import SwiftUI

struct HomeView: View {
    let store: HomeStore
    /// Positions has been fetched in the background (once a launch).
    @State private var positionsReady = false
    @State private var router = HomeRouter()
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduce
    // Pull to refresh (block 25): how far the page is pulled past the top,
    // the phase, and the space held open while it fetches.
    @State private var pull: CGFloat = 0
    @State private var phase: PullPhase = .idle
    @State private var hold: CGFloat = 0
    @State private var shown = false
    @State private var touching = false
    @State private var homePos = ScrollPosition()
    // Search (block 27): its thread and your last 10 live as long as the app, so a tab switch keeps them.
    @State private var search = SearchStore()
    @State private var voice = SXVoice()
    /// While Search is open the tab bar and the search button are 120 pt down and faded out.
    @State private var barDown = false
    @State private var barGone = false
    /// New Home (handoff 6 Nov): the account on screen, shared by Home, Positions and Overview.
    @State private var brief = BriefState()
    @State private var todo = TodoStore.shared

    var body: some View {
        ZStack {
            SBackground()
            if let home = store.home {
                #if DEBUG
                if let g = DebugPreset.gallery {
                    GalleryHost(block: g, store: store, home: home)
                        .environment(\.livePulse, store.livePulse)
                } else {
                    tabs(home)
                        .opacity(shown ? 1 : 0)
                        .onAppear { withAnimation(.easeOut(duration: 0.5)) { shown = true } }
                }
                #else
                tabs(home)
                    .opacity(shown ? 1 : 0)
                    .onAppear { withAnimation(.easeOut(duration: 0.5)) { shown = true } }
                #endif
            } else if store.loadError != nil {
                HomeUnavailable(store: store)
            } else {
                SunriseLoading().transition(.opacity.combined(with: .scale(scale: 1.04)))
            }
            // The toast's slide animates the toast alone: on the page it also
            // animated every card change from the same update, and the cards
            // jumped (Nik, 14 Oct 2026).
            ZStack(alignment: .top) {
                if let t = store.toast {
                    SunnyToast(text: t)
                        .padding(.top, 4)
                        .transition(reduce ? .opacity : .move(edge: .top).combined(with: .opacity))
                }
            }
            .frame(maxHeight: .infinity, alignment: .top)
            .animation(.easeOut(duration: 0.3), value: store.toast)
            .zIndex(8)
            // Block 27: Search, a page of its own over the tab you came from.
            if store.home != nil, router.searchOpen {
                SunnySearchPage(search: search, voice: voice, from: router.searchFrom, leave: closeSearch, listenTick: router.listenTick)
                    .environment(\.homeWords, store.words ?? store.home)
                    .zIndex(9)
            }
            if let home = store.home, let r = router.receipt {
                receipt(r, home)
                    .transition(reduce ? .opacity : .move(edge: .bottom))
                    .zIndex(10)
            }
            // Over everything, so the 4:16 PM push lands on it from anywhere.
            if let home = store.home, router.aftershockOpen, home.aftershock != nil {
                SunnyAftershockPage(home: home, onBack: router.closeAftershock)
                    .transition(reduce ? .opacity : .move(edge: .trailing))
                    .zIndex(10.5)
            }
        }
        .environment(router)
        .onAppear(perform: debugOpen)
        // A tapped push: Aftershock opens its page once Home has its data.
        .onChange(of: PushInbox.shared.link, initial: true) { _, _ in openPushed() }
        .onChange(of: store.home == nil) { _, _ in openPushed() }
        // a login without Sundial never stays on its tab
        // Positions lives inside Sundial when Sundial shows (20 Dec 2026): a login that gains Sundial while on the
        // Positions tab moves over to it; one that loses Sundial while on its Positions view gets the Positions tab.
        .onChange(of: SundialGate.shared.visible) { _, v in
            if v && router.tab == .positions { router.openPositions() }
            else if !v && router.tab == .income { router.tab = router.sundialView == .positions ? .positions : .home }
        }
        .task(id: scenePhase) {
            guard scenePhase == .active else { return }
            async let todos: Void = TodoStore.shared.refresh()
            async let gate: Void = SundialGate.shared.refresh()
            await store.live()
            await todos
            await gate
            await SundialBuyToday.shared.refresh()   // after the gate: only a login with Sundial reads it
        }
        // Research's document for the tab (nothing from it goes on Home): every 15 s in market hours, every 5 minutes otherwise.
        .task { await ResearchStore.shared.poll() }
        // The opening bell at 9:30:00 New York on a trading day, while the app is open (block 29, Pass 5).
        .openingBell(calendar: store.home?.calendar ?? [])
    }

    /// The four tabs (block 12a, 12c). The system's bar is hidden: Sunny draws its own (SunnyTabBar), so Search
    /// sits apart on every iOS (iOS 27 put the system search tab inside the bar). Each tab keeps the 49 pt the
    /// system bar held under it, so nothing moves. Opens on Home.
    /// Two tabs since the 6 Nov handoff (answer 7): Home and Positions, Search its own circle. Gamma and
    /// Insights are gone. Overview (block 32) lies over both when the strip lands on it; the tab bar and
    /// Search slide away and come back when an account is picked.
    private func tabs(_ home: HomePayload) -> some View {
        ZStack {
            TabView(selection: Binding(get: { router.tab }, set: { router.tab = $0 })) {
                Tab("Home", systemImage: "house.fill", value: HomeRouter.Tab.home) {
                    NavigationStack {
                        ZStack {
                            SBackground()
                            // Equatable on the build (Nik, 11 Nov 2026: a jerk on every tab switch): a tab change or a
                            // refresh with the same build no longer redraws the whole Home.
                            BriefHomeScreen(store: store, home: home).equatable()
                        }
                        .toolbar(.hidden, for: .navigationBar)
                    }
                    .modifier(OwnTabBar())
                    .modifier(TabIn(tab: .home))
                }
                // Sundial (handoff 2026-11-27 §2): the board, its own scroll; Equatable (always equal) as Positions.
                Tab("Sundial", systemImage: "circle.circle", value: HomeRouter.Tab.income) {
                    NavigationStack {
                        // Nik's login only (SundialGate): any other login never draws or loads the board
                        Group { if SundialGate.shared.visible { SundialHost().equatable() } else { Color.clear } }
                            .toolbar(.hidden, for: .navigationBar)
                    }
                    .modifier(OwnTabBar())
                    .modifier(TabIn(tab: .income))
                }
                // Research (handoff 2026-11-29-research §2.5): SpaceX's page, dark only; mounted with the others so the
                // first tap is instant. Equatable (always equal) as Positions.
                Tab("Research", systemImage: "binoculars", value: HomeRouter.Tab.research) {
                    NavigationStack {
                        ResearchTab(author: store.books.contains("S") ? "Nik" : "Nicolay").equatable().toolbar(.hidden, for: .navigationBar)
                    }
                    .modifier(OwnTabBar())
                    .modifier(TabIn(tab: .research))
                }
                Tab("Positions", systemImage: "rectangle.stack.fill", value: HomeRouter.Tab.positions) {
                    // App Explorations 154a (13 Nov 2026), view only. It handles its own loading, empty and error states.
                    // Equatable (always equal): Positions redraws from its own state and data, not when Home's parent does.
                    NavigationStack {
                        PositionsTab().equatable().toolbar(.hidden, for: .navigationBar)
                    }
                    .modifier(OwnTabBar())
                    .modifier(TabIn(tab: .positions))
                }
            }
            if brief.activityOpen {
                ActivityPage(activity: brief.activity, book: brief.book ?? "S", today: brief.today,
                             // The IBKR card names real accounts: on Together each of them, else this one first.
                             books: (brief.book == "T" ? store.books.filter { $0 != "T" }
                                     : [brief.book ?? "S"] + store.books.filter { $0 != (brief.book ?? "S") && $0 != "T" }).map { b in
                                 (name: BriefAccount(book: b)?.name ?? b, act: b == (brief.book ?? "S") ? brief.activity : store.payload(b)?.activity)
                             },
                             close: { withAnimation(reduce ? nil : S.standard(0.45)) { brief.activityOpen = false } },
                             openName: { t in
                                 brief.positionsName = t
                                 router.openPositions()
                                 withAnimation(reduce ? nil : S.standard(0.45)) { brief.activityOpen = false }
                             })
                    .transition(reduce ? .opacity : .move(edge: .trailing))
                    .zIndex(2.5)
            }
            // A ticker chart, pushed from any name tile (block 33): from the right, full screen, X goes back.
            if let t = brief.ticker {
                TickerChartPage(t: t, acct: brief.account.sampleKey, book: brief.book) { withAnimation(reduce ? nil : S.standard(0.45)) { brief.ticker = nil } }
                    .transition(reduce ? .opacity : .move(edge: .trailing))
                    .zIndex(3)
            }
        }
        // Text on New Home, Positions, Overview and the ticker chart follows the phone's text size (Pass 5).
        .environment(\.sTypeScales, true)
        // The payload the old cards draw from, for Performance on the new Home (10 Nov 2026).
        .environment(\.homeWords, store.words ?? home)
        // To do (10 Nov 2026): the quiet "7 to do" on Home and Positions; each login sees its own list (Nik: his, shared by his two logins).
        .environment(\.todoTap, todo.allowed ? { brief.sheet = .todo } : nil)
        .animation(reduce ? .easeOut(duration: 0.2) : S.standard(0.45), value: brief.ticker)
        .animation(reduce ? .easeOut(duration: 0.2) : S.standard(0.45), value: brief.activityOpen)
        .sheet(item: Binding(get: { brief.sheet }, set: { brief.sheet = $0 })) { k in
            Group {
                switch k {
                case .timeValue: TimeValueSheet(acct: brief.account.sampleKey, privacy: UserDefaults.standard.bool(forKey: BriefPrivacy.key),
                                                live: brief.live?.timeValue ?? .null, close: { brief.sheet = nil },
                                                friday: brief.live?.friday.map { PosPrice.dayWords($0) })
                case .economy: EconomySheet(live: brief.live?.economy ?? .null) { brief.sheet = nil }
                // To do (10 Nov 2026): Nik's own notes, over whatever tab is up.
                case .todo: TodoSheet(known: Self.knownTickers(home, brief)) { brief.sheet = nil }
                }
            }
            .environment(\.sTypeScales, true)
            .presentationDetents([.large])
            .presentationCornerRadius(38)
            .presentationBackground(S.sheetFill)
        }
        .overlay {
            // Its own view, so the tab it reads redraws the bar alone (Nik, 11 Nov 2026: a jerk on every tab switch,
            // because reading router.tab here rebuilt Home and Positions together, about 250 ms each time).
            TabBarHost(router: router, brief: brief, barDown: barDown, barGone: barGone, reduce: reduce, pick: pickTab, search: openSearch)
        }
        // Sundial Controls (handoff 2026-12-01 §1.2): a bottom sheet over the board and the tab bar, opened from the
        // Sundial chips' button only.
        .overlay { SundialControlsHost().environment(\.sTypeScales, true) }
        .environment(brief)
        .onAppear(perform: briefSetup)
        // The server's brief, decoded once per build (memoized; HomeStore ticks every 15 to 30 s).
        .onChange(of: home.builtAt, initial: true) { _, _ in
            brief.fresh = (SXClient.parseDate(home.fresh.marks ?? ""), SXClient.parseDate(home.fresh.trades ?? ""))
            brief.est = home.pricesEst.map { ($0.session, SXClient.parseDate($0.at ?? "")) }
            brief.activity = home.activity
            brief.setIncome(home.income, key: "\(store.bookIDNow ?? "")|\(home.builtAt)")
            brief.setYT(home.yt, key: "\(store.bookIDNow ?? "")|\(home.builtAt)")
            brief.today = home.today
            brief.ingest(home.brief, key: home.builtAt, book: store.bookIDNow, books: store.books, inputs: home.briefInputs, split: home.split)
            brief.calendar = home.calendar   // early closes move the moments (Audit 7)
            // Income and Positions made ready in the background, once, about 0.9 s after Home first shows (handoff
            // 2026-11-24 §2.1): Positions' first name is fetched; Income's model is built with each build (setIncome)
            // and here its logos are loaded, so the first tap on either has nothing to wait for.
            if !positionsReady {
                positionsReady = true
                Task {
                    try? await Task.sleep(for: .milliseconds(900))
                    if router.tab != .positions { PositionsTab.prefetch(brief) }
                    for n in brief.incomeModel?.names ?? [] { _ = UIImage(named: "logo-\(n.t)") }
                }
            }
        }
        // The strip picked a book: read its Home.
        .onChange(of: brief.account) { _, a in
            guard !BriefDebug.sample else { return }
            Task { await store.show(book: a.book) }
        }
    }

    /// Who sees which accounts. Sample mode (DEBUG): both books and Overview, as the design shows Nik.
    /// Real books arrive with the account strip in Pass 2 (book_members, owned books).
    private func briefSetup() {
        // Debug runs (simulator only): open on a tab or an overlay, privacy on, on the sample or the real book.
        if BriefDebug.tab == "positions" { router.openPositions() }
        if BriefDebug.tab == "income" || BriefDebug.tab == "sundial" { router.tab = .income }
        if BriefDebug.tab == "research" { router.tab = .research }
        if BriefDebug.privacy { UserDefaults.standard.set(true, forKey: BriefPrivacy.key) }
        #if DEBUG && targetEnvironment(simulator)
        // A saved-data run (-fixture) sets privacy from its own flag every time, so one run never leaks into the next.
        if ProcessInfo.processInfo.arguments.contains("-fixture") { UserDefaults.standard.set(BriefDebug.privacy, forKey: BriefPrivacy.key) }
        #endif
        defer {
            switch BriefDebug.open {
            case "timevalue": brief.sheet = .timeValue
            case "economy": brief.sheet = .economy
            case let o? where o.hasPrefix("ticker:"): brief.ticker = String(o.dropFirst(7))
            default: break
            }
        }
        guard BriefDebug.sample else { return }
        brief.accounts = [.together, .sunny, .nicolay]
        brief.account = BriefDebug.account ?? .sunny
        UserDefaults.standard.set(BriefDebug.privacy, forKey: BriefPrivacy.key)
    }

    /// A tap on the open tab scrolls it to the top.
    private func pickTab(_ t: HomeRouter.Tab) {
        if t == .income && !SundialGate.shared.visible { return }
        if t == router.tab { router.topTick[t, default: 0] += 1; return }
        router.tab = t
    }

    /// Search opens over the tab you are on; the tab bar and the search button slide down 120 pt (0.45 s) and
    /// fade (0.2 s, README 11.4). Reduce Motion fades only.
    private func openSearch(listening: Bool) {
        guard !router.searchOpen else { return }
        router.searchFrom = router.tab
        if listening { router.listenTick += 1 }
        router.searchOpen = true
        if reduce { withAnimation(S.fade) { barGone = true }; return }
        withAnimation(.timingCurve(0.32, 0.72, 0, 1, duration: 0.45)) { barDown = true }
        withAnimation(S.fade) { barGone = true }
    }

    /// The page has started fading out (0.22 s after a 0.08 s wait); the tab bar slides back up from 0.05 s.
    private func closeSearch() {
        if reduce { withAnimation(S.fade) { barGone = false } }
        else {
            withAnimation(.timingCurve(0.32, 0.72, 0, 1, duration: 0.45).delay(0.05)) { barDown = false }
            withAnimation(S.fade.delay(0.05)) { barGone = false }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { router.searchOpen = false }
    }

    private func page(_ home: HomePayload) -> some View {
        let words = store.words ?? home
        return ScrollViewReader { proxy in
            ScrollView {
                Color.clear.frame(height: hold)
                VStack(alignment: .leading, spacing: 20) {
                    VStack(alignment: .leading, spacing: 10) {
                        StatusLine(store: store).padding(.horizontal, S.margin)
                        AccountChart(home: home, readTick: store.readTick)
                    }
                    .sEnter(0)
                    // Rebuilt every 15 s as well as on each update, so the
                    // Aftershock card comes in at 4:00 PM and leaves at 8:00 PM
                    // with nothing else changing.
                    TimelineView(.periodic(from: .now, by: 15)) { _ in
                        SunnyDeck(cards: DeckBuilder.cards(home), today: home.today) { act(action: $0) }
                    }
                    .padding(.horizontal, S.margin)
                    .sEnter(1)
                    // An even glide in and out over a second; the 0.6 s ease-out
                    // started at full speed and felt like a jump (Nik, 15 Oct 2026).
                    SunnyQuickNav { s in
                        withAnimation(reduce ? nil : .timingCurve(0.45, 0, 0.25, 1, duration: 1.0)) { proxy.scrollTo(s, anchor: .top) }
                    }
                    .sEnter(2)
                    SunnySectionTitle(title: "Today").id("today")
                    SunnyToday(home: home).sEnter(3)

                    // Book keeps Portfolio and the watchlist; the cards, To do and Inventory moved to the
                    // Positions tab (handoff 30).
                    SunnySectionTitle(title: "Book").id(HomeRouter.Section.book)
                    SunnyPortfolio(home: home, words: words)
                        .padding(.horizontal, S.margin)
                        .id("portfolio")
                        .sEnter(4)

                    SunnySectionTitle(title: "Risk").id(HomeRouter.Section.risk)
                    SunnyRisk(home: home).id("risk")

                    SunnySectionTitle(title: "Income").id(HomeRouter.Section.income)
                    SunnyYield(home: home, words: words).padding(.horizontal, S.margin).id("yield")
                    // No LEAPs, nothing to pay back: no card (a book that is all cash, 31 Oct 2026).
                    if home.payback != nil && words.payback != nil {
                        SunnyPayback(home: home, words: words).padding(.horizontal, S.margin).id("payback")
                    }

                    SunnySectionTitle(title: "Results").id(HomeRouter.Section.results)
                    SunnySoldBought(home: home).padding(.horizontal, S.margin).id("svb")
                    SunnyPerformance(words: words).padding(.horizontal, S.margin).id("performance")
                    SunnyAllocation(home: home, words: words).padding(.horizontal, S.margin).id("allocation")
                }
                .padding(.top, 14)
                .padding(.bottom, 40)
                // Held to the screen's exact width. The stack measured 393.00000000000006 on a 393 pt
                // screen (rounding), so iOS let the page slide sideways under an angled drag and spring
                // back, up to 65 pt (Nik, 4 Nov 2026).
                .containerRelativeFrame(.horizontal)
            }
            .scrollIndicators(.hidden)
            .scrollPosition($homePos)
            .onChange(of: router.topTick[.home]) { _, _ in withAnimation(reduce ? nil : S.standard(0.45)) { homePos.scrollTo(edge: .top) } }
            .onScrollGeometryChange(for: CGFloat.self) { -($0.contentOffset.y + $0.contentInsets.top) } action: { _, v in
                pull = max(0, v)
                guard phase == .idle || phase == .pulling || phase == .armed else { return }
                if phase == .armed && !touching { Task { await pullRefresh() }; return }
                // Only a finger arms it; the bounce back never does.
                if touching { phase = pull >= 110 ? .armed : pull > 0 ? .pulling : .idle }
                else if pull <= 0 { phase = .idle }
            }
            .onScrollPhaseChange { _, new in
                touching = new == .interacting || new == .tracking
                if !touching, phase == .armed { Task { await pullRefresh() } }
            }
            .overlay(alignment: .top) {
                if pull + hold > 0 {
                    PullSunrise(pull: max(pull, hold), phase: phase)
                        .frame(height: pull + hold, alignment: .bottom)
                        .clipped()
                        .allowsHitTesting(false)
                }
            }
            .onChange(of: router.scrollID) { _, id in
                if let id { proxy.scrollTo(id, anchor: .top) }
            }
        }
        .environment(\.livePulse, store.livePulse)
        .environment(\.changedLegs, store.changedLegs)
    }

    /// Let go past 110: hold the sun open, fetch, say "Updated · just now",
    /// then set.
    private func pullRefresh() async {
        guard phase == .armed else { return }
        UIImpactFeedbackGenerator(style: .soft).impactOccurred()
        phase = .refreshing
        withAnimation(S.standard(0.5)) { hold = 136 }
        await store.refresh(.pull)
        phase = .done
        try? await Task.sleep(for: .seconds(1))
        withAnimation(S.standard(0.5)) { hold = 0 }
        try? await Task.sleep(for: .milliseconds(500))
        phase = .idle
    }

    /// DEBUG simulator runs only: `-open report|theta|writes:TICKER|aftershock`
    /// opens a state straight away, so every state can be screenshotted.
    private func debugOpen() {
        #if DEBUG && targetEnvironment(simulator)
        let a = ProcessInfo.processInfo.arguments
        // `-pushlink <url>`: as if a push carrying that deep link was tapped.
        if let i = a.firstIndex(of: "-pushlink"), i + 1 < a.count { PushInbox.shared.link = a[i + 1] }
        guard let i = a.firstIndex(of: "-open"), i + 1 < a.count else { return }
        let v = a[i + 1]
        Task {
            try? await Task.sleep(for: .seconds(1.2))
            if v == "report" { router.open(.report(0)) }
            else if v == "theta", let c = (store.home?.thetaChecks ?? []).first { router.open(.theta(c.leg)) }
            else if v.hasPrefix("card:") {
                let p = v.dropFirst(5).split(separator: ":").map(String.init)
                router.openCard(p[0], face: p.count > 1 ? p[1] : "sold")
            }
            else if v == "aftershock" { router.openAftershock(animated: false) }
            else if v.hasPrefix("at:") { router.scrollID = String(v.dropFirst(3)) }
            else if v.hasPrefix("tab:") {
                let x = v.dropFirst(4)
                if x == "positions" { router.openPositions(); return }
                router.tab = x == "income" && SundialGate.shared.visible ? .income : x == "gamma" ? .gamma : x == "insights" ? .insights : .home
            }
            else if v.hasPrefix("gamma:") { let p = v.dropFirst(6).split(separator: ":").map(String.init); router.openGamma(p[0], view: p.count > 1 ? p[1] : nil, wall: nil) }
            else if v.hasPrefix("itab:") { let t = String(v.dropFirst(5)); router.tab = .insights; if t != "All" { router.insightsAll = false; router.focus = t } }
        }
        #endif
    }

    private func act(action: DeckCard.Action) {
        switch action {
        case .writes(let t): router.openCard(t, face: "sold")
        case .report(let i): router.open(.report(i))
        case .theta(let leg): router.open(.theta(leg))
        case .aftershock: router.openAftershock()
        }
    }

    private func openPushed() {
        guard let link = PushInbox.shared.link, store.home != nil else { return }
        PushInbox.shared.link = nil
        if link == "sunny://aftershock" { router.openAftershock(animated: false) }
        // The 8:00 AM reminder for a to do due today opens the list.
        if link == "sunny://todo", todo.allowed { brief.sheet = .todo }
        // Sundial's pushes (a buy, the plan, a big drop) open the Sundial tab, for a login that has it
        if link == "sunny://sundial", SundialGate.shared.visible { router.tab = .income; router.incomeTop += 1 }
        // Research's breaker pushes (sunny://research/spacex) open the idea's page
        if link.hasPrefix("sunny://research") { router.tab = .research; router.researchOpen = "now" }
    }

    /// The book's names and the watchlist: the first of them in a to do's text is 600 (Nik, 10 Nov 2026: those only).
    static func knownTickers(_ home: HomePayload, _ brief: BriefState) -> Set<String> {
        Set((brief.live?.names.compactMap { $0["t"].string } ?? []) + home.watchlist.map(\.ticker))
    }

    @ViewBuilder private func receipt(_ r: HomeRouter.Receipt, _ home: HomePayload) -> some View {
        switch r {
        case .report(let i):
            if let rep = home.deck.reports?[safe: i], let p = rep.period {
                SunnyReceipt(range: Self.range(rep, p), onClose: router.closeReceipt) {
                    ReportPaper(report: rep, today: home.today)
                }
            }
        case .theta(let leg):
            let all = (home.thetaChecks ?? []) + (home.deck.thetaChecks ?? [])
            if let c = all.first(where: { $0.leg == leg }) {
                SunnyReceipt(range: "THETA CHECK · \(R.weekdayDay(c.foundOn))", onClose: router.closeReceipt) {
                    ThetaPaper(check: c, calendar: home.calendar)
                }
            }
        }
    }

    /// "WK 41 · OCT 5 - 9" · "SEPTEMBER · SEP 1 - 30"
    static func range(_ r: Deck.Report, _ p: Deck.Report.Period) -> String {
        let to = DeckBuilder.lastTrading(onOrBefore: p.to)
        let end = p.from.prefix(7) == to.prefix(7) ? DeckBuilder.dayNum(to) : R.day(to)
        if r.kind == "monthly" {
            let m = Int(p.from.dropFirst(5).prefix(2)) ?? 1
            return "\(DeckBuilder.months[m - 1].uppercased()) · \(R.day(p.from)) - \(DeckBuilder.dayNum(p.to))"
        }
        return "WK \(r.mark) · \(R.day(p.from)) - \(end)"
    }
}

/// No good update yet and the fetch failed: say so plainly, offer a retry.
struct HomeUnavailable: View {
    let store: HomeStore
    var body: some View {
        VStack(spacing: 14) {
            Text("Can’t reach Sunny").sType(.headline, tabular: false).foregroundStyle(S.ink)
            Text("Check the connection and try again.").sType(.body, tabular: false).foregroundStyle(S.muted)
            Button { Task { await store.refresh() } } label: {
                Text("Try again").sType(.label, tabular: false).foregroundStyle(S.ink)
                    .padding(.horizontal, 18).frame(height: 36)
                    .glassEffect(.regular, in: .capsule)
            }
            .buttonStyle(SPressStyle())
        }
        .padding(S.margin)
    }
}

/// A tab's content without the system's tab bar, keeping the 49 pt it held so the pages sit where they did.
/// The tab bar, apart from HomeView's body: what it reads (the tab, Search, Overview, a ticker chart) redraws it alone.
private struct TabBarHost: View {
    let router: HomeRouter
    let brief: BriefState
    let barDown: Bool
    let barGone: Bool
    let reduce: Bool
    let pick: (HomeRouter.Tab) -> Void
    let search: (_ listening: Bool) -> Void
    var body: some View {
        SunnyTabBar(tab: router.tab, pick: pick, search: search)
            .offset(y: barDown || brief.ticker != nil || brief.activityOpen ? 120 : 0)
            .opacity(barGone || brief.ticker != nil || brief.activityOpen ? 0 : 1)
            .allowsHitTesting(!router.searchOpen && brief.ticker == nil && !brief.activityOpen)
            // A ticker chart pushed from a tile: the bar leaves with it (it used to vanish at once).
            .animation(reduce ? S.fade : .timingCurve(0.32, 0.72, 0, 1, duration: 0.45), value: brief.ticker != nil)
    }
}

/// Every tab comes in the same way (handoff 2026-11-30 §6, Nik: one smooth transition across the app): a 220 ms fade
/// with a 6 pt rise when it becomes the tab on screen; Reduce Motion fades only. Reading the router here redraws this
/// modifier alone, not the tab under it (each tab is Equatable).
private struct TabIn: ViewModifier {
    let tab: HomeRouter.Tab
    @Environment(HomeRouter.self) private var router
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var shown = true
    func body(content: Content) -> some View {
        content
            .opacity(shown ? 1 : 0)
            .offset(y: shown || reduce ? 0 : 6)
            .onChange(of: router.tab == tab) { _, on in
                guard on else { return }
                var t = Transaction(animation: nil)
                t.disablesAnimations = true
                withTransaction(t) { shown = false }
                Task { @MainActor in withAnimation(.timingCurve(0.2, 0.7, 0.2, 1, duration: 0.22)) { shown = true } }
            }
    }
}

private struct OwnTabBar: ViewModifier {
    func body(content: Content) -> some View {
        content
            .toolbar(.hidden, for: .tabBar)
            .safeAreaPadding(.bottom, 49)
    }
}
