// What every page shares: who is signed in, the account picked on Sundial, hidden amounts, and the page on screen.
import SwiftUI

nonisolated enum Acct: String, Sendable, CaseIterable { case T, S, N
    var name: String { self == .T ? "Together" : self == .S ? "Sunny" : "Nicolay" }
}
/** The bar shows them in this order. Right now and Home stand in the short bar, the other two have a bar of their own. */
nonisolated enum Tab: Int, Sendable, CaseIterable { case now, home, sundial, performance; var main: Bool { self == .now || self == .home } }
nonisolated enum SundialTab: Int, Sendable, CaseIterable { case today, forecast, planner, coverage }
nonisolated enum PerfTab: Int, Sendable, CaseIterable { case book, shares, calls, puts, hedge }

@Observable final class AppState {
    static let shared = AppState()
    var tab: Tab = .home
    var sundial: SundialTab = .today
    var perf: PerfTab = .book
    /** A panel from the bottom is open, so the bar steps aside. */
    var sheet = false
    /** Sundial and Performance open at their first tab. Right now or Home pressed while it is open goes back to its top. */
    func go(_ t: Tab) { if tab == t { if t == .home { top += 1 } else if t == .now { topNow += 1 }; return }; if t == .sundial { sundial = .today }; if t == .performance { perf = .book }; tab = t }
    /** Is this page of Sundial, or Performance's book, on screen? Only the small views that must know read it: a whole page that did would redraw at every switch. */
    func at(_ t: SundialTab) -> Bool { tab == .sundial && sundial == t }
    var atBook: Bool { tab == .performance && perf != .hedge }
    /** The arrow in the bar: Home. */
    func leave() { tab = .home }
    /** Goes up by one when Home is pressed while it is open: the page goes back to its top. */
    var top = 0
    var topNow = 0
    /** The person picked at the top of Sundial. Home is always every account this login sees. */
    var acct: Acct = Acct(rawValue: UserDefaults.standard.string(forKey: "acct") ?? "") ?? .T { didSet { UserDefaults.standard.set(acct.rawValue, forKey: "acct") } }
    var accts: [Acct] = [.T]
    var hide: Bool = Debug.hide || UserDefaults.standard.bool(forKey: "hide") { didSet { UserDefaults.standard.set(hide, forKey: "hide") } }
    var fun: Bool = UserDefaults.standard.object(forKey: "fun") as? Bool ?? true { didSet { UserDefaults.standard.set(fun, forKey: "fun") } }
    var uid: String?
    /** The part of the day. Changes at the open, the close and at midnight, so a page that reads it is redrawn only then. */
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
}
