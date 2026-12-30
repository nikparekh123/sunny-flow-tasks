// Sundial's list at the left (Nik, 29 December 2026): a small card with room for every company, or a row. The order is made when he comes to it
// and kept while he looks: a new price changes a number and never moves a card.
import SwiftUI

/** How the list is sorted. The same one picked again turns it round. */
nonisolated enum SortBy: String, Sendable, CaseIterable { case need, view, delta, size
    var name: String { ["need": "Needs you first", "view": "Your view", "delta": "Delta", "size": "Position"][rawValue]! }
    func way(_ up: Bool) -> String { switch self { case .need: ""; case .view: up ? "most bearish first" : "most bullish first"; case .delta: up ? "low to high" : "high to low"; case .size: up ? "smallest first" : "biggest first" } }
}
@Observable final class ListLook {
    static let shared = ListLook()
    @ObservationIgnored private let box = UserDefaults.standard
    private(set) var by = SortBy.need
    private(set) var up = false
    var rows = false { didSet { if rows != oldValue { box.set(rows ? "rows" : "cards", forKey: "sundial.list") } } }
    private init() { let p = (box.string(forKey: "sundial.sort") ?? "").split(separator: "|").map(String.init); if p.count == 2, let b = SortBy(rawValue: p[0]) { by = b; up = b != .need && p[1] == "1" }; rows = box.string(forKey: "sundial.list") == "rows" }
    func pick(_ b: SortBy) { if b == by { if b != .need { up.toggle() } } else { by = b; up = false }; box.set("\(by.rawValue)|\(up ? 1 : 0)", forKey: "sundial.sort") }
    var key: String { "\(by.rawValue)\(up)" }
}
/** A part of the list: its heading and its companies, in order. */
struct Shelf: Equatable, Identifiable { let n: String; var T: [String]; var id: String { n }
    /** Where every company stands by the worth of its shares, 1 is the biggest. */
    static func places(_ N: [Pos]) -> [String: Int] { Dictionary(uniqueKeysWithValues: N.sorted { let a = $0.sh * $0.px, b = $1.sh * $1.px; return a == b ? $0.rk < $1.rk : a > b }.enumerated().map { ($1.t, $0 + 1) }) }
    static func of(_ N: [Pos], _ d: SundialModel, _ by: SortBy, _ up: Bool) -> [Shelf] {
        let at = places(N), set = MineStore.shared.set, view = { (n: Pos) in (set[n.t] ?? d.views[n.t])?.v }, tie = { (a: Pos, b: Pos) in at[a.t]! < at[b.t]! }
        switch by {
        case .need:   // steps a close reached first, then what moved 5% or more, the largest first. The rest as Sundial ranks them
            let R = N.map { Book.row($0, d) }, L = R.filter { $0.step || abs($0.mv) >= 5 }.sorted { $0.step != $1.step ? $0.step : abs($0.mv) > abs($1.mv) }.map(\.t), Z = R.map(\.t).filter { !L.contains($0) }
            return [Shelf(n: "Look at these", T: L), Shelf(n: L.isEmpty ? "All companies" : "Everything else", T: Z)].filter { !$0.T.isEmpty }
        case .view:
            let V = View5.all.map(\.0), S = (up ? V.reversed() : V).map { v in Shelf(n: View5.name(v)!, T: N.filter { view($0) == v }.sorted(by: tie).map(\.t)) }
            return (S + [Shelf(n: "No view set", T: N.filter { View5.name(view($0)) == nil }.sorted(by: tie).map(\.t))]).filter { !$0.T.isEmpty }
        case .delta: return [Shelf(n: "By delta", T: N.sorted { $0.d == $1.d ? tie($0, $1) : ($0.d > $1.d) != up }.map(\.t))]
        case .size: return [Shelf(n: "By position", T: (up ? N.sorted(by: tie).reversed() : N.sorted(by: tie)).map(\.t))]
        }
    }
}

