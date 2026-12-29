// What stays on this Mac is locked with a key that only this app's Keychain item holds, so a copied folder says nothing.
import CryptoKit
import Foundation
import Security

/** Saving in the Keychain. macOS does not let a new version of the app delete what an older one saved (it answers "invalid attempt to change
 *  the owner"), but it may write over it. So saving writes over what is there, and never deletes first: with that, every sign-in after an update
 *  was lost when the app closed (29 December). */
nonisolated enum Item {
    @discardableResult static func put(_ q: [String: Any], _ d: Data, _ label: String) -> Bool {
        let st = SecItemUpdate(q as CFDictionary, [kSecValueData as String: d] as CFDictionary); if st == errSecSuccess { return true }
        guard st == errSecItemNotFound else { return false }
        var a = q; a[kSecValueData as String] = d; a[kSecAttrLabel as String] = label; return SecItemAdd(a as CFDictionary, nil) == errSecSuccess
    }
    /** Gone, or written over with a dash when it may not be deleted (nothing at all in its place would leave the old one standing). */
    static func drop(_ q: [String: Any]) { let st = SecItemDelete(q as CFDictionary); if st != errSecSuccess, st != errSecItemNotFound { SecItemUpdate(q as CFDictionary, [kSecValueData as String: Data("-".utf8)] as CFDictionary) } }
}
nonisolated enum Secret {
    private static let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "com.sunnyfi.mac.store", kSecAttrAccount as String: "key"]
    private static let lock = NSLock()
    nonisolated(unsafe) private static var key: SymmetricKey?
    static func open() -> SymmetricKey? {
        lock.lock(); defer { lock.unlock() }
        if let k = key { return k }
        #if DEBUG
        if Debug.url != nil { let k = SymmetricKey(data: SHA256.hash(data: Data("test".utf8))); key = k; return k }
        #endif
        var a = q; a[kSecReturnData as String] = true; var o: AnyObject?
        let st = SecItemCopyMatching(a as CFDictionary, &o)
        if st == errSecSuccess, let d = o as? Data, d.count == 32 { let k = SymmetricKey(data: d); key = k; return k }
        guard st == errSecItemNotFound || st == errSecSuccess else { return nil }   // the Keychain is closed: nothing is read and nothing is written
        let k = SymmetricKey(size: .bits256); guard Item.put(q, k.withUnsafeBytes { Data($0) }, "Sunny, kept numbers") else { return nil }
        key = k; return k
    }
    static func forget() { lock.lock(); key = nil; lock.unlock(); if Debug.url == nil { Item.drop(q) } }
    static func seal(_ d: Data) -> Data? { open().flatMap { try? AES.GCM.seal(d, using: $0).combined } }
    static func unseal(_ d: Data) -> Data? { guard let k = open(), let b = try? AES.GCM.SealedBox(combined: d) else { return nil }; return try? AES.GCM.open(b, using: k) }
}
/** The folder of kept packages. Every file is sealed. */
nonisolated enum Kept {
    static let dir: URL = {
        let u = URL.applicationSupportDirectory.appending(path: Debug.url == nil ? "Sunny/kept" : "Sunny/test")
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700]); return u
    }()
    private static func url(_ k: String) -> URL { dir.appending(path: String(k.map { $0.isLetter || $0.isNumber || $0 == "-" ? $0 : "_" }) + ".sealed") }
    static func read(_ k: String) -> Data? { (try? Data(contentsOf: url(k))).flatMap { Secret.unseal($0) } }
    static func write(_ k: String, _ d: Data) { if let s = Secret.seal(d) { try? s.write(to: url(k), options: [.atomic]) } }
    static func clear() { (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil))?.forEach { try? FileManager.default.removeItem(at: $0) } }
}
