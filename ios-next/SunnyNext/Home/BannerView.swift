// The big chart as it stands on Home: the picture, the headline over it, the small line and the dots. Each reads only its own part
// of the engine, so a moving line never redraws the words and a blinking caret never redraws the lines.
import SwiftUI

struct BannerView: View {
    let b: Banner
    var body: some View {
        ZStack(alignment: .topLeading) {
            Picture(b: b)
            Kind(b: b).padding(.leading, 20).offset(y: -20)
            VStack(alignment: .leading, spacing: 0) { Headline(b: b); SmallLine(b: b) }.padding(.horizontal, 20)
            Dots(b: b).padding(.leading, 20).frame(maxHeight: .infinity, alignment: .bottomLeading)
        }
    }
}
private struct Picture: View {
    let b: Banner
    var body: some View { let k = b.pic; Canvas(rendersAsynchronously: false) { g, z in _ = k; var c = g; c.translateBy(x: 20, y: 0); b.paint(c, CGSize(width: z.width - 40, height: z.height)) }.accessibilityHidden(true) }
}
/** What kind of story it is, over the headline: "Earnings  you own it". Always in the same place. */
private struct Kind: View {
    let b: Banner
    var body: some View {
        HStack(spacing: 8) { Text(b.kind).font(Type.font(15, .m)).foregroundStyle(C.ink); if !b.why.isEmpty { Text(b.why).font(Type.font(15, .r)).foregroundStyle(C.mute) } }
            .oneLine().frame(height: 22).opacity(b.kindOn ? 1 : 0).animation(Move.go(.easeOut(duration: 0.35)), value: b.kindOn).accessibilityHidden(true)
    }
}
/** The account value on its wheels, or the story as it is typed. Long words get smaller, then go on in a second line. */
private struct Headline: View {
    let b: Banner
    private static var fits: [String: CGFloat] = [:]
    /** The size for the whole sentence, so it does not shrink while it is typed. */
    static func size(_ full: String, _ w: CGFloat) -> CGFloat {
        let k = "\(Int(w))|\(full)"; if let s = fits[k] { return s }
        let one = Type.width(full, 30, .m, track: -0.02), s = min(30, (30 * (w - 8) / max(1, one)).rounded(.down)); fits[k] = s; return s
    }
    var body: some View {
        GeometryReader { g in
            let w = g.size.width, full = b.st.none ? b.head : Banner.full(Fmt.words(b.st.story.w)), z = b.headStory ? Self.size(full, w) : 50
            ZStack(alignment: .leading) {
                if b.headStory && z < 22 {
                    (Text(b.head) + Text(b.caret ? "\u{2009}|" : "").foregroundStyle(C.mute)).font(Type.font(22, .m)).tracking(-0.44).lineHeight(.exact(points: 27)).foregroundStyle(C.ink).lineLimit(3).fixedSize(horizontal: false, vertical: true)
                } else {
                    HStack(spacing: 4) {
                        Text(b.head).font(Type.font(z, .m)).tracking(-(b.headStory ? 0.02 : 0.03) * z).foregroundStyle(C.ink).lineLimit(1).fixedSize()
                        Rectangle().fill(C.mute).frame(width: 1.5, height: b.headStory ? 30 : 36).opacity(b.caret ? 1 : 0)
                    }
                }
                Wheels(text: b.wheel, spin: b.spin).opacity(b.rolls ? 1 : 0)
            }.frame(width: w, height: 60, alignment: .leading)
        }.frame(height: 60).accessibilityHidden(true)
    }
}
/** Each digit rolls on its own, the small ones first. After a story they come rolling in, about two seconds. */
private struct Wheels: View {
    let text: String, spin: Int
    @State private var p: [Double] = []
    @State private var goal: [Double] = []
    var body: some View {
        let ch = Array(text), n = ch.filter(\.isNumber).count
        HStack(spacing: 0) {
            ForEach(Array(ch.enumerated()), id: \.offset) { i, c in
                if c.isNumber { let k = ch[..<i].filter(\.isNumber).count; Wheel(p: k < p.count ? p[k] : Double(String(c)) ?? 0) } else { Text(String(c)).font(Type.font(50, .m)).foregroundStyle(C.ink) }
            }
        }
        .kerning(-1.5).frame(height: 60)
        .mask(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.14), .init(color: .black, location: 0.9), .init(color: .clear, location: 1)], startPoint: .top, endPoint: .bottom))
        .onAppear { p = Self.digits(text); goal = p }
        .onChange(of: text) { _, t in turn(Self.digits(t), n) }
        .onChange(of: spin) { roll() }
    }
    private static func digits(_ t: String) -> [Double] { t.compactMap { $0.wholeNumberValue.map(Double.init) } }
    private func turn(_ d: [Double], _ n: Int) {
        guard !Move.less, d.count == goal.count else { p = d; goal = d; return }
        for i in d.indices { let now = ((goal[i].rounded().truncatingRemainder(dividingBy: 10)) + 10).truncatingRemainder(dividingBy: 10); var e = d[i] - now; if e > 5 { e -= 10 }; if e < -5 { e += 10 }; goal[i] = goal[i].rounded() + e; withAnimation(.timingCurve(0.16, 1, 0.3, 1, duration: 1.3)) { p[i] = goal[i] } }
    }
    private func roll() {
        let d = Self.digits(text); goal = d; guard !Move.less else { p = d; return }
        var t = Transaction(); t.disablesAnimations = true; withTransaction(t) { p = d.indices.map { d[$0] - 5 - Double($0 + 1) * 3 } }
        for i in d.indices { withAnimation(.timingCurve(0.16, 1, 0.3, 1, duration: 2.1 - Double(i) * 0.12)) { p[i] = d[i] } }
    }
}
private struct Wheel: View, Animatable {
    var p: Double
    var animatableData: Double { get { p } set { p = newValue } }
    var body: some View {
        let q = (p.truncatingRemainder(dividingBy: 10) + 10).truncatingRemainder(dividingBy: 10), o = Int(q), r = q - Double(o)
        ZStack { Text("0").hidden(); Text("\(o % 10)").offset(y: -r * 60); if r > 0.001 { Text("\((o + 1) % 10)").offset(y: (1 - r) * 60) } }.font(Type.font(50, .m)).foregroundStyle(C.ink).frame(height: 60).clipped()
    }
}
/** "Together  $1,192,665 ▼ $1.8K today": only the arrow is bright. */
private struct SmallLine: View {
    let b: Banner
    var body: some View {
        HStack(spacing: 0) {
            if !b.who.isEmpty { Text(b.who + "  ").foregroundStyle(C.icon).id(b.who).transition(.opacity) }
            Text(b.before)
            if b.arrow != 0 { Triangle(up: b.arrow > 0).fill(b.arrow > 0 ? C.green : C.red).frame(width: 13, height: 11).padding(.trailing, 1); Text(b.after) }
            if !b.count.isEmpty { Text("  " + b.count).foregroundStyle(C.ink) }
        }
        .font(Type.font(16, .r)).foregroundStyle(C.mute).oneLine().frame(minWidth: 0, maxWidth: .infinity, alignment: .leading).frame(height: 24).onGeometryChange(for: CGFloat.self) { $0.size.width } action: { Banner.room = $0 }.animation(Move.go(.easeOut(duration: 0.25)), value: b.who).accessibilityHidden(true)
    }
}
nonisolated struct Triangle: Shape { var up = true; func path(in r: CGRect) -> Path { var p = Path(); if up { p.move(to: CGPoint(x: r.midX, y: r.minY)); p.addLine(to: CGPoint(x: r.maxX, y: r.maxY)); p.addLine(to: CGPoint(x: r.minX, y: r.maxY)) } else { p.move(to: r.origin); p.addLine(to: CGPoint(x: r.maxX, y: r.minY)); p.addLine(to: CGPoint(x: r.midX, y: r.maxY)) }; p.closeSubpath(); return p } }

