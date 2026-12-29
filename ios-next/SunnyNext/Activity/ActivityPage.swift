// Activity: only trades picked up from IBKR. Each account with its count and its last sync, one group per time, newest first,
// one line per company. Older days are one line and open when pressed. Nothing can be done from here.
import SwiftUI

nonisolated struct ActivityModel: PageModel {
    struct Line: Sendable { let n: String, v: Double, l: [String] }
    struct Group: Sendable, Identifiable { let id: String, t: Date, b: Acct, n: Int, x: [Line] }
    struct Day: Sendable, Identifiable { let id: String, n: Int, c: Int, g: [Group]
        func of(_ a: Acct) -> Day { if a == .T { return self }; let k = g.filter { $0.b == a }; return Day(id: id, n: k.reduce(0) { $0 + $1.n }, c: Set(k.flatMap { $0.x.map(\.n) }).count, g: k) }
    }
    struct Note: Sendable, Equatable { let k: String, tk: String?, t: String, b: String; var about: String { tk ?? k } }
    let sync: [(b: Acct, at: Date?)], days: [Day], last: String?, notes: [Note]
    init(_ j: J) {
        sync = j["sync"].a.compactMap { s in Acct(rawValue: s["b"].s).map { ($0, Days.date(s["at"].s)) } }
        days = j["days"].a.map { d in Day(id: d["d"].s, n: d["n"].i, c: d["c"].i, g: d["g"].a.compactMap { g in
            guard let b = Acct(rawValue: g["b"].s), let t = Days.date(g["t"].s) else { return nil }
            return Group(id: g["t"].s + g["b"].s, t: t, b: b, n: g["n"].i, x: g["x"].a.map { Line(n: $0["n"].s, v: $0["v"].d, l: $0["l"].strs) })
        }) }
        last = j["last"].str; notes = j["notes"].a.map { Note(k: $0["k"].s, tk: $0["tk"].str, t: $0["t"].s, b: $0["b"].s) }
    }
}

