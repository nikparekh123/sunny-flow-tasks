// Performance on the phone: what the book made since a day he picks, one line, and under it where it came from. One sentence with
// three blanks decides everything, and the tabs at the bottom fill in a fourth: the part of the book. The rows always add up to the
// last one, and a tap on one draws it beside the total. The sums are in PerfModel, the drawing in PerfChart, the panels in
// PerfSheets and the Hedge tab in PerfHedge.
import SwiftUI

/** What he picked and what follows from it. The page's small views each read only the piece they show. */
@Observable final class Perf {
    static let shared = Perf()
    enum Panel: Equatable { case show, stock, since, date, vs }
    private(set) var v: PerfView?
    /** The headline for every switch under it, so the page can keep room for the longest one. */
    private(set) var says: [String] = []
    private(set) var b: PerfBook?
    /** Where it came from. The rows keep their places while he looks: only another question puts them in a new order. */
    private(set) var rows: [PerfPart] = []
    /** The row that stands beside the total. */
    private(set) var kept: String?
    var panel: Panel?
    var pick = PerfPick() { didSet { if pick != oldValue { work() } } }
    /** The Hedge tab: how long, and in percent or dollars. */
    var hk = "month"
    var hp = false
    @ObservationIgnored let chart = PerfChart()
    @ObservationIgnored private var paint: [String: UInt32] = [:]
    @ObservationIgnored private var order: (ask: String, ids: [String]) = ("", [])
    /** The one he has picked, when the list has it. */
    var lit: PerfPart? { rows.count > 1 ? rows.first { $0.id == kept } : nil }
    func keep(_ id: String) { kept = lit?.id == id ? nil : id; draw() }
    @ObservationIgnored private var who = Acct.T
    @ObservationIgnored private var many = true

    /** Both packages of one person. Until the other person's are here, the last picture stays. */
    func feed(_ a: Acct, _ d: PerfDays?, _ w: PerfNow?, many m: Bool) { guard let d, let w, d.ok, w.ok else { return }; let k = PerfBook(d, w); guard k.n > 0 else { return }; b = k; who = a; many = m; work() }
    private func work() {
        guard let b else { return }; let ps = many && who != .T ? who.name : nil, x = PerfView(b, pick, who: ps, many: many, was: paint); paint = x.paint; v = x
        let ask = "\(who)|\(x.of)|\(pick.since)|\(x.sel)|\(pick.ru)", ids = x.parts.map(\.id); if order.ask != ask || Set(order.ids) != Set(ids) { order = (ask, ids) }; rows = x.rows(order.ids)
        says = PerfPick.RU.allCases.map { ru in var q = pick; q.ru = ru; return PerfView(b, q, who: ps, many: many, was: paint).say }; draw()
    }
    private func draw() {
        guard let v else { return }; let one = lit.map { [PerfLine(id: "r:\($0.id)", n: $0.n, v: $0.v, c: $0.c)] } ?? []
        chart.show(v, one + v.L, key: "\(order.ask)|\(pick.bar?.rawValue ?? "")")
    }
    static func part(_ t: PerfTab) -> [Int]? { switch t { case .shares: [0, 1]; case .calls: [2]; case .puts: [3]; default: nil } }
}
/** How far the page is scrolled. The bar at the top only asks whether it is, for its thin line. */
@Observable final class PerfRoll {
    fileprivate(set) var line = false
    @ObservationIgnored fileprivate var full: CGFloat = 0
    @ObservationIgnored fileprivate var chart: CGFloat = 0
    /** While a panel is open: a longer or shorter sentence above it does not move the chart. */
    @ObservationIgnored fileprivate var moved: (() -> Void)?
    /** He picked a row: the chart comes into view. */
    @ObservationIgnored fileprivate var show: (() -> Void)?
    fileprivate func at(_ n: CGFloat) { full = n; if (n > 2) != line { line.toggle() } }
}

