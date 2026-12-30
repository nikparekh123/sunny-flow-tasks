// The hedge in Sundial's list, always above the companies (Nik, 30 December 2026), and opened beside it like one of them.
import SwiftUI

enum HedgeAt { /** what the list calls it when it is picked. No company has this name */ static let key = "-hedge" }
extension HedgeC {
    /** The same hedge at the prices of this second. What a fall would do stays the server's, worked out every five minutes. */
    func live(_ s: Shot?, _ a: Acct) -> HedgeC {
        guard let s, s.today, let q = s.px[tk] else { return self }; let L = s.of(a).filter { $0.part == .hedge && $0.t == tk }; guard !L.isEmpty else { return self }
        var c = self; c.px = q.px; c.mv = q.mv ?? mv; if avg > 0 { c.up = (1 - q.px / avg) * 100; c.upD = (avg - q.px) * sh }; c.day = L.reduce(0) { $0 + $1.made }; c.d = L.reduce(0) { $0 + $1.delta }
        return c
    }
}
struct HedgeCard: View, Equatable {
    let w: HedgeSays, month: [Double], on: Bool, tight: Bool
    @State private var over = false
    nonisolated static func == (a: Self, b: Self) -> Bool { a.w == b.w && a.month == b.month && a.on == b.on && a.tight == b.tight }
    var body: some View {
        let f = RoundedRectangle(cornerRadius: 18, style: .continuous), ground = on ? C.picked : over ? Color(0x202125) : C.card
        VStack(alignment: .leading, spacing: 0) {
            Text(w.held).f(.note, C.ink2).oneLine().padding(.top, 18)
            HStack(alignment: .firstTextBaseline, spacing: tight ? 7 : 9) {
                Text(w.name).f(.text, nil, .s); Text(w.px).f(.text, C.ink2)
                HStack(spacing: 5) { Triangle(up: w.up).fill(w.up ? C.green : C.red).frame(width: 11, height: 9.5); Text(w.mv).f(.text, nil, .m) }
            }.oneLine().padding(.top, 11)
            VStack(spacing: 0) {
                row(w.made); row(.init(l: "Since sold short", v: w.since, s: ""), w.gain.map { C.pop($0) }); row(w.delta, gray: false); row(w.fall, gray: false); row(w.rise); row(w.cover)
            }.padding(.top, 16).padding(.bottom, 14)
            HStack(spacing: 12) { Text(w.all.l).f(.note, C.mute); Spacer(minLength: 0); Text(w.all.v).f(.note, nil, .m) }.oneRow().frame(height: 42).padding(.horizontal, 20).background(.white.opacity(0.025)).overlay(alignment: .top) { Rectangle().fill(C.ring).frame(height: 1) }.padding(.horizontal, -20)
        }.padding(.horizontal, 20).overlay(alignment: .topTrailing) { if !month.isEmpty { MonthLine(L: month, up: w.up).padding(.top, 15).padding(.trailing, 20) } }
            .background(ground).clipShape(f).overlay(f.strokeBorder(.white.opacity(on ? 0.16 : 0.085))).contentShape(f).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).animation(Move.go(.easeOut(duration: 0.15)), value: on)
    }
    private func row(_ x: HedgeSays.Line, _ c: Color? = nil, gray: Bool = true) -> some View {
        HStack(spacing: 14) { Text(x.l).f(.note, C.mute); Spacer(minLength: 0); HStack(spacing: 6) { Text(x.v).f(.note, c, .m); if gray, !x.s.isEmpty, x != w.made { Text(x.s).f(.note, C.mute) } } }.oneRow().frame(height: 27)
    }
}
struct HedgeRow: View, Equatable {
    let w: HedgeSays, on: Bool
    nonisolated static func == (a: Self, b: Self) -> Bool { a.w == b.w && a.on == b.on }
    var body: some View {
        HStack(spacing: 10) {
            Color.clear.frame(width: 8, height: 7)
            VStack(alignment: .leading, spacing: 0) { Text(w.name).f(.text, nil, .s); Text(w.px).f(.note, C.mute) }.oneLine()
            Spacer(minLength: 4)
            VStack(alignment: .trailing, spacing: 0) { HStack(spacing: 5) { Triangle(up: w.up).fill(w.up ? C.green : C.red).frame(width: 11, height: 9.5); Text(w.mv).f(.text, nil, .m) }; Text("\(w.made.v) \(w.made.l.dropFirst(5))").f(.note, C.mute) }.oneLine()
        }.padding(.leading, 8).padding(.trailing, Dist.inRow).frame(height: Dist.row).over(14, on: on ? C.picked : nil)
    }
}
/** Opened beside the list: the same as the hedge's own window. */
struct HedgePane: View {
    let h: Hedge, tight: Bool
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) { HedgeInside(h: h) }.frame(maxWidth: 940, alignment: .leading)
                .padding(EdgeInsets(top: 40, leading: tight ? 28 : Dist.beside, bottom: Dist.part, trailing: tight ? 28 : Dist.beside)).frame(maxWidth: .infinity, alignment: .leading)
        }.tells("today")
    }
}