/** Everything one card says, worked out once, so a card is only drawn again when one of its own words changed. */
struct CardD: Equatable, Identifiable {
    let t: String, nm: String, at: Int, px: String, mv: String, up: Bool, view: Int?, since: Double?, month: [Double], fair: Say.Fair, /** the next step in percent, and whether a close reached it */ step: Double?, hit: Bool, delta: String, off: Double, /** what a fall of 20% makes or costs him, with his calls and puts, without the hedge */ fall: String?, /** how big a drop the open calls make up for, and the price it ends at: the same as on its page */ calls: String?, callsTo: String, hedge: String, report: String?, foot: Say.Foot
    var id: String { t }
    init(_ n: Pos, _ d: SundialModel, _ at: Int, today: Bool) {
        let m = MineStore.shared.set[n.t] ?? d.views[n.t] ?? .none, g = Cards.gap(n, m, MineStore.shared.rg.isEmpty ? d.rg : MineStore.shared.rg), S = Book.steps(d, n.t, n.nm, px: today ? n.px : nil), h = S.flatMap(\.hit).max { $0.p < $1.p }, x = h ?? S.filter { $0.o.miss > 0 }.compactMap(\.next).min { $0.p < $1.p }, F = Facts.shared
        t = n.t; nm = n.nm; self.at = at; px = Fmt.price(n.px); mv = Fmt.fix(abs(n.mv), 1) + "%"; up = n.mv >= 0; view = m.v; since = n.up ?? n.cbG?.p; month = F.month(n, day: today ? Days.today() : d.sess); fair = Say.Fair(m, n.px); step = x.map { ($0.p / n.px - 1) * 100 }; hit = h != nil
        delta = Fmt.num(n.d); off = g?.off ?? 0; hedge = Say.hedge(n); fall = n.fall.map { Fmt.usd($0, plus: true) }
        let p = n.prot ?? 0; calls = n.sh == 0 ? nil : p != 0 ? Fmt.pct1(p, plus: false) : "None"; callsTo = n.sh != 0 && p != 0 && p < 100 ? "to \(Fmt.strike((n.px * (1 - p / 100)).rounded()))" : ""; report = Say.report(F.days(n.t) ?? n.eD); foot = Say.foot(S)
    }
    var said: String {
        "\(nm), number \(at) by size. \(View5.name(view) ?? "No view set"). \(px), \(up ? "up" : "down") \(mv) today." + (since.map { " All time \(Fmt.pct1($0))." } ?? "") + " \(fair.row). Delta \(delta)\(off > 0 ? ", too high" : off < 0 ? ", too low" : "")." + (fall.map { " If it falls 20%, \($0)." } ?? "") + (calls.map { " Calls protect: \($0)\(callsTo.isEmpty ? "" : ", \(callsTo)")." } ?? "") + " Hedge: \(hedge)." + (report.map { " Reports \(Say.low($0))." } ?? "")
            + { switch foot { case .ready(let q): " Step ready, buy \(Fmt.com(q)) shares."; case .next(let a, let b): " \(a), \(b)."; case .still(let a): " \(a)." } }()
    }
}
/** His view as one or two small arrows. */
struct ViewMarks: View { let v: Int?, w: CGFloat
    var body: some View { if let v, v != 0 { HStack(spacing: 1) { ForEach(0..<abs(v), id: \.self) { _ in Triangle(up: v > 0).fill(v > 0 ? C.green : C.red).frame(width: w, height: w * 0.84) } }.accessibilityHidden(true) } }
}
/** Which way the delta has to go, yellow, only while it is outside the range his view keeps. */
struct DeltaArrow: View { let off: Double
    var body: some View { if off != 0 { Glyph(d: off > 0 ? "M6 1.800v8.400M2.600 6.800L6 10.200l3.400-3.400" : "M6 10.200V1.800M2.600 5.200L6 1.800l3.400 3.400", box: 12).stroke(C.yellow, style: StrokeStyle(lineWidth: 1.7, lineCap: .round, lineJoin: .round)).frame(width: 11, height: 11).accessibilityLabel(off > 0 ? "above your range" : "below your range") } }
}
/** The last month, daily closes, as a small line that ends in a dot. */
private struct MonthLine: View { let L: [Double], up: Bool
    var body: some View {
        Canvas { g, z in
            guard L.count > 1, let lo = L.min(), let hi = L.max() else { return }
            let P = L.enumerated().map { CGPoint(x: CGFloat($0) / CGFloat(L.count - 1) * (z.width - 3), y: 3 + CGFloat((hi - $1) / (hi - lo == 0 ? 1 : hi - lo)) * (z.height - 6)) }; var p = Path(); p.addLines(P)
            g.stroke(p, with: .color(C.ink2), style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round)); g.fill(Ink.disc(P.last!.x, P.last!.y, 2.5), with: .color(up ? C.green : C.red))
        }.frame(width: 66, height: 26).accessibilityHidden(true)
    }
}
/** Now at the left, up to 60% above it at the right, the same for every company. The bright part goes to his fair value, the ring is the next step, a full dot when it is ready. */
private struct Track: View { let go: Double?, step: Double?, hit: Bool, ground: Color
    var body: some View {
        Canvas { g, z in
            let y = z.height / 2, X = { (v: Double) in CGFloat(min(60, max(0, v)) / 60) * (z.width - 9) + 4.5 }
            g.fill(Path(roundedRect: CGRect(x: 1, y: y - 1, width: z.width - 1, height: 2), cornerRadius: 1), with: .color(.white.opacity(0.1)))
            if let go, go > 0 { g.fill(Path(roundedRect: CGRect(x: 4, y: y - 1, width: X(go) - 4, height: 2), cornerRadius: 1), with: .color(C.ink2)); g.fill(Path(roundedRect: CGRect(x: X(go) - 1, y: y - 4.5, width: 2, height: 9), cornerRadius: 1), with: .color(C.ink)) }
            g.fill(Ink.disc(4.5, y, 3.5), with: .color(C.ink))
            if let step { let x = X(hit ? max(6, step) : step); if hit { g.fill(Ink.disc(x, y, 4.5), with: .color(C.yellow)) } else { g.fill(Ink.disc(x, y, 4.5), with: .color(ground)); g.stroke(Ink.disc(x, y, 3.75), with: .color(C.yellow), lineWidth: 1.5) } }
        }.frame(height: 10).accessibilityHidden(true)
    }
}
struct CompanyCard: View, Equatable {
    let c: CardD, on: Bool, tight: Bool
    @State private var over = false
    nonisolated static func == (a: Self, b: Self) -> Bool { a.c == b.c && a.on == b.on && a.tight == b.tight }
    var body: some View {
        let f = RoundedRectangle(cornerRadius: 18, style: .continuous), ground = on ? C.picked : over ? Color(0x202125) : C.card
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 6) { ViewMarks(v: c.view, w: 10); Text(View5.name(c.view) ?? "No view set").f(.note, C.ink2) }.oneLine().padding(.top, 18)
            HStack(alignment: .firstTextBaseline, spacing: tight ? 7 : 9) {
                HStack(spacing: 5) { Text("\(c.at).").f(.text, C.mute, .m); Text(c.nm).f(.text, nil, .s) }; Text(c.px).f(.text, C.ink2)
                HStack(spacing: 5) { Triangle(up: c.up).fill(c.up ? C.green : C.red).frame(width: 11, height: 9.5); Text(c.mv).f(.text, nil, .m) }
            }.oneLine().padding(.top, 11)
            VStack(spacing: 0) {
                if let s = c.since { row("All time") { Text(Fmt.pct1(s)).f(.note, C.pop(s), .m) } }
                HStack(spacing: 14) { Text("Fair value").f(.note, C.mute).oneLine().frame(width: 70, alignment: .leading); Track(go: c.fair.go, step: c.step, hit: c.hit, ground: ground); Text(c.fair.card).f(.note, nil, .m).oneLine().frame(width: 82, alignment: .trailing) }.frame(height: 27)
                row("Delta") { HStack(spacing: 5) { Text(c.delta).f(.note, nil, .m); DeltaArrow(off: c.off) } }
                if let v = c.fall { row("If it falls 20%") { Text(v).f(.note, nil, .m) } }
                if let v = c.calls { row("Calls protect") { HStack(spacing: 6) { Text(v).f(.note, nil, .m); if !c.callsTo.isEmpty { Text(c.callsTo).f(.note, C.mute) } } } }
                row("Hedge") { Text(c.hedge).f(.note, nil, .m) }
                if let r = c.report { row("Report") { HStack(spacing: 7) { Circle().fill(C.yellow).frame(width: 6, height: 6); Text(r).f(.note, nil, .m) } } }
            }.padding(.top, 16).padding(.bottom, 14)
            foot
        }.padding(.horizontal, 20).overlay(alignment: .topTrailing) { if !c.month.isEmpty { MonthLine(L: c.month, up: c.up).padding(.top, 15).padding(.trailing, 20) } }
            .background(ground).clipShape(f).overlay(f.strokeBorder(.white.opacity(on ? 0.16 : 0.085))).contentShape(f).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).animation(Move.go(.easeOut(duration: 0.15)), value: on)
    }
    private func row(_ l: String, @ViewBuilder _ v: () -> some View) -> some View { HStack(spacing: 14) { Text(l).f(.note, C.mute); Spacer(minLength: 0); v() }.oneRow().frame(height: 27) }
    private var foot: some View {
        let go = { if case .ready = c.foot { true } else { false } }(), dark = Color(0x161616)
        return HStack(spacing: 12) {
            switch c.foot {
            case .ready(let q): Text("Step ready").f(.note, dark, .s); Spacer(minLength: 0); Text("Buy \(Fmt.com(q)) shares").f(.note, dark, .s)
            case .next(let a, let b): Text(a).f(.note); Spacer(minLength: 0); Text(b).f(.note, C.mute)
            case .still(let a): Text(a).f(.note, C.mute); Spacer(minLength: 0)
            }
        }.oneRow().frame(height: 42).padding(.horizontal, 20).background(go ? C.yellow : .white.opacity(0.025)).overlay(alignment: .top) { if !go { Rectangle().fill(C.ring).frame(height: 1) } }.padding(.horizontal, -20)
    }
}
struct CompanyRow: View, Equatable {
    let c: CardD, on: Bool
    nonisolated static func == (a: Self, b: Self) -> Bool { a.c == b.c && a.on == b.on }
    var body: some View {
        let ready = { if case .ready = c.foot { true } else { false } }()
        HStack(spacing: 10) {
            Circle().fill(ready ? C.yellow : .clear).frame(width: 7, height: 7).frame(width: 8)
            VStack(alignment: .leading, spacing: 0) { Text(c.nm).f(.text, nil, .s); Text(c.px + (ready ? ", step reached" : "")).f(.note, C.mute) }.oneLine()
            Spacer(minLength: 4)
            VStack(alignment: .trailing, spacing: 0) { HStack(spacing: 5) { Triangle(up: c.up).fill(c.up ? C.green : C.red).frame(width: 11, height: 9.5); Text(c.mv).f(.text, nil, .m) }; Text(c.fair.row).f(.note, C.mute) }.oneLine()
        }.padding(.leading, 8).padding(.trailing, Dist.inRow).frame(height: Dist.row).over(14, on: on ? C.picked : nil)
    }
}
/** Find, Sort by, and cards or rows. */
struct ListTop: View {
    @Binding var q: String
    let tight: Bool, focus: FocusState<Today.Field?>.Binding, enter: () -> Void
    @State private var look = ListLook.shared
    @State private var app = AppState.shared
    @State private var over = false
    var body: some View {
        HStack(spacing: tight ? 8 : 10) {
            HStack(spacing: tight ? 7 : 10) {
                Glyph(d: "M6 10.500a4.500 4.500 0 1 0 0 -9 4.500 4.500 0 0 0 0 9zM9.300 9.300L12.600 12.600", box: 14).stroke(C.mute, style: StrokeStyle(lineWidth: 1.5, lineCap: .round)).frame(width: 14, height: 14)
                TextField("", text: $q, prompt: Text("Find a company").foregroundStyle(C.mute)).textFieldStyle(.plain).font(Size.text.font()).foregroundStyle(C.ink).focused(focus, equals: .find).accessibilityLabel("Find a company").onSubmit(enter)
                if !q.isEmpty { Button { q = "" } label: { LineIcon(d: Ic.cross, size: 9, w: 1.8, color: C.mute, box: 14).frame(width: 20, height: 20).contentShape(Rectangle()) }.buttonStyle(Press()).accessibilityLabel("Clear") }
            }.padding(.horizontal, tight ? 10 : 14).frame(height: 32).background(.white.opacity(0.055), in: Capsule())
            // the system's own menu, with a tick at the one in use
            Menu { Section("Sort by") { ForEach(SortBy.allCases, id: \.self) { b in Toggle(isOn: Binding { look.by == b } set: { _ in look.pick(b) }) { Text(b.name); if b != .need { Text(b.way(look.by == b && look.up)) } } } } }
                label: { Glyph(d: "M4.500 2.500v9M2.200 9.200l2.300 2.300 2.300-2.300M9.500 11.500v-9M7.200 4.800l2.300-2.300 2.300 2.300", box: 14).stroke(over || look.by != .need ? C.ink : C.mute, style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round)).frame(width: 14, height: 14).frame(width: 32, height: 32).background(.white.opacity(look.by != .need ? 0.11 : 0.05), in: Circle()).contentShape(Circle()) }
                .menuStyle(.button).buttonStyle(.plain).menuIndicator(.hidden).fixedSize().onHover { over = $0 }.help("Sort by").accessibilityLabel("Sort by: \(look.by.name)\(look.by == .need ? "" : ", \(look.by.way(look.up))")")
            HStack(spacing: 0) { one("Cards", "M2.500 2h9v4h-9zM2.500 8h9v4h-9z", false); one("Rows", "M2 3.500h10M2 7h10M2 10.500h10", true) }.padding(2).background(.white.opacity(0.05), in: Capsule())
        }
    }
    private func one(_ n: String, _ d: String, _ rows: Bool) -> some View {
        let on = look.rows == rows
        return Button { look.rows = rows } label: { Glyph(d: d, box: 14).stroke(on ? C.ink : C.mute, style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round)).frame(width: 14, height: 14).frame(width: 32, height: 28).background(on ? .white.opacity(0.11) : .clear, in: Capsule()).contentShape(Capsule()) }.buttonStyle(Press()).help(n).accessibilityLabel(n).accessibilityAddTraits(on ? .isSelected : [])
    }
}
