// Performance on the phone: what the book made since a day he picks, told as lines the way Home's story is drawn. One sentence
// with three blanks decides everything, and the tabs at the bottom fill in a fourth: the part of the book. The sums are in
// PerfModel, the drawing in PerfChart, the panels in PerfSheets and the Hedge tab in PerfHedge.
import SwiftUI

/** What he picked and what follows from it. The page's small views each read only the piece they show. */
@Observable final class Perf {
    static let shared = Perf()
    enum Panel: Equatable { case show, stock, since, date, vs }
    private(set) var v: PerfView?
    /** The headline for every switch under it, so the page can keep room for the longest one. */
    private(set) var says: [String] = []
    private(set) var b: PerfBook?
    var panel: Panel?
    var pick = PerfPick() { didSet { if pick != oldValue { work() } } }
    /** The Hedge tab: how long, and in percent or dollars. */
    var hk = "month"
    var hp = false
    @ObservationIgnored let chart = PerfChart()
    @ObservationIgnored private var paint: [String: UInt32] = [:]
    @ObservationIgnored private var who = Acct.T
    @ObservationIgnored private var many = true

    /** Both packages of one person. Until the other person's are here, the last picture stays. */
    func feed(_ a: Acct, _ d: PerfDays?, _ w: PerfNow?, many m: Bool) { guard let d, let w, d.ok, w.ok else { return }; let k = PerfBook(d, w); guard k.n > 0 else { return }; b = k; who = a; many = m; work() }
    private func work() {
        guard let b else { return }; let ps = many && who != .T ? who.name : nil, x = PerfView(b, pick, who: ps, was: paint); paint = x.paint; v = x
        says = [false, true].flatMap { one in PerfPick.RU.allCases.map { ru in var q = pick; q.one = one; q.ru = ru; return PerfView(b, q, who: ps, was: paint).say } }
        chart.show(x, key: "\(who)|\(x.of)|\(pick.since)|\(x.sel)|\(pick.ru)|\(pick.bar?.rawValue ?? "")")
    }
    static func part(_ t: PerfTab) -> [Int]? { switch t { case .shares: [0, 1]; case .calls: [2]; case .puts: [3]; default: nil } }
}
/** How far the page is scrolled. `y` is only the first few points of it, which the soft edge at the top needs. */
@Observable final class PerfRoll {
    fileprivate(set) var y: CGFloat = 0
    @ObservationIgnored fileprivate var full: CGFloat = 0
    @ObservationIgnored fileprivate var chart: CGFloat = 0
    /** While a panel is open: a longer or shorter sentence above it does not move the chart. */
    @ObservationIgnored fileprivate var moved: (() -> Void)?
    fileprivate func at(_ n: CGFloat) { full = n; let q = min(24, max(0, n)); if q != y { y = q } }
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
                    .padding(.top, 120).padding(.horizontal, 20).padding(.bottom, lift ? 238 : 128).coordinateSpace(.named("perf")).containerRelativeFrame(.horizontal)
            }
            .scrollIndicators(.hidden).scrollPosition($pos)
            .onScrollGeometryChange(for: CGFloat.self) { ($0.contentOffset.y + $0.contentInsets.top).rounded() } action: { _, y in roll.at(y) }
            Over(roll: roll)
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
        #if DEBUG
        .task(id: on) { if on { await PerfTry.run() } }
        #endif
    }
    /** A panel is open: the page goes up until the chart stands above it, and back to where he was when it goes. */
    private func up() {
        if roll.moved == nil { back = roll.full }; lift = true
        Task { withAnimation(Move.go(.timingCurve(0.22, 0.61, 0.36, 1, duration: 0.42))) { pos.scrollTo(y: max(0, roll.chart - 108)) } }; roll.moved = { pos.scrollTo(y: max(0, roll.chart - 108)) }
    }
    private func down() { roll.moved = nil; withAnimation(Move.go(.timingCurve(0.22, 0.61, 0.36, 1, duration: 0.42))) { pos.scrollTo(y: back) }; Task { try? await Task.sleep(for: .seconds(0.45)); if perf.panel == nil { lift = false } } }
    private struct Over: View { let roll: PerfRoll; var body: some View { PhoneTop(y: roll.y) } }
}

