//
//  HomeRouter.swift
//  Sunny
//
//  What the app has open: the tab (Home, Income or Positions, handoff 2026-11-24), a receipt
//  over the page (blocks 06 and 07), the Aftershock page (26), the name the
//  Positions tab opens on, and where quick nav scrolls (08).
//

import SwiftUI
import Observation

@MainActor
@Observable
final class HomeRouter {
    enum Receipt: Equatable {
        case report(Int)          // index into deck.reports
        case theta(String)        // a theta check's leg
    }
    enum Section: String, CaseIterable, Identifiable {
        case book = "Book", risk = "Risk", income = "Income", results = "Results"
        var id: String { rawValue }
    }
    /// The tabs and Search, the round button right of them (block 27). Opens on Home.
    enum Tab: Hashable {
        case home, income, positions, gamma, insights, search, research
        /// Home · Sundial · Positions (handoff 2026-11-24 §2.1; Income is called Sundial since 27 Nov, and the
        /// case keeps its old name). Gamma and Insights went on 6 Nov (answer 7): Walls on
        /// Positions and the ticker chart do Gamma's job, Your position, To decide and the Thesis check do Insights'.
        /// Research is the fourth slot, before Search (handoff 2026-11-29-research §2.5, Nik picked 214a).
        /// Positions went inside Sundial on 20 Dec 2026 (Nik): the bar is Home · Sundial · Research. A login without
        /// Sundial keeps Positions as its own tab in Sundial's place (SunnyTabBar).
        static let bar: [Tab] = [.home, .income, .research]
        var title: String {
            switch self {
            case .home: "Home"; case .income: "Sundial"; case .positions: "Positions"; case .gamma: "Gamma"; case .insights: "Insights"
            case .search: "Search"; case .research: "Research"
            }
        }
        var icon: String {
            switch self {
            case .home: "house.fill"; case .income: "calendar"; case .positions: "rectangle.stack.fill"; case .gamma: "chart.bar.doc.horizontal"
            case .insights: "lightbulb"; case .search: "magnifyingglass"; case .research: "binoculars"
            }
        }
    }

    var tab: Tab = .home
    /// Sundial's two views on the phone (Nik, 20 Dec 2026): Today, the collar page, and Positions, behind one switch.
    enum SundialView: Hashable { case today, positions }
    var sundialView: SundialView = .today
    /// Where the switch's pill was before the last pick, so the view that comes in slides it from there.
    var sundialFrom: SundialView = .today
    /// Opens Positions: inside Sundial, or its own tab for a login without Sundial.
    func openPositions() {
        if SundialGate.shared.visible {
            if sundialView != .positions { sundialFrom = sundialView; sundialView = .positions }
            tab = .income
        } else { tab = .positions }
    }
    /// Search is a page of its own over the tab it was opened from (block 27, final Oct 28): the tab stays as it
    /// was underneath, and the back button returns to it.
    var searchOpen = false
    var searchFrom: Tab = .home
    /// A press and hold on the search button (0.45 s) opens Search already listening.
    var listenTick = 0
    /// Tapping the open tab scrolls it to the top (block 12a): each tab watches its own count.
    var topTick: [Tab: Int] = [:]
    /// Every rung on Income today opens the Income tab at its top (handoff 2026-11-24 §2.1), with no scroll to watch.
    var incomeTop = 0
    /// Research opens on this page when set ("now" or a section key): the breaker push opens SpaceX.
    var researchOpen: String?
    var receipt: Receipt?

    // MARK: Positions (handoffs 28 and 30)

    /// The Delta and Gamma jump, %: one value for every card and the Home map (3 to 10).
    var jump = 7
    /// The Δ Γ face's move, % (handoff 32, 13g): one value for every card, 10% down to 10% up.
    var move = 7
    /// The name the Positions tab opens on, from a tap elsewhere (the tab takes it and clears it).
    var positionsName: String?
    /// The name Gamma and Insights are on (12c: it carries over between the two tabs).
    var focus: String?
    /// Insights opens on All the first time, then follows Gamma (12c).
    var insightsAll = true
    /// A wall chip in a To do order: Gamma on that name and chain, the wall ringed for 2.6 s (13e).
    var gammaView: String?
    var gammaRing: Double?
    func openGamma(_ t: String, view: String?, wall: Double?) {
        focus = t
        gammaView = view
        tab = .gamma
        gammaRing = wall
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(2.6 + 0.5))
            if self.gammaRing == wall { withAnimation(.easeOut(duration: 0.4)) { self.gammaRing = nil } }
        }
    }

    /// Opens a name on the Positions tab from anywhere (the old cards' faces went on 13 Nov 2026: the tab is view
    /// only, one name at a time, so `face` is no longer used).
    func openCard(_ t: String, face: String) {
        positionsName = t
        openPositions()
    }
    /// Week | Month and ‹ ›, shared by Inventory, Yield and Sold vs Bought.
    let period = PeriodState()
    /// The Aftershock page (block 26), pushed from its deck card (03b) and
    /// from the 4:16 PM push. Back returns where it was opened from.
    var aftershockOpen = false
    func openAftershock(animated: Bool = true) {
        withAnimation(animated ? S.standard(0.45) : nil) { aftershockOpen = true }
    }
    func closeAftershock() { withAnimation(S.standard(0.45)) { aftershockOpen = false } }
    var scrollTarget: Section?
    /// DEBUG: scroll to a block by id ("today", "portfolio", ...).
    var scrollID: String?

    func open(_ r: Receipt) { withAnimation(S.standard(0.55)) { receipt = r } }
    func closeReceipt() { withAnimation(S.standard(0.55)) { receipt = nil } }
}