struct PerfScreen: View, Equatable {
    let on: Bool
    nonisolated static func == (a: Self, b: Self) -> Bool { a.on == b.on }
    @State private var app = AppState.shared
    @State private var perf = Perf.shared
    @State private var roll = PerfRoll()
    @State private var pos = ScrollPosition(y: Debug.y)
    @State private var lift = false
    @State private var back: CGFloat = 0
    var body: some View {
        let a = app.acct, days = Pages.shared.slot(a, "perfdays", PerfDays.self), now = Pages.shared.slot(a, "perf", PerfNow.self), hedge = app.perf == .hedge
        ZStack(alignment: .top) {
            ScrollView {
                // both stay alive; the one that is not on screen takes no room
                ZStack(alignment: .top) {
                    PerfBookPage(roll: roll, lost: now.missing && now.m == nil || days.missing && days.m == nil).swap(!hedge, up: on && !hedge).frame(height: hedge ? 0 : nil, alignment: .top)
                    PerfHedgePage(a: a, on: on && hedge).swap(hedge, up: on && hedge).frame(height: hedge ? nil : 0, alignment: .top)
                }
                    .padding(.top, TopBack.START).padding(.horizontal, 20).padding(.bottom, lift ? 238 : 128).coordinateSpace(.named("perf")).containerRelativeFrame(.horizontal)
            }
            .scrollIndicators(.hidden).scrollPosition($pos)
            .onScrollGeometryChange(for: CGFloat.self) { ($0.contentOffset.y + $0.contentInsets.top).rounded() } action: { _, y in roll.at(y) }
            Over(roll: roll, on: on)
        }
        .ignoresSafeArea()
        .task { Pages.shared.warm(a, "perfdays", PerfDays.self); Pages.shared.warm(a, "perf", PerfNow.self) }   // ready before he opens it
        .keeps(a, "perfdays", PerfDays.self, on: on).keeps(a, "perf", PerfNow.self, on: on)
        .onChange(of: "\(a.rawValue)\(app.accts.count)\(days.at?.timeIntervalSince1970 ?? 0)\(now.at?.timeIntervalSince1970 ?? 0)", initial: true) { perf.feed(a, days.m, now.m, many: app.accts.contains(.T)) }
        .onChange(of: now.m != nil) { _, y in if y { for o in app.accts where o != a { Pages.shared.warm(o, "perfdays", PerfDays.self); Pages.shared.warm(o, "perf", PerfNow.self) }; Pages.shared.warm(a, "performance", PerfHedge.self) } }
        .onChange(of: app.hide, initial: true) { perf.chart.hides(app.hide) }
        .onChange(of: on && !hedge, initial: true) { _, y in perf.chart.shown(y) }
        .onChange(of: app.perf, initial: true) { was, t in if t != .hedge { perf.pick.st = Perf.part(t) }; if was != t { pos.scrollTo(edge: .top) } }
        .onChange(of: perf.panel != nil) { _, open in open ? up() : down() }
        .onAppear { roll.show = { let y = max(0, roll.chart - TopBack.HIGH); if roll.full > y { withAnimation(Move.go(.timingCurve(0.22, 0.61, 0.36, 1, duration: 0.42))) { pos.scrollTo(y: y) } } } }
        #if DEBUG
        .task(id: on) { if on { await PerfTry.run() } }.task { await Gallery.run() }
        #endif
    }
    /** A panel is open: the page goes up until the chart stands above it, and back to where he was when it goes. */
    private func up() {
        if roll.moved == nil { back = roll.full }; lift = true
        Task { withAnimation(Move.go(.timingCurve(0.22, 0.61, 0.36, 1, duration: 0.42))) { pos.scrollTo(y: max(0, roll.chart - TopBack.HIGH)) } }; roll.moved = { pos.scrollTo(y: max(0, roll.chart - TopBack.HIGH)) }
    }
    private func down() { roll.moved = nil; withAnimation(Move.go(.timingCurve(0.22, 0.61, 0.36, 1, duration: 0.42))) { pos.scrollTo(y: back) }; Task { try? await Task.sleep(for: .seconds(0.45)); if perf.panel == nil { lift = false } } }
    private struct Over: View { let roll: PerfRoll, on: Bool; var body: some View { PhoneTop(line: roll.line, on: on) } }
}

private struct PerfBookPage: View {
    let roll: PerfRoll, lost: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Performance").f(.title).accessibilityAddTraits(.isHeader)
            PerfSentence().padding(.top, 6)
            PerfHeadline().padding(.top, 16)
            PerfSplit().padding(.top, 14)
            PerfChartBox(lost: lost).frame(height: 340).padding(.top, 18).onGeometryChange(for: CGFloat.self) { $0.frame(in: .named("perf")).minY + 18 } action: { roll.chart = $0; roll.moved?() }
            PerfFrom(roll: roll).padding(.top, 28)
            PerfSticks().padding(.top, 14)
            PerfNote().padding(.top, 11)
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
}

