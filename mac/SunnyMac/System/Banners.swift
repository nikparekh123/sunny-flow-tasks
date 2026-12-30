// The messages on this Mac. The server decides what comes and on which device: here when this Mac was used in the last two minutes, is not locked
// and Sunny runs. Then Sunny takes it, and macOS draws it. A step has two buttons, Open and Remind me at the close. Nothing can be bought or sold from one.
import SwiftUI
import UserNotifications

final class Banners: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Banners()
    private var asked = false, locked = false, seen = Date.distantPast, tidied = Date.distantPast
    private static let USED = 120.0
    private var nap: (any NSObjectProtocol)?
    /** This Mac's name for the server: a number of its own, nothing about him or the Mac. */
    private static let me: String = { if let k = UserDefaults.standard.string(forKey: "mac") { return k }; let k = "mac-\(UUID().uuidString.lowercased())"; UserDefaults.standard.set(k, forKey: "mac"); return k }()
    func start() {
        guard Debug.url == nil || Debug.notes else { return }
        if !Debug.notes {
            let c = UNUserNotificationCenter.current(); c.delegate = self
            c.setNotificationCategories([UNNotificationCategory(identifier: "step", actions: [UNNotificationAction(identifier: "open", title: "Open", options: [.foreground]), UNNotificationAction(identifier: "later", title: "Remind me at the close")], intentIdentifiers: [])])
        }
        let d = DistributedNotificationCenter.default(), w = NSWorkspace.shared.notificationCenter
        for (n, on) in [("com.apple.screenIsLocked", true), ("com.apple.screenIsUnlocked", false)] { d.addObserver(forName: .init(n), object: nil, queue: .main) { _ in MainActor.assumeIsolated { Banners.shared.locked = on } } }
        for (n, on) in [(NSWorkspace.sessionDidResignActiveNotification, true), (NSWorkspace.sessionDidBecomeActiveNotification, false)] { w.addObserver(forName: n, object: nil, queue: .main) { _ in MainActor.assumeIsolated { Banners.shared.locked = on } } }
        Task { while true { await look(); try? await Task.sleep(for: .seconds(Debug.notes ? 2 : 15), tolerance: .seconds(Debug.notes ? 0 : 3)) } }
    }
    /** Somebody sits at it: a key, the mouse or a finger on the trackpad in the last two minutes. */
    private var used: Bool { !locked && (Debug.notes || CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: CGEventType(rawValue: ~0) ?? .mouseMoved) < Self.USED) }
    /** Messages are made from 8:00 AM to a little after the close, on weekdays. Outside of that nothing is asked. */
    private var hours: Bool { let q = Days.now(), m = Days.mins(q), d = Days.D(q).w; return d != 0 && d != 6 && m >= 475 && m < 1000 }

    private func look() async {
        // macOS slows down what stands behind other windows. While messages can come they must not wait for that
        if hours, nap == nil { nap = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "Messages") } else if !hours, let n = nap { ProcessInfo.processInfo.endActivity(n); nap = nil }
        guard Session.shared.step == .on, AppState.shared.accts.contains(.S), let u = AppState.shared.uid, hours || !Self.held.isEmpty else { return }
        if !asked { asked = true; await Notices.shared.pull(); if !Debug.notes { _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) } }
        if Date().timeIntervalSince(tidied) > (Debug.notes ? 2 : 45) { tidied = Date(); await tidy() }
        guard hours, used else { return }; if !Debug.notes { guard await UNUserNotificationCenter.current().notificationSettings().authorizationStatus == .authorized else { return } }   // switched off in macOS: the phone gets them
        if Date().timeIntervalSince(seen) > 45, await API.shared.upsert("push_devices", on: "token", ["token": Self.me, "environment": "production", "bundle_id": "com.sunnyfi.mac", "device_label": "Mac", "user_id": u, "last_seen_at": ISO8601DateFormatter().string(from: Date())]) { seen = Date() }
        guard let d = try? await API.shared.get("notices?select=id,kind,title,body,opens&device=eq.mac&why=is.null&sent_at=is.null&gone_at=is.null&order=created_at&limit=5"), let j = J(data: d) else { return }
        for n in j.a { let id = n["id"].s; guard await API.shared.call("sunny-notify", ["do": "take", "id": id, "by": "mac"])?["ok"].yes == true else { continue }; await post(id, n["kind"].s, n["title"].s, n["body"].s, n["opens"].s) }
    }
    private func post(_ id: String, _ k: String, _ t: String, _ b: String, _ o: String) async {
        Self.held.append(id); Widgets.again(); if Debug.notes { print("BANNER", k, "|", t, "|", b, "|", o); return }
        let c = UNMutableNotificationContent(), soft = k == "morning" || k == "evening"; c.title = t; c.body = b; c.userInfo = ["id": id, "k": k, "o": o]; if k == "step" { c.categoryIdentifier = "step" }
        c.interruptionLevel = soft ? .passive : .active; if !soft { c.sound = .default }
        try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: c, trigger: nil))
    }
    /** What stands on this Mac now, by its number at the server. */
    private static var held: [String] { get { UserDefaults.standard.stringArray(forKey: "held") ?? [] } set { UserDefaults.standard.set(Array(newValue.suffix(20)), forKey: "held") } }
    /** It leaves by itself: opened on another device, done, or no longer true. */
    private func tidy() async {
        let H = Self.held; guard !H.isEmpty, let d = try? await API.shared.get("notices?select=id&id=in.(\(H.joined(separator: ",")))&gone_at=is.null&read_at=is.null&created_at=gt.\(ISO8601DateFormatter().string(from: Date().addingTimeInterval(-864e2)))"), let j = J(data: d) else { return }
        let stay = Set(j.a.map { $0["id"].s }), out = H.filter { !stay.contains($0) }; guard !out.isEmpty else { return }
        Self.held = H.filter { stay.contains($0) }; if Debug.notes { print("LEFT", out.count); return }; UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: out)
    }
    func drop() async { guard Debug.url == nil else { return }; _ = await API.shared.remove("push_devices", "token=eq.\(Self.me)"); seen = .distantPast; Self.held = []; UNUserNotificationCenter.current().removeAllDeliveredNotifications() }

    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions { n.request.content.sound == nil ? [.banner, .list] : [.banner, .list, .sound] }
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse) async {
        let q = r.notification.request.content.userInfo, id = q["id"] as? String ?? "", k = q["k"] as? String ?? "", o = q["o"] as? String ?? "", a = r.actionIdentifier; guard a != UNNotificationDismissActionIdentifier else { return }
        await MainActor.run { if a == "later" { Banners.held.removeAll { $0 == id }; Task { _ = await API.shared.call("sunny-notify", ["do": "later", "id": id]) } } else { Banners.go(id, k, o) } }
    }
    /** A page by its address, from a message or a widget. */
    static func page(_ p: String) {
        Door.front(); let a = AppState.shared; if p.hasPrefix("/research/") { a.company(String(p.dropFirst(10))); return }
        switch p { case "/sundial/forecast": a.acct = a.every; a.go(.sundial, .forecast); case "/sundial/coverage": a.acct = a.every; a.go(.sundial, .coverage); case "/sundial": a.go(.sundial, .today); default: a.go(.now) }
    }
    /** The page it is about. A step or the hedge can stand in either account, so both are shown: the page must hold what the message says. */
    static func go(_ id: String, _ k: String, _ o: String) {
        Door.front(); let a = AppState.shared, u = URLComponents(string: o), t = u?.queryItems?.first { $0.name == "open" }?.value
        if let t { if k != "move", Found.held(t) { if !(Book.model(a.acct)?.names.contains { $0.t == t } ?? false) { a.acct = a.every }; Door.position(t) } else { a.company(t) } }
        else { page(u?.path ?? "/now") }
        held.removeAll { $0 == id }; Task { _ = await API.shared.update("notices", "id=eq.\(id)&read_at=is.null", ["read_at": ISO8601DateFormatter().string(from: Date())]) }
    }
}
