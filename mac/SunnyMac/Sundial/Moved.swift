// Which companies moved (Nik, 29 December 2026): the mouse on Shares, Calls bought, Calls sold or Puts bought in Today's summary shows what went up at
// the left and what went down at the right. The row is made from the same companies, so the two always add up to it. Nothing is scaled.
import SwiftUI

/** What one company made in the four rows: shares, calls bought, calls (and puts) sold, puts bought. */
nonisolated struct Made: Sendable, Equatable { let t: String, v: [Double]; init(_ j: J) { t = j[0].s; v = (1...4).map { j[$0].d } } }
/** The companies of a row, each with what it made. Up means it made him money, also for calls sold and puts. */
struct Movers {
    var v: [String: Double] = [:]
    var sum: Double { v.values.reduce(0, +) }
    var some: Bool { v.values.contains { abs($0) >= 0.5 } }
    /** Biggest first. */
    var order: [String] { v.sorted { abs($0.value) == abs($1.value) ? $0.key < $1.key : abs($0.value) > abs($1.value) }.map(\.key) }
}
/** The mouse rests 0.7 s on a row, then its card is there. The next row changes it right away. It fades away when the mouse leaves. */
@Observable final class RowWait {
    static let wait = 0.7
    /** The row the mouse is on, and the one whose card is up: from which end, and in which order. A new price changes the numbers, never the order. */
    private(set) var lit: Int?
    private(set) var card: (i: Int, right: Bool, order: [String])?
    @ObservationIgnored private var soon: Task<Void, Never>?
    func on(_ i: Int?, right: Bool, order: @escaping (Int) -> [String]) {
        guard i != lit else { return }; soon?.cancel(); soon = nil; lit = i
        guard let i else { if card != nil { withAnimation(Move.go(.timingCurve(0.25, 0.1, 0.25, 1, duration: 0.55))) { card = nil } }; return }
        if card != nil { card = (i, right, order(i)); return }
        soon = Task { [weak self] in try? await Task.sleep(for: .seconds(Self.wait)); guard !Task.isCancelled, let self else { return }; withAnimation(Move.go(.timingCurve(0.25, 0.1, 0.25, 1, duration: 0.4))) { self.card = (i, right, order(i)) } }
    }
}
/** Five names a side, or six when there are no more. What is left goes into one last line, so each side adds up. */
struct MovedCard: View {
    let m: Movers, order: [String], names: [String: String], room: CGFloat
    static let pad = EdgeInsets(top: 16, leading: 18, bottom: 14, trailing: 18)
    static func wide(_ room: CGFloat) -> CGFloat { min(380, room) }
    static func high(_ m: Movers) -> CGFloat { let n = max(m.v.values.filter { $0 >= 0.5 }.count, m.v.values.filter { $0 <= -0.5 }.count); return 24 + 26 * CGFloat(max(1, min(6, n))) + pad.top + pad.bottom }
    var body: some View {
        HStack(alignment: .top, spacing: room < 380 ? 22 : 36) { side(true); side(false) }.padding(Self.pad).frame(width: Self.wide(room), alignment: .topLeading)
            .modifier(CardGlass()).shadow(color: .black.opacity(0.42), radius: 17, y: 10).allowsHitTesting(false).accessibilityHidden(true)
    }
    private func side(_ up: Bool) -> some View {
        let all = order.compactMap { t in m.v[t].map { (t, $0) } }.filter { up ? $0.1 > 0 : $0.1 < 0 }, L = all.filter { abs($0.1) >= 0.5 }, few = L.count > 6 ? Array(L.prefix(5)) : L, sum = all.reduce(0) { $0 + $1.1 }, rest = few.reduce(sum) { $0 - $1.1 }
        return VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 16) { Text(up ? "Up" : "Down").f(.note, C.ink, .s).oneLine(); Spacer(minLength: 0); if !L.isEmpty { Text(Fmt.usd(sum, plus: true)).f(.note, up ? C.green : C.red, .s).oneLine() } }.frame(height: 18).padding(.bottom, 6)
            ForEach(few, id: \.0) { x in line(names[x.0] ?? x.0, x.1, C.ink2) }
            if L.count > few.count { line("\(L.count - few.count) more", rest, C.mute) }
            if L.isEmpty { Text("None").f(.note, C.mute).oneLine().frame(height: 26) }
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
    private func line(_ n: String, _ v: Double, _ c: Color) -> some View { HStack(spacing: 16) { Text(n).f(.note, c).oneLine(); Spacer(minLength: 0); Text(Fmt.usd(v, plus: true)).f(.note, C.ink, .m).oneLine() }.frame(height: 26) }
}
/** A dotted line, 6 under the word: here the mouse shows more. */
struct Dotted: ViewModifier {
    let on: Bool, lit: Bool
    func body(content: Content) -> some View {
        content.overlay(alignment: Alignment(horizontal: .leading, vertical: .firstTextBaseline)) {
            if on { Flat().stroke(lit ? C.ink : .white.opacity(0.38), style: StrokeStyle(lineWidth: 1, dash: [1, 1])).frame(height: 1).alignmentGuide(.firstTextBaseline) { $0[.top] - 6 }.accessibilityHidden(true) }
        }
    }
    private struct Flat: Shape { nonisolated func path(in r: CGRect) -> Path { Path { $0.move(to: CGPoint(x: r.minX, y: r.midY)); $0.addLine(to: CGPoint(x: r.maxX, y: r.midY)) } } }
}
