// Steps to cover: the words, one stop, and the strip or the card under a position. The race itself is in Race.swift.
// It only shows. Nothing here can place an order. The word is always "step".
import SwiftUI

nonisolated extension S1 {
    static func pr(_ p: Double) -> String { StepsRules.dollars(p) }
    static func shs(_ q: Double) -> String { Fmt.com(q) + (q == 1 ? " share" : " shares") }
    static func pts(_ u: Double) -> String { u == 0 ? "" : Fmt.com(u) + (u == 1 ? " put" : " puts") }
    static func away(_ a: Double?) -> String { a.map { $0 < 0 ? "above it now" : Fmt.fix($0, 1) + "% away" } ?? "" }   // in the day the price can be above a step already: only a close counts
    static func and(_ q: Double, _ u: Double) -> String { shs(q) + (u > 0 ? ", " + pts(u) : "") }
    var quiet: Bool { o.state == "covered" || o.state == "none" || o.state == "noview" }
    var top: Double { o.state == "past" ? o.sets.first?.k ?? 0 : hit.last?.p ?? 0 }
    /** What was reached, in words: "2 steps: 540 shares, 5 puts". */
    var got: String { o.state == "past" ? "\(Fmt.com(o.miss)) shares missing" : (hit.count > 1 ? "\(hit.count) steps: " : "") + Self.and(hit.reduce(0) { $0 + $1.q }, hit.reduce(0) { $0 + $1.u }) }
    var said: String {
        if o.warm, let n = next { return "Close to \(Self.pr(n.p)), \(Self.away(o.away))" }
        if o.miss > 0, let n = next { return "Next \(Self.pr(n.p)), \(Self.away(o.away))" }
        return o.state == "noview" ? "Set your view" : o.cs > 0 ? "Covered" : "No calls sold"
    }
    /** The same beside a long name: the distance goes first, never the name. */
    var brief: String { o.miss > 0 && next != nil ? (o.warm ? "Close to " : "Next ") + Self.pr(next!.p) : said }
    static func shown(_ A: [S1]) -> [S1] { let L = A.filter { $0.o.cs > 0 }; return L.isEmpty ? Array(A.prefix(1)) : L }
    static func awake(_ A: [S1]) -> Bool { A.contains { $0.o.awake } }
    /** "Closed above $193 today", then "Above $193 now". */
    private static func at(_ s: S1, _ p: String) -> String { let w = s.over(s.top); return w.isEmpty ? "Closed above \(p)" : cap(w).replacingOccurrences(of: " it ", with: " \(p) ") }
    static func tell(_ A: [S1], _ nm: String) -> String {
        "\(nm). " + shown(A).map { s in
            (s.who.isEmpty ? "" : "\(s.who): ") + (s.o.awake ? (s.o.state == "past" ? "\(at(s, "the \(pr(s.top)) strike")), \(Fmt.com(s.o.miss)) shares missing" : "\(at(s, pr(s.top))). \(s.hit.count > 1 ? "" : "Step: ")\(s.got)") : s.o.miss > 0 && s.next != nil ? "Next step \(pr(s.next!.p)), \(shs(s.next!.q)), \(away(s.o.away))" : s.said)
        }.joined(separator: ". ") + ". Open it"
    }
}

struct StepDot: View {
    /** From 20 up it carries its number in the race. */
    let st: Step.St, s: CGFloat; var n = 0, bg = C.card
    var body: some View {
        ZStack {
            switch st {
            case .done:
                Circle().fill(C.ink)
                Path { p in p.move(to: CGPoint(x: s * 0.3, y: s * 0.52)); p.addLine(to: CGPoint(x: s * 0.44, y: s * 0.66)); p.addLine(to: CGPoint(x: s * 0.71, y: s * 0.37)) }.stroke(C.page, style: StrokeStyle(lineWidth: 1.7, lineCap: .round, lineJoin: .round))
            case .reached: Circle().fill(C.yellow); num(Color(0x161616))
            default: Circle().fill(bg); Circle().strokeBorder(st == .next ? C.ink : C.dim, lineWidth: n > 0 ? 1.5 : 2); num(st == .next ? C.ink : C.mute)
            }
        }.frame(width: s, height: s).accessibilityHidden(true)
    }
    @ViewBuilder private func num(_ c: Color) -> some View { if n > 0, s >= 20 { Text(String(n)).font(Size.chart.font(.s)).foregroundStyle(c) } }
}
struct ViewTag: View {
    let v: Int?; var none = "No view set"
    var body: some View {
        HStack(spacing: 7) {
            if let v { if v == 0 { Capsule().fill(C.mute).frame(width: 10, height: 2) } else { HStack(spacing: 2) { ForEach(0..<abs(v), id: \.self) { _ in Triangle(up: v > 0).fill(v > 0 ? C.green : C.red).frame(width: 9, height: 8) } } } }
            Text(View5.name(v) ?? none).f(.text, nil, .m)
        }.oneLine().accessibilityElement(children: .combine)
    }
}