/** The whole book since the start against nothing. A word with a line under it opens its panel. */
private struct PerfSentence: View {
    @State private var perf = Perf.shared
    @Environment(\.dynamicTypeSize) private var dyn
    var body: some View {
        let w = perf.v?.words ?? PerfView.Words(), p = perf.panel
        Flow(gap: 7, line: 4) { bit("", w.of, .show, p == .show || p == .stock); bit("since", w.since, .since, p == .since || p == .date); bit("against", w.vs, .vs, p == .vs) }
    }
    private func bit(_ lead: String, _ t: String, _ k: Perf.Panel, _ open: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            if !lead.isEmpty { Text(lead).f(.text, C.mute).accessibilityHidden(true) }
            Button { PerfPanel.open(k) } label: {
                Text(t).f(.name).multilineTextAlignment(.leading).wraps().padding(.horizontal, 4).overlay(alignment: .bottom) { Rectangle().fill(C.ink.opacity(open ? 1 : 0.36)).frame(height: 1).offset(y: 3) }.padding(.vertical, 10)
            }.buttonStyle(Press()).padding(.vertical, -10).accessibilityLabel(lead.isEmpty ? "Show \(t)" : "\(lead) \(t)").accessibilityHint("Opens the choices")
        }.frame(minHeight: (30 * Type.grow(dyn)).rounded())
    }
}

/** The headline. It keeps the room of the longest sentence the switches under it can bring, so a switch never moves the page. */
private struct PerfHeadline: View {
    @State private var perf = Perf.shared
    @State private var app = AppState.shared
    @State private var w: CGFloat = 362
    @Environment(\.dynamicTypeSize) private var dyn
    var body: some View {
        let t = Fmt.say(perf.v?.say ?? "", app.hide), g = Type.grow(dyn), s = (Size.say.s * g * 2).rounded() / 2, n = perf.says.map { Self.lines(Fmt.say($0, app.hide), s, w) }.max() ?? 2
        PerfTyped(text: t, hush: app.hide).frame(maxWidth: .infinity, minHeight: CGFloat(max(2, n)) * (Size.say.made.lh * g).rounded(), alignment: .topLeading).onGeometryChange(for: CGFloat.self) { $0.size.width } action: { w = $0 }
            .accessibilityElement(children: .ignore).accessibilityLabel(t).accessibilityAddTraits(.isHeader)
    }
    private static func lines(_ t: String, _ s: CGFloat, _ w: CGFloat) -> Int { let f = Type.uiFont(s, .m); return whole(((t as NSString).boundingRect(with: CGSize(width: w, height: 900), options: [.usesLineFragmentOrigin], attributes: [.font: f, .kern: Size.say.made.tr * s], context: nil).height / f.lineHeight).rounded()) }
}
/** Words are typed, as on Home. A number that only ticks is put in its place at once, and so is everything while amounts are hidden. */
private struct PerfTyped: View {
    let text: String, hush: Bool
    @State private var app = AppState.shared
    @State private var was = ""
    @State private var upTo: Int?
    var body: some View {
        Text(shown).f(.say).wraps()
            .task(id: "\(on)\(hush)\(text)") {
                guard on, !text.isEmpty else { return }; let tick = Self.shape(was) == Self.shape(text), same = was == text && upTo == nil; was = text
                if same || hush || tick || Move.less { upTo = nil; return }
                var i = 0; upTo = 0; while i < text.count { try? await Task.sleep(for: .milliseconds(34)); if Task.isCancelled { return }; i += 2; upTo = i }; upTo = nil
            }
    }
    /** The rest of the sentence is there already, only without color, so no word jumps to the next line while it is typed. */
    private var on: Bool { app.atBook }
    private var shown: AttributedString {
        var a = AttributedString(text.glued); let n = !on && was.isEmpty || was != text && !hush && !Move.less && Self.shape(was) != Self.shape(text) ? 0 : upTo ?? text.count
        if n < text.count { a[a.index(a.startIndex, offsetByCharacters: min(n, a.characters.count))...].foregroundColor = .clear }; return a
    }
    private static func shape(_ t: String) -> String { t.replacing(/[\d.,]+[KM]?/, with: "0") }
}

extension String {
    /** A sign never stands alone at the end of a line. */
    var glued: String { replacingOccurrences(of: "\(Fmt.minus)$", with: "\(Fmt.minus)\u{2060}$").replacingOccurrences(of: "+$", with: "+\u{2060}$") }
}

