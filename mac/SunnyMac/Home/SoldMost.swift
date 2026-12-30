// The day by which three quarters of what the open calls still pay is his, if the stocks stay where they are. Read from the same months as the
// bars, so the two never disagree. The same file in the Mac and the phone app, and the same rule as most.ts on the web.
import SwiftUI

struct SoldMost: Equatable {
    static let part = 0.75
    /** Months from now, dollars, and the day in words: "late July". */
    let at: Double, v: Double, by: String
    init?(_ M: [Double], _ last: Double, _ today: Days.D) {
        let all = M.reduce(0, +); guard all >= 100, last > 0 else { return nil }
        var left = all * Self.part, j = 0; while j < M.count - 1, left > M[j] { left -= M[j]; j += 1 }
        let end = j == M.count - 1 ? last : Double(j + 1)   // the last bar goes to the last end
        at = min(last, Double(j) + left / max(1, M[j]) * (end - Double(j))); v = all * Self.part
        let q = today.plus(Int((at * 365 / 12).rounded())), part = q.d <= 10 ? "early " : q.d <= 20 ? "mid-" : "late "
        by = part + Days.mlong[q.m - 1] + (at > 11 ? " \(q.y)" : "")
    }

    private struct Line { let s: String, big: Bool, y: Double }
    /** Where its words fit: the first way that touches neither the line of dots nor the edge of the chart. With none there are no words.
        `head` = the baseline of the words over the start of the line when the mark stands under them: then it begins lower. */
    private func words(_ usd: String, _ x: Double, _ L: Double, _ R: Double, _ top: Double, _ bot: Double, _ head: Double?, _ small: Size, _ curve: (Double) -> Double) -> (left: Bool, x: Double, T: [Line])? {
        let one = "\(usd) yours by \(by)", of = "three quarters of it", wide = [one, "\(of), if the stocks stay here"], two = [one, of], three = ["\(usd) yours", "by \(by)", of]
        let ways: [([String], Bool, Bool)] = [(wide, false, true), (two, false, true), (three, false, true), (two, false, false), (three, false, false), (two, true, false), ([one], true, false)]
        for (T, left, up) in ways {
            let w = T.enumerated().map { Double($0.offset == 0 ? Size.text.width($0.element, .m) : small.width($0.element, .r)) }.max() ?? 0, a = left ? x - 14 : x + 14
            if left ? a - w < L : a + w > R { continue }
            func step(_ i: Int) -> Double { i == 0 ? 0 : 20 + Double(i - 1) * 18 }
            let first = up ? max(top + 18, head.map { $0 + 30 } ?? 0) : bot - 12 - step(T.count - 1), end = first + step(T.count - 1)
            if up ? curve(a) < end + 14 : curve(left ? a : a + w) > first - 21 { continue }
            return (left, a, T.enumerated().map { Line(s: $0.element, big: $0.offset == 0, y: first + step($0.offset)) })
        }
        return nil
    }
    /** The part before that day a little brighter, a thin line on it, and its words. `k` = how far it is there, `say` = how far its words are, `quiet` = the mouse reads another day, `start` = the amount over the start of the line. */
    func paint(_ g: GraphicsContext, _ k: Double, _ say: Double, quiet: Bool = false, start: String, L: Double, R: Double, top: Double, bot: Double, small: Size, X: (Double) -> Double, Y: (Double) -> Double) {
        guard k > 0 else { return }
        let x = X(at), x0 = X(0), N = 160; var a = Path(); a.move(to: CGPoint(x: x0, y: bot))
        for i in 0...N { let q = at * Double(i) / Double(N); a.addLine(to: CGPoint(x: X(q), y: Y(q))) }
        a.addLine(to: CGPoint(x: x, y: bot)); a.closeSubpath(); g.fill(a, with: .color(C.ink.opacity(0.07 * k)))
        let far = x0 + 22 + Double(Size.text.width(start, .m) + small.width("to buy them all back now", .r)), head = x < far + 14 ? Y(0) - 10 : nil   // under the words over the start
        var l = Path(); l.move(to: CGPoint(x: x, y: max(top + 6, head.map { $0 + 14 } ?? 0))); l.addLine(to: CGPoint(x: x, y: bot)); g.stroke(l, with: .color(C.ink.opacity((quiet ? 0.2 : 0.45) * k)), style: StrokeStyle(lineWidth: 1, dash: [3, 4]))
        g.fill(Ink.disc(x, Y(at), 4.5), with: .color(C.ink.opacity((quiet ? 0.35 : 1) * k)))
        guard say > 0.01, !quiet, let w = words(Fmt.usd(v), x, L, R, top, bot, head, small, { Y(($0 - x0) / max(1, x - x0) * at) }) else { return }
        for t in w.T { Ink.text(g, t.s, t.big ? .text : small, t.big ? .m : .r, (t.big ? C.ink : C.mute).opacity(k * say), x: w.x, y: t.y, align: w.left ? 1 : 0) }
    }
}
