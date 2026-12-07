//
//  SundialModel.swift
//  Sunny
//
//  The Sundial words and colours shared by the board (SundialBoard2View), the Controls sheet and the Income card.
//  The board's data and store are in SundialBoard2.swift (Dec 7).
//

import SwiftUI
import Observation
import Supabase
import Auth

// MARK: - Words (the board's number and date formats)

enum SDF {
    /// The board's account for the strip's: Sunny a, Nicolay b, Together ab.
    static func account(_ a: BriefAccount) -> String {
        switch a { case .sunny: "a"; case .nicolay: "b"; case .together: "ab" }
    }

    /// Whole K on totals: "$3K", "$970".
    static func kT(_ x: Double) -> String {
        let a = abs(x)
        return a >= 1000 ? "$\(Int((a / 1000).rounded()))K" : "$\(Int(a.rounded()))"
    }
    /// One decimal on card heroes: "$2.3K", "$13.1K", "$770".
    static func kC(_ x: Double) -> String {
        let a = abs(x)
        guard a >= 1000 else { return "$\(Int(a.rounded()))" }
        let s = String(format: "%.1f", a / 1000)
        return "$" + (s.hasSuffix(".0") ? String(s.dropLast(2)) : s) + "K"
    }
    /// A gain or loss with its sign (focus §2.2): "+$2.3K", "−$13.1K".
    static func signedT(_ x: Double) -> String { SF.signed(x.rounded() == 0 ? 0 : x, kT(x)) }
    static func signedC(_ x: Double) -> String { SF.signed(x.rounded() == 0 ? 0 : x, kC(x)) }

    /// A strike: "140", "162.50".
    static func strike(_ k: Double) -> String { k.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(k)) : String(format: "%.2f", k) }
    static func money2(_ x: Double) -> String { "$" + String(format: "%.2f", x) }
    /// A distance in %, one decimal: "7.1%"
    static func pct1(_ x: Double) -> String { String(format: "%.1f%%", x) }
    /// SD with no trailing zeros: "0.75", "1", "1.3".
    static func sd(_ x: Double) -> String {
        var s = String(format: "%.2f", x)
        while s.contains(".") && (s.hasSuffix("0") || s.hasSuffix(".")) { s.removeLast() }
        return s
    }
    static func kind(_ n: Int, _ type: String) -> String {
        type == "put" ? (n == 1 ? "put" : "puts") : (n == 1 ? "call" : "calls")
    }
    /// Line 1 of a contract: "10 $162.50 calls".
    static func contract(_ n: Int, _ k: Double, _ type: String) -> String { "\(n) $\(strike(k)) \(kind(n, type))" }

    private static let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    /// "2026-12-02" → "Dec 2".
    static func md(_ iso: String) -> String {
        let p = iso.split(separator: "-")
        guard p.count == 3, let m = Int(p[1]), let d = Int(p[2]), (1...12).contains(m) else { return iso }
        return "\(months[m - 1]) \(d)"
    }
    /// "15:45" → "3:45 PM".
    static func t12(_ hm: String?) -> String {
        guard let hm, let (h, m) = hmParts(hm) else { return "" }
        let h12 = h % 12 == 0 ? 12 : h % 12
        return "\(h12):\(String(format: "%02d", m)) \(h >= 12 ? "PM" : "AM")"
    }
    static func hmParts(_ hm: String) -> (Int, Int)? {
        let p = hm.split(separator: ":")
        guard p.count >= 2, let h = Int(p[0]), let m = Int(p[1]) else { return nil }
        return (h, m)
    }
    /// Trading days left (Nik, 27 Nov 2026): "1 day", "3 days".
    static func days(_ n: Int) -> String { n == 1 ? "1 day" : "\(n) days" }

    // New York's clock

    static let ny = TimeZone(identifier: "America/New_York")!
    private static let whoFmt: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = ny
        f.dateFormat = "EEE MMM d · h:mm a"
        return f
    }()
    private static let timeFmt: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = ny
        f.dateFormat = "h:mm a"
        return f
    }()
    static func whoLine(_ d: Date) -> String { whoFmt.string(from: d) }
    static func time(_ d: Date) -> String { timeFmt.string(from: d) }
    static func parse(_ iso: String?) -> Date? {
        guard let iso else { return nil }
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = f.date(from: iso) { return d }
        f.formatOptions = [.withInternetDateTime]
        return f.date(from: iso)
    }
    /// Today's New York date at "16:00".
    static func todayAt(_ hm: String?, _ now: Date = .now) -> Date? {
        guard let hm, let (h, m) = hmParts(hm) else { return nil }
        var cal = Calendar(identifier: .gregorian); cal.timeZone = ny
        var c = cal.dateComponents([.year, .month, .day], from: now)
        c.hour = h; c.minute = m; c.second = 0
        return cal.date(from: c)
    }
    /// Minutes past midnight in New York.
    static func nyMinutes(_ d: Date = .now) -> Int {
        var cal = Calendar(identifier: .gregorian); cal.timeZone = ny
        let c = cal.dateComponents([.hour, .minute], from: d)
        return (c.hour ?? 0) * 60 + (c.minute ?? 0)
    }
}