struct ActivityPage: View, Equatable {
    nonisolated static func == (a: Self, b: Self) -> Bool { true }
    @State private var app = AppState.shared
    @State private var seen = Seen.shared
    @State private var who = Acct.T
    @State private var open: String?
    @State private var pos = ScrollPosition(y: Debug.y)
    @State private var line = false
    private static let fill = Color.white.opacity(0.06), dot = Color(0x7683A5)
    private func trades(_ n: Int) -> String { Fmt.many(n, "trade", "trades") }
    private func name(_ d: Days.D) -> String { "\(Days.wdays[d.w]) \(d.md)" }
    var body: some View {
        let a = app.every, m = app.moment, d = Pages.shared.slot(a, "activity", ActivityModel.self).m, now = Days.now()
        // the day belongs to the last session until 4:00 AM
        let today = Days.D(m == .post && Days.mins(now) < 240 ? now.addingTimeInterval(-86400) : now), T = d?.days.first { $0.id == today.iso }, mine = T?.of(who), old = (d?.days ?? []).filter { $0.id < today.iso }.map { $0.of(who) }.filter { $0.n > 0 }.prefix(5)
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Activity").f(.title).accessibilityAddTraits(.isHeader)
                    Text("Trades picked up from IBKR · \(name(today))").f(.text, C.mute).wraps()
                }
                if let d {
                    VStack(alignment: .leading, spacing: 6) { ForEach(d.sync, id: \.b) { s in let n = T?.of(s.b).n ?? 0
                        HStack(alignment: .firstTextBaseline, spacing: 8) {
                            Circle().fill(late(s.at, m, now) ? C.yellow : Color(0x7BA386)).frame(width: 7, height: 7).alignmentGuide(.firstTextBaseline) { $0[.bottom] + 1 }.accessibilityHidden(true)
                            Text(s.b.name).f(.text, nil, .m).oneLine(); Text("\(n > 0 ? trades(n) : "No trades") today · \(synced(s.at, now))").f(.text, C.mute).wraps()
                        }.accessibilityElement(children: .combine)
                    } }
                }
                if a == .T { choose }
                if let d {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text("Today").f(.part).accessibilityAddTraits(.isHeader); Text(mine.map { $0.n > 0 ? trades($0.n) : "none" } ?? "none").f(.text, C.mute); Spacer(minLength: 0)
                        if let l = d.last, let t = Days.date(l), seen.new(t) { Button { withAnimation(Move.go(Move.fade)) { seen.read(l) } } label: { Text("Mark all read").f(.text, C.ink2).oneLine().frame(minHeight: 44) }.buttonStyle(Press()).padding(.vertical, -9) }
                    }.frame(minHeight: 29, alignment: .top)   // the same height without the button
                    if (mine?.n ?? 0) == 0 { Text(m == .weekend ? "Markets are closed." : m == .open ? "Nothing yet today." : m == .pre ? "The market opens at 9:30." : "No trades today.").f(.text, C.mute) } else if let g = mine?.g { VStack(spacing: 10) { ForEach(g) { card($0) } } }
                    if !old.isEmpty { VStack(spacing: 10) { ForEach(old) { x in day(x) } } }
                }
            }.padding(.horizontal, 20).padding(.top, TopBack.START).padding(.bottom, 60).containerRelativeFrame(.horizontal, alignment: .leading)
        }
        .scrollIndicators(.hidden).scrollPosition($pos)
        .onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > 2 } action: { _, l in line = l }
        .overlay(alignment: .top) { TopBack(line: line) }
        .overlay(alignment: .topTrailing) { CloseX { Nav.shared.back() }.padding(.top, 60).padding(.trailing, 10) }
        .background(C.page).ignoresSafeArea().keeps(a, "activity", ActivityModel.self)
    }
    private func late(_ t: Date?, _ m: Moment, _ now: Date) -> Bool { m == .open && (t.map { now.timeIntervalSince($0) > 1800 } ?? true) }
    private func synced(_ t: Date?, _ now: Date) -> String { guard let t else { return "not synced yet" }; let d = Days.D(t); return "synced \(d == Days.D(now) ? "" : Days.wdays[d.w] + " ")\(Days.clock(t))" }
    private var choose: some View {
        HStack(spacing: 0) { ForEach(Acct.allCases, id: \.self) { a in
            Button { withAnimation(Move.go(Move.fade)) { who = a } } label: { Text(a == .T ? "All" : a.name).f(.text, who == a ? C.ink : C.mute).oneLine().frame(maxWidth: .infinity).frame(minHeight: 32).background(who == a ? Color(0x42444A) : .clear, in: Capsule()).frame(minHeight: 44) }.buttonStyle(Press()).accessibilityAddTraits(who == a ? .isSelected : [])
        } }.padding(.horizontal, 3).padding(.vertical, -3).background(Self.fill, in: Capsule()).accessibilityElement(children: .contain).accessibilityLabel("Whose trades")
    }
    private func card(_ g: ActivityModel.Group) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 8) { Text(Days.clock(g.t)).f(.text, nil, .m).oneLine(); Text("\(trades(g.n)) · \(g.b.name)").f(.text, C.mute).wraps(); Spacer(minLength: 0); if seen.new(g.t) { mark.alignmentGuide(.firstTextBaseline) { $0[.bottom] + 1 } } }
            ForEach(Array(g.x.enumerated()), id: \.offset) { i, x in
                if i > 0 { Hair(color: .white.opacity(0.09)) }
                VStack(alignment: .leading, spacing: 2) {
                    HStack(alignment: .firstTextBaseline, spacing: 12) { Text(x.n).f(.name).wraps(); Spacer(minLength: 0); Text(Fmt.usd(x.v, plus: true)).f(.name, x.v > 0 ? C.gain : C.ink).oneLine() }
                    ForEach(x.l, id: \.self) { l in HStack(alignment: .top, spacing: 8) { Circle().fill(C.mute).frame(width: 4, height: 4).padding(.top, 9).accessibilityHidden(true); Text(l).f(.text, C.ink2).wraps() } }
                }.padding(.vertical, 12).accessibilityElement(children: .combine)
            }
        }.padding(.horizontal, 18).padding(.top, 14).padding(.bottom, 6).background(Self.fill, in: RoundedRectangle(cornerRadius: 22))
    }
    private var mark: some View { Circle().fill(Self.dot).frame(width: 7, height: 7).accessibilityElement().accessibilityLabel("New") }
    private func day(_ x: ActivityModel.Day) -> some View {
        let on = open == x.id
        return VStack(spacing: 10) {
            Button { withAnimation(Move.go(Move.fold)) { open = on ? nil : x.id } } label: {
                HStack(alignment: .firstTextBaseline, spacing: 8) { Text(Days.D(iso: x.id).map(name) ?? "").f(.name).oneLine(); Spacer(minLength: 0); Text("\(trades(x.n)) · \(Fmt.many(x.c, "company", "companies"))").f(.text, C.mute).multilineTextAlignment(.trailing).wraps(); if let t = x.g.first?.t, seen.new(t) { mark.alignmentGuide(.firstTextBaseline) { $0[.bottom] + 1 } } }.padding(.vertical, 8)
                    .padding(.horizontal, 18).frame(minHeight: 48).background(.white.opacity(on ? 0.09 : 0.06), in: RoundedRectangle(cornerRadius: 22))
            }.buttonStyle(Press()).accessibilityValue(on ? "Open" : "Closed")
            if on { ForEach(x.g) { card($0) }.transition(.opacity) }
        }
    }
}
