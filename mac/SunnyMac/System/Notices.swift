// The bell: what it says, what he has read, and which messages he switched off. The messages themselves come from the server (Banners.swift).
import SwiftUI

nonisolated struct ActivityModel: PageModel {
    struct Line: Sendable { let n: String, v: Double, l: [String] }
    struct Group: Sendable, Identifiable { let id: String, t: Date, b: Acct, n: Int, x: [Line] }
    struct Day: Sendable, Identifiable { let id: String, n: Int, c: Int, g: [Group]
        func of(_ a: Acct) -> Day { if a == .T { return self }; let k = g.filter { $0.b == a }; return Day(id: id, n: k.reduce(0) { $0 + $1.n }, c: Set(k.flatMap { $0.x.map(\.n) }).count, g: k) }
    }
    let sync: [(b: Acct, at: Date?)], days: [Day], last: String?
    init(_ j: J) {
        sync = j["sync"].a.compactMap { s in Acct(rawValue: s["b"].s).map { ($0, Days.date(s["at"].s)) } }
        days = j["days"].a.map { d in Day(id: d["d"].s, n: d["n"].i, c: d["c"].i, g: d["g"].a.compactMap { g in
            guard let b = Acct(rawValue: g["b"].s), let t = Days.date(g["t"].s) else { return nil }
            return Group(id: g["t"].s + g["b"].s, t: t, b: b, n: g["n"].i, x: g["x"].a.map { Line(n: $0["n"].s, v: $0["v"].d, l: $0["l"].strs) })
        }) }
        last = j["last"].str
    }
}
/** What he has read, and which messages he switched off. On his account, so it counts on every device. */
@Observable final class Notices {
    static let shared = Notices()
    /** The messages this Mac can show, the same switches as on the phone. The web login and The Weekend come on the phone only. */
    static let loud = [("step", "A step is ready", ""), ("move", "Big moves", "One company 5%, or everything down 3%"), ("hedge", "The hedge", "When it needs a look"), ("calls", "Calls sold", "Close to a strike, or above it"), ("ibkr", "IBKR stops updating", "For 30 minutes")]
    static let quiet = [("am", "Before the open", "8:00 AM"), ("pm", "After the close", "4:05 PM")]
    private(set) var at: Date?
    private(set) var off: Set<String> = []
    /** The day, live on the iPhone: 1 when something happens (how it starts), 2 all day, 0 off. */
    private(set) var live = 1
    @ObservationIgnored private var who: String? = "-"
    private var key: String { "read.\(who ?? "")" }
    var model: ActivityModel? { Pages.shared.slot(AppState.shared.every, "activity", ActivityModel.self).m }
    var unread: Bool { model?.days.contains { $0.g.contains { new($0.t) } } ?? false }

    func pull() async {
        let uid = AppState.shared.uid
        if who != uid { who = uid; let k = UserDefaults.standard.dictionary(forKey: key); at = k?["at"] as? Date; off = Set(k?["off"] as? [String] ?? []); live = k?["live"] as? Int ?? 1 }
        guard let uid, let d = try? await API.shared.get("user_settings?select=activity_read_at,notify&user_id=eq.\(uid)"), let j = J(data: d)?[0], j.some, who == uid else { return }
        if let t = Days.date(j["activity_read_at"].s), t > at ?? .distantPast { at = t }
        let o = Set(j["notify"].o.filter { $0.value.n == 0 }.keys); if o != off { off = o }; let l = j["notify"]["live"].n.map { Int($0) } ?? 1; if l != live { live = l }; keep()
    }
    private func keep() { UserDefaults.standard.set(["at": at as Any?, "off": Array(off), "live": live].compactMapValues { $0 }, forKey: key) }
    /** Before anything was ever marked, only the trades of today are new. */
    func new(_ t: Date) -> Bool { if let a = at { return t > a }; return Days.D(t).n >= Days.D(Days.now()).n }
    func read(_ iso: String) { guard let t = Days.date(iso) else { return }; withAnimation(Move.go(Move.fade)) { at = t }; keep(); if let u = AppState.shared.uid { Task { _ = await save(u, ["activity_read_at": iso]) } } }
    func on(_ k: String) -> Bool { !off.contains(k) }
    /** One kind on or off. When it cannot be saved the switch goes back, so it never shows what is not true. */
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
    private func save(_ uid: String, _ p: [String: any Sendable]) async -> Bool { var r = p; r["user_id"] = uid; r["updated_at"] = ISO8601DateFormatter().string(from: Date()); return await API.shared.upsert("user_settings", on: "user_id", r) }
    func drop() { at = nil; off = []; live = 1; who = "-" }
}
