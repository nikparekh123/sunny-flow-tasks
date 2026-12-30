// The big chart as it stands on Home: the picture, the headline over it, the small line and the dots. Each reads only its own part
// of the engine, so a moving line never redraws the words and a blinking caret never redraws the lines.
import SwiftUI

/** Where the words over the chart stand, at this width and his text size (Nik, 30 December: the account line on top, no title over the
    story). Together stands first, under it the story in two lines and two lines at every text size (66 and 90 letters at the normal one),
    then the chart. All three have one place for every story. With larger text Deck takes a way to tell it that fits (`fits`). */
struct Space: Equatable {
    let w: CGFloat, ts: CGFloat, line: CGFloat, lineH: CGFloat, yHead: CGFloat, yValue: CGFloat, top: CGFloat
    static let yLine: CGFloat = -9, HEAD: CGFloat = 20, SAY: CGFloat = 15, tHead: CGFloat = -0.015, tSay: CGFloat = -0.005
    static func size(_ s: CGFloat, _ ts: CGFloat) -> CGFloat { (s * ts * 2).rounded() / 2 }
    private static var made: [String: Space] = [:]
    static func at(_ w: CGFloat, _ ts: CGFloat) -> Space {
        let k = "\(w)|\(ts)"; if let r = made[k] { return r }
        let h = (24 * ts).rounded(), y = yLine + h + 14, a = y + 2 * (26 * ts).rounded() + 8 + 2 * (21 * ts).rounded()
        let r = Space(w: w, ts: ts, line: size(15, ts), lineH: h, yHead: y, yValue: yLine + h + 6, top: a + 40); made[k] = r; return r
    }
    /** The places on Home right now. */
    static var now = Space.at(362, 1)
    /** This headline with this second sentence stands in the room there is. */
    func fits(_ h: String, _ s: String) -> Bool {
        func n(_ t: String, _ z: CGFloat, _ wt: Type.W, _ tr: CGFloat) -> CGFloat { t.isEmpty ? 0 : CGFloat(Self.fold(Banner.full(t), Self.size(z, ts), wt, tr, w).components(separatedBy: "\n").count) }
        let a = (26 * ts).rounded(), b = (21 * ts).rounded(); return n(h, Self.HEAD, .m, Self.tHead) * a + n(s, Self.SAY, .r, Self.tSay) * b <= 2 * a + 2 * b
    }
    /** The text in its lines, all about as long: a new line stands in place of a space, so every letter keeps its number. */
    private static var folds: [String: String] = [:]
    static func fold(_ t: String, _ s: CGFloat, _ wt: Type.W, _ tr: CGFloat, _ w: CGFloat) -> String {
        let k = "\(w)|\(s)|\(t)"; if let f = folds[k] { return f }; if folds.count > 300 { folds = [:] }
        let W = t.components(separatedBy: " ")
        func wrap(_ w: CGFloat) -> [String] { var r: [String] = [], cur = ""; for x in W { let n = cur.isEmpty ? x : cur + " " + x; if cur.isEmpty || Type.width(n, s, wt, track: tr) <= w { cur = n } else { r.append(cur); cur = x } }; r.append(cur); return r }
        var best = wrap(w); if best.count > 1 { let n = best.count; var lo = w * 0.3, hi = w; for _ in 0..<9 { let m = (lo + hi) / 2, L = wrap(m); if L.count <= n, L.allSatisfy({ Type.width($0, s, wt, track: tr) <= m }) { hi = m; best = L } else { lo = m } } }
        let f = best.joined(separator: "\n"); folds[k] = f; return f
    }
}
struct BannerView: View {
    let b: Banner, r: Space
    var body: some View {
        ZStack(alignment: .topLeading) {
            Picture(b: b, top: r.top)
            Words(b: b, r: r).padding(.leading, 20).offset(y: r.yHead)
            Value(b: b).padding(.leading, 20).offset(y: r.yValue)
            SmallLine(b: b, r: r).padding(.horizontal, 20).offset(y: Space.yLine)
            Dots(b: b).padding(.leading, 20).frame(maxHeight: .infinity, alignment: .bottomLeading)
        }
    }
}
private struct Picture: View {
    let b: Banner, top: CGFloat
    var body: some View { let k = b.pic; Canvas(rendersAsynchronously: false) { g, z in _ = k; var c = g; c.translateBy(x: 20, y: 0); b.paint(c, CGSize(width: z.width - 40, height: z.height), top: top) }.accessibilityHidden(true) }
}
/** The headline as it is typed, and under it the second sentence. What is not typed yet stands there unseen, so no word ever jumps to the next line. */
private struct Words: View {
    let b: Banner, r: Space
    var body: some View {
        let s = Space.size(Space.HEAD, r.ts), h = (26 * r.ts).rounded(), full = Space.fold(b.says, s, .m, Space.tHead, r.w), n = b.headStory ? b.head.count : 0, typed = full.prefix(n)
        VStack(alignment: .leading, spacing: 8) {
            Text(Self.part(typed, full.dropFirst(n))).home(Space.HEAD, .m, 26, tr: Space.tHead).fixedSize().overlay(alignment: .topLeading) { Caret(b: b, typed: String(typed), s: s, h: h) }
            if !b.also.isEmpty { Text(Space.fold(b.also, Space.size(Space.SAY, r.ts), .r, Space.tSay, r.w)).home(Space.SAY, .r, 21, tr: Space.tSay, C.ink2).fixedSize().opacity(b.alsoOn ? 1 : 0).animation(Move.go(.easeInOut(duration: b.alsoOn ? 0.6 : 0.35)), value: b.alsoOn) }
        }.frame(width: r.w, alignment: .leading).accessibilityHidden(true)
    }
    private static func part(_ a: Substring, _ z: Substring) -> AttributedString { var r = AttributedString(String(z)); r.foregroundColor = .clear; return AttributedString(String(a)) + r }
}
private struct Caret: View {
    let b: Banner, typed: String, s: CGFloat, h: CGFloat
    var body: some View {
        let L = (typed.hasSuffix("\n") ? String(typed.dropLast()) : typed).components(separatedBy: "\n")
        Rectangle().fill(C.mute).frame(width: 1.5, height: (s * 0.92).rounded()).offset(x: Type.width(L.last ?? "", s, .m, track: Space.tHead) + 4, y: CGFloat(L.count - 1) * h + h / 2 - s * 0.436).opacity(b.caret && b.headStory ? 1 : 0)
    }
}
/** The account value on its wheels, right under the account line. Dots when the amounts are hidden. */
private struct Value: View {
    let b: Banner
    var body: some View {
        ZStack(alignment: .leading) {
            if !b.headStory, !b.rolls { Text(b.head).font(Type.font(50, .m)).tracking(-1.5).foregroundStyle(C.ink).oneLine() }
            Wheels(text: b.wheel, spin: b.spin).opacity(b.rolls ? 1 : 0).animation(Move.go(.easeOut(duration: 0.35)), value: b.rolls)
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
    let b: Banner, r: Space
    var body: some View {
        // where there is no room for all of it, "closes in" goes: the account and today always stand whole
        ViewThatFits(in: .horizontal) { row(true); row(false) }
            .font(Type.font(r.line, .r)).foregroundStyle(C.mute).frame(maxWidth: .infinity, alignment: .leading).frame(height: r.lineH).animation(Move.go(.easeOut(duration: 0.25)), value: b.who).accessibilityHidden(true)
    }
    private func row(_ count: Bool) -> some View {
        HStack(spacing: 0) {
            if !b.who.isEmpty { Text(b.who + "  ").foregroundStyle(C.icon).id(b.who).transition(.opacity) }
            Text(b.before)
            if b.arrow != 0 { Triangle(up: b.arrow > 0).fill(b.arrow > 0 ? C.green : C.red).frame(width: 13 * r.ts, height: 11 * r.ts).padding(.trailing, 1); Text(b.after) }
            if count, !b.count.isEmpty { Text("  " + b.count).foregroundStyle(C.ink) }
        }.oneLine().fixedSize()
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
