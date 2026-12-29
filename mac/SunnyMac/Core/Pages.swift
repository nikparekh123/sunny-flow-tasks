// Each page asks for one small ready package per account (table `pages`). The app then asks only for its stamp, and downloads again when
// the stamp changed. The last package is kept on this Mac, sealed, so every page opens at once, also without internet. The web pages inside
// and the native parts read the same package, so they can never disagree. Reading, opening and turning it into a model happen off the main thread.
import SwiftUI

/** A page's model, made once from its package. */
nonisolated protocol PageModel: Sendable { init(_ j: J) }
nonisolated struct Raw: PageModel { let j: J; init(_ j: J) { self.j = j } }

/** One package as it came: `[{ data, stamp, built_at }]`. */
final class Entry {
    let acct: String, page: String
    fileprivate(set) var raw: Data?, stamp = "", at: Date?, missing = false, version = 0
    fileprivate var users = 0, busy: Task<Void, Never>?, opened = false, loop: Task<Void, Never>?
    fileprivate var hears: [() -> Void] = []
    init(_ a: String, _ p: String) { acct = a; page = p }
    var key: String { "\(acct)/\(page)" }
}
@Observable final class Slot<M: PageModel> {
    fileprivate(set) var m: M?
    fileprivate(set) var at: Date?
    /** True when the server has none, or it never came. */
    fileprivate(set) var missing = false
    @ObservationIgnored fileprivate var seen = -1
}

@Observable final class Pages {
    static let shared = Pages()
    @ObservationIgnored private var made: [String: Entry] = [:]
    @ObservationIgnored private var slots: [String: AnyObject] = [:]
    /** When the numbers in use were last made, and whether the server answered the last time it was asked. */
    private(set) var fresh: Date?
    private(set) var online = true

    func entry(_ acct: String, _ page: String) -> Entry { let k = "\(acct)/\(page)"; if let e = made[k] { return e }; let e = Entry(acct, page); made[k] = e; return e }
    /** The model of a page. The same page asked for with the same model is the same slot, for every view. */
    func slot<M: PageModel>(_ acct: Acct, _ page: String, _ type: M.Type = M.self) -> Slot<M> {
        let k = "\(acct.rawValue)/\(page)#\(M.self)"
        if let s = slots[k] as? Slot<M> { return s }
        let s = Slot<M>(); slots[k] = s; let e = entry(acct.rawValue, page)
        let turn: () -> Void = { [weak s, weak e] in
            guard let s, let e else { return }
            guard let d = e.raw else { s.m = nil; s.at = nil; s.missing = e.missing; s.seen = -1; return }
            if s.seen == e.version { if s.missing { s.missing = false }; return }
            let v = e.version, at = e.at; s.seen = v
            Task { if let m = await Self.model(d, M.self), s.seen == v { s.m = m; s.at = at; s.missing = false } }
        }
        e.hears.append(turn); turn(); return s
    }
    @concurrent nonisolated private static func model<M: PageModel>(_ d: Data, _ t: M.Type) async -> M? { guard let j = J(data: d)?[0], j["data"].some else { return nil }; return M(j["data"]) }

    // ---- asking ----
    private func load(_ e: Entry) async {
        if let b = e.busy { return await b.value }
        let t = Task {
            if !e.opened {
                e.opened = true
                if let r = await Self.kept(e.key) { put(e, r) }
            }
            do {
                let q = "pages?book_id=eq.\(e.acct)&page=eq.\(e.page.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? e.page)"
                if e.raw != nil {
                    let s = J(data: try await API.shared.get("\(q)&select=stamp"))?[0]["stamp"].str; reached()
                    if s == nil || s == e.stamp { return }
                }
                let d = try await API.shared.get("\(q)&select=data,stamp,built_at"); reached()
                if let r = await Self.read(d, e.key) { put(e, r) } else if e.raw == nil { e.missing = true; tell(e) }
            } catch let x as API.Oops { if x.status != 401 { reached() }; if e.raw == nil { e.missing = true; tell(e) } } catch { lost(); if e.raw == nil { e.missing = true; tell(e) } }
        }
        e.busy = t; await t.value; e.busy = nil
    }
    private func put(_ e: Entry, _ r: (Data, Date, String)) { e.raw = r.0; e.at = r.1; e.stamp = r.2; e.missing = false; e.version += 1; tell(e); newest() }
    private func tell(_ e: Entry) { e.hears.forEach { $0() }; Webs.shared.came(e.key) }
    func reached() { if !online { online = true; Webs.shared.state() } }
    func lost() { if online { online = false; Webs.shared.state() } }
    private func newest() { let d = made.values.filter { $0.users > 0 && !$0.page.hasPrefix("market") && !$0.page.hasPrefix("company") }.compactMap(\.at).max(); if d != fresh { fresh = d } }
    @concurrent nonisolated private static func kept(_ k: String) async -> (Data, Date, String)? { Kept.read(k).flatMap { turn($0) } }
    @concurrent nonisolated private static func read(_ d: Data, _ k: String) async -> (Data, Date, String)? { guard let r = turn(d) else { return nil }; Kept.write(k, d); return r }
    nonisolated private static func turn(_ d: Data) -> (Data, Date, String)? { guard let j = J(data: d)?[0], j["data"].some else { return nil }; return (d, Days.date(j["built_at"].s) ?? Date(), j["stamp"].s) }

