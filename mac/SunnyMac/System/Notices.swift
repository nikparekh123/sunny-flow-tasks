// The messages: what the bell says, and the banners of macOS. The same ones the phone shows, with the same limits: three a day at most, once a
// day for a company, only in market hours, never a kind he switched off. A banner has two buttons, Open and Remind me at the close. Shown only: nothing is sent from here.
import SwiftUI
import UserNotifications

nonisolated struct ActivityModel: PageModel {
    struct Line: Sendable { let n: String, v: Double, l: [String] }
    struct Group: Sendable, Identifiable { let id: String, t: Date, b: Acct, n: Int, x: [Line] }
    struct Day: Sendable, Identifiable { let id: String, n: Int, c: Int, g: [Group]
        func of(_ a: Acct) -> Day { if a == .T { return self }; let k = g.filter { $0.b == a }; return Day(id: id, n: k.reduce(0) { $0 + $1.n }, c: Set(k.flatMap { $0.x.map(\.n) }).count, g: k) }
    }
    struct Note: Sendable, Equatable { let k: String, tk: String?, t: String, b: String; var about: String { tk ?? k } }
    let sync: [(b: Acct, at: Date?)], days: [Day], last: String?, notes: [Note]
    init(_ j: J) {
        sync = j["sync"].a.compactMap { s in Acct(rawValue: s["b"].s).map { ($0, Days.date(s["at"].s)) } }
        days = j["days"].a.map { d in Day(id: d["d"].s, n: d["n"].i, c: d["c"].i, g: d["g"].a.compactMap { g in
            guard let b = Acct(rawValue: g["b"].s), let t = Days.date(g["t"].s) else { return nil }
            return Group(id: g["t"].s + g["b"].s, t: t, b: b, n: g["n"].i, x: g["x"].a.map { Line(n: $0["n"].s, v: $0["v"].d, l: $0["l"].strs) })
        }) }
        last = j["last"].str; notes = j["notes"].a.map { Note(k: $0["k"].s, tk: $0["tk"].str, t: $0["t"].s, b: $0["b"].s) }
    }
}
/** What he has read, and which messages he switched off. On his account, so it counts on every device. */
@Observable final class Notices {
    static let shared = Notices()
    static let kinds = [("ibkr", "New trades from IBKR"), ("hedge", "The hedge"), ("move", "Big moves"), ("calls", "Calls that need a look")]
    private(set) var at: Date?
    private(set) var off: Set<String> = []
    @ObservationIgnored private var who: String? = "-"
    private var key: String { "read.\(who ?? "")" }
    var model: ActivityModel? { Pages.shared.slot(AppState.shared.every, "activity", ActivityModel.self).m }
    var unread: Bool { model?.days.contains { $0.g.contains { new($0.t) } } ?? false }

