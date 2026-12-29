// Sundial's read: what happened in one or two sentences, how the day, the week or the month adds up, and small marks that are
// only there when they are true.
import SwiftUI

struct ReadCard: View, Equatable {
    let d: SundialModel, set: [String: Mine], rg: [Int: Keep], hide: Bool, key: String
    @State private var tf = "d"
    /** Which number is open: one at a time. */
    @State private var ask: Tapped?
    nonisolated static func == (a: Self, b: Self) -> Bool { a.key == b.key && a.hide == b.hide && a.set == b.set && a.rg == b.rg }
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Sundial’s read").f(.text, C.mute)
            Text(Fmt.words(d.read)).f(.say).wraps()
            if let l = d.legs[tf] { legs(l) }
            VStack(alignment: .leading, spacing: 8) { ForEach(Array(marks.enumerated()), id: \.offset) { _, m in
                HStack(alignment: .top, spacing: 8) { Circle().fill(m.c).frame(width: 6, height: 6).padding(.top, 8); Text("\(Text(m.l + " ").foregroundStyle(C.mute))\(Text(m.v).font(Size.text.font(.m)).foregroundStyle(m.k))").f(.text).wraps() }.accessibilityElement(children: .combine)
            } }.padding(.top, 4)
        }.padding(20).frame(maxWidth: .infinity, alignment: .leading).background(C.card, in: RoundedRectangle(cornerRadius: 28)).overlay(RoundedRectangle(cornerRadius: 28).strokeBorder(.white.opacity(0.06)))
            .onChange(of: key.prefix(1)) { again() }
    }
    /** Another span or account: the same number stays open, in its new order. */
    private func again() { if let a = ask { let by = d.legs[tf]?.by ?? []; ask = Tapped.some(by, a.i) ? Tapped(by, a.i) : nil } }
    private func tap(_ k: Int, _ by: [Made]) { withAnimation(Move.go(Move.fold)) { ask = ask?.i == k ? nil : Tapped(by, k) } }
    private func legs(_ l: Split) -> some View {
        let x = l.v.map { $0 ?? 0 }, day = Days.weekday(d.sess), one = d.sess == Days.today() ? "Today" : day, wd = tf == "d" ? one : tf == "w" ? "This week" : "This month"
        let neg = max(0, x.map { -$0 }.max() ?? 0), pos = max(0, x.max() ?? 0), span = neg + pos == 0 ? 1 : neg + pos, zx = neg / span, prot = (x.count > 4 ? x[2] + x[3] + x[4] : 0), n = l.v.filter { $0 != nil }.count
        let names = ["Shares", "Calls bought", l.ps ? "Calls and puts sold" : "Calls sold", "Puts bought", "Hedge"], N5 = ["none", "one", "two", "three", "four", "five"]
        let open = ask   // read here, in the card's own body: read inside the rows, a second tap was not always drawn
        func kf(_ v: Double) -> String { let t = Fmt.usd(v, plus: true); return t.isEmpty ? "$0" : t }
        return VStack(alignment: .leading, spacing: 10) {
            Hair().padding(.bottom, 4)
            Text("Shares \(x[0] < 0 ? "lost" : "made") \(Fmt.usd(abs(x[0]))), and protection \(prot < 0 ? "cost" : x[0] < 0 && prot <= -x[0] ? "gave back" : "made") \(Fmt.usd(abs(prot))).").f(.text, C.mute).wraps()
            HStack(spacing: 0) { ForEach([("d", one), ("w", "1 week"), ("m", "This month")], id: \.0) { t in
                Button { withAnimation(Move.go(.timingCurve(0.2, 0.7, 0.2, 1, duration: 0.5))) { tf = t.0; again() } } label: { Text(t.1).f(.text, tf == t.0 ? Color(0x161616) : C.ink2, .m).oneLine().padding(.horizontal, 12).frame(height: 28).background(tf == t.0 ? C.ink : .clear, in: Capsule()).padding(.vertical, 8).contentShape(Rectangle()).padding(.vertical, -8) }.buttonStyle(Press()).accessibilityAddTraits(tf == t.0 ? .isSelected : [])
            } }.padding(3).background(C.raised, in: Capsule())
            VStack(spacing: 28) { ForEach(0..<3, id: \.self) { r in VStack(spacing: 18) { HStack(alignment: .top, spacing: 0) { ForEach(0..<2, id: \.self) { c in
                let k = r * 2 + c, can = Tapped.some(l.by, k), lit = open?.i == k
                let tile = VStack(alignment: .leading, spacing: 5) {
                    if k < 5 {
                        let v = l.v[k]
                        Text(names[k]).f(.text, lit ? C.ink : C.mute).modifier(Dotted(on: can, lit: lit)).padding(.bottom, 3); Text(v.map(kf) ?? "None").f(.line, v.map { $0 < 0 ? C.red : C.green } ?? C.ink2)
                        if let v { Bar(z: zx, w: max(0.015, abs(v) / span), neg: v < 0).padding(.top, 5) } else { Color.clear.frame(height: 6) }
                    } else { Text(wd).f(.text, C.mute); Text(kf(l.tot)).f(.line); Text("all \(N5[min(5, n)]) together").f(.text, C.mute) }
                }.frame(maxWidth: .infinity, alignment: .leading).padding(.leading, c == 0 ? 0 : 18).padding(.trailing, c == 0 ? 18 : 0)
                    .overlay(alignment: .leading) { if c == 1 { Rectangle().fill(.white.opacity(k == 5 ? 0.18 : 0.08)).frame(width: 1) } }.contentShape(Rectangle()).accessibilityElement(children: .combine)
                if can { Button { tap(k, l.by) } label: { tile }.buttonStyle(Press()).accessibilityValue(lit ? "Open" : "Closed") } else { tile }
            } }
                if let a = open, a.i / 2 == r, a.i < 4, Tapped.some(l.by, a.i) { MovedList(title: "\(names[a.i]), \(tf == "d" && d.sess != Days.today() ? "on " + day : wd.lowercased())", by: l.by, ask: a, names: Dictionary(d.names.map { ($0.t, $0.nm) }, uniquingKeysWith: { x, _ in x })).padding(.bottom, 6).transition(.opacity) }
            } } }.padding(.top, 10)
            Hair().padding(.top, 14)
        }
    }
    private struct Bar: View {
        let z: Double, w: Double, neg: Bool
        var body: some View { GeometryReader { g in let W = g.size.width; ZStack(alignment: .leading) { Capsule().fill(.white.opacity(0.12)).frame(height: 6); Capsule().fill(neg ? C.red : C.green).frame(width: W * w, height: 6).offset(x: W * (neg ? z - w : z)); Rectangle().fill(C.ink).frame(width: 1.5, height: 12).offset(x: W * z - 0.75) }.frame(width: W, height: 6, alignment: .leading) }.frame(height: 6).accessibilityHidden(true) }
    }
    private struct Mark { let l: String, v: String, c: Color, k: Color }
    private var marks: [Mark] {
        // under the range his view asks for; without a view, the board's own test
        let low = d.names.filter { n in let v = set[n.t]?.v; if let v, n.sh != 0, let w = rg[v] { return n.d < n.sh * w.lo / 100 }; return n.bad }.sorted { $0.d / max(1, $0.sh) < $1.d / max(1, $1.sh) }.map(\.nm)
        let all = low.count > 3 ? low.prefix(3).joined(separator: ", ") + " and \(low.count - 3) more" : low.count > 1 ? low.dropLast().joined(separator: ", ") + " and " + low[low.count - 1] : low.first ?? "None"
        return [Mark(l: "Delta in danger", v: all, c: low.isEmpty ? C.mute : C.red, k: low.isEmpty ? C.ink : C.red)] + d.marks.map { Mark(l: $0.0, v: $0.1, c: $0.2 == "y" ? C.yellow : $0.2 == "r" ? Color(0xC27A7C) : C.mute, k: C.ink) }
    }
}
