// What he set himself: his view and fair value for a company, how much delta each view keeps, and his notes. The views
// are set in My views, the web's page, which saves them and tells them here. A note shows at once and is saved behind it. If the save fails the
// old state comes back and the page says so. Notes are only notes: nothing here can place an order.
import SwiftUI

@Observable final class MineStore {
    static let shared = MineStore()
    private(set) var set: [String: Mine] = [:]
    private(set) var rg: [Int: Keep] = [:]
    private(set) var first = BigBy.fair
    private(set) var notes: [Note] = []
    private(set) var un: Undo?
    /** The note that could not be saved, for six seconds. */
    private(set) var bad = ""
    private(set) var own: [String] = []
    struct Undo { let n: Note, w: String }

    @ObservationIgnored private var got = false
    @ObservationIgnored private var busy = 0
    @ObservationIgnored private var fresh: [String: Date] = [:]
    @ObservationIgnored private var asked = Date.distantPast
    @ObservationIgnored private var undoT: Task<Void, Never>?
    @ObservationIgnored private var badT: Task<Void, Never>?
    @ObservationIgnored private var line: [String: Task<Void, Never>] = [:]
    private static let names: [String: Int] = ["extremely_bullish": 2, "bullish": 1, "neutral": 0, "bearish": -1, "extremely_bearish": -2]

    /** The page's package first, then the tables themselves, so a change made a second ago on the web is here. */
    func seed(_ d: SundialModel) {
        if got || busy > 0 { return }
        if set != d.views { set = d.views }; if rg != d.rg { rg = d.rg }
        for n in d.notes where !notes.contains(where: { $0.id == n.id }) { notes.append(n) }
    }
    /** He changed a view, a fair value or how much delta to keep in My views: the cards have it at once. The page saves it, and says so here again if it had to go back. */
    func took(_ j: J) {
        if let r = j["r"].n.map(Int.init) { rg[r] = Keep(lo: j["lo"].d, hi: j["hi"].d); fresh["r\(r)"] = Date() } else if let t = j["t"].str { set[t] = Mine(v: j["v"].n.map(Int.init), lo: j["lo"].n, hi: j["hi"].n); fresh[t] = Date() }
    }
    /** Changed a moment ago: the server may not have it yet, so what he sees stays. */
    private func young(_ k: String) -> Bool { fresh[k].map { Date().timeIntervalSince($0) < 8 } ?? false }
    /** He may have changed something on the web or the phone: asked again when he comes back to the app or to Today, at most every ten seconds. */
    func again() { let n = Date(); guard n.timeIntervalSince(asked) > 10 else { return }; asked = n; Task { await pull() } }
    func pull() async {
        guard let uid = AppState.shared.uid, busy == 0 else { return }
        async let v = API.shared.get("views?select=ticker,view,fair_low,fair_high"), r = API.shared.get("view_ranges?select=view,keep_low,keep_high"), n = API.shared.get("notes?select=id,book_id,ticker,text&done_at=is.null&removed_at=is.null&order=created_at&limit=500"), u = API.shared.get("user_settings?select=cards_show&user_id=eq.\(uid)"), m = API.shared.get("book_members?select=book_id,role&user_id=eq.\(uid)")
        let V = (try? await v).flatMap { J(data: $0) }, R = (try? await r).flatMap { J(data: $0) }, N = (try? await n).flatMap { J(data: $0) }, U = (try? await u).flatMap { J(data: $0) }, M = (try? await m).flatMap { J(data: $0) }
        if busy > 0 { return }   // he changed something while this was on its way
        if let V { got = true; var s = Dictionary(V.a.map { ($0["ticker"].s, Mine(v: Self.names[$0["view"].s], lo: $0["fair_low"].n, hi: $0["fair_high"].n)) }, uniquingKeysWith: { a, _ in a }); for (t, m) in set where young(t) { s[t] = m }; if s != set { set = s } }
        if let R, !R.a.isEmpty { var g = Dictionary(R.a.compactMap { x in Self.names[x["view"].s].map { ($0, Keep(lo: x["keep_low"].d, hi: x["keep_high"].d)) } }, uniquingKeysWith: { a, _ in a }); for (k, m) in rg where young("r\(k)") { g[k] = m }; if g != rg { rg = g } }
        if let N { let L = N.a.map { Note(id: $0["id"].s, b: $0["book_id"].s, t: $0["ticker"].s, x: $0["text"].s) }; if L != notes { notes = L } }
        if let U, U.a.count == 1 { let f: BigBy = U[0]["cards_show"].s == "delta" ? .delta : .fair; if f != first { first = f } }
        if let M { own = M.a.filter { $0["role"].s == "owner" }.map { $0["book_id"].s } }
    }
    func drop() { set = [:]; rg = [:]; notes = []; un = nil; bad = ""; own = []; got = false; fresh = [:] }

