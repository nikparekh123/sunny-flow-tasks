// The widgets of Sunny ask the server with a key of their own: made here when he is signed in, taken away when he signs out. It opens the day in percents,
// times and names, nothing else, so a widget never holds his sign-in. This file is the same in the phone app and in the Mac app.
import Foundation
import Security
import WidgetKit

enum Widgets {
    private static let app = Bundle.main.bundleIdentifier ?? ""
    #if os(macOS)
    private static let real = "com.sunnyfi.mac"
    #else
    private static let real = "com.sunnyfi.next"
    #endif
    private static var seen = Date.distantPast, busy = false
    /** Signed in, or back in front. Only for the login that holds Sunny’s own account; the key ends two weeks after he last opened Sunny. */
    static func give() async {
        guard app == real, let u = AppState.shared.uid, Session.shared.step == .on, AppState.shared.accts.contains(.S), Date().timeIntervalSince(seen) > 3600, !busy else { return }; busy = true; defer { busy = false }   // two calls at once would make two keys
        #if DEBUG
        let env = "sandbox"
        #else
        let env = "production"
        #endif
        let had = KeyBox.key(), k = had ?? fresh(); guard let k, await API.shared.upsert("push_devices", on: "token", ["token": k, "environment": env, "bundle_id": "\(real).widgets", "device_label": "Widgets", "user_id": u, "last_seen_at": ISO8601DateFormatter().string(from: Date())]) else { return }
        seen = Date(); KeyBox.put(k, "\(Debug.url ?? Keys.url)/functions/v1/sunny-notify"); if had == nil { again() }
    }
    private static func fresh() -> String? { var b = [UInt8](repeating: 0, count: 32); guard SecRandomCopyBytes(kSecRandomDefault, 32, &b) == errSecSuccess else { return nil }; return "wk-" + b.map { String(format: "%02x", $0) }.joined() }
    /** Before he signs out: the key is taken away at the server and here, and the widgets empty themselves. */
    static func drop() async {
        guard app == real else { return }; if let k = KeyBox.key() { _ = await API.shared.remove("push_devices", "token=eq.\(k)") }
        KeyBox.clear(); seen = .distantPast; again()
    }
    /** A question or a word to the server with the widgets' key: it also works while the phone is locked, and it never touches his sign-in. */
    static func ask(_ b: [String: any Sendable]) async -> Bool {
        guard app == real, let (k, u) = KeyBox.both(), let url = URL(string: u) else { return false }; var b = b; b["key"] = k
        var r = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15); r.httpMethod = "POST"; r.setValue("application/json", forHTTPHeaderField: "Content-Type"); r.httpBody = try? JSONSerialization.data(withJSONObject: b)
        guard let (_, x) = try? await URLSession.shared.data(for: r) else { return false }; return (x as? HTTPURLResponse)?.statusCode == 200
    }
    /** New numbers now: with a message, and when he leaves Sunny. */
    static func again() { WidgetCenter.shared.reloadAllTimelines() }
}
/** The one thing the app hands its widgets: the key and where to ask. On the iPhone a slot of the keychain that only these two may open, on the Mac the place named after the team. */
private enum KeyBox {
    #if os(macOS)
    private static let box = UserDefaults(suiteName: "AR5LF7RNCP.\(Bundle.main.bundleIdentifier ?? "")")
    static func both() -> (String, String)? { if let k = box?.string(forKey: "key"), let u = box?.string(forKey: "url") { (k, u) } else { nil } }
    static func key() -> String? { both()?.0 }
    static func put(_ k: String, _ u: String) { box?.set(u, forKey: "url"); box?.set(k, forKey: "key") }
    static func clear() { box?.removeObject(forKey: "key"); box?.removeObject(forKey: "url") }
    #else
    private static let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "widgets", kSecAttrAccount as String: "key", kSecAttrAccessGroup as String: "AR5LF7RNCP.\(Bundle.main.bundleIdentifier ?? "").shared"]
    static func both() -> (String, String)? {
        var a = q, o: CFTypeRef?; a[kSecReturnData as String] = true
        guard SecItemCopyMatching(a as CFDictionary, &o) == errSecSuccess, let d = o as? Data, let v = try? JSONDecoder().decode([String].self, from: d), v.count == 2 else { return nil }; return (v[0], v[1])
    }
    static func key() -> String? { both()?.0 }
    static func put(_ k: String, _ u: String) {
        guard let d = try? JSONEncoder().encode([k, u]) else { return }; let v: [String: Any] = [kSecValueData as String: d, kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        if SecItemUpdate(q as CFDictionary, v as CFDictionary) == errSecItemNotFound { SecItemAdd(q.merging(v) { $1 } as CFDictionary, nil) }
    }
    static func clear() { SecItemDelete(q as CFDictionary) }
    #endif
}
