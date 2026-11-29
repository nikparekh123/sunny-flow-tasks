//
//  SundialGate.swift
//  Sundial is hidden from Nicolay's login (Nik, 29 Nov 2026: "Hide the Sundial link only for Nicolay"; he keeps the
//  Home card). The server enforces it: the sundial function and Sundial's tables refuse that login, both through the
//  database's sundial_allowed(). This asks the same question, so the Sundial tab and the card's "Every rung" link stay
//  out of his app. Hidden until the answer is yes, and hidden again for a new login.
//

import SwiftUI
import Supabase

/// Today's stay-long buy, for the one line on Home's Sundial card ("NVDA rally · buy 880 shares and 24 calls"), read
/// from the day's saved buy run (Sundial's tables answer only the logins sundial_allowed() lets in).
@MainActor @Observable
final class SundialBuyToday {
    static let shared = SundialBuyToday()
    private(set) var line: String?
    private struct Row: Decodable {
        let ticker: String
        let buy: Buy?
        struct Buy: Decodable { let kind: String; let shares: Int?; let calls: [Call]? }
        struct Call: Decodable { let n: Int }
    }
    func refresh() async {
        guard SundialGate.shared.visible else { line = nil; return }
        let f = DateFormatter(); f.timeZone = TimeZone(identifier: "America/New_York"); f.dateFormat = "yyyy-MM-dd"
        do {
            let rows: [Row] = try await SupabaseService.client.from("sundial_runs").select("ticker,buy:payload->stay->buy")
                .eq("kind", value: "buy").eq("day", value: f.string(from: Date())).execute().value
            line = rows.compactMap { r -> String? in
                guard let b = r.buy else { return nil }
                let sh = b.shares ?? 0, c = (b.calls ?? []).reduce(0) { $0 + $1.n }
                let what = [sh > 0 ? "\(sh.formatted()) shares" : nil, c > 0 ? "\(c) \(c == 1 ? "call" : "calls")" : nil].compactMap { $0 }.joined(separator: " and ")
                return "\(r.ticker) \(b.kind == "dip" ? "dip" : "rally") · buy \(what)"
            }.first
        } catch {
            print("[SundialBuyToday] read failed: \(error)")
        }
    }
}

@MainActor @Observable
final class SundialGate {
    static let shared = SundialGate()
    private(set) var visible = false
    private var lastUser: String?

    func refresh() async {
        #if DEBUG && targetEnvironment(simulator)
        // Screens checked on saved replies without signing in (`-sundialDir`): Sundial shows.
        if ProcessInfo.processInfo.arguments.contains("-sundialDir") { visible = true; return }
        #endif
        let uid = try? await SupabaseService.client.auth.session.user.id.uuidString
        if uid != lastUser { visible = false; lastUser = uid }
        guard uid != nil else { return }
        do {
            let ok: Bool = try await SupabaseService.client.rpc("sundial_allowed").execute().value
            visible = ok
        } catch {
            print("[SundialGate] check failed: \(error)")
        }
    }
}