    // ---- notes ----
    /** One save after the other for a note. `back` puts the old state back when it fails. */
    private func save(_ id: String, back: @escaping () -> Void, _ run: @escaping () async -> Bool) {
        busy += 1; let was = line[id]
        line[id] = Task { await was?.value; let ok = await run(); busy -= 1; if !ok { back(); fail(id) } }
    }
    private func fail(_ id: String) { bad = id; badT?.cancel(); badT = Task { try? await Task.sleep(for: .seconds(6)); if !Task.isCancelled { bad = "" } } }
    func add(_ b: String, _ t: String, _ x: String) {
        let n = Note(id: UUID().uuidString.lowercased(), b: b, t: t, x: x); notes.append(n)
        save(n.id, back: { self.notes.removeAll { $0.id == n.id } }) { await API.shared.insert("notes", ["id": n.id, "book_id": b, "ticker": t, "text": self.notes.first { $0.id == n.id }?.x ?? x]) }
    }
    func edit(_ id: String, _ x: String) {
        guard let i = notes.firstIndex(where: { $0.id == id }) else { return }; let was = notes[i].x; notes[i].x = x
        save(id, back: { if let k = self.notes.firstIndex(where: { $0.id == id }) { self.notes[k].x = was } }) { await API.shared.update("notes", "id=eq.\(id)", ["text": self.notes.first { $0.id == id }?.x ?? x]) }
    }
    /** Done: ticked for a moment, then it leaves. Done and removed can both be taken back for eight seconds. */
    func end(_ id: String, done: Bool) {
        guard let i = notes.firstIndex(where: { $0.id == id }), !notes[i].d else { return }; let n = notes[i]; notes[i].d = done
        let go = Task {
            if done { try? await Task.sleep(for: .seconds(0.9)) }; if Task.isCancelled { return }
            withAnimation(Move.go(Move.open)) { notes.removeAll { $0.id == id }; un = Undo(n: n, w: done ? "done" : "removed") }
            undoT?.cancel(); undoT = Task { try? await Task.sleep(for: .seconds(8)); if !Task.isCancelled { withAnimation(Move.go(Move.fade)) { un = nil } } }
        }
        save(id, back: { go.cancel(); if let k = self.notes.firstIndex(where: { $0.id == id }) { self.notes[k] = n } else { self.notes.append(n) }; if self.un?.n.id == id { self.un = nil } }) { await API.shared.update("notes", "id=eq.\(id)", [done ? "done_at" : "removed_at": Date().ISO8601Format()]) }
    }
    func undo() {
        guard let u = un else { return }; undoT?.cancel(); withAnimation(Move.go(Move.open)) { notes.append(u.n); un = nil }
        save(u.n.id, back: { self.notes.removeAll { $0.id == u.n.id } }) { await API.shared.update("notes", "id=eq.\(u.n.id)", ["done_at": Optional<String>.none as any Sendable, "removed_at": Optional<String>.none as any Sendable]) }
    }
}
