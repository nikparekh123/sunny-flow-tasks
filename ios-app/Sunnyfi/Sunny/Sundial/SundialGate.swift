//
//  SundialGate.swift
//  Sundial is Nik's alone (Nik, 29 Nov 2026: "hide Sundial from Nicolays view only I shuold be able to see it").
//  The server enforces it: the sundial function answers only his login and Sundial's tables are his to read, both
//  through the database's sundial_allowed(). This asks the same question, so the Sundial tab, the Home card and its
//  i stay out of every other login's app. Hidden until the answer is yes, and hidden again for a new login.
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