    func pull() async {
        let uid = AppState.shared.uid
        if who != uid { who = uid; let k = UserDefaults.standard.dictionary(forKey: key); at = k?["at"] as? Date; off = Set(k?["off"] as? [String] ?? []) }
        guard let uid, let d = try? await API.shared.get("user_settings?select=activity_read_at,notify&user_id=eq.\(uid)"), let j = J(data: d)?[0], j.some, who == uid else { return }
        if let t = Days.date(j["activity_read_at"].s), t > at ?? .distantPast { at = t }
        let o = Set(j["notify"].o.filter { $0.value.n == 0 }.keys); if o != off { off = o }; keep()
    }
    private func keep() { UserDefaults.standard.set(["at": at as Any?, "off": Array(off)].compactMapValues { $0 }, forKey: key) }
    /** Before anything was ever marked, only the trades of today are new. */
    func new(_ t: Date) -> Bool { if let a = at { return t > a }; return Days.D(t).n >= Days.D(Days.now()).n }
    func read(_ iso: String) { guard let t = Days.date(iso) else { return }; withAnimation(Move.go(Move.fade)) { at = t }; keep(); if let u = AppState.shared.uid { Task { _ = await save(u, ["activity_read_at": iso]) } } }
    func on(_ k: String) -> Bool { !off.contains(k) }
    /** One kind on or off. When it cannot be saved the switch goes back, so it never shows what is not true. */
    func flip(_ k: String) {
        let was = off.contains(k); turn(k, was); guard let u = AppState.shared.uid else { return }
        Task {
            var row: [String: any Sendable] = [:]
            guard let d = try? await API.shared.get("user_settings?select=notify&user_id=eq.\(u)"), let j = J(data: d) else { turn(k, !was); return }
            for (n, v) in j[0]["notify"].o { if let x = v.n { row[n] = x } else if let x = v.str { row[n] = x } }
            row[k] = was ? 1 : 0; if await !save(u, ["notify": row]) { turn(k, !was) }
        }
    }
    private func turn(_ k: String, _ on: Bool) { if on { off.remove(k) } else { off.insert(k) }; keep() }
    private func save(_ uid: String, _ p: [String: any Sendable]) async -> Bool { var r = p; r["user_id"] = uid; r["updated_at"] = ISO8601DateFormatter().string(from: Date()); return await API.shared.upsert("user_settings", on: "user_id", r) }
    func drop() { at = nil; off = []; who = "-" }
}
final class Banners: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Banners()
    private var last = Date.distantPast, asked = false
    func start() {
        guard Debug.url == nil else { return }; let c = UNUserNotificationCenter.current(); c.delegate = self
        c.setNotificationCategories([UNNotificationCategory(identifier: "note", actions: [UNNotificationAction(identifier: "open", title: "Open", options: [.foreground]), UNNotificationAction(identifier: "later", title: "Remind me at the close")], intentIdentifiers: [])])
        Task { while true { try? await Task.sleep(for: .seconds(15), tolerance: .seconds(3)); await look() } }
    }
    private func look() async {
        guard Session.shared.step == .on else { return }
        if !asked { asked = true; await Notices.shared.pull(); _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) }
        guard Days.moment() == .open, Date().timeIntervalSince(last) > 60, let L = Notices.shared.model?.notes else { return }
        let h = Days.mins(Days.now()) / 60, was = Self.shown(); guard was.count < 3, h >= 7, h < 21, let n = L.first(where: { Notices.shared.on($0.k) && !was.contains($0.about) }) else { return }
        last = Date(); Self.keep(n.about); await post(n.t, n.b, n.tk, n.k)
    }
    private func post(_ t: String, _ b: String, _ tk: String?, _ k: String, at: Date? = nil) async {
        let c = UNMutableNotificationContent(); c.title = t; c.body = b; c.categoryIdentifier = "note"; c.threadIdentifier = tk ?? k; c.userInfo = ["k": k, "tk": tk ?? ""]
        let w = at.map { UNCalendarNotificationTrigger(dateMatching: Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: $0), repeats: false) }
        try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: c, trigger: w))
    }
    /** What was shown today on this Mac. */
    private static func shown() -> [String] { guard let k = UserDefaults.standard.dictionary(forKey: "notes"), k["d"] as? String == Days.today() else { return [] }; return k["ids"] as? [String] ?? [] }
    private static func keep(_ id: String) { UserDefaults.standard.set(["d": Days.today(), "ids": shown() + [id]], forKey: "notes") }
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions { [.banner, .list] }
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse) async {
        let q = r.notification.request.content, k = q.userInfo["k"] as? String ?? "", t = q.userInfo["tk"] as? String ?? "", a = r.actionIdentifier, title = q.title, body = q.body
        await MainActor.run { if a == "later" { Task { await Banners.shared.later(title, body, t, k) } } else if a != UNNotificationDismissActionIdentifier { Banners.go(k, t) } }
    }
    /** "Remind me at the close": the same message once more, at the minute the market closes. */
    private func later(_ t: String, _ b: String, _ tk: String, _ k: String) async { let d = Days.D(Days.now()), z = Days.date(d, Days.length(d)); if z > Date() { await post(t, b, tk.isEmpty ? nil : tk, k, at: z) } }
    static func go(_ k: String, _ t: String) {
        let a = AppState.shared
        switch k { case "ibkr": Door.front(); if !a.activity { a.bell() }; case "hedge": Door.front(); a.go(.sundial, .forecast); default: if !t.isEmpty, Found.held(t) { Door.position(t) } else if !t.isEmpty { Door.front(); a.company(t) } }
    }
}
