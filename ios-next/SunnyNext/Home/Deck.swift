// Which story comes next on Home's big chart, by the same rules as the web (src/app/home/deck.ts). Three heaps: Home's own (his
// companies, the economy, the calls he sold), this session, and the week, month and year. A story he has seen does not come back
// until its words or its rounded number change; when he has seen them all, the one from longest ago comes first. What he saw is
// kept on this phone only.
import Foundation

nonisolated struct Heaps: Sendable { /** a holiday or an early close: always first */ var odd: Story? = nil; var home: [Story] = [], now: [Story] = [], all: [Story] = [] }
/** The finder's package: the stories of this session, or the longer ones. */
nonisolated struct StoriesModel: PageModel { let S: [Story]; init(_ j: J) { S = j["S"].a.compactMap(HomeModel.story) } }

enum Deck {
    private enum Heap { case home, now, all }
    /** Out of every ten: two of Home's own, four of this session, four of the longer ones. */
    private static let turn: [Heap] = [.home, .now, .all, .now, .all, .home, .now, .all, .now, .all]
    private static let key = "told", most = 1500
    private struct Seen: Codable { var s: String, at: Double }
    private static var seen: [String: Seen] = { UserDefaults.standard.data(forKey: key).flatMap { try? JSONDecoder().decode([String: Seen].self, from: $0) } ?? [:] }()
    static func told(_ s: Story) {
        if s.id == "day" { return }; seen[s.id] = Seen(s: s.sig, at: Date().timeIntervalSince1970)
        if seen.count > most { for k in seen.sorted(by: { $0.value.at < $1.value.at }).prefix(seen.count - most + 200) { seen[k.key] = nil } }
        if let d = try? JSONEncoder().encode(seen) { UserDefaults.standard.set(d, forKey: key) }
    }
    /** The next one after `before`. Never the same subject twice in a row, nor the same company within eight. */
    static func next(_ H: Heaps, after before: [Story], hide: Bool) -> Story? {
        let n = before.count; if let o = H.odd, n % 20 == 0 { return o }
        let today = Days.D(Days.now()), z = before.last, near = Set(before.suffix(8).compactMap(\.co)), ids = Set(before.suffix(60).map(\.id)), now = Date()
        func heap(_ k: Heap) -> [Story] { switch k { case .home: H.home; case .now: H.now; case .all: H.all } }
        func can(_ s: Story) -> Bool { (!hide || !s.usd) && (s.till.map { $0 > now } ?? true) && (s.day.map { today.n - $0.n < 5 } ?? true) }
        func fits(_ s: Story) -> Bool { !(s.g != nil && s.g == z?.g) && !(s.co.map { near.contains($0) } ?? false) }
        func dated(_ s: Story) -> Story { guard let d = s.day, d.n != today.n else { return s }; var t = s; t.o = "on \(Days.wlong[d.w])"; return t }
        if let id = Debug.story, n == 0, let s = (H.home + H.now + H.all).first(where: { $0.id == id }) { return dated(s) }
        let first = turn[n % 10], order = [first] + [Heap.now, .all, .home].filter { $0 != first }
        for strict in [true, false] { for k in order { if let s = heap(k).first(where: { !ids.contains($0.id) && seen[$0.id]?.s != $0.sig && can($0) && (!strict || fits($0)) }) { return dated(s) } } }
        let old = order.flatMap(heap).filter(can).map { ($0, seen[$0.id]?.at ?? 0) }.sorted { $0.1 < $1.1 }.map(\.0)
        return (old.first { !ids.contains($0.id) && fits($0) } ?? old.first { $0.id != z?.id } ?? old.first).map(dated)
    }
}
