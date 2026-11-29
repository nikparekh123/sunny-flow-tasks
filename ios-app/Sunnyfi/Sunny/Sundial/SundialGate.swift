//
//  SundialGate.swift
//  Sundial is hidden from Nicolay's login (Nik, 29 Nov 2026: "Hide the Sundial link only for Nicolay"; he keeps the
//  Home card). The server enforces it: the sundial function and Sundial's tables refuse that login, both through the
//  database's sundial_allowed(). This asks the same question, so the Sundial tab and the card's "Every rung" link stay
//  out of his app. Hidden until the answer is yes, and hidden again for a new login.
//

import SwiftUI
import Supabase

@MainActor @Observable
final class SundialGate {
    static let shared = SundialGate()
    private(set) var visible = false
    private var lastUser: String?

    func refresh() async {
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
