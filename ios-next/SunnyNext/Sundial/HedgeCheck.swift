// The hedge check: a small circle on Sundial's line "IBKR checked", a quiet line on the hedge card, and the run laid over that card. All
// three follow one clock, so they always show the same step. It plays once for each new reason it woke up.
import SwiftUI

nonisolated struct Check: Sendable, Equatable {
    struct Fund: Sendable, Equatable { let t: String, c: Double? }
    struct Size: Sendable, Equatable { let l: String, c: Double }
    let id: String, day: String, at: Date?, w: String, names: String, hedge: String, book: String, delta: String, bets: String, funds: [Fund], match: String, sizes: [Size], pick: Int, a: Int, t: String, r: String
    init?(_ j: J) {
        guard let i = j["id"].str else { return nil }
        id = i; day = j["day"].s; at = j["at"].str.flatMap { Days.date($0) }; w = j["w"].s; names = j["names"].s; hedge = j["hedge"].s; book = j["book"].s; delta = j["delta"].s; bets = j["bets"].s
        funds = j["funds"].a.map { Fund(t: $0["t"].s, c: $0["c"].n) }; match = j["match"].s; sizes = j["sizes"].a.map { Size(l: $0["l"].s, c: $0["c"].d) }; pick = j["pick"].i; a = j["a"].i; t = j["t"].s; r = j["r"].s
    }
    static let from = 6
    var matched: Int { Self.from + funds.count }
    var answer: Int { matched + 1 + sizes.count }
    var rest: Int { answer + 1 }
    var change: Bool { a != 1 }
    var when: String { at.map { Days.clock($0) } ?? Days.md(day) }
    var short: String { when.replacingOccurrences(of: " AM", with: "").replacingOccurrences(of: " PM", with: "") }
    /** What it is doing at step `k`. */
    func say(_ k: Int) -> String {
        switch k {
        case ...0: return ""
        case 1: return w
        case 2: return "running the hedge"
        case 3: return "reading your total book"
        case 4: return "reading your delta"
        case 5: return "reading your bets"
        default:
            if k < matched { return k - Self.from < 3 ? "running \(funds[k - Self.from].t)" : "running 11 sector funds" }
            if k == matched { return "\(match) is a good match" }
            if k < answer { let l = sizes[k - matched - 1].l; return "running \(l)\(l.contains("delta") ? " of QQQ" : "")" }
            return change ? "found a change" : "nothing to change"
        }
    }
    static func cap(_ t: String) -> String { t.prefix(1).uppercased() + t.dropFirst() }
    /** Three things or more at once are too long for a phone: the first two and how many more, never cut with dots. */
    static func brief(_ t: String) -> String { let p = t.components(separatedBy: ", "); return p.count > 2 ? "\(p[0]), \(p[1]) and \(p.count - 2) more" : t }
    static func low(_ t: String) -> String { t.prefix(1).lowercased() + t.dropFirst() }
}
@Observable final class Checker {
    static let shared = Checker()
    private(set) var c: Check?
    private(set) var k = -1
    @ObservationIgnored private var t: Task<Void, Never>?
    /** How many of its parts are on screen. The clock stops when nobody looks and goes on where it was. */
    @ObservationIgnored private var eyes = 0
    private static let key = "check.seen"
    private func seen() -> [String: [String]] { UserDefaults.standard.dictionary(forKey: Self.key) as? [String: [String]] ?? [:] }
    private func items(_ c: Check) -> (String, [String]) { let p = c.id.split(separator: "|", omittingEmptySubsequences: false).map(String.init); return (p.prefix(2).joined(separator: "|"), Array(p.dropFirst(2))) }
    private func mark(_ c: Check) { let (d, r) = items(c); var a = seen(); a[d] = Array(Set((a[d] ?? []) + r)); while a.count > 8, let f = a.keys.sorted().first { a[f] = nil }; UserDefaults.standard.set(a, forKey: Self.key) }
    func give(_ n: Check?) {
        guard let n else { return }; let was = c; if was != n { c = n }
        if was?.id == n.id { if t == nil { tick() }; return }
        let (d, r) = items(n), old = seen()[d] ?? []
        k = !Move.less && r.contains { !old.contains($0) } ? 0 : n.rest   // 0 is the circle asleep, a moment before it wakes
        tick()
    }
    func look(_ on: Bool) { eyes += on ? 1 : -1; if eyes <= 0 { t?.cancel(); t = nil } else if t == nil { tick() } }
    func again() { if let c { k = c.answer; tick() } }
    private func tick() {
        t?.cancel(); t = nil; guard let c, k < c.rest, eyes > 0 else { return }
        let s: Double = k == 0 ? 1.6 : k == 1 ? 3.2 : k == 2 ? 1.6 : k < 5 ? 1.7 : k == 5 ? 1.9 : k < c.matched ? 1.3 : k == c.matched ? 1.9 : k < c.answer ? 1.2 : c.change ? 14 : 3.2
        t = Task { try? await Task.sleep(for: .seconds(s)); if Task.isCancelled { return }; t = nil; k += 1; if k == c.answer { mark(c) }; tick() }
    }
}
/** The circle: one arc that turns while it works, a second one inside it, and a dot that breathes while it rests. */
struct CheckDial: View {
    let size: CGFloat, k: Int, run: Bool, wait: Bool, color: Color
    var body: some View { Dial(size: size, run: run, wait: wait, still: Move.less, color: UIColor(color)).frame(width: size, height: size).accessibilityHidden(true) }
}
/** The turning is done by the phone itself (Core Animation), so the app rests while it turns. */
private struct Dial: UIViewRepresentable {
    let size: CGFloat, run: Bool, wait: Bool, still: Bool, color: UIColor
    func makeUIView(context: Context) -> DialView { let v = DialView(); v.isUserInteractionEnabled = false; v.set(self); return v }
    func updateUIView(_ v: DialView, context: Context) { v.set(self) }
    func sizeThatFits(_ p: ProposedViewSize, uiView: DialView, context: Context) -> CGSize? { CGSize(width: size, height: size) }
    final class DialView: UIView {
        private let ring = CAShapeLayer(), inner = CAShapeLayer(), dot = CAShapeLayer()
        private var now = ""
        override init(frame: CGRect) { super.init(frame: frame); for l in [ring, inner, dot] { l.actions = ["transform": NSNull(), "opacity": NSNull(), "path": NSNull(), "strokeEnd": NSNull(), "strokeColor": NSNull(), "fillColor": NSNull(), "hidden": NSNull(), "bounds": NSNull(), "position": NSNull(), "lineWidth": NSNull()]; layer.addSublayer(l) } }
        required init?(coder: NSCoder) { nil }
        func set(_ d: Dial) {
            let u = d.size / 20, box = CGRect(x: 0, y: 0, width: d.size, height: d.size), mid = CGPoint(x: d.size / 2, y: d.size / 2)
            func circle(_ i: CGFloat) -> CGPath { let r = d.size / 2 - i; return UIBezierPath(arcCenter: mid, radius: r, startAngle: 0, endAngle: 2 * .pi, clockwise: true).cgPath }
            for (l, i, end) in [(ring, 1.5 * u, d.run ? 18 / 53.4 : d.wait ? 9 / 53.4 : 1), (inner, 4.8 * u, 9 / 32.7)] as [(CAShapeLayer, CGFloat, CGFloat)] { l.bounds = box; l.position = mid; l.path = circle(i); l.fillColor = nil; l.strokeColor = d.color.cgColor; l.lineWidth = 1.5 * u; l.lineCap = .round; l.strokeEnd = end }
            ring.opacity = d.wait ? 0.85 : 1; inner.isHidden = !d.run
            dot.bounds = box; dot.position = mid; dot.path = UIBezierPath(arcCenter: mid, radius: 2 * u, startAngle: 0, endAngle: 2 * .pi, clockwise: true).cgPath; dot.fillColor = d.color.cgColor
            let key = "\(d.run)\(d.wait)\(d.still)"; guard key != now else { return }; now = key
            for l in [ring, inner, dot] { l.removeAllAnimations() }
            guard !d.still else { return }
            func forever(_ a: CAAnimation, _ s: Double) -> CAAnimation { a.duration = s; a.repeatCount = .infinity; a.isRemovedOnCompletion = false; return a }
            if d.run {
                for (l, s, way) in [(ring, 1.8, 1.0), (inner, 1.2, -1.0)] { let a = CABasicAnimation(keyPath: "transform.rotation.z"); a.fromValue = 0; a.toValue = way * 2 * .pi; l.add(forever(a, s), forKey: "turn") }
            } else if d.wait {
                let a = CAKeyframeAnimation(keyPath: "transform.rotation.z"); a.values = (0..<12).map { Double($0) * .pi / 6 }; a.keyTimes = (0...12).map { NSNumber(value: Double($0) / 12) }; a.calculationMode = .discrete; ring.add(forever(a, 12), forKey: "tick")
                for (k, lo, hi) in [("transform.scale", 0.8, 1.25), ("opacity", 0.55, 1.0)] { let b = CABasicAnimation(keyPath: k); b.fromValue = lo; b.toValue = hi; b.autoreverses = true; b.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut); dot.add(forever(b, 2), forKey: k) }
            }
        }
    }
}
nonisolated enum Glow { static let colors = [Color(0x0B3BD9), Color(0x3D5BFF), Color(0x6A35D9), Color(0xB4276E), Color(0xC92A3A)]
    static let line = LinearGradient(stops: [.init(color: colors[0], location: 0), .init(color: colors[1], location: 0.26), .init(color: colors[2], location: 0.52), .init(color: colors[3], location: 0.76), .init(color: colors[4], location: 1)], startPoint: UnitPoint(x: 0, y: 0.4), endPoint: UnitPoint(x: 1, y: 0.6))
}
/** The circle at the right end of its line. While it works it opens into a strip as wide as the page. */
struct CheckStrip: View {
    let c: Check?, on: Bool, go: () -> Void
    @State private var ck = Checker.shared
    var body: some View {
        Group {
            if let c, let now = ck.c, now.id == c.id {
                let k = ck.k, run = k > 0 && k < c.answer, wait = k <= 0 || k >= c.rest, ans = k == c.answer, col = run ? C.ink : (ans && c.change) || (k >= c.rest && c.change) ? C.yellow : C.ink
                Button(action: go) {
                    HStack(spacing: 10) {
                        CheckDial(size: 16, k: k, run: run, wait: wait, color: col)
                        if !wait { let line = Check.cap(c.say(k)) + (ans && c.change ? ": \(Check.low(c.t))" : "")
                            // said in full when it fits, else shorter. Never smaller, never cut
                            let say = [line] + (k == 1 ? [Check.brief(line), line.components(separatedBy: ", ")[0]] : []) + (ans && c.change ? ["Found a change"] : ["Checking the hedge"])
                            ViewThatFits(in: .horizontal) { ForEach(Array(say.enumerated()), id: \.offset) { _, t in Text(t).f(.text, nil, .m).oneLine() } }.id(k).transition(.words); Spacer(minLength: 0); if ans, c.change { Text("See it").f(.text, C.yellow, .m).oneLine() } }
                    }.padding(.leading, 8).padding(.trailing, wait ? 8 : 14).frame(height: 32).frame(maxWidth: wait ? 32 : .infinity)
                        .background { Capsule().fill(C.card); Glow.line.opacity(k == 1 ? 0.5 : run ? 0.32 : 0).mask(LinearGradient(stops: [.init(color: .black, location: 0.15), .init(color: .black.opacity(0.25), location: 1)], startPoint: .leading, endPoint: .trailing)).clipShape(Capsule()) }
                        .overlay(Capsule().strokeBorder(.white.opacity(0.07))).frame(maxWidth: .infinity, alignment: .trailing).padding(.vertical, 6).contentShape(Rectangle()).padding(.vertical, -6)
                }.buttonStyle(Press()).animation(Move.go(.timingCurve(0.3, 0.9, 0.25, 1, duration: 0.75)), value: k)
                    .accessibilityLabel("Hedge check: \(wait ? "last ran \(c.when), \(c.change ? "found a change" : "nothing to change")" : c.say(k)). Opens Forecast")
            } else { Color.clear }
        }.frame(height: 32)
            .onChange(of: c, initial: true) { _, n in ck.give(n) }.onChange(of: on, initial: true) { was, n in if n { ck.look(true) } else if was != n { ck.look(false) } }
    }
}