// ---- under a position: asleep, warm or awake. Only a close wakes it ----
/** Cards that already opened in front of him. Going to another page and back does not open them again. */
private enum Woke { static var seen: Set<String> = [] }
struct StepUnder: View {
    let A: [S1], acct: String, can: Bool, go: () -> Void
    @Environment(\.dynamicTypeSize) private var dyn
    @State private var open = false
    static func height(_ A: [S1], _ k: CGFloat) -> CGFloat { S1.awake(A) ? (A.filter { $0.o.awake }.count > 1 ? 327 : 306) * k : max(56, 56 * k) }
    var body: some View {
        let up = S1.awake(A), k = Type.grow(dyn), key = "\(acct):\(A.first?.t ?? "")", H = Self.height(A, k), shut = up && !open && !Woke.seen.contains(key)
        Button { if can { go() } } label: {
            Group { if up { tile(H) } else { nap(k) } }
                .frame(height: H).mask(alignment: .top) { RoundedRectangle(cornerRadius: 28).frame(height: shut ? 56 * k : H) }
        }.buttonStyle(Press(to: can ? 0.75 : 1)).accessibilityLabel(S1.tell(A, A.first?.nm ?? "")).accessibilityAddTraits(can ? .isButton : [])
            .onScrollVisibilityChange(threshold: 0.1) { on in
                guard on, up, !Woke.seen.contains(key) else { return }
                withAnimation(Move.go(.timingCurve(0.3, 0.9, 0.25, 1, duration: 0.75).delay(0.25))) { open = true }; Woke.seen.insert(key)
            }
            .onChange(of: up) { _, u in if !u { Woke.seen.remove(key); open = false } }
    }
    private func nap(_ k: CGFloat) -> some View {
        let L = S1.shown(A), soon = L.contains { $0.o.warm }, on = L.contains { $0.o.miss > 0 }, c = soon ? C.yellow : on ? C.ink2 : C.dim
        return HStack(spacing: 12) {
            Ticker(color: c, on: on)
            ViewThatFits(in: .horizontal) { words(L, false, soon, on); words(L, true, soon, on) }
        }.padding(.leading, 18).padding(.trailing, 22).frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { RoundedRectangle(cornerRadius: 28).fill(Color(0x141517)); if soon { RoundedRectangle(cornerRadius: 28).fill(LinearGradient(stops: [.init(color: C.yellow.opacity(0.26), location: 0), .init(color: C.yellow.opacity(0.05), location: 0.7)], startPoint: .leading, endPoint: .trailing)) } }
            .overlay { RoundedRectangle(cornerRadius: 28).strokeBorder(soon ? C.yellow.opacity(0.45) : .white.opacity(0.09)) }
    }
    /** "Alibaba", and at the right "Next $93.70, 12.4% away", or "Next $711" beside a long name. */
    private func words(_ L: [S1], _ short: Bool, _ soon: Bool, _ on: Bool) -> some View {
        HStack(alignment: L.count > 1 ? .center : .firstTextBaseline, spacing: 0) {
            Text(A.first?.nm ?? "").f(.name, soon ? C.ink : on ? C.ink2 : C.mute).oneLine(); Spacer(minLength: 10)
            VStack(alignment: .trailing, spacing: 0) { ForEach(L) { s in HStack(alignment: .firstTextBaseline, spacing: 8) { if L.count > 1 { Text(s.who).f(.text, C.mute) }; Text(short ? s.brief : s.said).f(.text, s.o.warm ? C.ink : s.o.miss > 0 ? C.ink2 : C.mute) } } }.oneLine()
        }
    }
    /** The full card: the same two tones as a position card, yellow on top. */
    private func tile(_ H: CGFloat) -> some View {
        let up = A.filter { $0.o.awake }, s = up[0], miss = A.filter { $0.o.miss > 0 }, two = miss.count > 1, bk = Color(0x161616), all = A.filter { $0.o.cs > 0 && $0.o.miss > 0 }, K = s.o.sets.map(\.k)
        func row(_ a: String, _ b: String) -> some View { HStack(alignment: .firstTextBaseline, spacing: 10) { Text(a).f(.text, C.mute); Spacer(minLength: 0); Text(b).f(.text, nil, .m) }.lineLimit(1) }
        return VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline, spacing: 0) { Text(s.nm).f(.part, bk).oneLine(); Spacer(minLength: 10); ViewThatFits(in: .horizontal) { Text(s.over(s.top).isEmpty ? "Reached" : S1.cap(s.over(s.top))).f(.text, bk, .m).oneLine(); Text("Reached").f(.text, bk, .m).oneLine() } }
                Text(S1.pr(s.top)).f(.num, bk).padding(.top, 6)
                ForEach(up) { x in Text((two ? "\(x.who): " : "") + x.got).f(.text, bk, .m).wraps() }
            }.padding(.horizontal, 22).padding(.vertical, 20).frame(maxWidth: .infinity, alignment: .leading).background(C.yellow)
            VStack(spacing: 0) {
                thin(s)
                HStack(alignment: .firstTextBaseline, spacing: 10) { HStack(alignment: .firstTextBaseline, spacing: 8) { Text("Today").f(.text, C.mute); Text(S1.pr(StepsRules.whole(s.i.px))).f(.text, nil, .m) }; Spacer(minLength: 0); HStack(alignment: .firstTextBaseline, spacing: 8) { Text(K.count > 1 ? "Goals" : "Goal").f(.text, C.mute); Text(K.count > 1 ? "\(S1.pr(K[0])) to \(S1.pr(K[K.count - 1]).dropFirst())" : S1.pr(K.first ?? 0)).f(.text, nil, .m) } }.padding(.top, 8)
                Spacer(minLength: 0)
                VStack(spacing: 2) { row("Shares missing", all.map { (two ? "\($0.who) " : "") + Fmt.com($0.o.miss) }.joined(separator: ", ")); row("Steps done", all.map { (two ? "\($0.who) " : "") + "\($0.o.done.count) of \($0.o.done.count + $0.o.steps.count)" }.joined(separator: ", ")) }
            }.padding(.horizontal, 22).padding(.top, 22).padding(.bottom, 20).frame(maxWidth: .infinity, maxHeight: .infinity)
        }.background(C.low).frame(height: H)
    }
    private func thin(_ s: S1) -> some View {
        let px = s.i.px, lo = min(px, s.i.sold.map(\.f).min() ?? px), hi = max(px, s.i.sold.map(\.k).max() ?? px)
        return GeometryReader { g in
            let w = g.size.width, X: (Double) -> CGFloat = { hi > lo ? CGFloat(($0 - lo) / (hi - lo)) * w : 0 }, nx = X(px)
            ZStack(alignment: .topLeading) {
                Capsule().fill(.white.opacity(0.16)).frame(width: w, height: 2).position(x: w / 2, y: 7)
                Capsule().fill(C.ink).frame(width: max(0.1, nx), height: 2).position(x: nx / 2, y: 7); Capsule().fill(C.ink).frame(width: 2, height: 12).position(x: nx, y: 7)
                ForEach(Array(spots(s, X, w).enumerated()), id: \.offset) { _, x in StepDot(st: x.st, s: 12, bg: C.low).position(x: X(x.p), y: 7) }
            }
        }.frame(height: 14)
    }
    private func spots(_ s: S1, _ X: (Double) -> CGFloat, _ w: CGFloat) -> [Step] { var last: CGFloat = -99; return (s.o.done + s.o.steps).sorted { $0.p < $1.p }.filter { x in let y = X(x.p); if x.st == .waiting, y - last < w * 0.035 { return false }; last = y; return true } }
}
/** The hedge check's circle: small ticks that step around while there is something to wait for, and a dot that breathes. Core Animation moves it, not the app. */
struct Ticker: UIViewRepresentable {
    let color: Color, on: Bool
    func makeUIView(context: Context) -> Dial { let v = Dial(); v.set(UIColor(color), on); return v }
    func updateUIView(_ v: Dial, context: Context) { v.set(UIColor(color), on) }
    func sizeThatFits(_ p: ProposedViewSize, uiView: Dial, context: Context) -> CGSize? { CGSize(width: 18, height: 18) }
    final class Dial: UIView {
        private let ring = CAShapeLayer(), dot = CAShapeLayer(); private var on = false
        override init(frame: CGRect) {
            super.init(frame: CGRect(x: 0, y: 0, width: 18, height: 18)); isUserInteractionEnabled = false
            for l in [ring, dot] { l.frame = bounds; layer.addSublayer(l) }
            ring.path = UIBezierPath(ovalIn: CGRect(x: 1.35, y: 1.35, width: 15.3, height: 15.3)).cgPath; ring.fillColor = nil; ring.lineWidth = 1.35; ring.lineCap = .round; ring.lineDashPattern = [0.09, 3.915]
            dot.path = UIBezierPath(ovalIn: CGRect(x: 7.2, y: 7.2, width: 3.6, height: 3.6)).cgPath
        }
        required init?(coder: NSCoder) { nil }
        func set(_ c: UIColor, _ o: Bool) { CATransaction.begin(); CATransaction.setDisableActions(true); ring.strokeColor = c.cgColor; dot.fillColor = c.cgColor; CATransaction.commit(); if o != on { on = o; run() } }
        override func didMoveToWindow() { super.didMoveToWindow(); run() }
        private func run() {
            ring.removeAllAnimations(); dot.removeAllAnimations(); guard on, window != nil, !Move.less else { return }
            let t = CAKeyframeAnimation(keyPath: "transform.rotation.z"); t.values = (0..<12).map { CGFloat($0) * .pi / 6 }; t.calculationMode = .discrete; t.keyTimes = (0...12).map { NSNumber(value: Double($0) / 12) }; t.duration = 12; t.repeatCount = .infinity; t.isRemovedOnCompletion = false; ring.add(t, forKey: "t")
            let b = CABasicAnimation(keyPath: "opacity"); b.fromValue = 0.4; b.toValue = 1; b.duration = 2; b.autoreverses = true; b.repeatCount = .infinity; b.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut); b.isRemovedOnCompletion = false; dot.add(b, forKey: "b")
        }
    }
}
