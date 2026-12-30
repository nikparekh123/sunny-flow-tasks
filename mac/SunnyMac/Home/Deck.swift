// Which story comes next on Home's big chart, by the same rules as the web (src/app/home/deck.ts). By the clock (Days.phase): each
// part of the day has its own stories, which come first, and says which others fit it. The others lie in three heaps: Home's own (his
// companies, the economy, the calls he sold), this session, and the week, month and year. A story he has seen does not come back
// until its words or its rounded number change; when he has seen them all, the one from longest ago comes first. What he saw is
// kept on this Mac only. Every story comes with up to four ways to tell it: the same story is not told the same way twice in a day,
// and two in a row are not built alike. What just came out goes first, every ten stories.
import Foundation

nonisolated struct Heaps: Sendable {
    /** a holiday or an early close: always first */ var odd: Story? = nil; var home: [Story] = [], now: [Story] = [], all: [Story] = []
    /** the stories of a part of the day, in their order, and his companies that moved more than 5% */ var clock: [String: [Story]] = [:], big: [Story] = [], money: [Story] = []
    /** when Home's package was made */ var at: Date? = nil
}
/** The finder's package: the stories of this session, or the longer ones. */
nonisolated struct StoriesModel: PageModel { let S: [Story]; init(_ j: J) { S = j["S"].a.compactMap(HomePack.story) } }

