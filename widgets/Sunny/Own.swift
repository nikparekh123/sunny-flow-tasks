// Where a widget's numbers come from: Sunny's server, asked with a key of its own.
import Foundation
import Security

/** What the widgets hold: the key the app hands them, where to ask, and their last answer. Nothing of his sign-in and no amount. */
nonisolated enum Own {
    enum Got: Sendable { case day(Day), out, none }
    private enum Key { case has(String, String), gone, shut }
    /** The key, from the place only Sunny and its widgets can open. Shut: the phone was not unlocked yet since it was turned on. */
    private static func key() -> Key {
        let i = (Bundle.main.bundleIdentifier ?? "").replacingOccurrences(of: ".widgets", with: "")
        #if os(macOS)
        guard let b = UserDefaults(suiteName: "AR5LF7RNCP.\(i)"), let k = b.string(forKey: "key"), let u = b.string(forKey: "url") else { return .gone }; return .has(k, u)
        #else
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "widgets", kSecAttrAccount as String: "key", kSecAttrAccessGroup as String: "AR5LF7RNCP.\(i).shared", kSecReturnData as String: true]
        var o: CFTypeRef?; let r = SecItemCopyMatching(q as CFDictionary, &o); if r == errSecItemNotFound { return .gone }
        guard r == errSecSuccess, let d = o as? Data, let a = try? JSONDecoder().decode([String].self, from: d), a.count == 2 else { return .shut }; return .has(a[0], a[1])
        #endif
    }
    private static var b: UserDefaults { .standard }
    static func last() -> Day? { b.data(forKey: "day").flatMap { try? JSONDecoder().decode(Day.self, from: $0) } }
    private static var old: Got { last().map { .day($0) } ?? .none }
    private static func empty() -> Got { b.removeObject(forKey: "day"); b.removeObject(forKey: "asked"); return .out }
    static func ask() async -> Got {
        #if DEBUG
        if let t = b.data(forKey: "test") { return (try? JSONDecoder().decode(Day.self, from: t)).map { .day($0) } ?? .none }
        #endif
        let k: String, s: String; switch key() { case .has(let a, let c): (k, s) = (a, c); case .gone: return empty(); case .shut: return old }
        guard let u = URL(string: s) else { return empty() }
        // several widgets ask in the same moment: one answer serves them all
        if Date().timeIntervalSince1970 - b.double(forKey: "asked") < 40, let d = last() { return .day(d) }
        var r = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15); r.httpMethod = "POST"; r.setValue("application/json", forHTTPHeaderField: "Content-Type"); r.httpBody = try? JSONSerialization.data(withJSONObject: ["do": "widget", "key": k])
        guard let (d, x) = try? await URLSession.shared.data(for: r), let h = x as? HTTPURLResponse else { return old }
        if h.statusCode == 401 { return empty() }
        guard h.statusCode == 200, let y = try? JSONDecoder().decode(Day.self, from: d) else { return old }
        b.set(d, forKey: "day"); b.set(Date().timeIntervalSince1970, forKey: "asked"); return .day(y)
    }
}
