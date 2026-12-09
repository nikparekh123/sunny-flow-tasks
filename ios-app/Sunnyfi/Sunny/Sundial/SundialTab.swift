//
//  SundialTab.swift
//  Sunny
//
//  The Sundial tab, Dec 7 (handoff 2026-12-07 §2.2, SunnySundial.dc.html app): one scroll, no bands, every card raised.
//  Under the account strip (it scrolls away with the page as on the other tabs): "Sundial" 34/40 with whose book and
//  when under it, the name cards, then To buy, To sell, To close, Working and Banked, 40 apart (SundialBoard2View).
//  Picking a name card filters the board below it; the board is one reply per account, so nothing refetches.
//  Data: SundialStore2, on appear and on an account change, then every 10 s while the market is open (60 s when it
//  is shut), only while the Sundial tab is in front and the app is active (§2.8). The account switch dips the page
//  as Home does (opacity .15 → 1 over .4 s, 28 pt over .5 s; Reduce Motion fades).
//

import SwiftUI

struct SundialTab: View {
    @Environment(BriefState.self) private var brief
    @Environment(HomeRouter.self) private var router
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var store = SundialStore2.shared
    @State private var pos = ScrollPosition()
    /// The picked name card (per session); "all" is All. Back to All when the account changes.
    @State private var name = "all"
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
                page
                    .padding(.horizontal, 16)
                    .padding(.top, brief.showsStrip ? 4 - AccountStrip.lift : 14)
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
        .onChange(of: brief.account) { _, _ in name = "all"; dip() }
        .onChange(of: store.board(acct) != nil) { _, ready in if ready && faded { settle(wait: false) } }
        // a picked name that left the account goes back to All
        .onChange(of: store.board(acct)?.names?.map(\.k)) { _, ks in if name != "all", let ks, !ks.contains(name) { name = "all" } }
        #if DEBUG && targetEnvironment(simulator)
        // Screens checked in the simulator: `-scroll 900` opens scrolled, `-sdName NVDA` on that name's card.
        .task {
            if let n = Self.debugName { name = n }
            if let y = BriefDebug.scroll { try? await Task.sleep(for: .milliseconds(1500)); pos.scrollTo(y: y) }
        }
        #endif
    }

    #if DEBUG && targetEnvironment(simulator)
    private static let debugName: String? = {
        let a = ProcessInfo.processInfo.arguments
        guard let i = a.firstIndex(of: "-sdName"), i + 1 < a.count else { return nil }
        return a[i + 1]
    }()
    #endif

    // MARK: The page

    @ViewBuilder private var page: some View {
        if let b = store.board(acct), let q = b.q {
            // To do and the book (handoff 2026-12-09); one view per account so a switch starts clean
            SundialQueueView(board: b, q: q, acct: acct).id(acct)
        } else if let b = store.board(acct) {
            SundialBoard2View(board: b, acct: acct, name: $name)
        } else if store.failed.contains(acct) {
            VStack(alignment: .leading, spacing: 18) {
                SundialHead2.title
                Text("Sundial is not answering. It tries again in a minute.")
                    .sType(IncT.t(15, 20), tabular: false).foregroundStyle(SDC.mu)
            }
        } else {
            VStack(alignment: .leading, spacing: 18) {
                SundialHead2.title
                ProgressView().controlSize(.regular).frame(maxWidth: .infinity).padding(.top, 60)
            }
        }
    }

    // MARK: The account switch (Home's dip)

    private func dip() {
        guard brief.showsStrip else { return }
        var t = Transaction(animation: nil)
        t.disablesAnimations = true
        withTransaction(t) { dipDir = brief.switchDir; faded = true; slid = !reduce }
        settle(wait: store.board(acct) == nil)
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

/// Sundial redraws from its own state and data, never because Home's parent did.
extension SundialTab: Equatable {
    nonisolated static func == (_: SundialTab, _: SundialTab) -> Bool { true }
}

/// The updates (§2.8): a load now, then one every 10 s while the market is open (60 s shut), only while the Sundial
/// tab is in front and the app is active. Its own small view, so a tab switch redraws this and not the board.
private struct SundialPoll: View {
    let acct: String
    @Environment(HomeRouter.self) private var router
    @Environment(\.scenePhase) private var phase

    private struct Key: Equatable { let acct: String; let on: Bool }

    var body: some View {
        Color.clear
            .task(id: Key(acct: acct, on: router.tab == .income && phase == .active)) {
                let store = SundialStore2.shared
                // off screen: one load so the board is there when the tab opens, then nothing
                if router.tab != .income || phase != .active {
                    if store.board(acct) == nil { await store.load(acct) }
                    return
                }
                await store.load(acct)
                while !Task.isCancelled {
                    try? await Task.sleep(for: SundialStore2.every(store.board(acct)))
                    guard !Task.isCancelled else { return }
                    await store.load(acct)
                }
            }
            .accessibilityHidden(true)
    }
}
