// The page Coverage: who needs him now, and how many dollars of shares might need to be added in the time he picks. The same rules
// as the server's coverage-rules.ts. It only shows: nothing here places an order.
import Foundation

nonisolated enum Cover {
    struct Time: Equatable, Sendable { let days: Int, name: String, say: String, tile: String, group: String }
    static let times = [Time(days: 5, name: "1 week", say: "in the next week", tile: "Next week", group: "Could come next week"), Time(days: 10, name: "2 weeks", say: "in the next 2 weeks", tile: "Next 2 weeks", group: "Could come in 2 weeks"), Time(days: 21, name: "1 month", say: "in the next month", tile: "Next month", group: "Could come next month")]
    enum Group: String, Sendable { case now, close, weeks, later, covered }
    /** The price, the distance and the usual move a row is sorted by. */
    struct At: Equatable, Sendable { let px: Double, away: Double?, iv: Double }
    /** `soon` = every step inside the usual move, the reached ones too. `amt` and `sh` = their dollars and shares. */
    struct Line: Equatable, Sendable, Identifiable { let s: S1, g: Group, soon: [Step], amt: Double, sh: Double; var id: String { s.id } }
    static func cost(_ L: [Step]) -> Double { L.reduce(0) { $0 + $1.p * $1.q } }

    /** One group each. Inside a group the closest comes first, then the most dollars of reached steps, then the name: nothing that changes
        with the time he picks, so a row never moves when he presses 1 week, 2 weeks or 1 month. Now: a step is reached, the strike is passed, or he has no view yet. Close: the next step is within 2%. Weeks: inside
        the usual move for the time he picked. What needs him comes first, then the closest. */
    static func sorted(_ A: [S1], _ days: Int, _ at: [String: At] = [:]) -> [Line] {
        let L: [(z: Line, d: Double, r: Double, j: Int)] = A.filter { $0.o.cs > 0 }.enumerated().map { j, s in let (z, d) = line(s, days, at[s.id] ?? At(px: s.i.px, away: s.o.away, iv: s.iv)); return (z, d, cost(s.hit), j) }
        return L.sorted { a, b in if a.d != b.d { return a.d < b.d }; if a.r != b.r { return a.r > b.r }; let c = a.z.s.nm.localizedCompare(b.z.s.nm); return c == .orderedSame ? a.j < b.j : c == .orderedAscending }.map(\.z)
    }
    private static func line(_ s: S1, _ days: Int, _ a: At) -> (Line, Double) {
        let o = s.o, move = a.iv / 100 * (Double(days) / 252).squareRoot(), top = a.px * (1 + move), hit = !s.hit.isEmpty, past = o.state == "past", off = a.away ?? 0
        let soon = o.steps.filter { $0.st == .reached || $0.p <= top }, g: Group, d: Double
        if o.miss == 0 { g = .covered; d = 1e9 }
        else if past || hit || o.state == "noview" { g = .now; d = past ? -3 : hit ? -2 : -1 }
        else { g = s.next != nil && off > 0 && off <= 2 ? .close : soon.isEmpty ? .later : .weeks; d = a.away ?? 1e8 }
        return (Line(s: s, g: g, soon: soon, amt: cost(soon), sh: soon.reduce(0) { $0 + $1.q }), d)
    }
    /** The four filters: which rows, how many dollars. Everything carries none. */
    struct Filters { let now: [Line], close: [Line], weeks: [Line], nowUsd: Double, closeUsd: Double, weeksUsd: Double }
    static func filters(_ Z: [Line]) -> Filters {
        let now = Z.filter { $0.g == .now }, close = Z.filter { $0.g == .close }, weeks = (now + close + Z.filter { $0.g == .weeks }).filter { $0.amt > 0 }
        return Filters(now: now, close: close, weeks: weeks, nowUsd: now.reduce(0) { $0 + cost($1.s.hit) }, closeUsd: close.reduce(0) { $0 + cost($1.s.next.map { [$0] } ?? []) }, weeksUsd: weeks.reduce(0) { $0 + $1.amt })
    }
}
