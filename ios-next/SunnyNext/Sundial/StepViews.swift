// Steps to cover, drawn once: the strip and the card under a position, the opened position, and the page Steps.
// It only shows. Nothing here can place an order. The word is always "step".
import SwiftUI

nonisolated extension S1 {
    static func pr(_ p: Double) -> String { StepsRules.dollars(p) }
    static func shs(_ q: Double) -> String { Fmt.com(q) + (q == 1 ? " share" : " shares") }
    static func pts(_ u: Double) -> String { u == 0 ? "" : Fmt.com(u) + (u == 1 ? " put" : " puts") }
    static func away(_ a: Double?) -> String { a.map { Fmt.fix(abs($0), 1) + "% away" } ?? "" }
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
    static func shown(_ A: [S1]) -> [S1] { let L = A.filter { $0.o.cs > 0 }; return L.isEmpty ? Array(A.prefix(1)) : L }
    static func awake(_ A: [S1]) -> Bool { A.contains { $0.o.awake } }
    static func tell(_ A: [S1], _ nm: String) -> String {
        "\(nm). " + shown(A).map { s in
            (s.who.isEmpty ? "" : "\(s.who): ") + (s.o.awake ? (s.o.state == "past" ? "Closed above the \(pr(s.top)) strike, \(Fmt.com(s.o.miss)) shares missing" : "Closed above \(pr(s.top)). \(s.hit.count > 1 ? "" : "Step: ")\(s.got)") : s.o.miss > 0 && s.next != nil ? "Next step \(pr(s.next!.p)), \(shs(s.next!.q)), \(away(s.o.away))" : s.said)
        }.joined(separator: ". ") + ". Open it"
    }
}

