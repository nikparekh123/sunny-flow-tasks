// The stories as they stand on Home: the picture, the headline over it, the small line and the dots. Each reads only its own part of the
// engine, so a moving line never redraws the words and a blinking caret never redraws the lines. A click on the picture goes to the next one.
import SwiftUI

/** A part of the window with a layout of its own. The stories change up to 60 times a second: in here only they are worked out again, not the whole window. */
struct Apart<V: View>: NSViewRepresentable {
    let v: V
    func makeNSView(context: Context) -> NSHostingView<V> { let h = NSHostingView(rootView: v); h.sizingOptions = []; h.safeAreaRegions = []; return h }
    func updateNSView(_ h: NSHostingView<V>, context: Context) { h.rootView = v }
}
struct StoryStage: View {
    let side: CGFloat
    @State private var b = Teller.shared
    @Environment(\.showing) private var showing
    var body: some View {
        let s = Feeds.sig
        ZStack(alignment: .topLeading) {
            Apart(v: Picture(b: b, side: side)).overlay { StoryHands(stir: b.stir, on: showing, side: side) }.padding(.bottom, 120)
            Kind(b: b).padding(.top, Dist.first - Dist.bar).padding(.leading, side)
            VStack(alignment: .leading, spacing: 6) { Headline(b: b); SmallLine(b: b) }.padding(.top, Dist.first - Dist.bar + 24).padding(.horizontal, side).allowsHitTesting(false)
            Dots(b: b).padding(.leading, side).padding(.bottom, 124).frame(maxHeight: .infinity, alignment: .bottomLeading).allowsHitTesting(false)
        }
        .onChange(of: s, initial: true) { if let f = Feeds.make() { b.feed = f } }
        .accessibilityElement(children: .ignore).accessibilityLabel(b.st.over ? "\(b.who) \(b.wheel)" : Teller.full(Fmt.words(b.st.story.w))).accessibilityHint("The stories go on by themselves. Space stops them")
    }
}
private struct Picture: View {
    let b: Teller, side: CGFloat
    var body: some View { let k = b.pic; Canvas(rendersAsynchronously: false) { g, z in _ = k; var c = g; c.translateBy(x: side, y: 0); b.paint(c, CGSize(width: z.width - side * 2, height: z.height)) }.accessibilityHidden(true) }
}
/** What the story is about, always in the same place: "Earnings · on your list". */
private struct Kind: View {
    let b: Teller
    var body: some View { Text(b.kind + (b.why.isEmpty ? "" : " · " + b.why)).f(.note, C.mute).oneLine().opacity(b.kindOn ? 1 : 0).animation(Move.go(.easeOut(duration: 0.35)), value: b.kindOn).allowsHitTesting(false) }
}
/** The account value on its wheels, or the story as it is typed. One size: the longest story fits the smallest window. */
private struct Headline: View {
    let b: Teller
    var body: some View {
        ZStack(alignment: .leading) {
            HStack(spacing: 3) {
                Text(b.head).font(Size.big.font()).tracking(-0.56).foregroundStyle(C.ink).lineLimit(1).fixedSize()
                Rectangle().fill(C.mute).frame(width: 1.5, height: 26).opacity(b.caret ? 1 : 0)
            }
            Wheels(text: b.wheel, spin: b.spin).opacity(b.rolls ? 1 : 0)
        }.frame(height: 36, alignment: .leading)
    }
}
/** Each digit rolls on its own, the small ones first. After a story they come rolling in, about two seconds. */
private struct Wheels: View {
    let text: String, spin: Int
    @State private var p: [Double] = []
    @State private var goal: [Double] = []
    var body: some View {
        let ch = Array(text)
        HStack(spacing: 0) {
            ForEach(Array(ch.enumerated()), id: \.offset) { i, c in
                if c.isNumber { let k = ch[..<i].filter(\.isNumber).count; Wheel(p: k < p.count ? p[k] : Double(String(c)) ?? 0) } else { Text(String(c)).font(Size.big.font()).foregroundStyle(C.ink) }
            }
        }
        .kerning(-0.56).frame(height: 36)
        .mask(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.12), .init(color: .black, location: 0.92), .init(color: .clear, location: 1)], startPoint: .top, endPoint: .bottom))
        .onAppear { p = Self.digits(text); goal = p }
        .onChange(of: text) { _, t in turn(Self.digits(t)) }
        .onChange(of: spin) { roll() }
    }
    private static func digits(_ t: String) -> [Double] { t.compactMap { $0.wholeNumberValue.map(Double.init) } }
    private func turn(_ d: [Double]) {
        guard !Move.less, d.count == goal.count else { p = d; goal = d; return }
        for i in d.indices { let now = ((goal[i].rounded().truncatingRemainder(dividingBy: 10)) + 10).truncatingRemainder(dividingBy: 10); var e = d[i] - now; if e > 5 { e -= 10 }; if e < -5 { e += 10 }; if e == 0 { continue }; goal[i] = goal[i].rounded() + e; withAnimation(.timingCurve(0.16, 1, 0.3, 1, duration: 1.3)) { p[i] = goal[i] } }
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
        ZStack { Text("0").hidden(); Text("\(o % 10)").offset(y: -r * 36); if r > 0.001 { Text("\((o + 1) % 10)").offset(y: (1 - r) * 36) } }.font(Size.big.font()).foregroundStyle(C.ink).frame(height: 36).clipped()
    }
}
/** "Together  $1,234,567 ▼ $1.8K today": only the arrow is bright. */
private struct SmallLine: View {
    let b: Teller
    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 0) {
            if !b.who.isEmpty { Text(b.who + "  ").f(.text, C.ink2).id(b.who).transition(.opacity) }
            Text(b.before.isEmpty ? " " : b.before).f(.text, C.mute)
            if b.arrow != 0 { Triangle(up: b.arrow > 0).fill(b.arrow > 0 ? C.green : C.red).frame(width: 13, height: 11).alignmentGuide(.firstTextBaseline) { $0[.bottom] }; Text(b.after).f(.text, C.mute) }
        }
        .oneLine().frame(minWidth: 0, maxWidth: .infinity, minHeight: 21, maxHeight: 21, alignment: .leading).onGeometryChange(for: CGFloat.self) { $0.size.width } action: { Teller.room = $0 }.animation(Move.go(.easeOut(duration: 0.25)), value: b.who)
    }
}
/** The short line is the story playing, it fills. Up to two behind it and three ahead, smaller and fainter to the edges. */
struct Dots: View {
    let b: Teller
    static let LONG: CGFloat = 28, STEP: CGFloat = 15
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
        .frame(width: 150, height: 20, alignment: .leading).animation(Move.go(Move.glide), value: n)
    }
    private struct Fill: View { let b: Teller; var body: some View { Capsule().fill(C.ink).frame(width: Dots.LONG * b.fill, height: 5) } }
    /** Which story a press in the row asks for. */
    static func hit(_ x: CGFloat, _ b: Teller) -> Int? {
        let n = b.dot; var best: (CGFloat, Int)?
        for i in -2...3 { let m = n + i; if n < 0 || m < 0 { continue }; let c = Self.x(i, n) + (i == 0 && n >= 0 ? LONG / 2 : 2.5), d = abs(c - x); if d < 16, d < best?.0 ?? 99 { best = (d, m) } }
        return best?.1
    }
}
/** The clock of the stories, the click and the keys. */
struct StoryHands: NSViewRepresentable {
    let stir: Int, on: Bool, side: CGFloat
    func makeNSView(context: Context) -> V { let v = V(); v.on = on; v.side = side; return v }
    func updateNSView(_ v: V, context: Context) { let was = v.on; v.on = on; v.side = side; v.wake(); if on, !was { v.focus() } }
    final class V: NSView {
        var on = false, side = Dist.wide
        private var link: CADisplayLink?, last = 0.0
        private var b: Teller { .shared }
        override var acceptsFirstResponder: Bool { true }
        override var mouseDownCanMoveWindow: Bool { false }
        override func acceptsFirstMouse(for e: NSEvent?) -> Bool { true }
        override func viewDidMoveToWindow() { link?.invalidate(); link = nil; guard window != nil else { return }; link = displayLink(target: self, selector: #selector(step(_:))); link?.add(to: .main, forMode: .common); link?.isPaused = true; wake(); DispatchQueue.main.async { [weak self] in self?.focus() } }
        func focus() { if window?.firstResponder is NSText { return }; window?.makeFirstResponder(self) }
        func wake() {
            guard on else { return }
            #if DEBUG
            if Debug.url != nil { if fake == nil { var due = 1, n = 0; fake = Timer.scheduledTimer(withTimeInterval: 1 / 60, repeats: true) { [weak self] t in MainActor.assumeIsolated { n += 1; if n < due { return }; guard let self, self.on, self.window != nil, let want = self.b.tick(Double(n) / 60) else { self?.fake = nil; return t.invalidate() }; n = 0; due = Int(60 / want) } } }; return }   // the screen may be locked while a test runs
            #endif
            if link?.isPaused ?? false { last = 0; link?.isPaused = false }
        }
        #if DEBUG
        private var fake: Timer?
        #endif
        /** Behind another page or another window nothing runs: the story waits for him. */
        @objc private func step(_ l: CADisplayLink) {
            guard on, window?.occlusionState.contains(.visible) ?? false else { last = 0; if !on { l.isPaused = true }; return }
            let dt = last == 0 ? 0 : l.targetTimestamp - last; last = l.targetTimestamp
            guard let want = b.tick(dt) else { l.isPaused = true; last = 0; return }
            if l.preferredFrameRateRange.preferred != want { l.preferredFrameRateRange = CAFrameRateRange(minimum: want, maximum: want, preferred: want) }
        }
        override func mouseDown(with e: NSEvent) { window?.makeFirstResponder(self); let p = convert(e.locationInWindow, from: nil); if p.y < 32, p.x < side + 160 { if let m = Dots.hit(p.x - side, b) { b.go(m) } } else { b.next() } }
        override func scrollWheel(with e: NSEvent) { nextResponder?.scrollWheel(with: e) }
        override func keyDown(with e: NSEvent) {
            switch e.keyCode { case 123: b.prior(); case 124: b.next(); case 49: b.pause(); case 125: HomeModel.shared.pick(0); case 126: HomeModel.shared.pick(2); default: super.keyDown(with: e) }
        }
        override func isAccessibilityElement() -> Bool { false }
    }
}
