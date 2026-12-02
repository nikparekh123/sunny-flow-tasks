//
//  SundialGate.swift
//  Who sees what of Sundial (Nik, 29 Nov 2026: "I trade it he has no view of it. He is not involved in day to day").
//  Every login with a book sees the Sundial tab (visible). Only a login the database's sundial_allowed() says yes to
//  sees the orders (full): To buy, To sell, Close and the big drop. Nicolay gets the results only; the sundial function
//  strips the orders from his board (actions: false), and Sundial's tables answer only full logins.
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
        guard SundialGate.shared.full else { line = nil; return }
        let f = DateFormatter(); f.timeZone = TimeZone(identifier: "America/New_York"); f.dateFormat = "yyyy-MM-dd"
        do {
            let rows: [Row] = try await SupabaseService.client.from("sundial_runs").select("ticker,buy:payload->stay->buy")
                .eq("kind", value: "buy").eq("day", value: f.string(from: Date())).execute().value
            line = rows.compactMap { r -> String? in
                guard let b = r.buy else { return nil }
                let sh = b.shares ?? 0, c = (b.calls ?? []).reduce(0) { $0 + $1.n }
                let what = [sh > 0 ? "\(sh.formatted()) shares" : nil, c > 0 ? "\(c) \(c == 1 ? "call" : "calls")" : nil].compactMap { $0 }.joined(separator: " and ")
                // timing only since 2 Dec 2026: no counts, the moment
                return "\(r.ticker) \(b.kind == "dip" ? "dip" : "rally") · " + (what.isEmpty ? "a good moment to add" : "buy \(what)")
            }.first
        } catch {
            print("[SundialBuyToday] read failed: \(error)")
        }
    }
}

@MainActor @Observable
final class SundialGate {
    static let shared = SundialGate()
    /// The Sundial tab and its results: every signed-in login.
    private(set) var visible = false
    /// The orders (To buy, To sell, Close, the buy line on Home): only a login sundial_allowed() says yes to.
    private(set) var full = false
    private var lastUser: String?

    func refresh() async {
        #if DEBUG && targetEnvironment(simulator)
        // Screens checked on saved replies without signing in (`-sundialDir`): Sundial shows.
        if ProcessInfo.processInfo.arguments.contains("-sundialDir") { visible = true; full = true; return }
        #endif
        let uid = try? await SupabaseService.client.auth.session.user.id.uuidString
        if uid != lastUser { visible = false; full = false; lastUser = uid }
        guard uid != nil else { return }
        visible = true
        do {
            let ok: Bool = try await SupabaseService.client.rpc("sundial_allowed").execute().value
            full = ok
        } catch {
            print("[SundialGate] check failed: \(error)")
        }
    }
}
