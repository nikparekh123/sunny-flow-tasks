// Steps to cover: the words, one stop, and the flags. It only shows. Nothing here can place an order. The word is always "step".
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
    let st: Step.St, s: CGFloat; var n = 0, bg = C.card, /** the mouse is on it, here or in the other place */ lit = false
    var body: some View {
        ZStack {
            switch st {
            case .done:
                Circle().fill(lit ? C.yellow : C.ink)
                Path { p in p.move(to: CGPoint(x: s * 0.3, y: s * 0.52)); p.addLine(to: CGPoint(x: s * 0.44, y: s * 0.66)); p.addLine(to: CGPoint(x: s * 0.71, y: s * 0.37)) }.stroke(C.page, style: StrokeStyle(lineWidth: 1.7, lineCap: .round, lineJoin: .round))
            case .reached: Circle().fill(C.yellow); num(Color(0x161616))
            case _ where lit: Circle().fill(C.yellow); num(Color(0x161616))
            default: Circle().fill(bg); Circle().strokeBorder(st == .next ? C.ink : C.dim, lineWidth: n > 0 ? 1.5 : 2); num(st == .next ? C.ink : C.mute)
            }
        }.frame(width: s, height: s).accessibilityHidden(true)
    }
    @ViewBuilder private func num(_ c: Color) -> some View { if n > 0, s >= 20 { Text(String(n)).font(Size.tag.font(.s)).foregroundStyle(c) } }
}
/** A checkered flag on every strike. The last one is white, the ones on the way are gray and smaller. */
struct Flag: View {
    let last: Bool
    var body: some View {
        let k: CGFloat = last ? 4 : 3, w = k * 5, h = k * 3, H: CGFloat = last ? 28 : 21, c = last ? C.ink : C.mute
        Canvas { g, _ in
            g.stroke(Path(CGRect(x: 0.5, y: 1.5, width: w - 1, height: h - 1)), with: .color(c), lineWidth: 1)
            for y in 0..<3 { for x in 0..<5 where (x + y) % 2 == 0 { g.fill(Path(CGRect(x: CGFloat(x) * k, y: 1 + CGFloat(y) * k, width: k, height: k)), with: .color(c)) } }
            g.fill(Path(roundedRect: CGRect(x: w, y: 0, width: 2, height: H), cornerRadius: 1), with: .color(c))
        }.frame(width: w + 2, height: H).accessibilityHidden(true)
    }
}