struct StepDot: View {
    let st: Step.St, s: CGFloat; var bg = C.card
    var body: some View {
        ZStack {
            switch st {
            case .done:
                Circle().fill(C.ink)
                Path { p in p.move(to: CGPoint(x: s * 0.3, y: s * 0.52)); p.addLine(to: CGPoint(x: s * 0.44, y: s * 0.66)); p.addLine(to: CGPoint(x: s * 0.71, y: s * 0.37)) }.stroke(C.page, style: StrokeStyle(lineWidth: 1.7, lineCap: .round, lineJoin: .round))
            case .reached: Circle().fill(C.yellow)
            default: Circle().fill(bg); Circle().strokeBorder(st == .next ? C.ink : C.dim, lineWidth: 2)
            }
        }.frame(width: s, height: s).accessibilityHidden(true)
    }
}
/** The price line: today, every step, the strikes. Words that would touch each other stay out, the marks stay. */
private struct StepLine: View {
    let s: S1; var bg = C.card
    @Environment(\.dynamicTypeSize) private var dyn
    var body: some View {
        let o = s.o, px = s.i.px, one = o.sets.count == 1, all = o.done + o.steps, k = Type.grow(dyn)
        let lo = min(px, o.sets.map(\.f).min() ?? px, all.map(\.p).min() ?? px), hi = max(px, o.sets.map(\.k).max() ?? px), up = 53 * k
        GeometryReader { g in
            let w = g.size.width, X: (Double) -> CGFloat = { hi > lo ? CGFloat(($0 - lo) / (hi - lo)) * w : 0 }, nx = X(px)
            ZStack(alignment: .topLeading) {
                Capsule().fill(.white.opacity(0.14)).frame(width: w, height: 2).position(x: w / 2, y: up + 1)
                Capsule().fill(C.ink).frame(width: max(0.1, nx), height: 2).position(x: nx / 2, y: up + 1)
                word("Today", S1.pr(px), nx, w, k, C.ink)
                Capsule().fill(C.ink).frame(width: 2, height: 20).position(x: min(w - 1, max(1, nx)), y: up + 1)
                ForEach(Array(dots(all, one, X, w).enumerated()), id: \.offset) { _, x in
                    ZStack { Circle().fill(bg).frame(width: 24, height: 24); StepDot(st: x.st, s: 16, bg: bg) }.position(x: X(x.p), y: up + 1)
                    if one { under(x, X(x.p), w, k) }
                }
                ForEach(Array(strikes(o, all, X, nx, w, k).enumerated()), id: \.offset) { _, z in
                    if z.mark { Rectangle().fill(C.mute).frame(width: 2, height: 20).position(x: min(w - 1, z.x), y: up + 1) }
                    if z.name { word("Strike", S1.pr(z.k), z.x, w, k, C.ink2) }
                }
            }
        }.frame(height: (one ? 134 : 70) * k).padding(.horizontal, 2).accessibilityHidden(true)
    }
    private struct Mark { let k: Double, x: CGFloat, mark: Bool, name: Bool }
    /** Two steps a dollar apart are one dot. The list below names both. */
    private func dots(_ all: [Step], _ one: Bool, _ X: (Double) -> CGFloat, _ w: CGFloat) -> [Step] { var last: CGFloat = -99; return all.sorted { $0.p < $1.p }.filter { x in let y = X(x.p); if !one, x.st == .waiting, y - last < w * 0.055 { return false }; last = y; return true } }
    private func strikes(_ o: StepOut, _ all: [Step], _ X: (Double) -> CGFloat, _ nx: CGFloat, _ w: CGFloat, _ k: CGFloat) -> [Mark] {
        var end: CGFloat = -99
        return o.sets.map { z in
            let x = X(z.k), W = wide("Strike", S1.pr(z.k), k), a = mid(x, W, w) - W / 2, clear = abs(x - nx) > w * 0.22 && a > end + 6; if clear { end = a + W }
            return Mark(k: z.k, x: x, mark: !all.contains { abs(X($0.p) - x) < w * 0.036 }, name: clear)
        }
    }
    private func wide(_ a: String, _ b: String, _ k: CGFloat) -> CGFloat { max(Type.width(a, 12 * k, .r), Type.width(b, 14 * k, .s)) + 1 }
    private func mid(_ x: CGFloat, _ W: CGFloat, _ w: CGFloat) -> CGFloat { min(w - W / 2, max(W / 2, x)) }
    private func word(_ a: String, _ b: String, _ x: CGFloat, _ w: CGFloat, _ k: CGFloat, _ c: Color) -> some View {
        let W = wide(a, b, k), e = x / max(1, w)
        return VStack(alignment: e < 0.04 ? .leading : e > 0.96 ? .trailing : .center, spacing: -1) { Text(a).f(12, .r, 17, C.mute); Text(b).f(14, .s, 20, c) }.fixedSize().position(x: mid(x, W, w), y: 18 * k)
    }
    private func under(_ x: Step, _ X: CGFloat, _ w: CGFloat, _ k: CGFloat) -> some View {
        let W = max(Type.width(S1.pr(x.p), 14 * k, .s), Type.width(S1.pts(x.u), 12 * k, .r)) + 1, wait = x.st == .waiting, e = X / max(1, w)
        return VStack(alignment: e < 0.04 ? .leading : e > 0.96 ? .trailing : .center, spacing: 0) { Text(S1.pr(x.p)).f(14, .s, 20, wait ? C.ink2 : C.ink); Text(Fmt.com(x.q)).f(13, .r, 18, wait ? C.mute : C.ink2); Text(x.u > 0 ? S1.pts(x.u) : " ").f(12, .r, 17, C.mute) }.fixedSize().position(x: mid(X, W, w), y: 72 * k + 27.5 * k)
    }
}
/** Everything about one company's steps: in the opened position and on the page Steps. */
struct StepDetail: View, Equatable {
    let s: S1, hide: Bool; var bg = C.card
    nonisolated static func == (a: Self, b: Self) -> Bool { a.s == b.s && a.hide == b.hide }
    var body: some View {
        let o = s.o, t = s.hit.first ?? s.next
        VStack(alignment: .leading, spacing: 0) {
            if t == nil || s.quiet { Text(o.say).f(17, .m, 24, C.ink2) } else if let t {
                let r = t.st == .reached
                Text(r ? "Reached" : "Next step").f(13, r ? .s : .r, 18, r ? C.yellow : C.mute)
                HStack(alignment: .firstTextBaseline, spacing: 10) { Text(S1.pr(t.p)).f(30, .s, 36, tr: -0.02); Text(r ? S1.and(t.q, t.u) : S1.away(o.away)).f(15, .r, 21, C.ink2) }.lineLimit(1).fit(0.8)
            }
            HStack(alignment: .top, spacing: 0) {
                let L = [("Calls sold", o.cs), ("Shares held", s.i.sh)] + (s.i.cb > 0 ? [("Calls bought", s.i.cb)] : []) + [("Missing", o.miss)]
                ForEach(Array(L.enumerated()), id: \.offset) { i, x in if i > 0 { Spacer(minLength: 6) }; stat(x.0, Fmt.com(x.1)) }
            }.padding(.top, 18)
            if !o.steps.isEmpty {
                if !o.say.isEmpty { HStack(spacing: 8) { Circle().fill(o.tone == "r" ? C.red : o.tone == "y" ? C.yellow : C.mute).frame(width: 7, height: 7); Text(o.say).f(15, o.tone.isEmpty ? .r : .m, 21, o.tone.isEmpty ? C.ink2 : C.ink).fixedSize(horizontal: false, vertical: true) }.padding(.top, 16) }
                StepLine(s: s, bg: bg).padding(.top, 22)
                if o.sets.count > 1 { rows }
                Hair().padding(.top, 16); stat("Cost of the shares", hide ? Fmt.dots : Fmt.usd(o.cost)).padding(.top, 16)
            }
        }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine)
    }
    private func stat(_ a: String, _ b: String) -> some View { VStack(alignment: .leading, spacing: 0) { Text(a).f(13, .r, 18, C.mute); Text(b).f(17, .s, 24) }.lineLimit(1).fit(0.75) }
    /** Two sets or more: one list in price order, what is done at the end. */
    private var rows: some View {
        VStack(spacing: 0) {
            ForEach(Array((s.o.steps + s.o.done).enumerated()), id: \.offset) { _, x in
                let on = x.st == .reached || x.st == .next
                Hair()
                HStack(spacing: 0) {
                    StepDot(st: x.st, s: 14, bg: bg).frame(width: 26, alignment: .leading)
                    Text(S1.pr(x.p)).f(16, .s, 22, on ? C.ink : x.st == .done ? C.mute : C.ink2).frame(width: 72, alignment: .leading)
                    Text(S1.and(x.q, x.u)).f(15, .r, 21, on ? C.ink2 : C.mute).frame(maxWidth: .infinity, alignment: .leading)
                    Text(x.st == .next ? S1.away((x.p / s.i.px - 1) * 100) : x.st == .done ? "Done" : x.st == .reached ? "Reached" : "Waiting").f(14, .r, 20, x.st == .reached ? C.yellow : C.mute).fixedSize()
                }.lineLimit(1).fit(0.85).frame(minHeight: 49)
            }
        }.padding(.top, 14)
    }
}
struct ViewTag: View {
    let v: Int?; var size: CGFloat = 14, w = Type.W.m, none = "No view yet"
    var body: some View {
        HStack(spacing: 7) {
            if let v { if v == 0 { Capsule().fill(C.mute).frame(width: 10, height: 2) } else { HStack(spacing: 2) { ForEach(0..<abs(v), id: \.self) { _ in Triangle(up: v > 0).fill(v > 0 ? C.green : C.red).frame(width: 9, height: 8) } } } }
            Text(View5.name(v) ?? none).f(size, w, (size * 1.4).rounded())
        }.lineLimit(1).fit(0.72).accessibilityElement(children: .combine)
    }
}