/** The short line is the story playing, it fills. Up to two behind it and three ahead, smaller and fainter to the edges. */
struct Dots: View {
    let b: Banner
    static let LONG: CGFloat = 26, STEP: CGFloat = 15
    static func x(_ i: Int, _ n: Int) -> CGFloat { let x0 = CGFloat(max(0, min(n, 2))) * STEP; return i < 0 ? x0 + CGFloat(i) * STEP : i == 0 ? x0 : n < 0 ? CGFloat(i - 1) * STEP : x0 + LONG + 10 + CGFloat(i - 1) * STEP }
    var body: some View {
        let n = b.dot
        ZStack(alignment: .leading) {
            ForEach(max(0, n - 2)..<max(1, n + 4), id: \.self) { m in
                let i = m - n, on = i == 0 && n >= 0, edge = i == -2 || i == 3
                if n >= 0 {
                    ZStack(alignment: .leading) { Capsule().fill(C.ink.opacity(0.3)); if on { Fill(b: b) } }
                        .frame(width: on ? Self.LONG : 5, height: 5).clipShape(Capsule()).scaleEffect(edge ? 0.6 : i == 2 ? 0.8 : 1).opacity(edge ? 0.45 : i == 2 ? 0.75 : 1).offset(x: Self.x(i, n)).transition(.opacity)
                }
            }
        }
        .frame(width: 150, height: 20, alignment: .leading).animation(Move.go(.timingCurve(0.3, 0.8, 0.25, 1, duration: 0.45)), value: n).accessibilityHidden(true)
    }
    private struct Fill: View { let b: Banner; var body: some View { Capsule().fill(C.ink).frame(width: Dots.LONG * b.fill, height: 5) } }
    /** Which story a press in the row asks for. */
    static func hit(_ x: CGFloat, _ b: Banner) -> Int? {
        let n = b.dot; var best: (CGFloat, Int)?
        for i in -2...3 { let m = n + i; if n < 0 || m < 0 { continue }; let c = Self.x(i, n) + (i == 0 && n >= 0 ? LONG / 2 : 2.5), d = abs(c - x); if d < 16, d < best?.0 ?? 99 { best = (d, m) } }
        return best?.1
    }
}