    /** The bytes of a page for the web pages inside: what is kept at once, else what the server has. */
    func bytes(_ acct: String, _ page: String) async -> Data? {
        let e = entry(acct, page); if let d = e.raw { return d }
        if !e.opened { e.opened = true; if let r = await Self.kept(e.key) { put(e, r); return e.raw } }
        await load(e); return e.raw
    }
    /** Ask for a page before it is opened. */
    func warm(_ acct: String, _ page: String) { let e = entry(acct, page); if e.raw == nil { Task { await load(e) } } }
    // ---- everything ahead ----
    @ObservationIgnored private var all: Task<Void, Never>?
    /** Every page of every account, and every company he holds or follows, is on this Mac before he opens it. Which ones changed is one small
        question every five minutes, and only those are loaded again, at most forty in one go. */
    func ahead() {
        guard all == nil else { return }
        all = Task { [weak self] in
            try? await Task.sleep(for: .seconds(2))
            while !Task.isCancelled {
                await self?.sweep(); try? await Task.sleep(for: .seconds(300), tolerance: .seconds(20))
            }
        }
    }
    private static let every = ["now", "home", "sundial", "timevalue", "blend", "forecast", "perf", "perfdays", "research", "market", "marketnow"]
    private func sweep() async {
        let B = AppState.shared.accts.map(\.rawValue); guard !B.isEmpty else { return }
        guard let j = (try? await API.shared.get("pages?select=book_id,page,stamp&book_id=in.(\(B.joined(separator: ",")))&or=(page.in.(\(Self.every.joined(separator: ","))),page.like.company*)&order=page,book_id&limit=1000")).flatMap({ J(data: $0) }) else { return }
        var need: [String: [Entry]] = [:]
        for r in j.a {
            let e = entry(r["book_id"].s, r["page"].s); if !e.opened { e.opened = true; if let k = await Self.kept(e.key) { put(e, k) } }
            if e.stamp != r["stamp"].s, e.users == 0 { need[e.acct, default: []].append(e) }   // what is on screen asks for itself
        }
        for (a, E) in need { for i in stride(from: 0, to: E.count, by: 40) {
            let L = Array(E[i..<min(E.count, i + 40)]), n = L.map { "\"\($0.page)\"" }.joined(separator: ",").addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""
            guard let d = try? await API.shared.get("pages?book_id=eq.\(a)&page=in.(\(n))&select=page,data,stamp,built_at") else { return }
            for (p, one) in await Self.split(d) { let e = entry(a, p); if let r = await Self.read(one, e.key) { put(e, r) } }
            try? await Task.sleep(for: .milliseconds(200))
        } }
    }
    /** Many packages in one reply, each made into a reply of its own. */
    @concurrent nonisolated private static func split(_ d: Data) async -> [(String, Data)] { (J(data: d)?.a ?? []).compactMap { r in r.v.flatMap { try? JSONSerialization.data(withJSONObject: [$0]) }.map { (r["page"].s, $0) } } }
    /** While something on screen uses a page, it is asked for again and again. */
    func use(_ acct: String, _ page: String) {
        let e = entry(acct, page); e.users += 1; guard e.users == 1 else { return }
        e.loop = Task { [weak self] in
            while !Task.isCancelled {
                await self?.load(e)
                let m = Days.moment(), wait: Double = page.hasPrefix("market") ? 300 /* the market stories are made a few times a day */ : m == .open ? 15 : m == .weekend ? 120 : 45
                try? await Task.sleep(for: .seconds(wait), tolerance: .seconds(1))
            }
        }
    }
    func done(_ acct: String, _ page: String) { let e = entry(acct, page); e.users = max(0, e.users - 1); if e.users == 0 { e.loop?.cancel(); e.loop = nil } }
    /** The Mac woke up, or the internet is back: everything in use asks at once. */
    func again() { for e in made.values where e.users > 0 { Task { await load(e) } } }
    func drop() { all?.cancel(); all = nil; for e in made.values { e.raw = nil; e.at = nil; e.stamp = ""; e.opened = false; e.missing = false; e.version += 1; tell(e) }; fresh = nil; Kept.clear() }
}
extension View {
    /** Keeps a page's package fresh while this view is there and `on` is true. */
    func keeps(_ acct: Acct, _ page: String, on: Bool = true) -> some View { modifier(Keeps(acct: acct, page: page, on: on)) }
}
private struct Keeps: ViewModifier {
    let acct: Acct, page: String, on: Bool
    func body(content: Content) -> some View {
        content.task(id: "\(acct.rawValue)/\(page)/\(on)") {
            guard on else { return }; let a = acct.rawValue, p = page; Pages.shared.use(a, p)
            await withTaskCancellationHandler { while !Task.isCancelled { try? await Task.sleep(for: .seconds(3600)) } } onCancel: { Task { @MainActor in Pages.shared.done(a, p) } }
        }
    }
}
