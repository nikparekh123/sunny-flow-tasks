// The hedge as a card, always the first of the positions (Nik, 30 December 2026). It has the shape of a company's card. A press opens Forecast, where the hedge is.
import SwiftUI

struct HedgeCard: View, Equatable {
    let c: HedgeC, lead: BigBy, when: String, hide: Bool
    @Environment(\.dynamicTypeSize) private var dyn
    nonisolated static func == (a: Self, b: Self) -> Bool { a.c == b.c && a.lead == b.lead && a.when == b.when && a.hide == b.hide }
    var body: some View {
        let w = HedgeSays(c, when: when), k = Type.grow(dyn), dl = lead == .delta, f = dl ? w.delta : w.fall, o = dl ? w.fall : w.delta
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                Text("Your hedge").f(.text, nil, .m).oneLine().frame(maxWidth: .infinity, minHeight: 21 * k, alignment: .leading)
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(w.name).f(.part); Text(w.px).f(.text, nil, .m)
                    HStack(alignment: .firstTextBaseline, spacing: 4) { Triangle(up: w.up).fill(w.up ? C.green : C.red).frame(width: 9, height: 8).alignmentGuide(.firstTextBaseline) { $0[.bottom] + 1 }; Text(w.mv).f(.text, nil, .m) }
                }.oneLine().frame(maxWidth: .infinity, minHeight: 32 * k, alignment: .leading).padding(.top, 12)
                ViewThatFits(in: .horizontal) { since(w, true); since(w, false) }.padding(.top, 6)
                if k > 1 { VStack(alignment: .leading, spacing: 3) { ForEach(narrow(w), id: \.l) { wide($0) } }.padding(.top, 18) }
                else { Shares3(k: k) { ForEach(narrow(w), id: \.l) { col($0) } }.padding(.top, 28) }
            }.padding(EdgeInsets(top: 22, leading: 22, bottom: 0, trailing: 22))
            Spacer(minLength: 12)
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline, spacing: 10) { Text(f.l).f(.text, C.mute); Spacer(minLength: 0); HStack(alignment: .firstTextBaseline, spacing: 5) { Text(o.l).f(.text, C.mute); Text(o.v).f(.text, nil, .m) } }.lineLimit(1)
                Text(f.v).f(.big).oneLine()
                Text(f.s).f(.text, C.mute).oneLine().padding(.top, 4)
                VStack(spacing: 2) { ForEach(w.rows, id: \.l) { line($0) } }.padding(.top, 14)
            }.padding(22).frame(maxWidth: .infinity, alignment: .leading).background(C.low)
        }
        .frame(height: PositionCard.tall * k).background(C.card).clipShape(RoundedRectangle(cornerRadius: 28))
        .accessibilityElement(children: .ignore).accessibilityLabel(w.say)
    }
    private func since(_ w: HedgeSays, _ usd: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 4) { Text("Since sold short").f(.text, C.mute); Text(w.since).f(.text, w.gain == nil ? C.mute : C.tone(w.gain), .m); if usd { Text(w.sinceD).f(.text, C.mute) } }.oneLine()
    }
    private func tone(_ q: HedgeSays.Col) -> Color { q.up ? C.gain : C.loss }
    /** The three columns as they fit a phone: what the options made goes on two lines, as on a company's card, and the last one says less. */
    private func narrow(_ w: HedgeSays) -> [HedgeSays.Col] {
        w.cols.enumerated().map { i, q in
            let today = when == "today"
            if i == 2 { return .init(l: today ? q.l : "Made", v: q.v, s: today ? c.o == nil ? "" : "together" : when, g: "", up: true) }
            return .init(l: q.l, v: q.v, s: q.s, g: q.g.replacingOccurrences(of: " (", with: "\n").replacingOccurrences(of: ")", with: ""), up: q.up)
        }
    }
    private func col(_ q: HedgeSays.Col) -> some View {
        VStack(alignment: .leading, spacing: 0) { Text(q.l).f(.text, C.mute); Text(q.v).f(.line, q.v == "None" ? C.ink2 : C.ink); Text(q.s.isEmpty ? " " : q.s).f(.text, C.mute); if !q.g.isEmpty { VStack(alignment: .leading, spacing: 0) { ForEach(q.g.components(separatedBy: "\n"), id: \.self) { Text($0).f(.text, tone(q), .m) } }.padding(.top, 5) } }.oneLine()
    }
    private func wide(_ q: HedgeSays.Col) -> some View {
        let two = q.g.components(separatedBy: "\n"), l = Text(q.l).f(.text, C.mute).oneLine(), g = Text(two.count == 2 ? "\(two[0]) (\(two[1]))" : q.g).f(.text, tone(q), .m).oneLine(), v = HStack(alignment: .firstTextBaseline, spacing: 6) { Text(q.v).f(.name).oneLine(); if !q.s.isEmpty { Text(q.s).f(.text, C.mute).oneLine() } }
        return ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 8) { l; if !q.g.isEmpty { g }; Spacer(minLength: 0); v }
            VStack(alignment: .leading, spacing: 0) { HStack(alignment: .firstTextBaseline, spacing: 8) { l; Spacer(minLength: 0); v }; if !q.g.isEmpty { g } }
        }
    }
    private func line(_ x: HedgeSays.Line) -> some View {
        func one(_ s: String) -> some View { HStack(alignment: .firstTextBaseline, spacing: 0) { Text(x.l).f(.text, C.mute); Spacer(minLength: 8); HStack(alignment: .firstTextBaseline, spacing: 6) { Text(x.v).f(.text, nil, .m); if !s.isEmpty { Text(s).f(.text, C.mute) } } }.lineLimit(1) }
        return ViewThatFits(in: .horizontal) { one(x.s); one("") }
    }
}
