// Which companies moved (Nik, 29 December 2026): a tap on Shares, Calls bought, Calls sold or Puts bought in Sundial's read opens what went up at the left
// and what went down at the right, right under the row he tapped. It is made from the same companies as the number, so the two always add up to it.
import SwiftUI

/** What one company made in the four rows: shares, calls bought, calls (and puts) sold, puts bought. */
nonisolated struct Made: Sendable, Equatable { let t: String, v: [Double]; init(_ j: J) { t = j[0].s; v = (1...4).map { j[$0].d } } }
/** The number he tapped, and the order its companies had then: a new price changes the numbers, never the order. */
struct Tapped: Equatable { let i: Int, order: [String]
    static func some(_ by: [Made], _ i: Int) -> Bool { i < 4 && by.contains { abs($0.v[i]) >= 0.5 } }
    init(_ by: [Made], _ i: Int) { self.i = i; order = by.sorted { abs($0.v[i]) == abs($1.v[i]) ? $0.t < $1.t : abs($0.v[i]) > abs($1.v[i]) }.map(\.t) }
}
/** Six names a side, or five and one last line for the rest, so each side adds up. */
struct MovedList: View {
    let title: String, by: [Made], ask: Tapped, names: [String: String]
    @Environment(\.dynamicTypeSize) private var dyn
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Hair().padding(.bottom, 16)
            Text(title).f(.text, nil, .m).wraps().padding(.bottom, 6).accessibilityAddTraits(.isHeader)
            if Type.grow(dyn) > 1 { VStack(spacing: 10) { side(true); side(false) } } else { HStack(alignment: .top, spacing: 24) { side(true); side(false) } }
            Hair().padding(.top, 12)
        }
    }
    private func side(_ up: Bool) -> some View {
        let new = by.map(\.t).filter { !ask.order.contains($0) }, V = Dictionary(by.map { ($0.t, $0.v[ask.i]) }, uniquingKeysWith: +)
        let all = (ask.order + new).compactMap { t in V[t].map { (t, $0) } }.filter { up ? $0.1 > 0 : $0.1 < 0 }, L = all.filter { abs($0.1) >= 0.5 }, few = L.count > 6 ? Array(L.prefix(5)) : L, sum = all.reduce(0) { $0 + $1.1 }, rest = few.reduce(sum) { $0 - $1.1 }
        return VStack(alignment: .leading, spacing: 0) {
            line(up ? "Up" : "Down", L.isEmpty ? nil : sum, C.ink, up ? C.green : C.red, .m)
            ForEach(few, id: \.0) { x in line(names[x.0] ?? x.0, x.1, C.ink2, C.ink, .r) }
            if L.count > few.count { line("\(L.count - few.count) more", rest, C.mute, C.ink, .r) }
            if L.isEmpty { line("None", nil, C.mute, C.ink, .r) }
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
    /** A long name beside a long number: the name goes over two lines, it is never cut. */
    private func line(_ n: String, _ v: Double?, _ c: Color, _ vc: Color, _ w: Type.W) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) { Text(n).f(.text, c, w).wraps(); Spacer(minLength: 0); if let v { Text(Fmt.usd(v, plus: true)).f(.text, vc, w).oneLine().layoutPriority(1) } }.padding(.vertical, 5).frame(minHeight: 32).accessibilityElement(children: .combine)
    }
}
/** A dotted line, 6 under the word: here a tap shows more. */
struct Dotted: ViewModifier {
    let on: Bool, lit: Bool
    func body(content: Content) -> some View {
        content.overlay(alignment: Alignment(horizontal: .leading, vertical: .firstTextBaseline)) {
            if on { Flat().stroke(lit ? C.ink : .white.opacity(0.38), style: StrokeStyle(lineWidth: 1, dash: [1, 1])).frame(height: 1).alignmentGuide(.firstTextBaseline) { $0[.top] - 6 }.accessibilityHidden(true) }
        }
    }
    private struct Flat: Shape { nonisolated func path(in r: CGRect) -> Path { Path { $0.move(to: CGPoint(x: r.minX, y: r.midY)); $0.addLine(to: CGPoint(x: r.maxX, y: r.midY)) } } }
}
