// The drawing: Inter, the design's sizes and colors, and the line of the day as in day-line.js.
import SwiftUI
import WidgetKit

enum K {
    static let page = Color(red: 0x1A / 255.0, green: 0x1B / 255.0, blue: 0x1E / 255.0), ink = Color(red: 0xE4 / 255.0, green: 0xE5 / 255.0, blue: 0xE8 / 255.0), ink2 = Color(red: 0xAE / 255.0, green: 0xB1 / 255.0, blue: 0xB8 / 255.0), mute = Color(red: 0x8B / 255.0, green: 0x8E / 255.0, blue: 0x95 / 255.0)
    static let green = Color(red: 0, green: 0xEC / 255.0, blue: 0xA0 / 255.0), red = Color(red: 1, green: 0x3D / 255.0, blue: 0x52 / 255.0), yellow = Color(red: 1, green: 0xF0 / 255.0, blue: 0)
}
/** One text style: its size, the height of its lines, and it grows with the phone's text size like in the app. */
struct Say: ViewModifier {
    @Environment(\.dynamicTypeSize) private var dyn
    let size: CGFloat, line: CGFloat, w: Font.Weight, c: Color, tr: CGFloat
    static func grow(_ d: DynamicTypeSize) -> CGFloat { d >= .xxxLarge ? 1.18 : d == .xxLarge ? 1.12 : d == .xLarge ? 1.06 : 1 }
    func body(content: Content) -> some View {
        let g = Self.grow(dyn), s = size * g, gap = max(0, line * g - s * 1.2102)
        content.font(.custom("Inter", fixedSize: s).weight(w)).tracking(tr * s).lineSpacing(gap).padding(.vertical, gap / 2).foregroundStyle(c).monospacedDigit()
    }
}
extension View {
    func say(_ s: CGFloat, _ l: CGFloat, _ w: Font.Weight = .regular, _ c: Color = K.ink, tr: CGFloat = 0) -> some View { modifier(Say(size: s, line: l, w: w, c: c, tr: tr)) }
    func big() -> some View { say(28, 34, .medium, tr: -0.02) }
    func head() -> some View { say(17, 22, .medium, tr: -0.01) }
    func note(_ c: Color = K.mute) -> some View { say(13, 18, .regular, c) }
    func wraps() -> some View { fixedSize(horizontal: false, vertical: true) }
}
/** Where the line ends across the width: the day so far, or all of it. */
nonisolated struct Span {
    let x0 = 1.0, p = 6.0, xe: Double, w: Double
    init(_ d: Day, _ w: Double, full: Bool) { self.w = w; let r = w - p; xe = full || d.mode == .done ? r : x0 + (r - x0) * min(1, d.now / max(1, d.len)) }
    func x(_ m: Double, _ d: Day) -> Double { d.now > 0 ? x0 + (xe - x0) * min(1, m / d.now) : x0 }
    func at(_ m: Double, _ d: Day) -> Double { x0 + (w - p - x0) * min(1, m / max(1, d.len)) }
}
struct DayLine: View {
    let d: Day, full: Bool, dots: Bool, mono: Bool, old: Bool
    var body: some View {
        Canvas { g, z in
            let s = Span(d, z.width, full: full), V = d.L.compactMap { $0.count > 1 ? ($0[0], $0[1]) : nil }, H = z.height, p = s.p, ink = old ? K.mute : K.ink
            let lo = min(0, V.map(\.1).min() ?? 0), hi = max(0, V.map(\.1).max() ?? 0), k = max(1e-9, hi - lo), y = { (v: Double) in V.count < 2 || hi - lo < 1e-9 ? H / 2 : p + (hi - v) / k * (H - 2 * p) }
            let r = z.width - p, zero = y(0), v1 = V.last?.1 ?? 0, ye = y(v1), end = old ? K.mute : mono ? K.ink : v1 < 0 ? K.red : K.green, soft = StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round)
            g.stroke(Path { $0.move(to: CGPoint(x: s.x0, y: zero)); $0.addLine(to: CGPoint(x: r, y: zero)) }, with: .color(ink.opacity(0.14)), lineWidth: 1)
            let more = !full && d.mode != .done, from = V.count < 2 ? s.x0 : s.xe + 8
            if more, r - 6 > from { g.stroke(Path { $0.move(to: CGPoint(x: from, y: ye)); $0.addLine(to: CGPoint(x: r - 6, y: ye)) }, with: .color(ink.opacity(0.3)), style: StrokeStyle(lineWidth: 2, lineCap: .round, dash: [0.1, 5])) }
            if V.count > 1 {
                let line = Self.soft(V.map { CGPoint(x: s.x($0.0, d), y: y($0.1)) })
                g.stroke(line, with: .linearGradient(Gradient(stops: [.init(color: ink.opacity(0.4), location: 0), .init(color: ink, location: 0.35), .init(color: ink, location: 0.78), .init(color: end, location: 1)]), startPoint: CGPoint(x: s.x0, y: 0), endPoint: CGPoint(x: s.xe, y: 0)), style: soft)
                if dots { for e in d.E where e.count > 1 { let v = on(V, e[0]); disc(g, s.x(e[0], d), y(v), old ? K.mute : mono ? K.ink : e[1] > 0 ? K.green : K.red) } }
                disc(g, s.xe, ye, end)
            }
            if more { for o in d.R where o.m > d.now { let x = o.m >= d.len ? r : s.at(o.m, d); if V.count > 1, x - s.xe < 10 { continue }; ring(g, x, ye, o.c == "y" ? (mono || old ? ink : K.yellow) : ink.opacity(0.6)) } }
        }.accessibilityHidden(true)
    }
    /** A soft line through every reading, as on Right now. Between two readings it never goes over or under them. */
    private static func soft(_ P: [CGPoint]) -> Path {
        let n = P.count - 1, w = { (i: Int) in max(1e-6, P[i + 1].x - P[i].x) }, k = { (i: Int) in (P[i + 1].y - P[i].y) / w(i) }
        let steep = { (i: Int) -> CGFloat in
            if i == 0 { return k(0) }; if i == n { return k(n - 1) }
            let a = k(i - 1), b = k(i), h = w(i - 1), j = w(i); if a * b <= 0 { return 0 }
            return 3 * (h + j) / ((2 * j + h) / a + (j + 2 * h) / b)
        }
        return Path { q in
            q.move(to: P[0]); for i in 0 ..< n { let h = w(i) / 3; q.addCurve(to: P[i + 1], control1: CGPoint(x: P[i].x + h, y: P[i].y + steep(i) * h), control2: CGPoint(x: P[i + 1].x - h, y: P[i + 1].y - steep(i + 1) * h)) }
        }
    }
    private func on(_ V: [(Double, Double)], _ m: Double) -> Double {
        guard let i = V.firstIndex(where: { $0.0 >= m }) else { return V.last?.1 ?? 0 }; if i == 0 { return V[0].1 }; let a = V[i - 1], b = V[i]; return a.1 + (b.1 - a.1) * (m - a.0) / max(1e-9, b.0 - a.0)
    }
    private func disc(_ g: GraphicsContext, _ x: Double, _ y: Double, _ c: Color) { g.fill(Path(ellipseIn: CGRect(x: x - 4, y: y - 4, width: 8, height: 8)), with: .color(c)) }
    private func ring(_ g: GraphicsContext, _ x: Double, _ y: Double, _ c: Color) { let e = Path(ellipseIn: CGRect(x: x - 3.75, y: y - 3.75, width: 7.5, height: 7.5)); if !mono { g.fill(e, with: .color(K.page)) }; g.stroke(e, with: .color(c), lineWidth: 1.5) }
}
/** The hours under the line: 9:30, the time of the numbers under the last point, and the close. Two that would touch: only the time of the numbers stays. */
struct Axis: View {
    @Environment(\.dynamicTypeSize) private var dyn
    let d: Day
    var body: some View {
        let g = Say.grow(dyn), e = Int(d.len) + 570, close = "\((e / 60 + 11) % 12 + 1):\(String(format: "%02d", e % 60))"
        GeometryReader { q in
            let w = q.size.width, x = Span(d, w, full: false).xe, half = CGFloat(d.when.count) * 3.7 * g, c = d.mode == .pre ? nil : min(max(x, half), w - half)
            ZStack(alignment: .topLeading) {
                if c == nil || c! - half > 34 * g { Text("9:30").note().fixedSize() }
                if c == nil || c! + half < w - 32 * g { Text(close).note().fixedSize().frame(width: w, alignment: .trailing) }
                if let c { Text(d.when).note(K.ink).fixedSize().frame(width: 2 * half + 20, alignment: d.mode == .done ? .trailing : .center).offset(x: d.mode == .done ? w - 2 * half - 20 : c - half - 10) }
            }
        }.frame(height: 18 * g)
    }
}