private struct PerfBookPage: View {
    let roll: PerfRoll, lost: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Performance").f(32, .b, 38, tr: -0.01).accessibilityAddTraits(.isHeader)
            PerfSentence().padding(.top, 6)
            PerfHeadline().padding(.top, 20)
            PerfSplit().padding(.top, 14)
            PerfChartBox(lost: lost).frame(height: 430).padding(.top, 18).onGeometryChange(for: CGFloat.self) { $0.frame(in: .named("perf")).minY + 18 } action: { roll.chart = $0; roll.moved?() }
            PerfWays().padding(.top, 17)
            PerfSticks().padding(.top, 10)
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
        HStack(spacing: 6) {
            if !lead.isEmpty { Text(lead).f(17, .r, 30, C.mute).accessibilityHidden(true) }
            Button { PerfPanel.open(k) } label: {
                Text(t).f(17, .m, 26).lineLimit(1).minimumScaleFactor(0.8).padding(.horizontal, 4).overlay(alignment: .bottom) { Rectangle().fill(C.ink.opacity(open ? 1 : 0.36)).frame(height: 1).offset(y: 1) }.padding(.vertical, 10)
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
        let t = Fmt.say(perf.v?.say ?? "", app.hide), g = Type.grow(dyn), s = (48 * g).rounded() / 2, n = perf.says.map { Self.lines(Fmt.say($0, app.hide), s, w) }.max() ?? 2
        PerfTyped(text: t, hush: app.hide).frame(maxWidth: .infinity, minHeight: CGFloat(max(2, n)) * (30 * g).rounded(), alignment: .topLeading).onGeometryChange(for: CGFloat.self) { $0.size.width } action: { w = $0 }
            .accessibilityElement(children: .ignore).accessibilityLabel(t).accessibilityAddTraits(.isHeader)
    }
    private static func lines(_ t: String, _ s: CGFloat, _ w: CGFloat) -> Int { let f = Type.uiFont(s, .m); return whole(((t as NSString).boundingRect(with: CGSize(width: w, height: 900), options: [.usesLineFragmentOrigin], attributes: [.font: f, .kern: -0.03 * s], context: nil).height / f.lineHeight).rounded()) }
}
/** Words are typed, as on Home. A number that only ticks is put in its place at once, and so is everything while amounts are hidden. */
private struct PerfTyped: View {
    let text: String, hush: Bool
    @State private var app = AppState.shared
    @State private var was = ""
    @State private var upTo: Int?
    var body: some View {
        Text(shown).f(24, .m, 30, tr: -0.03).fixedSize(horizontal: false, vertical: true)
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
        let hide = app.hide, col = 104 * Type.grow(dyn)
        HStack(spacing: 0) { ForEach(Array(["Both", "Realized", "Unrealized"].enumerated()), id: \.offset) { i, l in
            let k = PerfPick.RU.allCases[i], on = perf.pick.ru == k, v = perf.v?.both[i]
            Button { perf.pick.ru = k } label: {
                VStack(alignment: .leading, spacing: 1) { Text(l).f(15, .r, 20, C.mute); Text(v.map { Fmt.sign($0.rounded(), true) + (hide ? Fmt.dots : Fmt.short(abs($0))) } ?? " ").f(19, .s, 26, tr: -0.01) }.fixedSize()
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
            .overlay(alignment: .topLeading) { if v == nil, lost { Text("Performance could not load. Check your connection, then try again.").f(16, .r, 22, C.mute).fixedSize(horizontal: false, vertical: true) } }
            .accessibilityElement(children: .ignore).accessibilityLabel("The lines behind the words above").accessibilityValue(v.map { Fmt.words($0.told(perf.chart.at)) } ?? "")
            .accessibilityHint("Swipe up or down to go through the days").accessibilityAdjustableAction { d in perf.chart.step(by: d == .increment ? 1 : -1) }
    }
}

/** Each part, or all together. */
private struct PerfWays: View {
    @State private var perf = Perf.shared
    var body: some View {
        HStack(spacing: 0) { ForEach([false, true], id: \.self) { o in
            let on = perf.pick.one == o
            Button { perf.pick.one = o } label: { Text(o ? "All together" : "Each part").f(15, .s, 20, on ? C.page : C.ink2).frame(maxWidth: .infinity).frame(height: 32).background(on ? C.ink : .clear, in: Capsule()).padding(.vertical, 6) }.buttonStyle(Press(to: 0.8)).accessibilityAddTraits(on ? .isSelected : [])
        } }.padding(.horizontal, 3).background { Capsule().fill(Color(0x1F2024)).padding(.vertical, 3) }.accessibilityElement(children: .contain).accessibilityLabel("How to draw it")
    }
}
/** The little sticks under the lines: one for every week, month or year. The same one again takes them away. */
private struct PerfSticks: View {
    @State private var perf = Perf.shared
    var body: some View {
        HStack(spacing: 0) {
            Text("Bars").f(15, .r, 20, C.mute).accessibilityHidden(true)
            ForEach(PerfPick.Bar.allCases, id: \.self) { b in
                let on = perf.pick.bar == b
                Spacer(minLength: 8)
                Button { perf.pick.bar = on ? nil : b } label: {
                    HStack(spacing: 8) {
                        ZStack { Circle().fill(on ? C.ink : .clear); Circle().strokeBorder(on ? C.ink : C.dim, lineWidth: 1.5); if on { LineIcon(d: "M2 5.2l2 2 4-4.4", size: 10, w: 1.7, color: C.page, box: 10) } }.frame(width: 18, height: 18)
                        Text(b.rawValue.capitalized).f(15, .m, 20, on ? C.ink : C.mute)
                    }.frame(minWidth: 44, minHeight: 44, alignment: .leading)
                }.buttonStyle(Press()).accessibilityLabel("Bars for every \(b.rawValue)").accessibilityAddTraits(on ? .isSelected : [])
            }
        }
    }
}
private struct PerfNote: View {
    @State private var perf = Perf.shared
    @State private var app = AppState.shared
    var body: some View { Text(Fmt.say(perf.v?.note ?? "", app.hide)).f(15, .r, 20, C.mute).fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, minHeight: 18, alignment: .topLeading) }
}

#if DEBUG
/** Only for pictures in the simulator: -pick of=k:NVDA,since=2026-11,vs=QQQ+SPY,ru=r,one=1,bar=week  -panel show  -point 0.6  -hk year  -hp 1 */
enum PerfTry {
    private static var done = false
    static func run() async {
        guard !done else { return }; done = true; let A = ProcessInfo.processInfo.arguments, p = Perf.shared
        func arg(_ k: String) -> String? { guard let i = A.firstIndex(of: k), i + 1 < A.count else { return nil }; return A[i + 1] }
        if let q = arg("-pick") { var n = p.pick; for kv in q.split(separator: ",") { let s = kv.split(separator: "=", maxSplits: 1).map(String.init); guard s.count == 2 else { continue }; switch s[0] { case "of": n.of = s[1]; case "since": n.since = s[1]; case "vs": n.vs = s[1].split(separator: "+").map(String.init); case "ru": n.ru = .init(rawValue: s[1]) ?? .b; case "one": n.one = s[1] == "1"; case "bar": n.bar = .init(rawValue: s[1]); default: break } }; p.pick = n }
        if let k = arg("-hk") { p.hk = k }; if arg("-hp") == "1" { p.hp = true }
        if let k = arg("-panel") { try? await Task.sleep(for: .seconds(1.2)); PerfPanel.open(["show": .show, "stock": .stock, "since": .since, "date": .date, "vs": .vs][k] ?? .show) }
        if arg("-hsheet") == "1" { try? await Task.sleep(for: .seconds(1)); PerfHedgePage.filter() }
        if let x = arg("-point").flatMap(Double.init) { try? await Task.sleep(for: .seconds(6)); p.chart.point(CGPoint(x: 274 * x, y: Double(arg("-pointy") ?? "") ?? 120)) }
    }
}
#endif