/** Both, realized, unrealized: they always add up. */
private struct PerfSplit: View {
    @State private var perf = Perf.shared
    @State private var app = AppState.shared
    @Environment(\.dynamicTypeSize) private var dyn
    var body: some View {
        let hide = app.hide, col = 92 * Type.grow(dyn)
        HStack(spacing: 0) { ForEach(Array(["Both", "Realized", "Unrealized"].enumerated()), id: \.offset) { i, l in
            let k = PerfPick.RU.allCases[i], on = perf.pick.ru == k, v = perf.v?.both[i]
            Button { perf.pick.ru = k } label: {
                VStack(alignment: .leading, spacing: 1) { Text(l).f(.text, C.mute); Text(v.map { Fmt.sign($0.rounded(), true) + (hide ? Fmt.dots : Fmt.short(abs($0))) } ?? " ").f(.name) }.oneLine()
                    .padding(.bottom, 6).overlay(alignment: .bottom) { Capsule().fill(on ? C.ink : .clear).frame(height: 2) }.opacity(on ? 1 : 0.55)
            }.buttonStyle(Press(to: 0.8)).frame(minWidth: i < 2 ? col : 0, alignment: .leading).accessibilityAddTraits(on ? .isSelected : [])
        } }
    }
}

private struct PerfChartBox: View {
    let lost: Bool
    @State private var perf = Perf.shared
    var body: some View {
        let v = perf.v
        PerfPicture(chart: perf.chart)
            .overlay(alignment: .topLeading) { if v == nil, lost { Text("Performance could not load. Check your connection, then try again.").f(.text, C.mute).wraps() } }
            .accessibilityElement(children: .ignore).accessibilityLabel("The line behind the words above").accessibilityValue(v.map { Fmt.words($0.told(perf.chart.at)) } ?? "")
            .accessibilityHint("Swipe up or down to go through the days").accessibilityAdjustableAction { d in perf.chart.step(by: d == .increment ? 1 : -1) }
    }
}

/** Where it came from: the parts, the biggest first, up or down. The last row is the total, and the rows add up to it on every day. */
private struct PerfFrom: View {
    let roll: PerfRoll
    @State private var perf = Perf.shared
    @State private var app = AppState.shared
    var body: some View {
        if let v = perf.v, perf.rows.count > 1, let all = v.L.last(where: \.main) {
            let d = perf.chart.day.map { min($0, v.days) }, i = d ?? v.days, hide = app.hide, lit = perf.lit?.id, R = perf.rows, lo = min(0, R.map { $0.v.min() ?? 0 }.min() ?? 0), hi = max(0, R.map { $0.v.max() ?? 0 }.max() ?? 0)
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline, spacing: 12) { Text("Where it came from").f(.say, nil, .s).wraps().accessibilityAddTraits(.isHeader); Spacer(minLength: 0); Text(d.map { v.D[$0] } ?? " ").f(.text, C.mute).oneLine() }.padding(.bottom, 8)
                ForEach(Array(R.enumerated()), id: \.element.id) { k, q in
                    let on = lit == q.id, x = q.v[i], t = cash(x, hide)
                    if k > 0 { Hair() }
                    Button { perf.keep(q.id); if perf.lit != nil { roll.show?() } } label: {
                        HStack(spacing: 14) {
                            HStack(spacing: 0) { Circle().fill(Color(q.c)).frame(width: on ? 8 : 0, height: 8).padding(.trailing, on ? 10 : 0); Text(q.n).f(.name).wraps().multilineTextAlignment(.leading) }.padding(.trailing, on ? 0 : 18).frame(maxWidth: .infinity, alignment: .leading)
                            PerfSmall(v: q.v, lo: lo, hi: hi).stroke(on ? Color(q.c) : C.mute, style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round)).frame(width: 72, height: 28)
                            Text(t).f(.name, abs(x) < 0.5 ? C.ink : x < 0 ? C.red : C.green).oneLine().frame(minWidth: 84, alignment: .trailing)
                        }.padding(.vertical, 8).frame(minHeight: 60).animation(Move.go(.easeOut(duration: 0.2)), value: on)
                    }.buttonStyle(RowPress(radius: 0)).accessibilityElement(children: .ignore).accessibilityLabel("\(q.n), \(Fmt.words(t))").accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton).accessibilityHint(on ? "Takes its line away" : "Draws its line beside the total")
                }
                Hair(color: .white.opacity(0.2))
                HStack(spacing: 14) { Text(v.sum).wraps(); Spacer(minLength: 0); Text(cash(all.v[i], hide)).oneLine() }.f(.name, nil, .s).frame(minHeight: 60).accessibilityElement(children: .combine)
            }
        }
    }
    private func cash(_ v: Double, _ hide: Bool) -> String { Fmt.sign(v.rounded(), true) + (hide ? Fmt.dots : Fmt.short(abs(v))) }
}
/** The small gray line of a row. All of them share one scale, so a small part looks small. */
private struct PerfSmall: Shape {
    let v: [Double], lo: Double, hi: Double
    nonisolated func path(in r: CGRect) -> Path {
        var p = Path(); let n = min(v.count - 1, 30), sp = hi - lo == 0 ? 1 : hi - lo; guard n > 0 else { return p }
        for k in 0...n { let j = Int((Double(k) / Double(n) * Double(v.count - 1)).rounded()), q = CGPoint(x: r.minX + r.width * Double(k) / Double(n), y: r.minY + 26 - (v[j] - lo) / sp * 24); if k == 0 { p.move(to: q) } else { p.addLine(to: q) } }
        return p
    }
}

