// The messages from the server. This phone gives its address once he is signed in and said yes to iOS; the server decides what comes, and when.
// While Sunny is open a message stands in our own card (Notice.swift). A press opens the page it is about. Nothing can be bought or sold from one.
import SwiftUI
import UserNotifications

/** What a message says, and where a press goes. The words are the server's, the same on every device. */
nonisolated struct Told: Equatable, Sendable {
    let id: String, kind: String, t: String, b: String, opens: String
    init?(_ c: UNNotificationContent) {
        guard let i = c.userInfo["id"] as? String, let k = c.userInfo["kind"] as? String else { return nil }
        id = i; kind = k; t = c.title; b = c.body; opens = c.userInfo["opens"] as? String ?? "/now"
    }
}
final class Push: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    static let shared = Push()
    /** The card waiting to be shown, one at a time. */
    let card = Cards()
    @Observable final class Cards { fileprivate(set) var next: Told?; func done(_ t: Told) { if next == t { next = nil } } }
    private static var token: String? { get { UserDefaults.standard.string(forKey: "push") } set { UserDefaults.standard.set(newValue, forKey: "push") } }
    private var later: Told?
    private var link: URL?
    private var busy = false
    private static let APP = Bundle.main.bundleIdentifier ?? "com.sunnyfi.next"

    func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool { UNUserNotificationCenter.current().delegate = Push.shared; LivePhone.shared.listen(); return true }

    /** Signed in, or back in front: asks iOS once, gives the address, and takes away what is no longer true. Only for the login that holds Sunny’s own account. */
    func look() async {
        guard !busy, Session.shared.step == .on, AppState.shared.accts.contains(.S), Debug.fx == nil || Debug.push else { return }; busy = true; defer { busy = false }
        let c = UNUserNotificationCenter.current(); var s = await c.notificationSettings().authorizationStatus
        if s == .notDetermined { _ = try? await c.requestAuthorization(options: [.alert, .sound]); s = await c.notificationSettings().authorizationStatus }
        guard Debug.fx == nil else { UIApplication.shared.registerForRemoteNotifications(); return }   // a test gives no address: nobody is signed in
        if s == .authorized || s == .provisional { UIApplication.shared.registerForRemoteNotifications() } else if s == .denied { await forget() }   // he said no in iOS: the server must not count on this phone
        await tidy()
    }
    func application(_ a: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken d: Data) { let t = d.map { String(format: "%02x", $0) }.joined(); Task { await Push.shared.give(t) } }
    func application(_ a: UIApplication, didFailToRegisterForRemoteNotificationsWithError e: any Error) { print("push", e.localizedDescription) }
    private func give(_ t: String) async {
        guard let u = AppState.shared.uid else { return }; if let o = Self.token, o != t { await API.shared.remove("push_devices", "token=eq.\(o)") }
        #if DEBUG
        let env = "sandbox"
        #else
        let env = "production"
        #endif
        if await API.shared.upsert("push_devices", on: "token", ["token": t, "environment": env, "bundle_id": Self.APP, "device_label": UIDevice.current.model, "user_id": u, "last_seen_at": ISO8601DateFormatter().string(from: Date())]) { Self.token = t }
    }
    /** Before he signs out: this phone gets nothing more. */
    func forget() async { guard let t = Self.token else { return }; if await API.shared.remove("push_devices", "token=eq.\(t)") { Self.token = nil } }
    func clear() { card.next = nil; later = nil; link = nil; UNUserNotificationCenter.current().removeAllDeliveredNotifications() }

    // ---- a message comes ----
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions {
        guard let x = Told(n.request.content) else { return [.banner, .list, .sound] }
        return await MainActor.run {
            if x.kind == "web" { return [] }   // the three numbers come up by themselves (Approve.swift)
            if ["morning", "evening", "weekend"].contains(x.kind) { return .list }
            if Lock.shared.shut || Session.shared.step != .on { return [.banner, .list, .sound] }
            Push.shared.card.next = x; return []
        }
    }
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse) async {
        guard r.actionIdentifier == UNNotificationDefaultActionIdentifier, let x = Told(r.notification.request.content) else { return }; await MainActor.run { Push.shared.press(x) }
    }
    /** What is no longer true is taken back: the server says which, also while Sunny is closed. */
    func application(_ a: UIApplication, didReceiveRemoteNotification u: [AnyHashable: Any]) async -> UIBackgroundFetchResult {
        Widgets.again()   // new numbers with every message
        await LivePhone.shared.tell()
        let L = u["gone"] as? [String] ?? []; if !L.isEmpty { await Self.take(Set(L)) }; return .newData
    }
    private static func take(_ ids: Set<String>) async {
        let c = UNUserNotificationCenter.current(), L = await c.deliveredNotifications().compactMap { n in (n.request.content.userInfo["id"] as? String).flatMap { ids.contains($0) ? n.request.identifier : nil } }; if !L.isEmpty { c.removeDeliveredNotifications(withIdentifiers: L) }
        #if DEBUG
        let was = L.count; try? await Task.sleep(for: .milliseconds(400)); let left = await c.deliveredNotifications().compactMap { Told($0.request.content)?.kind }.sorted(); try? "took \(was), left \(left)".write(to: URL.temporaryDirectory.appending(path: "push.txt"), atomically: true, encoding: .utf8)
        #endif
    }
    /** When he opens Sunny: what was opened elsewhere or stopped being true leaves, and so does a web login that is over. */
    private func tidy() async {
        let c = UNUserNotificationCenter.current(), L = await c.deliveredNotifications().compactMap { Told($0.request.content) }; guard !L.isEmpty else { return }
        var out = Set(L.filter { $0.kind == "web" }.map(\.id)); let ask = L.filter { $0.kind != "web" }.map(\.id)
        if !ask.isEmpty, let d = try? await API.shared.get("notices?select=id&id=in.(\(ask.joined(separator: ",")))&or=(gone_at.not.is.null,read_at.not.is.null)"), let j = J(data: d) { out.formUnion(j.a.map { $0["id"].s }) }
        await Self.take(out)
    }
    // ---- a press ----
    func press(_ x: Told) {
        if Session.shared.step == .on { go(x) } else { later = x }
        Task { _ = await API.shared.update("notices", "id=eq.\(x.id)&read_at=is.null", ["read_at": ISO8601DateFormatter().string(from: Date())]) }
    }
    /** Pressed while Sunny was closed: opened as soon as the pages stand. */
    func ready() { if let x = later { later = nil; link = nil; go(x) } else if let u = link { link = nil; open(u) } }
    /** A widget was pressed: sunny://open?to=/sundial/coverage or /research/LULU. */
    func open(_ u: URL) {
        guard u.host() == "open", let to = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "to" })?.value else { return }
        guard Session.shared.step == .on else { link = u; return }; if Sheets.shared.top != nil { Sheets.shared.close() }
        if to.hasPrefix("/research/") { Nav.shared.open(.company(String(to.dropFirst(10)))) } else { page(to) }
    }
    private func go(_ x: Told) {
        if Sheets.shared.top != nil { Sheets.shared.close() }; let u = URLComponents(string: x.opens), t = u?.queryItems?.first { $0.name == "open" }?.value
        if x.kind == "web" { Nav.shared.home(); return }
        if let t, x.kind == "move" { Nav.shared.open(.company(t)); return }
        if let t { position(t); return }
        page(u?.path)
    }
    /** A step or the hedge can stand in either account: the page must hold what the message says. */
    private func page(_ p: String?) {
        let app = AppState.shared; Nav.shared.home(); if p != "/now" { app.acct = app.every }
        switch p { case "/sundial/forecast": app.tab = .sundial; app.sundial = .forecast; case "/sundial/coverage": app.tab = .sundial; app.sundial = .coverage; case "/sundial": app.tab = .sundial; app.sundial = .today; default: app.tab = .now }
    }
    /** The position the message is about. If the account on screen does not hold it, all his accounts do; if it was sold since, its company page. */
    private func position(_ t: String) {
        let app = AppState.shared, holds = { (a: Acct) in Pages.shared.slot(a, "sundial", SundialModel.self).m?.names.contains { $0.t == t } }
        Nav.shared.home(); app.tab = .sundial; app.sundial = .today
        Task {
            try? await Task.sleep(for: .milliseconds(450)); if holds(app.acct) == false, app.acct != app.every { app.acct = app.every; try? await Task.sleep(for: .milliseconds(250)) }
            let a = app.acct; if holds(a) == false { Nav.shared.open(.company(t)) } else { Sheets.shared.show(.part(0.75)) { PopUp(t: t, a: a) } }
        }
    }
}
