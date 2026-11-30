//
//  ResearchStore.swift
//  Sunny
//
//  Research's data (handoff 2026-11-29-research README §4): one document per idea from sunny-research, every figure
//  the server's display string, and the ideas list (one card per idea, tripped first) for All ideas and the chips.
//  SpaceX is the only idea for now (Nik, 30 Nov: "dont show NVDA for now").
//  Read on launch (so the tab opens at once), when the tab opens, then every 15 s while the market is open (the price on
//  it is live) and every 5 minutes otherwise. The document is loose JSON (JSONValue), read by key in the views.
//

import SwiftUI
import Observation
import Supabase

@MainActor
@Observable
final class ResearchStore {
    static let shared = ResearchStore()
    private(set) var doc: JSONValue?
    /// The ideas list: `{ideas: [card]}`.
    private(set) var ideas: JSONValue?
    private(set) var failed = false
    private var loading = false

    func load() async {
        guard !loading else { return }
        loading = true; defer { loading = false }
        do {
            async let i = Self.fetch(["ideas": true], file: "ideas.json")
            let d = try await Self.fetch(["idea": "spacex"], file: nil)
            if d != doc { doc = d }
            if let l = try? await i, l != ideas { ideas = l }
            failed = false
        } catch {
            if !(error is CancellationError) { failed = true }
        }
    }

    /// While the app is open: every 15 s in market hours (9:30 to 4:00 New York, weekdays), every 5 minutes otherwise.
    func poll() async {
        await load()
        while !Task.isCancelled {
            try? await Task.sleep(for: .seconds(Self.marketOpen() ? 15 : 300))
            guard !Task.isCancelled else { return }
            await load()
        }
    }

    static func marketOpen() -> Bool {
        var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "America/New_York")!
        let p = c.dateComponents([.weekday, .hour, .minute], from: Date())
        let m = (p.hour ?? 0) * 60 + (p.minute ?? 0), wd = p.weekday ?? 1
        return wd != 1 && wd != 7 && m >= 570 && m < 960
    }

    private static func fetch(_ body: [String: Any], file: String?) async throws -> JSONValue {
        #if DEBUG && targetEnvironment(simulator)
        // Screens checked without signing in: `-researchFile <path>` reads a saved reply (the ideas list from
        // ideas.json beside it).
        let a = ProcessInfo.processInfo.arguments
        if let i = a.firstIndex(of: "-researchFile"), i + 1 < a.count {
            var u = URL(fileURLWithPath: a[i + 1])
            if let f = file { u = u.deletingLastPathComponent().appendingPathComponent(f) }
            return try await decode(try Data(contentsOf: u))
        }
        #endif
        var r = URLRequest(url: URL(string: Secrets.supabaseURL + "/functions/v1/sunny-research")!, timeoutInterval: 30)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.setValue(Secrets.supabasePublishableKey, forHTTPHeaderField: "apikey")
        let token = try await SupabaseService.client.auth.session.accessToken
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        r.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (d, resp) = try await URLSession.shared.data(for: r)
        guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try await decode(d)
    }

    nonisolated private static func decode(_ data: Data) async throws -> JSONValue {
        try await Task.detached(priority: .userInitiated) { try JSONDecoder().decode(JSONValue.self, from: data) }.value
    }

    // MARK: Links and notes (the owners write them; RLS on research_page_links / research_page_notes)

    struct NewLink: Encodable { let idea: String; let url: String; let site: String; let title: String }
    struct NewNote: Encodable { let idea: String; let author: String; let body: String }

    func addLink(_ raw: String) async -> String? {
        let u = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !u.isEmpty else { return "Paste a link first" }
        let full = u.lowercased().hasPrefix("http") ? u : "https://" + u
        guard let host = URL(string: full)?.host?.replacingOccurrences(of: "www.", with: "") else { return "That is not a link" }
        let site = host.contains("youtu") ? "YouTube" : (host.contains("x.com") || host.contains("twitter.com")) ? "X" : host
        let title = full.replacingOccurrences(of: "https://", with: "").replacingOccurrences(of: "http://", with: "").replacingOccurrences(of: "www.", with: "")
        do {
            try await SupabaseService.client.from("research_page_links").insert(NewLink(idea: "spacex", url: full, site: site, title: title)).execute()
            await load(); return nil
        } catch { return "Could not save the link" }
    }

    func addNote(_ raw: String, author: String) async -> String? {
        let t = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !t.isEmpty else { return "Write the note first" }
        do {
            try await SupabaseService.client.from("research_page_notes").insert(NewNote(idea: "spacex", author: author, body: t)).execute()
            await load(); return nil
        } catch { return "Could not save the note" }
    }
}
