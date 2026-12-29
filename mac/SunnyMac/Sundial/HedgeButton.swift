// The one hedge button beside Sundial's tabs (Nik, 29 December 2026). Asleep it says how the hedge stands and a press opens it. When a check runs it
// opens, says each step, ends on the answer and closes again; a press on it then opens Forecast. It only shows, it never places anything.
import SwiftUI

/** The last hedge check, as Forecast's page has it. */
nonisolated struct HedgeCheck: PageModel, Equatable {
    struct Fund: Sendable, Equatable { let t: String }
    let id: String, day: String, at: Date?, w: String, names: String, funds: [String], match: String, sizes: [String], a: Int, t: String
    init(_ j: J) { let c = j["check"]; id = c["id"].s; day = c["day"].s; at = c["at"].str.flatMap(Days.date); w = c["w"].s; names = c["names"].s; funds = c["funds"].a.map { $0["t"].s }; match = c["match"].s; sizes = c["sizes"].a.map { $0["l"].s }; a = c["a"].n.map { Int($0) } ?? 1; t = c["t"].s }
    /** The steps: 0 asleep, 1 why it woke, 2 to 5 what it reads, then each fund, the match, each size, the answer, and after that asleep again. */
    var match1: Int { 6 + funds.count }
    var answer: Int { match1 + 1 + sizes.count }
    var rest: Int { answer + 1 }
    func long(_ k: Int) -> Double { k == 0 ? 1.6 : k == 1 ? 3.2 : k == 2 ? 1.6 : k < 5 ? 1.7 : k == 5 ? 1.9 : k < match1 ? 1.3 : k == match1 ? 1.9 : k < answer ? 1.2 : a == 1 ? 3.2 : 14 }
    func say(_ k: Int, on: Bool) -> String {
        switch k {
        case 1: return Self.cap(w)
        case 2: return "Running the hedge"
        case 3: return "Reading your total book"
        case 4: return "Reading your delta"
        case 5: return "Reading your bets"
        case 6..<max(7, match1): return k - 6 < 3 ? "Running \(funds[k - 6])" : "Running 11 sector funds"
        case match1: return "\(match) is a good match"
        case (match1 + 1)..<max(match1 + 2, answer): let l = sizes[k - match1 - 1]; return "Running \(l)\(l.contains("delta") ? " of QQQ" : "")"
        default: return a != 1 ? "Found a change: \(Say.low(t))" : on ? "Hedge on, nothing to change" : "Nothing to change"
        }
    }
    static func cap(_ s: String) -> String { s.prefix(1).uppercased() + s.dropFirst() }
}
/** The clock of the check. The button and Forecast's own card follow the same one, so they always show the same step. It plays once for each new reason. */
@Observable final class HedgeClock {
    static let shared = HedgeClock()
    private(set) var c: HedgeCheck?
    private(set) var k = -1
    @ObservationIgnored private var run: Task<Void, Never>?
    @ObservationIgnored private var looking = false
    @ObservationIgnored private var hedged = false
    var live: Bool { c.map { k > 0 && k < $0.rest } ?? false }
    /** A check that is known, and is somebody looking at Sundial? */
    func give(_ n: HedgeCheck?, hedged: Bool, looking: Bool) {
        self.looking = looking; self.hedged = hedged
        guard let n, !n.id.isEmpty else { c = nil; k = -1; stop(); return }
        if c?.id != n.id { let (key, new) = parts(n), old = Set(seen[key] ?? []); k = hedged && !Move.less && new.contains { !old.contains($0) } ? 0 : n.rest }
        if c != n { c = n }; send(); looking ? go() : stop()
    }
    private func stop() { run?.cancel(); run = nil }
    private func go() {
        guard run == nil, let c, k >= 0, k < c.rest else { return }
        run = Task { while let n = self.c, k < n.rest, looking { try? await Task.sleep(for: .seconds(n.long(k))); if Task.isCancelled { return }; guard self.c == n else { break }; k += 1; if k == n.answer { mark(n) }; send() }; run = nil }
    }
    private func send() { if let c { Webs.shared.check(c.id, k) } }
    // what was shown already: the day and the account, then every reason
    private var seen: [String: [String]] { get { UserDefaults.standard.dictionary(forKey: "sundial.check") as? [String: [String]] ?? [:] } set { UserDefaults.standard.set(newValue, forKey: "sundial.check") } }
    private func parts(_ n: HedgeCheck) -> (String, [String]) { let p = n.id.split(separator: "|", omittingEmptySubsequences: false).map(String.init); return (p.prefix(2).joined(separator: "|"), Array(p.dropFirst(2))) }
    private func mark(_ n: HedgeCheck) { let (key, new) = parts(n); var s = seen; s[key] = Array(Set((s[key] ?? []) + new)).sorted(); while s.count > 8, let first = s.keys.min() { s[first] = nil }; seen = s }
    func drop() { stop(); c = nil; k = -1; UserDefaults.standard.removeObject(forKey: "sundial.check") }
}
struct HedgeButton: View {
    @State private var app = AppState.shared
    @State private var clock = HedgeClock.shared
    @State private var over = false
    @State private var flow = false
    @Environment(\.showing) private var showing
    @Environment(\.scenePhase) private var phase
    var body: some View {
        let h = Book.model(app.acct)?.hz, c = Pages.shared.slot(app.acct, "forecast", HedgeCheck.self).m, live = clock.live && clock.c?.id == c?.id, run = live && clock.k < (c?.answer ?? 0), chg = c.map { $0.a != 1 } ?? false
        GeometryReader { g in
            if let h {
                let W = live ? min(500, g.size.width) : 9 + 16 + 10 + ceil(Size.note.width(h.name, .m)) + 14, tail = live && !run && chg ? "See it \u{203A}" : ""
                Button { if live { app.go(.sundial, .forecast) } else { app.sheet = .hedge } } label: {
                    ZStack(alignment: .leading) { if live, let c { words(c, h, W - 49 - (tail.isEmpty ? 0 : Size.note.width(tail, .m) + 10)).id(clock.k).transition(Write.one) } else { Text(h.name).f(.note, nil, .m).oneLine().transition(.identity) } }.padding(.leading, 35).geometryGroup().frame(width: W, height: 32, alignment: .leading).geometryGroup()   // the words ride along with the edge as it opens
                        .overlay(alignment: .trailing) { if !tail.isEmpty { Text(tail).f(.note, C.yellow, .m).oneLine().padding(.trailing, 14).transition(.opacity) } }
                        .background { if live { glow.opacity(clock.k == 1 ? 0.5 : run ? 0.32 : 0).animation(.easeInOut(duration: 1.1), value: clock.k) } }
                        .mask(Capsule()).background(C.card, in: Capsule()).overlay(Capsule(style: .circular).strokeBorder(.white.opacity(over ? 0.2 : 0.085)))
                        .overlay(alignment: .leading) { Dial(run: run, still: live && !run, color: live && !run && chg || !live && (h.z != "on" || chg) ? C.yellow : live ? C.ink : C.green).frame(width: 16, height: 16).padding(.leading, 9) }.contentShape(Capsule())
                }.buttonStyle(Press()).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).frame(maxWidth: .infinity, alignment: .trailing)
                    .accessibilityLabel(live ? "Hedge check: \(c?.say(clock.k, on: h.z == "on") ?? ""). Opens Forecast" : "\(h.name).\(last(c)) Open the hedge").help(live ? "" : last(c).trimmingCharacters(in: .whitespaces))
            }
        }.frame(height: 32).animation(Move.go(.timingCurve(0.3, 0.9, 0.25, 1, duration: 0.75)), value: live)
            .keeps(app.acct, "forecast", on: showing)
            .onChange(of: "\(c?.id ?? "")|\(c?.a ?? 1)|\(h != nil)|\(showing)|\(phase == .active)", initial: true) { clock.give(c, hedged: h != nil, looking: showing) }
    }
    /** The step, and at the first one which companies woke it. In a small window only what fits is said, never half a word. */
    private func words(_ c: HedgeCheck, _ h: Hedge, _ room: CGFloat) -> some View {
        let s = c.say(clock.k, on: h.z == "on"), w = Size.note.width(s, .m), n = clock.k == 1 && !c.names.isEmpty && w + 10 + Size.note.width(c.names, .m) <= room ? c.names : ""
        return HStack(spacing: 10) { Text(w <= room ? s : clock.k == 1 ? "Your positions changed" : clock.k == c.answer && c.a != 1 ? "Found a change" : "Hedge check").f(.note, nil, .m); if !n.isEmpty { Text(n).f(.note, C.ink.opacity(0.78), .m) } }.oneLine()
    }
    private func last(_ c: HedgeCheck?) -> String { guard let c, !c.id.isEmpty else { return "" }; return " Last checked \(c.at.map { Days.clock($0) } ?? Days.md(c.day)), \(c.a == 1 ? "nothing to change" : "found a change")." }
    private var glow: some View {
        GeometryReader { g in
            LinearGradient(stops: [.init(color: Color(0x0B3BD9), location: 0), .init(color: Color(0x3D5BFF), location: 0.26), .init(color: Color(0x6A35D9), location: 0.52), .init(color: Color(0xB4276E), location: 0.76), .init(color: Color(0xC92A3A), location: 1)], startPoint: .leading, endPoint: .trailing)
                .frame(width: g.size.width * 1.5).offset(x: flow ? -g.size.width * 0.5 : 0).onAppear { guard !Move.less else { return }; withAnimation(.easeInOut(duration: 3.5).repeatForever(autoreverses: true)) { flow = true } }.onDisappear { flow = false }
        }.mask(LinearGradient(stops: [.init(color: .black, location: 0.15), .init(color: .black.opacity(0.25), location: 1)], startPoint: .leading, endPoint: .trailing)).allowsHitTesting(false)
    }
    /** Words come in from the left, letter by letter. What was there is simply gone. */
    enum Write { static var one: AnyTransition { Move.less ? .identity : .asymmetric(insertion: .modifier(active: Cut(p: 0), identity: Cut(p: 1)).animation(.linear(duration: 0.5)), removal: .identity) }
        struct Cut: ViewModifier { let p: Double; func body(content: Content) -> some View { content.mask(alignment: .leading) { GeometryReader { Rectangle().frame(width: $0.size.width * p + 1, height: $0.size.height) } } } }
    }
    /** Two arcs that turn against each other while it works, one that ticks on once a second while it waits. The system turns them, so the app itself does nothing. */
    struct Dial: NSViewRepresentable {
        let run: Bool, still: Bool, color: Color
        func makeNSView(context: Context) -> V { V() }
        func updateNSView(_ v: V, context: Context) { v.set(run, still, NSColor(color)) }
        final class V: NSView {
            private let a = CAShapeLayer(), b = CAShapeLayer(), d = CAShapeLayer(); private var was = ""
            override var isFlipped: Bool { true }
            override init(frame f: NSRect) {
                super.init(frame: f); wantsLayer = true; let r = CGRect(x: 0, y: 0, width: 16, height: 16), k = 0.8
                for (l, q) in [(a, 8.5 * k), (b, 5.2 * k), (d, 2 * k)] { l.frame = r; l.path = CGPath(ellipseIn: CGRect(x: 8 - q, y: 8 - q, width: q * 2, height: q * 2), transform: nil); l.lineWidth = 1.5 * k; l.lineCap = .round; l.fillColor = nil; layer?.addSublayer(l) }
            }
            required init?(coder: NSCoder) { fatalError() }
            override func viewDidMoveToWindow() { super.viewDidMoveToWindow(); let w = was; was = ""; if window != nil, !w.isEmpty { turn(w.hasPrefix("r"), w.hasPrefix("s")); was = w } }
            override func isAccessibilityElement() -> Bool { false }
            func set(_ run: Bool, _ still: Bool, _ c: NSColor) {
                CATransaction.begin(); CATransaction.setDisableActions(true); a.strokeColor = c.cgColor; b.strokeColor = c.cgColor; d.fillColor = c.cgColor; CATransaction.commit()
                let w = run ? "run" : still ? "still" : "wait"; if w != was { was = w; turn(run, still) }
            }
            private func turn(_ run: Bool, _ still: Bool) {
                a.removeAllAnimations(); b.removeAllAnimations(); d.removeAllAnimations(); let k = 0.8
                a.lineDashPattern = still ? nil : (run ? [18, 35.4] : [9, 44.4]).map { NSNumber(value: $0 * k) }; b.lineDashPattern = [9, 23.7].map { NSNumber(value: $0 * k) }; b.opacity = run ? 1 : 0; a.opacity = run || still ? 1 : 0.85
                guard !Move.less, !still else { return }
                if run {
                    for (l, t, s) in [(a, 1.8, 1.0), (b, 1.2, -1.0)] { let q = CABasicAnimation(keyPath: "transform.rotation.z"); q.fromValue = 0; q.toValue = s * 2 * Double.pi; q.duration = t; q.repeatCount = .infinity; l.add(q, forKey: "t") }
                } else {
                    let q = CAKeyframeAnimation(keyPath: "transform.rotation.z"); q.values = (0..<12).map { Double($0) * .pi / 6 }; q.keyTimes = (0...12).map { NSNumber(value: Double($0) / 12) }; q.calculationMode = .discrete; q.duration = 12; q.repeatCount = .infinity; a.add(q, forKey: "t")
                    let z = CABasicAnimation(keyPath: "transform.scale"); z.fromValue = 0.8; z.toValue = 1.25; z.duration = 2; z.autoreverses = true; z.repeatCount = .infinity; z.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut); d.add(z, forKey: "b")
                }
            }
        }
    }
}
