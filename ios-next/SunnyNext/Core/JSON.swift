// A read-only view of a JSON reply. The server's packages mix short lists and objects, so each page turns one into its own
// plain model once, off the main thread, and the screens only ever see that model.
import Foundation

nonisolated struct J: @unchecked Sendable {
    let v: Any?
    init(_ v: Any?) { self.v = v is NSNull ? nil : v }
    init?(data: Data) { guard let o = try? JSONSerialization.jsonObject(with: data, options: [.fragmentsAllowed]) else { return nil }; self.init(o) }
    subscript(k: String) -> J { J((v as? [String: Any])?[k]) }
    subscript(i: Int) -> J { guard let a = v as? [Any], i >= 0, i < a.count else { return J(nil) }; return J(a[i]) }
    var some: Bool { v != nil }
    var a: [J] { (v as? [Any])?.map { J($0) } ?? [] }
    var o: [String: J] { (v as? [String: Any])?.mapValues { J($0) } ?? [:] }
    var keys: [String] { (v as? [String: Any]).map { Array($0.keys) } ?? [] }
    var s: String { (v as? String) ?? "" }
    var str: String? { v as? String }
    /** A number, or nil when there is none (never a silent zero). */
    var n: Double? { guard let x = v as? NSNumber else { return nil }; return x.doubleValue.isFinite ? x.doubleValue : nil }
    var d: Double { n ?? 0 }
    var i: Int { whole(d.rounded()) }
    /** True for true, for any number but 0 and for any words, as in the web's code. */
    var yes: Bool { if let x = v as? NSNumber { return x.doubleValue != 0 }; if let t = v as? String { return !t.isEmpty }; return v != nil }
    var nums: [Double] { (v as? [Any])?.compactMap { ($0 as? NSNumber)?.doubleValue } ?? [] }
    var strs: [String] { (v as? [Any])?.compactMap { $0 as? String } ?? [] }
}
