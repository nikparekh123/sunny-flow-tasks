//
//  ThemeClock.swift
//  Sunny
//
//  ⚠ LIGHT WHILE THE MARKET IS OPEN, DARK ONCE IT CLOSES (Nik, 1 Dec 2026: "when markets are open light mode as soon as
//  they close dark mode"; he picked regular hours with no switch). Light from 9:30 AM to the close (4:00 PM, or 1:00 PM
//  on an early close) on a trading day, New York time; dark every other hour, weekends and market holidays. It replaces
//  the phone's own light/dark setting, and there is no switch in the app. The web follows the same clock.
//
//  The exchange calendar (closed days, early closes) arrives with each Home build; before the first build the weekday
//  rule stands in (a holiday morning would show light until Home lands, a second or two).
//

import SwiftUI
import Observation

@Observable
@MainActor
final class ThemeClock {
    private(set) var scheme: ColorScheme = .dark

    init() { scheme = Self.pinned ?? Self.at(SClock.now(), calendar: []) }

    /// The theme for a moment: light in the regular session, dark otherwise.
    static func at(_ d: Date, calendar: [CalendarDay]) -> ColorScheme {
        MarketClock.isRegular(d, calendar: calendar) ? .light : .dark
    }

    /// Re-checks every 20 s (cheap: the window only redraws when the answer flips), so the switch lands within
    /// seconds of 9:30 and the close while the app is open, and at once when it comes back to the front.
    func run(calendar: @escaping @MainActor () -> [CalendarDay]) async {
        if Self.pinned != nil { return }
        while !Task.isCancelled {
            let s = Self.at(SClock.now(), calendar: calendar())
            if s != scheme { scheme = s }
            try? await Task.sleep(for: .seconds(20))
        }
    }

    func refresh(calendar: [CalendarDay]) {
        guard Self.pinned == nil else { return }
        let s = Self.at(SClock.now(), calendar: calendar)
        if s != scheme { scheme = s }
    }

    /// Simulator checks only: `-theme light|dark` pins it (with `-now` the clock decides as on a phone).
    private static let pinned: ColorScheme? = {
        #if DEBUG && targetEnvironment(simulator)
        let a = ProcessInfo.processInfo.arguments
        guard let i = a.firstIndex(of: "-theme"), i + 1 < a.count else { return nil }
        return a[i + 1] == "light" ? .light : a[i + 1] == "dark" ? .dark : nil
        #else
        return nil
        #endif
    }()
}
