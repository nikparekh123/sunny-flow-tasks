// Each page asks for one small ready package per account (table `pages`). The app then asks only for its stamp, and downloads
// again when the stamp changed. The last package is kept on the phone, so a page opens at once. Reading the file, the reply and
// turning it into the page's own model all happen off the main thread; a screen redraws only when its own package changed.
import SwiftUI

/** A page's model, made once from its package. */
nonisolated protocol PageModel: Sendable { init(_ j: J) }
nonisolated struct Raw: PageModel { let j: J; init(_ j: J) { self.j = j } }

@Observable final class Slot<M: PageModel> {
    fileprivate(set) var m: M?
    fileprivate(set) var at: Date?
    /** True when the server has none, or it never came. */
    fileprivate(set) var missing = false
    @ObservationIgnored fileprivate var stamp = ""
    @ObservationIgnored fileprivate var busy = false
    @ObservationIgnored fileprivate var opened = false
}
fileprivate protocol AnySlot: AnyObject { func load(_ acct: String, _ page: String) async; var last: Date? { get }; func drop() }
extension Slot: AnySlot {
    fileprivate var last: Date? { at }
    fileprivate func drop() { m = nil; at = nil; stamp = ""; opened = false; missing = false }
    fileprivate func set(_ r: (M, Date, String)) { m = r.0; at = r.1; stamp = r.2; missing = false }
    fileprivate func load(_ acct: String, _ page: String) async {
        if busy { return }; busy = true; defer { busy = false }
        if !opened {
            opened = true
            if let r = await Self.kept(acct, page) { set(r) }
        }
        if Debug.fx != nil { if m == nil { missing = true }; return }
        do {
            let q = "pages?book_id=eq.\(acct)&page=eq.\(page.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? page)"
            if m != nil {
                let d = try await API.shared.get("\(q)&select=stamp"); let s = J(data: d)?[0]["stamp"].str
                if s == nil || s == stamp { return }
            }
            let d = try await API.shared.get("\(q)&select=data,stamp,built_at")
            if let r = await Self.read(d, keep: Kept.url(acct, page)) { set(r) } else { missing = true }
        } catch { missing = true }
    }
    @concurrent nonisolated private static func kept(_ acct: String, _ page: String) async -> (M, Date, String)? {
        if let fx = Debug.fx {
            guard let d = try? Data(contentsOf: URL(fileURLWithPath: "\(fx)/\(acct)/\(page.replacingOccurrences(of: ":", with: "_")).json")), let j = J(data: d) else { return nil }
            return (M(j), Days.now(), "fx")
        }
        guard let d = try? Data(contentsOf: Kept.url(acct, page)) else { return nil }
        return turn(d)
    }
    @concurrent nonisolated private static func read(_ d: Data, keep: URL) async -> (M, Date, String)? {
        guard let r = turn(d) else { return nil }
        try? d.write(to: keep, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        return r
    }
    nonisolated private static func turn(_ d: Data) -> (M, Date, String)? {
        guard let j = J(data: d)?[0], j["data"].some else { return nil }
        return (M(j["data"]), Days.date(j["built_at"].s) ?? Date(), j["stamp"].s)
    }
}
nonisolated enum Kept {
    static let dir: URL = { let u = URL.cachesDirectory.appending(path: "pages"); try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true); return u }()
    static func url(_ acct: String, _ page: String) -> URL { dir.appending(path: "\(acct)_\(page.replacingOccurrences(of: ":", with: "_")).json") }
    static func clear() { (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil))?.forEach { try? FileManager.default.removeItem(at: $0) } }
}

final class Pages {
    static let shared = Pages()
    private var slots: [String: AnySlot] = [:]
    private var users: [String: Int] = [:]
    private var loop: Task<Void, Never>?

    /** The slot of a page. The same page asked for with the same model is the same slot, for every screen. */
    func slot<M: PageModel>(_ acct: Acct, _ page: String, _ type: M.Type = M.self) -> Slot<M> {
        let k = "\(acct.rawValue)/\(page)#\(M.self)"
        if let s = slots[k] as? Slot<M> { return s }
        let s = Slot<M>(); slots[k] = s; return s
    }
    /** Ask for a page before it is opened. */
    func warm<M: PageModel>(_ acct: Acct, _ page: String, _ type: M.Type) { let s = slot(acct, page, type); if s.m == nil { Task { await s.load(acct.rawValue, page) } } }
    /** While a screen is on, its package is asked for again and again. */
    func watch<M: PageModel>(_ acct: Acct, _ page: String, _ type: M.Type) async {
        let s = slot(acct, page, type), k = "\(acct.rawValue)/\(page)#\(M.self)"
        users[k, default: 0] += 1; defer { users[k, default: 1] -= 1 }
        while !Task.isCancelled {
            await s.load(acct.rawValue, page)
            let m = Days.moment(), wait: Double = page.hasPrefix("market") || page == "look" ? 300 /* the market stories are made a few times a day, Planner’s facts once */ : m == .open ? 15 : m == .weekend ? 120 : 45
            try? await Task.sleep(for: .seconds(wait), tolerance: .seconds(1))
        }
    }
    /** Back from the background: everything on screen asks at once. */
    func again() { for (k, n) in users where n > 0 { if let s = slots[k] { let p = k.split(separator: "#")[0].split(separator: "/", maxSplits: 1).map(String.init); Task { await s.load(p[0], p[1]) } } } }
    /** When the numbers on the screen were last updated. */
    func updated() -> Date? { users.filter { $0.value > 0 && !$0.key.contains("/market") }.compactMap { slots[$0.key]?.last }.max() }
    func drop() { slots.values.forEach { $0.drop() }; Kept.clear() }
}
extension View {
    /** Keeps a page's package fresh while this view is on screen and `on` is true. */
    func keeps<M: PageModel>(_ acct: Acct, _ page: String?, _ type: M.Type, on: Bool = true) -> some View {
        task(id: "\(acct.rawValue)/\(page ?? "")/\(on)") {
            guard on, let p = page else { return }
            if Pages.shared.slot(acct, p, type).m != nil { try? await Task.sleep(for: .seconds(0.45)); if Task.isCancelled { return } }   // what it has stands still while the page comes in; the newer numbers follow
            await Pages.shared.watch(acct, p, type)
        }
    }
}