// MARK: - The board's colours (SunnyIncomeBoard T, dark and light)

enum SDC {
    static let ink = S.ink
    /// The secondary ink: light #555555 (handoff 2026-11-30-consistency §6, one set of greys), dark #AAAAAA.
    static let ink2 = S.dyn(0x555555, 0xAAAAAA)
    static let dim = S.dyn(0x555555, 0xAAAAAA)
    static let mu = S.secondary
    static let red = S.red
    static let green = S.green
    static let orange = S.dyn(0xD08A2C, 0xE8A33D)
    static let fill = Color(hex: 0x8C8C8C)
    static let box = S.dyn(0xFAFAFA, 0x121212)
    static let trk = S.dynA(0x212121, 0.10, 0xFAFAFA, 0.14)
    static let l8 = S.dynA(0x212121, 0.08, 0xFAFAFA, 0.08)
    static let l12 = S.dynA(0x212121, 0.12, 0xFAFAFA, 0.12)
    static let dash = S.dynA(0x212121, 0.28, 0xFAFAFA, 0.24)
    static let ring = S.dynA(0x212121, 0.08, 0xFAFAFA, 0.10)
    /// To sell (handoff 29 Nov, the Starlink black): dark #121212 like every card, set apart by its big figures and a
    /// 14% ring; light white with a soft shadow. The plan dimmer. Outlines on black at their pre-black strength (Nik, 30 Nov, C).
    static let sell = S.dyn(0xFFFFFF, 0x121212)
    static let sellRing = S.dynA(0x212121, 0.06, 0xFAFAFA, 0.14)
    static let plan = S.dyn(0xF7F7F7, 0x161616)
    static let planDash = S.dynA(0x212121, 0.30, 0xFAFAFA, 0.26)
    static let dropRing = S.dynA(0x212121, 1, 0xFAFAFA, 0.42)
    static let chipOff = S.dynA(0x212121, 0.20, 0xFAFAFA, 0.20)
    /// A stack's edges under its top card.
    static let e1 = S.dyn(0xF4F4F4, 0x0B0B0B)
    static let e2 = S.dyn(0xEEEEEE, 0x060606)
}

/// The ready-to-act dot (8 pt green) that sends out a soft ring every 2.2 s (scale to 2.8×, fading out). The Income card.
struct SDPulseDot: View {
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var on = false
    var body: some View {
        ZStack {
            if !reduce {
                Circle().fill(SDC.green).frame(width: 8, height: 8)
                    .scaleEffect(on ? 2.8 : 1).opacity(on ? 0 : 0.55)
            }
            Circle().fill(SDC.green).frame(width: 8, height: 8)
        }
        .frame(width: 8, height: 8)
        .onAppear {
            guard !reduce else { return }
            withAnimation(.easeOut(duration: 2.2).repeatForever(autoreverses: false)) { on = true }
        }
        .accessibilityHidden(true)
    }
}
