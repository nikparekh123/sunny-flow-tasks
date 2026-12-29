// The one door to the server: signing in with a yes from the phone, keeping the sign-in in the Keychain, and reading and saving rows.
// Small on purpose: no outside packages. It only reads the account. Nothing here can place an order.
import Foundation
import Security

nonisolated enum Answer: Sendable { case ok, wrong, network, many, unknown }

actor API {
    static let shared = API()
    struct Session: Codable, Sendable { var access: String; var refresh: String; var until: Date; var uid: String; /** when the code was typed */ var typed: Date }
    struct Oops: Error { let status: Int }

    private var session: Session?
    private var loaded = false
    private var renewing: Task<Session?, Never>?
    private let net: URLSession = { let c = URLSessionConfiguration.default; c.timeoutIntervalForRequest = 20; c.requestCachePolicy = .reloadIgnoringLocalCacheData; c.urlCache = nil; c.waitsForConnectivity = false; return URLSession(configuration: c) }()
    /** A sign-in lasts two weeks from the moment the code was typed, used or not. */
    private static let lasts: TimeInterval = 14 * 86400

    // ---- signing in ----
    func current() -> Session? {
        if !loaded { loaded = true; session = Debug.url != nil ? Session(access: "test", refresh: "test", until: .distantFuture, uid: "test", typed: Date()) : Vault.read() }
        if let s = session, Date().timeIntervalSince(s.typed) > Self.lasts { forget() }
        return session
    }
    /** The phone's yes comes back as a one-time token; this turns it into a sign-in. */
    func enter(_ token: String) async -> Answer {
        let (st, j) = await auth("verify", ["type": "email", "token_hash": token])
        if st == 200, let s = Self.read(j, typed: Date()) { session = s; loaded = true; Vault.write(s); return .ok }
        return st == 0 ? .network : [400, 403, 422].contains(st) ? .wrong : st == 429 ? .many : .unknown
    }
    /** Asks for a sign-in on his phone, and asks whether he said yes. Works before anybody is signed in. */
    func knock(_ body: [String: any Sendable]) async -> (Int, J) {
        var r = req("functions/v1/sunny-login", "POST"); r.setValue("Bearer \(Keys.key)", forHTTPHeaderField: "Authorization"); r.httpBody = try? JSONSerialization.data(withJSONObject: body)
        guard let (d, x) = try? await net.data(for: r), let h = x as? HTTPURLResponse else { return (0, J(nil)) }
        return (h.statusCode, J(data: d) ?? J(nil))
    }
    func signOut() async {
        if let s = session { var r = req("auth/v1/logout?scope=local", "POST"); r.setValue("Bearer \(s.access)", forHTTPHeaderField: "Authorization"); _ = try? await net.data(for: r) }
        forget()
    }
    private func forget() { session = nil; Vault.clear() }
    private static func read(_ j: J, typed: Date) -> Session? {
        guard let a = j["access_token"].str, let r = j["refresh_token"].str, let u = j["user"]["id"].str else { return nil }
        return Session(access: a, refresh: r, until: Date().addingTimeInterval((j["expires_in"].n ?? 3600) - 60), uid: u, typed: typed)
    }
    private func auth(_ path: String, _ body: [String: any Sendable]) async -> (Int, J) {
        var r = req("auth/v1/\(path)", "POST"); r.httpBody = try? JSONSerialization.data(withJSONObject: body)
        guard let (d, x) = try? await net.data(for: r), let h = x as? HTTPURLResponse else { return (0, J(nil)) }
        return (h.statusCode, J(data: d) ?? J(nil))
    }
    /** A token that still works. Several pages ask at once: one renewal serves them all. */
    private func token() async -> String? {
        guard let s = current() else { return nil }
        if s.until > Date() { return s.access }
        if let t = renewing { return await t.value?.access }
        let t = Task<Session?, Never> { [s] in
            let (st, j) = await auth("token?grant_type=refresh_token", ["refresh_token": s.refresh])
            if st == 200, let n = Self.read(j, typed: s.typed) { session = n; Vault.write(n); return n }
            if st == 400 || st == 401 || st == 403 { forget() }   // the sign-in was ended elsewhere; no network is not a refusal
            return nil
        }
        renewing = t; let v = await t.value; renewing = nil
        return v?.access
    }

    // ---- rows ----
    private func req(_ path: String, _ method: String) -> URLRequest {
        var r = URLRequest(url: URL(string: "\(Debug.url ?? Keys.url)/\(path)")!); r.httpMethod = method
        r.setValue(Keys.key, forHTTPHeaderField: "apikey"); r.setValue("application/json", forHTTPHeaderField: "Content-Type"); r.setValue("Sunny (Macintosh)", forHTTPHeaderField: "User-Agent")
        return r
    }
    private func send(_ path: String, _ method: String, _ body: Any? = nil, prefer: String? = nil) async throws -> Data {
        guard let t = await token() else { throw Oops(status: 401) }
        var r = req("rest/v1/\(path)", method); r.setValue("Bearer \(t)", forHTTPHeaderField: "Authorization")
        if let p = prefer { r.setValue(p, forHTTPHeaderField: "Prefer") }
        if let b = body { r.httpBody = try JSONSerialization.data(withJSONObject: b) }
        let (d, x) = try await net.data(for: r), st = (x as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(st) else { throw Oops(status: st) }
        return d
    }
    func get(_ path: String) async throws -> Data { try await send(path, "GET") }
    /** Saves, and says whether a row was really written (a refused change comes back empty, not as an error). */
    func upsert(_ table: String, on: String, _ row: [String: any Sendable]) async -> Bool { await wrote("\(table)?on_conflict=\(on)", "POST", row, "resolution=merge-duplicates,return=representation") }
    func insert(_ table: String, _ row: [String: any Sendable]) async -> Bool { await wrote(table, "POST", row, "return=representation") }
    func update(_ table: String, _ filter: String, _ row: [String: any Sendable]) async -> Bool { await wrote("\(table)?\(filter)", "PATCH", row, "return=representation") }
    private func wrote(_ path: String, _ m: String, _ row: [String: any Sendable], _ p: String) async -> Bool {
        guard let d = try? await send(path, m, row, prefer: p), let j = J(data: d) else { return false }
        return !j.a.isEmpty
    }
    /** The sign-in itself, only for the price stream, which checks it. */
    func pass() async -> String? { await token() }
    /** What a web page inside asks for: it never sees the sign-in, it only gets the answer. */
    func pass(_ path: String, _ method: String, _ head: [String: String], _ body: String?) async -> (Int, String) {
        guard path.hasPrefix("rest/v1/") || path == "functions/v1/sundial", !path.contains(".."), let t = await token() else { return (401, "{}") }
        var r = req(path, method); r.timeoutInterval = 60; r.setValue("Bearer \(t)", forHTTPHeaderField: "Authorization")
        for k in ["prefer", "accept", "range", "range-unit", "accept-profile", "content-profile"] { if let v = head[k] { r.setValue(v, forHTTPHeaderField: k) } }
        if let b = body { r.httpBody = Data(b.utf8) }
        guard let (d, x) = try? await net.data(for: r) else { return (0, "") }
        return ((x as? HTTPURLResponse)?.statusCode ?? 0, String(decoding: d, as: UTF8.self))
    }
    /** Any Supabase function that answers with JSON (the hedge check). */
    func call(_ fn: String, _ body: [String: any Sendable]) async -> J? {
        guard let t = await token() else { return nil }
        var r = req("functions/v1/\(fn)", "POST"); r.timeoutInterval = 60; r.setValue("Bearer \(t)", forHTTPHeaderField: "Authorization"); r.httpBody = try? JSONSerialization.data(withJSONObject: body)
        guard let (d, x) = try? await net.data(for: r), (x as? HTTPURLResponse)?.statusCode == 200 else { return nil }
        return J(data: d)
    }
}

/** The sign-in, in the Keychain, readable only by this app on this Mac. */
nonisolated enum Vault {
    private static let test = Debug.url != nil
    private static let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "com.sunnyfi.mac.session", kSecAttrAccount as String: "me"]
    static func read() -> API.Session? {
        var a = q; a[kSecReturnData as String] = true; var o: AnyObject?
        guard SecItemCopyMatching(a as CFDictionary, &o) == errSecSuccess, let d = o as? Data else { return nil }
        return try? JSONDecoder().decode(API.Session.self, from: d)
    }
    static func write(_ s: API.Session) {
        if test { return }
        guard let d = try? JSONEncoder().encode(s) else { return }
        SecItemDelete(q as CFDictionary); var a = q; a[kSecValueData as String] = d; a[kSecAttrLabel as String] = "Sunny, sign-in"
        SecItemAdd(a as CFDictionary, nil)
    }
    static func clear() { if !test { SecItemDelete(q as CFDictionary) } }
}
