// What this person has read in Activity, and which messages they switched off. Kept on the phone so it is instant, and on their
// account (`user_settings`, as on the web) so "Mark all read" and the switches count on every device.
import SwiftUI

@Observable final class Seen {
    static let shared = Seen()
    private(set) var at: Date?
    /** The kinds that are off. Everything else is on. */
    private(set) var off: Set<String> = []
    /** The day, live: 1 when something happens (how it starts), 2 all day, 0 off. */
    private(set) var live = 1
    @ObservationIgnored private var who: String? = "-"
    @ObservationIgnored private var busy = false
    private var key: String { "read.\(who ?? "fx")" }

    /** The account's own copy: the later of the two read times wins. */
    func pull() async {
        let uid = AppState.shared.uid
        if who != uid { who = uid; let k = UserDefaults.standard.dictionary(forKey: key); at = k?["at"] as? Date; off = Set(k?["off"] as? [String] ?? []); live = k?["live"] as? Int ?? 1 }
        guard let uid, !busy else { return }; busy = true; defer { busy = false }
        guard let d = try? await API.shared.get("user_settings?select=activity_read_at,notify&user_id=eq.\(uid)"), let j = J(data: d)?[0], j.some, who == uid else { return }
        if let t = Days.date(j["activity_read_at"].s), t > at ?? .distantPast { at = t }
        let o = Self.off(j["notify"]), l = j["notify"]["live"].n.map { Int($0) } ?? 1; if o != off { off = o }; if l != live { live = l }; keep()
    }
    private static func off(_ j: J) -> Set<String> { Set(j.o.filter { $0.value.n == 0 }.keys) }
    private func keep() { UserDefaults.standard.set(["at": at as Any?, "off": Array(off), "live": live].compactMapValues { $0 }, forKey: key) }

    /** Before anything was ever marked, only the trades of today are new. */
    func new(_ t: Date) -> Bool { if let a = at { return t > a }; return Days.D(t).n >= Days.D(Days.now()).n }
    /** Everything up to this trade is read. */
    func read(_ iso: String) { guard let t = Days.date(iso) else { return }; at = t; keep(); if let u = AppState.shared.uid { Task { _ = await save(u, ["activity_read_at": iso]) } } }
    func on(_ k: String) -> Bool { !off.contains(k) }
    /** One kind on or off, here and on the account. When it cannot be saved the switch goes back, so it never shows what is not true. */
    func flip(_ k: String) { let was = off.contains(k); turn(k, was); put(k, was ? 1 : 0) { self.turn(k, !was) } }
    /** The day, live: one of three. */
    func pick(_ v: Int) { let was = live; guard v != was else { return }; live = v; keep(); put("live", v) { self.live = was; self.keep() } }
    private func put(_ k: String, _ v: Int, back: @escaping () -> Void) {
        guard let u = AppState.shared.uid else { return }
        Task {
            var row: [String: any Sendable] = [:]
            // the account's own list with this one changed, so another device's change is not undone
            guard let d = try? await API.shared.get("user_settings?select=notify&user_id=eq.\(u)"), let j = J(data: d) else { back(); return }
            for (n, v) in j[0]["notify"].o { if let x = v.n { row[n] = x } else if let x = v.str { row[n] = x } }
            row[k] = v; if await !save(u, ["notify": row]) { back() }
        }
    }
    private func turn(_ k: String, _ on: Bool) { if on { off.remove(k) } else { off.insert(k) }; keep() }
    private func save(_ uid: String, _ p: [String: any Sendable]) async -> Bool {
        var r = p; r["user_id"] = uid; r["updated_at"] = ISO8601DateFormatter().string(from: Date()); return await API.shared.upsert("user_settings", on: "user_id", r)
    }
}