/** The little sticks under the lines: one for every week, month or year. The same one again takes them away. */
private struct PerfSticks: View {
    @State private var perf = Perf.shared
    var body: some View {
        HStack(spacing: 0) {
            Text("Bars").f(.text, C.mute).oneLine().accessibilityHidden(true)
            ForEach(PerfPick.Bar.allCases, id: \.self) { b in
                let on = perf.pick.bar == b
                Spacer(minLength: 8)
                Button { perf.pick.bar = on ? nil : b } label: {
                    HStack(spacing: 8) {
                        ZStack { Circle().fill(on ? C.ink : .clear); Circle().strokeBorder(on ? C.ink : C.dim, lineWidth: 1.5); if on { LineIcon(d: "M2 5.2l2 2 4-4.4", size: 10, w: 1.7, color: C.page, box: 10) } }.frame(width: 18, height: 18)
                        Text(b.rawValue.capitalized).f(.text, on ? C.ink : C.mute, .m).oneLine()
                    }.frame(minWidth: 44, minHeight: 44, alignment: .leading)
                }.buttonStyle(Press()).accessibilityLabel("Bars for every \(b.rawValue)").accessibilityAddTraits(on ? .isSelected : [])
            }
        }
    }
}
private struct PerfNote: View {
    @State private var perf = Perf.shared
    @State private var app = AppState.shared
    var body: some View { Text(Fmt.say(perf.v?.note ?? "", app.hide)).f(.text, C.mute).wraps().frame(maxWidth: .infinity, minHeight: 18, alignment: .topLeading) }
}

#if DEBUG
/** Only for pictures in the simulator: -pick of=k:NVDA,since=2026-11,vs=QQQ+SPY,ru=r,bar=week  -keep p0  -panel show  -point 0.6  -hk year  -hp 1 */
enum PerfTry {
    private static var done = false
    static func run() async {
        guard !done else { return }; done = true; let A = ProcessInfo.processInfo.arguments, p = Perf.shared
        func arg(_ k: String) -> String? { guard let i = A.firstIndex(of: k), i + 1 < A.count else { return nil }; return A[i + 1] }
        if let q = arg("-pick") { var n = p.pick; for kv in q.split(separator: ",") { let s = kv.split(separator: "=", maxSplits: 1).map(String.init); guard s.count == 2 else { continue }; switch s[0] { case "of": n.of = s[1]; case "since": n.since = s[1]; case "vs": n.vs = s[1].split(separator: "+").map(String.init); case "ru": n.ru = .init(rawValue: s[1]) ?? .b; case "bar": n.bar = .init(rawValue: s[1]); default: break } }; p.pick = n }
        if let k = arg("-hk") { p.hk = k }; if arg("-hp") == "1" { p.hp = true }
        if let k = arg("-panel") { try? await Task.sleep(for: .seconds(1.2)); PerfPanel.open(["show": .show, "stock": .stock, "since": .since, "date": .date, "vs": .vs][k] ?? .show) }
        if arg("-hsheet") == "1" { try? await Task.sleep(for: .seconds(1)); PerfHedgePage.filter() }
        if let k = arg("-keep") { try? await Task.sleep(for: .seconds(4)); p.keep(k) }
        if let x = arg("-point").flatMap(Double.init) { try? await Task.sleep(for: .seconds(6)); p.chart.point(CGPoint(x: 274 * x, y: Double(arg("-pointy") ?? "") ?? 120)) }
    }
}
#endif
