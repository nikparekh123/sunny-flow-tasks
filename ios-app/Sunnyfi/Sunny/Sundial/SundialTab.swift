//
//  SundialTab.swift
//  Sunny
//
//  The Sundial tab, Dec 16 (handoff 2026-12-16, SunnyCollar.dc.html narrow): the collar page (SundialCollarView) under
//  the account strip, which scrolls away with the page as on the other tabs. It replaces Dec 9's To do and the book.
//  Data: SundialCollarStore, on appear and on an account change, then every 15 s while the market is open (60 s when it
//  is shut), only while the Sundial tab is in front and the app is active. The account switch dips the page as Home
//  does (opacity .15 → 1 over .4 s, 28 pt over .5 s; Reduce Motion fades).
//

import SwiftUI

struct SundialTab: View {
    @Environment(BriefState.self) private var brief
    @Environment(HomeRouter.self) private var router
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var store = SundialCollarStore.shared
    @State private var pos = ScrollPosition()
    @State private var faded = false
    @State private var slid = false
    @State private var dipDir: CGFloat = 0
    @State private var settling: Task<Void, Never>?

    private var acct: String { SDF.account(brief.account) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                if brief.showsStrip {
                    AccountStrip(accounts: brief.accounts, selected: brief.account) { a in brief.pick(a) }
                }
                // Today | Positions (20 Dec 2026), at the same spot as on Positions
                SundialSwitch().padding(.horizontal, 16).padding(.top, SundialSwitch.top(brief))
                page
                    .padding(.horizontal, 16)
                    .padding(.top, SundialSwitch.gap)
                    .opacity(faded ? 0.15 : 1)
                    .offset(x: slid ? 28 * dipDir : 0)
            }
            .overlay(alignment: .topTrailing) { ActivityBellSlot() }
            .padding(.bottom, 128)
            .containerRelativeFrame(.horizontal)
        }
        .scrollIndicators(.hidden)
        .scrollPosition($pos)
        .background(SBackground(glows: true))
        .overlay(alignment: .top) { BriefTopEdge() }
        .background { SundialPoll(acct: acct) }
        // Tap the open tab: smooth to the top. Every rung on Home: open at the top.
        .onChange(of: router.topTick[.income]) { _, _ in withAnimation(S.moving(S.page, reduce)) { pos.scrollTo(edge: .top) } }
        .onChange(of: router.incomeTop) { _, _ in pos.scrollTo(edge: .top) }
        .onChange(of: brief.account) { _, _ in dip() }
        .onChange(of: store.model(acct) != nil) { _, ready in if ready && faded { settle(wait: false) } }
        #if DEBUG && targetEnvironment(simulator)
        // Screens checked in the simulator: `-scroll 900` opens scrolled.
        .task {
            if let y = BriefDebug.scroll { try? await Task.sleep(for: .milliseconds(1500)); pos.scrollTo(y: y) }
        }
        #endif
    }

    // MARK: The page

    @ViewBuilder private var page: some View {
        if let m = store.model(acct) {
            // the collar page (handoff 2026-12-16); one view per account so a switch starts clean
            SundialCollarView(m: m, acct: acct, hedge: store.hedge(acct)).id(acct)
        } else if store.failed.contains(acct) {
            VStack(alignment: .leading, spacing: 18) {
                Self.title
                Text("Sundial is not answering. It tries again in a minute.")
                    .sType(IncT.t(15, 20), tabular: false).foregroundStyle(SCC.mu)
            }
        } else {
            VStack(alignment: .leading, spacing: 18) {
                Self.title
                ProgressView().controlSize(.regular).frame(maxWidth: .infinity).padding(.top, 60)
            }
        }
    }

    private static var title: some View {
        Text("Sundial").sType(IncT.t(34, 40, 700, tr: -0.02), tabular: false).foregroundStyle(SCC.ink).accessibilityAddTraits(.isHeader)
    }

    // MARK: The account switch (Home's dip)

    private func dip() {
        guard brief.showsStrip else { return }
        var t = Transaction(animation: nil)
        t.disablesAnimations = true
        withTransaction(t) { dipDir = brief.switchDir; faded = true; slid = !reduce }
        settle(wait: store.model(acct) == nil)
    }
    private func settle(wait: Bool) {
        settling?.cancel()
        settling = Task {
            try? await Task.sleep(for: .milliseconds(wait ? 1500 : 34))
            guard !Task.isCancelled else { return }
            withAnimation(S.switchFade) { faded = false }
            withAnimation(S.moving(S.switchMove, reduce)) { slid = false }
        }
    }
}