/** The page Steps: every company with shares missing, reached first, then the closest. After them the ones that are covered. */
struct StepsPage: View, Equatable {
    let L: [S1], hide: Bool, ready: Bool, open: (String) -> Void
    nonisolated static func == (a: Self, b: Self) -> Bool { a.L == b.L && a.hide == b.hide && a.ready == b.ready }
    var body: some View {
        let d: (S1) -> Double = { $0.hit.isEmpty ? $0.o.away ?? 1e6 : -1 }
        let go = L.filter { $0.o.cs > 0 && $0.o.miss > 0 }.enumerated().sorted { d($0.element) == d($1.element) ? $0.offset < $1.offset : d($0.element) < d($1.element) }.map(\.element), rest = L.filter { $0.o.cs > 0 && $0.o.miss == 0 }
        LazyVStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) { Text("Steps").f(28, .b, 34, tr: -0.01).accessibilityAddTraits(.isHeader); Text("Where to add shares to cover your calls").f(14, .r, 20, C.mute) }.padding(.bottom, 6)
            ForEach(go) { s in
                VStack(alignment: .leading, spacing: 16) {
                    HStack(alignment: .firstTextBaseline, spacing: 10) { Text(s.nm).f(20, .s, 28, tr: -0.02); if !s.who.isEmpty { Text(s.who).f(15, .m, 21) }; Text(Fmt.price(s.i.px)).f(15, .r, 21, C.ink2); Spacer(minLength: 0); ViewTag(v: s.view) }.lineLimit(1).fit(0.8)
                    StepDetail(s: s, hide: hide).equatable()
                }.padding(.horizontal, 18).padding(.vertical, 20).background(C.card, in: RoundedRectangle(cornerRadius: 24))
            }
            if !rest.isEmpty {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .firstTextBaseline, spacing: 10) { Text("All calls covered").f(18, .s, 25, tr: -0.01); Text("nothing to add").f(15, .r, 21, C.mute) }.padding(.bottom, 6)
                    ForEach(rest) { s in
                        Hair()
                        HStack(alignment: .firstTextBaseline, spacing: 10) { Text(s.nm).f(16, .m, 22); if !s.who.isEmpty { Text(s.who).f(15, .r, 21, C.mute) }; Spacer(minLength: 12); Text("\(Fmt.many(whole(s.o.cs), "call", "calls")), \(s.i.sh > 0 ? S1.shs(s.i.sh) : "\(Fmt.many(whole(s.i.cb), "call", "calls")) bought")").f(15, .r, 21, C.mute) }.lineLimit(1).fit(0.85).padding(.vertical, 13).accessibilityElement(children: .combine)
                    }
                }.padding(.top, go.isEmpty ? 0 : 16).padding(.horizontal, 2)
            } else if go.isEmpty, ready { Text("No calls sold in this account.").f(16, .r, 24, C.mute) }
        }
    }
}

