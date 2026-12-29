// The line above the cards: its name, the search, and one button for every choice. The choices are in one panel from the bottom.
import SwiftUI

/** How the cards stand. The one that is on, pressed again, turns the order round. */
nonisolated enum SortBy: String, Sendable, CaseIterable { case need, view, delta, size
    var name: String { ["need": "Needs you first", "view": "Your view", "delta": "Delta", "size": "Position"][rawValue]! }
    func way(_ up: Bool) -> String { switch self { case .need: "a step that is ready, then 5% or more today"; case .view: up ? "most bearish first" : "most bullish first"; case .delta: up ? "low to high" : "high to low"; case .size: up ? "smallest first" : "biggest first" } }
    func put(_ N: [Pos], _ up: Bool, view: (String) -> Int?, ready: (String) -> Bool) -> [Pos] {
        let d: Double = up ? -1 : 1
        func at(_ n: Pos) -> Double {
            switch self {
            case .need: if ready(n.t) { return -1000 }; let m: Double = abs(n.mv); return m >= 5 ? -100 - m : 0
            case .view: guard let v = view(n.t) else { return 9 }; return -Double(v) * d
            case .delta: return -n.d * d
            case .size: return Double(n.rk) * d
            }
        }
        let L: [(n: Pos, v: Double)] = N.map { ($0, at($0)) }
        return L.sorted { a, b in a.v == b.v ? a.n.rk < b.n.rk : a.v < b.v }.map(\.n)
    }
}
/** The order is made when he sorts, filters or changes his views, and kept while he looks: a new price never moves a card. */
final class Order { private var key = "", at: [String: Int] = [:]
    func of(_ k: String, _ make: () -> [Pos]) -> [String: Int] { if k != key { key = k; at = Dictionary(uniqueKeysWithValues: make().enumerated().map { ($1.t, $0) }) }; return at }
}
/** What he picked on Sundial. It stays while the app is open; another account starts with every position. */
@Observable final class Picks {
    static let shared = Picks()
    var f = "all"
    /** His own choice for the big number, until then the one saved with his views. */
    var lead: BigBy?
    /** A filter about delta shows delta while it is on. */
    var auto: BigBy?
    /** How the cards stand, and turned round. */
    var by = SortBy.size
    var up = false
    func sort(_ b: SortBy) { if b == by { if b != .need { up.toggle() } } else { by = b; up = false } }
    /** Only these companies: a count on Home opens Sundial with them, under Home's own name for them. */
    var only: (l: String, t: [String]) = ("", [])
    /** Set by such a press: Sundial then stands on its cards, and the change to both accounts keeps the filter. */
    var jump = false
    @ObservationIgnored var keep = false
    var find = false
    var q = ""
    /** Which note boxes are open, and where the row of cards stands in each account. */
    var open: Set<String> = []
    @ObservationIgnored var at: [Acct: String] = [:]
    var word: String { q.trimmingCharacters(in: .whitespaces).lowercased() }
    func set(_ x: String) { f = x; auto = x == "neg" || (x.hasPrefix("w") && x != "wn") ? .delta : nil }
    func reset() { f = "all"; auto = nil; lead = nil; by = .size; up = false }
    /** From Home: Sundial, already filtered. */
    static func from(_ l: String, _ t: [String], delta: Bool) {
        let p = shared, app = AppState.shared; p.reset(); p.q = ""; p.find = false; p.keep = app.acct != app.every
        if !t.isEmpty { p.only = (l, t); p.f = "only"; p.auto = delta ? .delta : nil }
        app.acct = app.every; Nav.shared.home(); app.tab = .sundial; app.sundial = .today; p.jump = true
    }
    static func has(_ f: String, _ n: Pos, _ set: [String: Mine], _ rich: [String]) -> Bool {
        switch f {
        case "all": return true
        case "only": return shared.only.t.contains(n.t)
        case "neg": return n.d < 0
        case "iv": return rich.contains(n.t)
        case "wn": return set[n.t]?.v == nil
        default:
            if f.hasPrefix("p") { return (n.prot ?? 0) >= Double(f.dropFirst()) ?? 0 }
            if f.hasPrefix("v"), let k = Int(f.dropFirst()) { return n.el.map { $0.count > 2 && $0[2] == Econ6.names[k] } ?? false }
            return set[n.t]?.v == Int(f.dropFirst())
        }
    }
    /** The ten with the richest volatility against their own usual, richest first. */
    static func rich(_ N: [Pos]) -> [String] { N.filter { $0.ivX != nil }.sorted { $0.ivX! > $1.ivX! }.prefix(10).map(\.t) }
    static let show: [(String, String)] = [("neg", "Negative delta"), ("p10", "Calls protect over 10%"), ("p20", "Over 20%"), ("p30", "Over 30%"), ("iv", "High volatility")]
    static let views: [(String, String)] = View5.all.map { ("w\($0.0)", $0.1) } + [("wn", "Not set")]
    static let econ: [(String, String)] = Econ6.names.enumerated().map { ("v\($0.offset)", $0.element) }
    static func name(_ f: String) -> String { f == "all" ? "All" : f == "only" ? shared.only.l : (show + views + econ).first { $0.0 == f }?.1 ?? "" }
}
struct RoundButton: View { let on: Bool, label: String, d: String; var dot = false; let go: () -> Void
    var body: some View { Button(action: go) { LineIcon(d: d, size: 18, w: 2.2, color: on ? C.page : C.ink).frame(width: 44, height: 44).background(on ? C.ink : C.raised, in: Circle()).overlay(alignment: .topTrailing) { if dot { Circle().fill(.white).frame(width: 10, height: 10).overlay(Circle().strokeBorder(C.page, lineWidth: 2).padding(-2)) } } }.buttonStyle(Press()).accessibilityLabel(label) }
}
/** The web's filter in a panel: the big number on top, then its three groups with what each one holds. One filter at a time. */
struct FilterSheet: View {
    let N: [Pos]
    @State private var p = Picks.shared
    @State private var mine = MineStore.shared
    var body: some View {
        let rich = Picks.rich(N), lead = p.auto ?? p.lead ?? mine.first, n = N.filter { Picks.has(p.f, $0, mine.set, rich) }.count
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Big number").f(.text, C.mute).accessibilityAddTraits(.isHeader)
                        HStack(spacing: 0) { ForEach([(BigBy.fair, "To fair value"), (.delta, "Delta")], id: \.1) { k, l in
                            Button { p.lead = k; p.auto = nil } label: { Text(l).f(.name, lead == k ? C.page : C.ink2).oneLine().frame(maxWidth: .infinity).frame(height: 40).background(lead == k ? C.ink : .clear, in: Capsule()).padding(.vertical, 4).contentShape(Rectangle()) }.buttonStyle(Press()).accessibilityAddTraits(lead == k ? .isSelected : [])
                        } }.padding(.horizontal, 4).background(C.raised, in: Capsule())
                    }
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Sort by").f(.text, C.mute).accessibilityAddTraits(.isHeader)
                        VStack(spacing: 0) { ForEach(SortBy.allCases, id: \.self) { b in let on = p.by == b
                            Button { p.sort(b) } label: { HStack(spacing: 10) { Text(b.name).f(.name).wraps().frame(maxWidth: .infinity, alignment: .leading); if on, b != .need { Text(b.way(p.up)).f(.text, C.mute).multilineTextAlignment(.trailing).wraps() } }.multilineTextAlignment(.leading).padding(.horizontal, 12).padding(.vertical, 8).frame(minHeight: 46).background(on ? Color(0x2C2D31) : .clear, in: RoundedRectangle(cornerRadius: 14)) }.buttonStyle(RowPress(radius: 14)).accessibilityAddTraits(on ? .isSelected : [])
                        } }.padding(.horizontal, -12)
                    }
                    group("Protection", Picks.show, rich); group("Your views", Picks.views, rich); group("Industry and economy", Picks.econ, rich)
                }.padding(.horizontal, 20).padding(.top, 6).padding(.bottom, 8).frame(maxWidth: .infinity, alignment: .leading)
            }.scrollIndicators(.hidden).scrollBounceBehavior(.basedOnSize)
            HStack(spacing: 10) {
                Button { p.reset() } label: { Text("Reset").f(.name, C.ink2).oneLine().padding(.horizontal, 20).frame(height: 52) }.buttonStyle(Press())
                Button { Sheets.shared.close() } label: { Text("Show \(n)").f(.name, C.page).oneLine().frame(maxWidth: .infinity).frame(height: 52).background(C.ink, in: Capsule()) }.buttonStyle(Press())
            }.padding(EdgeInsets(top: 16, leading: 20, bottom: 34, trailing: 20))
        }
    }
    /** A choice with nothing in it is left out. A second press on the picked one takes it off. */
    @ViewBuilder private func group(_ t: String, _ O: [(String, String)], _ rich: [String]) -> some View {
        let L = O.map { o in (o.0, o.1, N.filter { Picks.has(o.0, $0, mine.set, rich) }.count) }.filter { $0.2 > 0 || $0.0 == p.f }
        if !L.isEmpty {
            VStack(alignment: .leading, spacing: 10) {
                Text(t).f(.text, C.mute).accessibilityAddTraits(.isHeader)
                VStack(spacing: 0) { ForEach(L, id: \.0) { o in let on = p.f == o.0
                    Button { p.set(on ? "all" : o.0) } label: { HStack(spacing: 10) { mark(o.0); Text(o.1).f(.name).wraps().frame(maxWidth: .infinity, alignment: .leading); Text("\(o.2)").f(.text, C.mute).oneLine() }.multilineTextAlignment(.leading).padding(.horizontal, 12).padding(.vertical, 8).frame(minHeight: 46).background(on ? Color(0x2C2D31) : .clear, in: RoundedRectangle(cornerRadius: 14)) }.buttonStyle(RowPress(radius: 14)).accessibilityAddTraits(on ? .isSelected : [])
                } }.padding(.horizontal, -12)
            }
        }
    }
    @ViewBuilder private func mark(_ f: String) -> some View {
        if f == "wn" { Circle().fill(C.yellow).frame(width: 8, height: 8) }
        else if f.hasPrefix("w"), let v = Int(f.dropFirst()), v != 0 { HStack(spacing: 2) { ForEach(0..<abs(v), id: \.self) { _ in Triangle(up: v > 0).fill(v > 0 ? C.green : C.red).frame(width: 10, height: 9) } } }
        else if f.hasPrefix("v"), let k = Int(f.dropFirst()), Econ6.color.indices.contains(k) { Circle().fill(Econ6.color[k]).frame(width: 8, height: 8) }
    }
}
/** His open notes and the steps that are ready, in one line above the cards. */
struct NotesLine: View {
    let names: [Pos], books: [String], hit: [Pos], m: Moment, slide: (String) -> Void
    @State private var s = MineStore.shared
    var body: some View {
        let at = Dictionary(names.enumerated().map { ($1.t, $0) }, uniquingKeysWith: { a, _ in a }), L = s.notes.filter { at[$0.t] != nil && books.contains($0.b) }.enumerated().sorted { (at[$0.element.t]!, $0.offset) < (at[$1.element.t]!, $1.offset) }.map(\.element)
        let un = s.un.flatMap { u in at[u.n.t] != nil && books.contains(u.n.b) ? u : nil }
        if !L.isEmpty || un != nil || !s.bad.isEmpty || !hit.isEmpty {
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 8) { Circle().fill(C.yellow).frame(width: 7, height: 7); Text(label).f(.text, nil, .m).oneLine() }.padding(.vertical, 6)
                if !hit.isEmpty { pill }
                ForEach(L) { y in
                    Button { s.end(y.id, done: true) } label: { HStack(spacing: 8) { Tick(on: y.d); Text("\(Text(name(y.t) + " ").foregroundStyle(C.mute))\(Text(y.x))").f(.text, y.d ? C.mute : C.ink).strikethrough(y.d).multilineTextAlignment(.leading).wraps() }.frame(minHeight: 40).frame(maxWidth: .infinity, alignment: .leading) }.buttonStyle(Press()).disabled(!s.own.contains(y.b)).accessibilityLabel("Done: \(name(y.t)), \(y.x)")
                }
                if !s.bad.isEmpty { let b = s.notes.first { $0.id == s.bad }; Text(b.map { "\(name($0.t)), \(Check.low($0.x)), not saved" } ?? "That note was not saved").f(.text, C.mute).wraps().frame(minHeight: 36) }
                else if let u = un { HStack(spacing: 12) { Text("\(name(u.n.t)), \(Check.low(u.n.x)), \(u.w)").f(.text, C.mute).wraps(); Spacer(minLength: 0); Button { s.undo() } label: { Text("Undo").f(.text, nil, .m).oneLine().frame(minWidth: 44, minHeight: 40, alignment: .trailing) }.buttonStyle(Press()) } }
            }.padding(.horizontal, 20).padding(.vertical, 8).frame(maxWidth: .infinity, alignment: .leading).background(C.card, in: RoundedRectangle(cornerRadius: 18))
        }
    }
    private func name(_ t: String) -> String { names.first { $0.t == t }?.nm ?? t }
    private var label: String {
        let q = Days.D(Days.now()), nx = Days.next(q)
        return m == .open ? "To do today" : m == .weekend ? "To do \(Days.wlong[nx.w])" : m == .pre || Days.mins(Days.now()) < 240 ? "To do when it opens" : nx == q.plus(1) ? "To do tomorrow" : "To do \(Days.wlong[nx.w])"
    }
    /** One yellow pill, however many steps are ready: only the names. A name slides to its card. Sunny writes it, he cannot tick it off. */
    private var pill: some View {
        let S = Array(hit.prefix(2)), more = hit.count - S.count, bk = Color(0x161616)
        return Flow(gap: 5, line: 0, hug: true) {
            Text(hit.count > 1 ? "\(hit.count) steps ready:" : "Step ready:").f(.text, bk)
            ForEach(Array(S.enumerated()), id: \.element.t) { i, n in Button { slide(n.t) } label: { Text(n.nm + (i < S.count - 1 ? "," : "")).f(.text, bk, .s) }.buttonStyle(Press()).accessibilityLabel("Go to \(n.nm)") }
            if more > 0 { Button { slide(hit[2].t) } label: { Text("and \(more) more").f(.text, bk, .s) }.buttonStyle(Press()).accessibilityLabel("Go to \(hit[2].nm)") }
        }.padding(.horizontal, 14).padding(.vertical, 5).background(C.yellow, in: RoundedRectangle(cornerRadius: 16))
    }
}