/// The Sundial tab on the phone (Nik, 20 Dec 2026): Today, the collar page, and Positions, behind one switch at the
/// top of both. Positions left the tab bar. The view that comes in fades in over .35 s (the web's), the one that goes
/// leaves at once; each keeps its own scroll, data and polling as when it was a tab of its own.
struct SundialHost: View {
    @Environment(HomeRouter.self) private var router
    @Environment(\.accessibilityReduceMotion) private var reduce
    var body: some View {
        ZStack {
            switch router.sundialView {
            case .today: SundialTab().transition(.asymmetric(insertion: .opacity, removal: .identity))
            case .positions: PositionsTab().transition(.asymmetric(insertion: .opacity, removal: .identity))
            }
        }
        .animation(reduce ? nil : .easeOut(duration: 0.35), value: router.sundialView)
    }
}

extension SundialHost: Equatable {
    nonisolated static func == (_: SundialHost, _: SundialHost) -> Bool { true }
}

/// Today | Positions, the web's switch with two views: 128 × 40 buttons, 15 pt semibold, one ink pill that slides
/// (.38 s, cubic-bezier .3 .8 .25 1; none under Reduce Motion) while the labels change colour only (.3 s). Each view
/// draws its own copy at the same spot, so the copy that comes in starts its pill where the last one stood.
struct SundialSwitch: View {
    @Environment(HomeRouter.self) private var router
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var pill: HomeRouter.SundialView?

    static let w: CGFloat = 128
    /// Under the account strip as the titles were; the title of the view below it sits `gap` lower.
    static func top(_ b: BriefState) -> CGFloat { b.showsStrip ? 4 - AccountStrip.lift : 14 }
    static let gap: CGFloat = 22
    private static let views: [(v: HomeRouter.SundialView, l: String)] = [(.today, "Today"), (.positions, "Positions")]
    private static let slide = Animation.timingCurve(0.3, 0.8, 0.25, 1, duration: 0.38)

    private func x(_ v: HomeRouter.SundialView) -> CGFloat { v == .today ? 0 : Self.w }

    var body: some View {
        let now = router.sundialView
        HStack(spacing: 0) {
            ForEach(Self.views, id: \.v) { o in
                Button { pick(o.v) } label: {
                    Text(o.l).sType(IncT.t(15, 20, 600), tabular: false).foregroundStyle(o.v == now ? SCC.card : SCC.ink)
                        .animation(reduce ? nil : .easeOut(duration: 0.3), value: now)
                        .frame(width: Self.w, height: 40)
                        .contentShape(.capsule)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(o.v == now ? [.isSelected] : [])
            }
        }
        .background(alignment: .leading) {
            Capsule().fill(SCC.ink).frame(width: Self.w, height: 40).offset(x: x(pill ?? now))
        }
        .padding(4)
        .background(Capsule().fill(SCC.trk))
        .sensoryFeedback(.selection, trigger: now)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Sundial views")
        .onAppear {
            // the copy that comes in: the pill from where it was, then over to this view
            guard pill == nil else { return }
            pill = router.sundialFrom
            Task { @MainActor in
                withAnimation(S.moving(Self.slide, reduce)) { pill = router.sundialView }
            }
        }
        .onChange(of: now) { _, v in withAnimation(S.moving(Self.slide, reduce)) { pill = v } }
    }

    private func pick(_ v: HomeRouter.SundialView) {
        guard v != router.sundialView else { return }
        router.sundialFrom = router.sundialView
        router.sundialView = v
    }
}

/// Sundial redraws from its own state and data, never because Home's parent did.
extension SundialTab: Equatable {
    nonisolated static func == (_: SundialTab, _: SundialTab) -> Bool { true }
}

/// The updates: a load now, then one every 15 s while the market is open (60 s shut), only while the Sundial tab is in
/// front and the app is active. Its own small view, so a tab switch redraws this and not the page.
private struct SundialPoll: View {
    let acct: String
    @Environment(HomeRouter.self) private var router
    @Environment(\.scenePhase) private var phase

    private struct Key: Equatable { let acct: String; let on: Bool }

    var body: some View {
        Color.clear
            .task(id: Key(acct: acct, on: router.tab == .income && phase == .active)) {
                let store = SundialCollarStore.shared
                // off screen: one load so the page is there when the tab opens, then nothing
                if router.tab != .income || phase != .active {
                    if store.model(acct) == nil { await store.load(acct) }
                    return
                }
                await store.load(acct)
                while !Task.isCancelled {
                    try? await Task.sleep(for: SundialCollarStore.every(store.model(acct)))
                    guard !Task.isCancelled else { return }
                    await store.load(acct)
                }
            }
            .accessibilityHidden(true)
    }
}