// ---- under a position: asleep, warm or awake. Only a close wakes it ----
/** Cards that already opened in front of him. Going to another page and back does not open them again. */
private enum Woke { static var seen: Set<String> = [] }
struct StepUnder: View {
    let A: [S1], acct: String, can: Bool, go: () -> Void
    @Environment(\.dynamicTypeSize) private var dyn
    @State private var open = false
    static func height(_ A: [S1], _ k: CGFloat) -> CGFloat { S1.awake(A) ? (A.filter { $0.o.awake }.count > 1 ? 326 : 306) * k : max(56, 56 * k) }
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
            Text(A.first?.nm ?? "").f(15, .m, 20, soon ? C.ink : on ? C.ink2 : C.mute).fit(0.8).frame(maxWidth: .infinity, alignment: .leading)
            if L.count > 1 {
                VStack(alignment: .trailing, spacing: 0) { ForEach(L) { s in HStack(spacing: 8) { Text(s.who).f(13, .r, 17, C.mute); Text(s.said).f(13, .r, 17, s.o.warm ? C.ink : s.o.miss > 0 ? C.ink2 : C.mute) } } }.fixedSize()
            } else if let s = L.first { Text(s.said).f(14, .r, 20, soon ? C.ink : on ? C.ink2 : C.mute).fixedSize() }
        }.lineLimit(1).padding(.leading, 18).padding(.trailing, 22).frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { RoundedRectangle(cornerRadius: 28).fill(Color(0x141517)); if soon { RoundedRectangle(cornerRadius: 28).fill(LinearGradient(stops: [.init(color: C.yellow.opacity(0.26), location: 0), .init(color: C.yellow.opacity(0.05), location: 0.7)], startPoint: .leading, endPoint: .trailing)) } }
            .overlay { RoundedRectangle(cornerRadius: 28).strokeBorder(soon ? C.yellow.opacity(0.45) : .white.opacity(0.09)) }
    }
    /** The full card: the same two tones as a position card, yellow on top. */
    private func tile(_ H: CGFloat) -> some View {
        let up = A.filter { $0.o.awake }, s = up[0], miss = A.filter { $0.o.miss > 0 }, two = miss.count > 1, bk = Color(0x161616), all = A.filter { $0.o.cs > 0 && $0.o.miss > 0 }, K = s.o.sets.map(\.k)
        func row(_ a: String, _ b: String) -> some View { HStack(spacing: 10) { Text(a).f(14, .r, 20, C.mute); Spacer(minLength: 0); Text(b).f(14, .s, 20).fit(0.8) } }
        return VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                HStack { Text(s.nm).f(17, .s, 24, tr: -0.01, bk); Spacer(); Text("Reached").f(13, .s, 18, bk) }
                Text(S1.pr(s.top)).f(44, .s, 50, tr: -0.035, bk).padding(.top, 8)
                ForEach(up) { x in Text((two ? "\(x.who): " : "") + x.got).f(up.count > 1 ? 14 : 15, .m, up.count > 1 ? 20 : 21, bk).fit(0.8) }
            }.lineLimit(1).padding(.horizontal, 22).padding(.vertical, 20).frame(maxWidth: .infinity, alignment: .leading).background(C.yellow)
            VStack(spacing: 0) {
                thin(s)
                HStack(spacing: 10) { HStack(spacing: 6) { Text("Today").f(13, .r, 18, C.mute); Text(S1.pr(StepsRules.whole(s.i.px))).f(13, .s, 18) }; Spacer(minLength: 0); HStack(spacing: 6) { Text(K.count > 1 ? "Strikes" : "Strike").f(13, .r, 18, C.mute); Text(S1.pr(K.first ?? 0) + (K.count > 1 ? " to \(S1.pr(K[K.count - 1]))" : "")).f(13, .s, 18) } }.padding(.top, 8)
                Spacer(minLength: 0)
                VStack(spacing: 3) { row("Shares missing", all.map { (two ? "\($0.who) " : "") + Fmt.com($0.o.miss) }.joined(separator: ", ")); row("Steps done", all.map { (two ? "\($0.who) " : "") + "\($0.o.done.count) of \($0.o.done.count + $0.o.steps.count)" }.joined(separator: ", ")) }
            }.lineLimit(1).padding(.horizontal, 22).padding(.top, 22).padding(.bottom, 20).frame(maxWidth: .infinity, maxHeight: .infinity)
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
