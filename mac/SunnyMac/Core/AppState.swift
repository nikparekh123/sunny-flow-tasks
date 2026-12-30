// What the whole window shares: the page on screen and the way back, the account picked on Sundial, hidden amounts, and which panel is open.
import SwiftUI

nonisolated enum Acct: String, Sendable, CaseIterable { case T, S, N
    var name: String { self == .T ? "Together" : self == .S ? "Sunny" : "Nicolay" }
}
nonisolated enum Tab: Int, Sendable, CaseIterable { case now, home, sundial, performance, research
    var name: String { ["Right now", "Home", "Sundial", "Performance", "Research"][rawValue] }
    /** The word a link or a test uses. */
    var word: String { ["now", "home", "sundial", "performance", "research"][rawValue] }
}
nonisolated enum Sheet: String, Identifiable, Sendable { case news, keys, hedge; var id: String { rawValue } }
nonisolated enum SundialTab: Int, Sendable, CaseIterable { case today, forecast, planner, coverage, views
    var name: String { ["Today", "Forecast", "Planner", "Coverage", "My views"][rawValue] }
    /** The word a page, a link or a test uses. */
    var word: String { ["today", "forecast", "planner", "coverage", "views"][rawValue] }
}
/** One place in the window. A company and Calls sold stand on top of the page he came from. */
nonisolated struct Spot: Equatable, Sendable { var tab: Tab, view: SundialTab = .today, co: String? = nil, calls = false; var top: Bool { co == nil && !calls } }

@Observable final class AppState {
    static let shared = AppState()
    private(set) var at = Spot(tab: .home)
    /** Where he came from, the last one at the end. Only a company page and Calls sold have a way back. */
    private(set) var past: [Spot] = []
    /** The company opened in Sundial's list. Nothing is the whole day. */
    var pick: String? { didSet { if pick != oldValue { Edge.shared.scrolled("today", false) } } }
    var activity = false
    var find = false
    /** A small window over the page: what changed, or the keys. */
    var sheet: Sheet?
    /** The company Coverage goes to. */
    var cover: String?

    var tab: Tab { at.co == nil ? at.tab : past.first?.tab ?? at.tab }
    /** The account picked in the View menu or on Sundial. Home, Performance and Sundial show it; it starts with everything together. The menu bar, the Dock and Find always show everything. */
    var acct: Acct = .T { didSet { if acct != oldValue { Webs.shared.state() } } }
    var accts: [Acct] = [.T]
    var hide: Bool = Debug.hide || UserDefaults.standard.bool(forKey: "hide") { didSet { if hide != oldValue { UserDefaults.standard.set(hide, forKey: "hide"); Webs.shared.state() } } }
    /** Amounts are hidden by the Work focus, without changing what he set himself. */
    var quiet = false { didSet { if quiet != oldValue { Webs.shared.state() } } }
    var hidden: Bool { hide || quiet }
    var uid: String?
    /** The part of the day. Changes at the open, the close and at midnight, so a page that reads it is drawn again only then. */
    var moment: Moment = Days.moment()
    /** What Home's big chart is about by the clock. */
    var phase: Phase = Days.phase()

    var every: Acct { accts.contains(.T) ? .T : accts.first ?? .T }
    func setBooks(_ b: [String], uid: String?) {
        var a: [Acct] = []
        if b.contains("S"), b.contains("N") { a.append(.T) }
        if b.contains("S") { a.append(.S) }
        if b.contains("N") { a.append(.N) }
        accts = a; self.uid = uid
        if !a.contains(acct), let f = a.first { acct = f }
    }
    func tick() { let m = Days.moment(), p = Days.phase(); if m != moment { moment = m }; if p != phase { phase = p } }

    // ---- going somewhere: how a page comes in is Place's (UI/Enter.swift) ----
    func go(_ t: Tab, _ v: SundialTab? = nil) {
        let n = Spot(tab: t, view: v ?? (t == .sundial ? .today : at.view)); shut()
        if at.top, at.tab == t, v == nil || at.view == v { if t == .now { DaysRun.shared.back(slide: true) }; return }   // pressed again: back to today
        at = n; past = []
    }
    func company(_ t: String) {
        shut(); if at.co == t { return }
        Webs.shared.company(t)
        past = Array((past + [at]).suffix(20)); at = Spot(tab: at.tab, view: at.view, co: t)
    }
    /** Every call he sold, from Time value on Home. */
    func calls() { shut(); if at.co == nil, at.calls { return }; past = Array((past + [at]).suffix(20)); at = Spot(tab: .home, view: at.view, calls: true) }
    func back() {
        guard let l = past.last else { return }; shut(); if let c = l.co { Webs.shared.company(c) }
        past.removeLast(); at = l
    }
    func shut() { if find { withAnimation(Move.go(Move.fade)) { find = false } }; if activity { withAnimation(Move.go(Move.page)) { activity = false } } }
    func bell() { withAnimation(Move.go(Move.page)) { activity.toggle() } }
    func search() { withAnimation(Move.go(Move.fade)) { find.toggle() } }
}