enum Deck {
    private enum Heap { case home, now, all }
    /** Out of every ten. In the session today's stories, and the longer ones only once he has seen those of today; in the evening mostly the longer ones. */
    private static func turn(_ p: Phase) -> [Heap] {
        switch p { case .pre: [.home, .all, .all, .now, .all, .home, .all, .all, .now, .all]; case .rest, .first: [.all, .home, .all, .now, .all, .all, .home, .all, .now, .all]
        default: [.now, .home, .now, .now, .now, .home, .now, .now, .now, .home] }
    }
    /** In the session what Home says about today is told only while its package is this fresh: an old one has old numbers. */
    private static let freshFor = 600.0
    private static let key = "told", most = 1500
    private struct Seen: Codable { var s: String, at: Double; /** the day and the ways it was told that day: 2026-12-30TB */ var how: String? = nil }
    /** The ways this one was told today, in their order. */
    private static func ways(_ id: String) -> String { let d = Days.D(Days.now()).iso; guard let h = seen[id]?.how, h.hasPrefix(d) else { return "" }; return String(h.dropFirst(d.count)) }
    private static var seen: [String: Seen] = { Debug.url != nil ? [:] : UserDefaults.standard.data(forKey: key).flatMap { try? JSONDecoder().decode([String: Seen].self, from: $0) } ?? [:] }()
    static func fresh(_ s: Story) -> Bool { seen[s.id]?.s != s.sig }
    static func told(_ s: Story) {
        if s.id == "day" || s.id.hasPrefix("my:") { return }; seen[s.id] = Seen(s: s.sig, at: Date().timeIntervalSince1970, how: Days.D(Days.now()).iso + ways(s.id) + (s.by.isEmpty ? "R" : s.by))
        if seen.count > most { for k in seen.sorted(by: { $0.value.at < $1.value.at }).prefix(seen.count - most + 200) { seen[k.key] = nil } }
        if Debug.url == nil, let d = try? JSONEncoder().encode(seen) { UserDefaults.standard.set(d, forKey: key) }
    }
    /** In the session a story of one day is only told when that day is today. Later it says which day it was, for five days. */
    static func holds(_ s: Story) -> Bool { if !s.j.isEmpty { return true }; guard let d = s.day else { return true }; let n = Days.D(Days.now()).n - d.n; return [.pre, .rest].contains(AppState.shared.phase) ? n < 5 : n == 0 }
    static func dated(_ s: Story) -> Story { guard s.j.isEmpty, let d = s.day, d.n != Days.D(Days.now()).n else { return s }; var t = s; t.o = "on \(Days.wlong[d.w])"; return t }
    private static func start(_ t: String) -> Substring { t.prefix { $0 != " " } }
    /** One way to tell it: not one it was told by today, not built like the one before it, and else the one not used for longest. `keep` is the way it is told already, when only its numbers are new. */
    static func tell(_ s0: Story, after before: [Story], keep: String? = nil) -> Story {
        var s = s0
        // coming up: the real line ends at now, then a flat dotted part goes to the day it comes out
        if let nx = s.nx, s.en == nil, var l = s.l.first, let z = l.p.last { let n = Double(max(1, l.p.count - 1)), x = l.x; l.x = l.p.indices.map { i in (x?[i] ?? Double(i) / n) * 0.6 } + [1]; l.p.append(z); s.l = [l]; s.sp = 0.6; s.c = "w"; s.en = nx; s.open = true }
        guard !s.v.isEmpty else { return s }; if let k = keep, let w = s.v.first(where: { $0.by == k }) { s.by = w.by; s.h = w.h; s.s = w.s; return s }
        let z = before.last, five = before.suffix(5).map(\.by), day = ways(s.id) + before.filter { $0.id == s.id }.map(\.by).joined()
        func cost(_ w: Way) -> Int {
            var c = five.lastIndex(of: w.by).map { $0 + 1 } ?? 0; if let r = day.range(of: w.by, options: .backwards) { c += 100 + day.distance(from: day.startIndex, to: r.lowerBound) }
            if z?.by == w.by { c += 20 }; if let z, !w.s.isEmpty, start(w.s) == start(z.s) { c += 10 }; if let z, start(w.h) == start(z.h) { c += 5 }; return c
        }
        let w = s.v.map { ($0, cost($0)) }.reduce((s.v[0], Int.max)) { $1.1 < $0.1 ? $1 : $0 }.0
        s.by = w.by; s.h = w.h; s.s = w.s; return s
    }
    /** The next one after `before` (what he saw since he came). Never the same subject twice in a row, nor the same company within eight. Nil = his account stays. */
    static func next(_ H: Heaps, after before: [Story], hide: Bool, phase P: Phase = Days.phase()) -> Story? {
        let group = before.last.map { Rack.of($0).g }, n = before.count, live = P != .pre && P != .rest, only = live && P != .day; if P == .first { return nil }; if let o = H.odd, n % 20 == 0 { return o }
        let today = Days.D(Days.now()), z = before.last, near = Set(before.suffix(8).compactMap(\.co)), ids = Set(before.suffix(60).map(\.id)), was = Set(before.map(\.id)), now = Days.now()
        // a company something just happened to: that story tells its day, the others about the same day wait
        let busy = Set((H.clock["now"] ?? []).filter { $0.till.map { $0 > now } ?? true }.compactMap(\.co))
        func can(_ s: Story) -> Bool { if s.j.isEmpty, s.day == today, let c = s.co, busy.contains(c) { return false }; return (!s.v.isEmpty || s.id.hasPrefix("my:")) && (!hide || !s.usd) && (s.till.map { $0 > now } ?? true) && (s.day.map { today.n - $0.n < 5 } ?? true) }
        func fits(_ s: Story) -> Bool { !(s.g != nil && s.g == z?.g) && !(s.co.map { near.contains($0) } ?? false) && group.map { Rack.of(s).g != $0 } ?? true }   // from another group each time
        func ours(_ s: Story) -> Bool { s.day == today && can(s) }
        // what just came out goes before everything, and the morning after it is told once more
        if live, let s = (H.clock["now"] ?? []).first(where: { s in can(s) && ways(s.id).count < min(4, s.v.count) && !before.suffix(10).contains { $0.id == s.id } }) { return s }
        if let s = (H.clock["yest"] ?? []).first(where: { can($0) && ways($0.id).isEmpty && !was.contains($0.id) }) { return s }
        let late = live && (H.at.map { now.timeIntervalSince($0) > freshFor } ?? false)
        // this part of the day's own stories: his account first, then what moved a lot, then the others, each once a visit; and his account again after every ten
        let own = P == .day || late ? [] : (H.clock[P.rawValue] ?? []).filter(ours), hot = live && !late ? H.big.first { ours($0) && !was.contains($0.id) && fresh($0) } : nil, mine = own.first { !was.contains($0.id) }
        if let o = own.first, mine?.id == o.id || (live && P != .soon && n % 10 == 0) { return o }; if let hot { return hot }; if let mine { return mine }
        // in the session what is about today; the longer ones fill in when he has seen all of those, but never at the open, at half the day or at the close
        func wide(_ k: Heap) -> [Story] { switch k { case .home: H.home; case .now: H.now; case .all: H.all } }
        func todays(_ k: Heap) -> [Story] { switch k { case .home: late ? [] : ((P == .day ? H.clock["day"] ?? [] : []) + H.home).filter { $0.day == today }; case .now: H.now.filter { $0.day == today }; case .all: [] } }
        let kinds = [Heap.now, .home, .all], heap = live ? todays : wide, more = live && !only
        func by(_ p: Phase) -> [Heap] { let f = turn(p)[n % 10]; return [f] + kinds.filter { $0 != f } }
        func look(_ L: [[Story]]) -> Story? { for strict in [true, false] { for l in L { if let s = l.first(where: { !ids.contains($0.id) && fresh($0) && can($0) && (!strict || fits($0)) }) { return s } } }; return nil }
        if let s = look(by(P).map(heap)) ?? (more ? look(by(.rest).map(wide)) : nil) { return dated(s) }
        let old = ((only ? own : []) + (more ? kinds.flatMap(wide) : by(P).flatMap(heap))).filter(can).map { ($0, seen[$0.id]?.at ?? 0) }.sorted { $0.1 < $1.1 }.map(\.0)
        return (old.first { !ids.contains($0.id) && fits($0) } ?? old.first { $0.id != z?.id } ?? old.first).map(dated)
    }
}
