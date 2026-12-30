// The days before, on Right now (Nik, 30 December 2026). This file is the same in the Mac app and in the phone app. The web's twins are
// src/app/now/Days.tsx and src/app/lib/saved.ts. The server writes each market day down once, after the close (table `saved_days`), as the finished
// page. The row has the days: on the Mac whole weeks, last week and this week; on the phone seven market days with today in the middle. It only shows.
import SwiftUI

/** One day in the row. `first` is the first market day of a month, `on` can be pressed. */
nonisolated struct DayCell: Identifiable, Equatable, Sendable { let d: Days.D, first: Bool, now: Bool, on: Bool; var id: Int { d.n } }

nonisolated extension NowModel {
    /** A saved day as the same page, finished: nothing to do and nothing still to come. */
    static func finished(_ r: J, phone: Bool) -> NowModel {
        var o = (r.v as? [String: Any]) ?? [:]; let d = Days.D(iso: r["day"].s); o["when"] = "past"; o["now"] = o["len"]; o["h"] = "What made the day"
        o["dl"] = d.map { "on \(phone ? $0.md : $0.wmd)" } ?? ""; if r["say"].s.isEmpty { o["say"] = "How the day went." }; return NowModel(J(o))
    }
}

@Observable final class DaysRun {
    static let shared = DaysRun()
    #if os(macOS)
    static let phone = false, show = 10, step = 5, word = Size.note, wide: CGFloat = 576
    #else
    static let phone = true, show = 7, step = 1, word = Size.text, wide = UIScreen.main.bounds.width - 40
    #endif
    private(set) var cells: [DayCell] = []
    /** The day he looks at. None is today, or no day at all when the market is closed. */
    private(set) var sel: Days.D?
    /** He came here from another day: the line is drawn faster. */
    private(set) var came = false
    /** One more every time the row has to go back to its end; `quick` without a slide. */
    private(set) var home = 0
    @ObservationIgnored private(set) var quick = false
    /** The left and right keys: this place has to be in sight. */
    private(set) var see: (i: Int, n: Int) = (0, 0)
    private var got: [String: NowModel] = [:]
    @ObservationIgnored private var acct = ""
    @ObservationIgnored private var now = Days.D(n: 0)
    @ObservationIgnored private var list: [String] = []
    @ObservationIgnored private var final: Set<String> = []
    @ObservationIgnored private var busy: Set<String> = []
    @ObservationIgnored private var asked = Date.distantPast
    private init() { turn() }

    /** The day this page is about. Until 4:00 AM it is still the day before, as on the rest of the page. */
    private static func today() -> Days.D { Days.D(Days.now().addingTimeInterval(-4 * 3600)) }
    static func cells(_ now: Days.D, _ list: [String]) -> [DayCell] {
        func back(_ d: Days.D, _ k: Int) -> Days.D { var q = d; for _ in 0..<abs(k) { repeat { q = q.plus(k < 0 ? -1 : 1) } while q.w % 6 == 0 }; return q }
        let last = now.w == 0 ? now.plus(-2) : now.w == 6 ? now.plus(-1) : now, old = list.first.flatMap { Days.D(iso: $0) }, has = Set(list), end = phone ? back(last, 3) : last.plus(5 - last.w); var from = phone ? back(last, -3) : end.plus(-11)
        if let o = old { let a = phone ? o : o.plus(1 - (o.w == 0 ? 7 : o.w)); if a.n < from.n { from = a } }
        return (from.n...end.n).compactMap { n in
            let d = Days.D(n: n); guard d.w % 6 != 0 else { return nil }; let open = Days.holiday(d) == nil; var f = Days.D(d.y, d.m, 1); while f.w % 6 == 0 || Days.holiday(f) != nil { f = f.plus(1) }
            let t = open && d == now; return DayCell(d: d, first: open && f == d, now: t, on: t || (n < now.n && has.contains(d.iso)))
        }
    }
    /** A new day begins at 4:00 AM: the page is on today again. */
    private func turn() { let t = Self.today(), new = t != now; now = t; let c = Self.cells(t, list); if c != cells { cells = c }; if new { back(slide: false) } }

    // ---- going to a day ----
    func pick(_ d: Days.D?) { guard d != sel else { return }; came = true; sel = d; if let d { Task { await bring([d.iso]) } } }
    /** Right now pressed again, or the page was left. */
    func back(slide: Bool) { quick = !slide; home += 1; pick(nil) }
    /** One day earlier or later, only over days that are there. */
    func key(_ k: Int) {
        let L = cells.filter(\.on), live = L.firstIndex(where: \.now), i = sel.map { s in L.firstIndex { $0.d == s } ?? L.count } ?? live ?? L.count, z = i + k; guard z >= 0, z < L.count || (z == L.count && live == nil) else { return }
        let to = L.indices.contains(z) ? L[z] : nil; pick(to?.now ?? true ? nil : to?.d); see = (to.flatMap { t in cells.firstIndex(of: t) } ?? cells.count - 1, see.n + 1)
    }
    /** The day he looks at, once it is here. */
    var day: NowModel? { sel.flatMap { got["\(acct)/\($0.iso)"] } }

    // ---- the days that were saved ----
    /** While the page is there: which days there are, asked when it opens and again after ten minutes. */
    func keep() async { while !Task.isCancelled { turn(); await ask(); try? await Task.sleep(for: .seconds(20), tolerance: .seconds(2)) } }
    private func ask() async {
        let a = NowStore.acct.rawValue; if a != acct { acct = a; list = []; final = []; asked = .distantPast; if sel != nil { back(slide: false) }; turn() }
        guard Date().timeIntervalSince(asked) > 600 else { return }; asked = Date(); guard let L = await Self.rows(a, nil) else { asked = .distantPast; return }; guard a == acct else { return }
        list = L.map(\.day).sorted(); final = Set(L.filter(\.final).map(\.day)); for k in got.keys where !final.contains(String(k.suffix(10))) { got[k] = nil }   // yesterday's numbers may have become the broker's own
        turn(); if let s = sel { await bring([s.iso]) }
    }
    /** Brings these days, all in one question. What is final and already here is not asked for again. */
    func bring(_ days: [String]) async {
        let a = acct, need = days.filter { got["\(a)/\($0)"] == nil && !busy.contains($0) }; guard !a.isEmpty, !need.isEmpty else { return }; busy.formUnion(need); defer { busy.subtract(need) }
        var new = await Self.kept(a, need.filter(final.contains)); let rest = need.filter { new[$0] == nil }; if !rest.isEmpty, let L = await Self.rows(a, rest) { for r in L { new[r.day] = r.m } }
        guard a == acct, !new.isEmpty else { return }; var g = got; for (d, m) in new { g["\(a)/\(d)"] = m }; got = g
    }
    func drop() { got = [:]; acct = ""; list = []; final = []; asked = .distantPast; sel = nil; turn() }

    private struct Line: Sendable { let day: String, final: Bool, m: NowModel? }
    @concurrent nonisolated private static func rows(_ a: String, _ days: [String]?) async -> [Line]? {
        let phone = await Self.phone; var out: [Line] = [], from = 0
        while true {   // the database gives a thousand rows at a time
            let j: J
            if let t = NowTest.days(a) { j = t } else {
                let q = "saved_days?book_id=eq.\(a)&select=day,final\(days == nil ? "" : ",data")&order=day.desc&limit=1000&offset=\(from)" + (days.map { "&day=in.(\($0.joined(separator: ",")))" } ?? "")
                guard let d = try? await API.shared.get(q), let r = J(data: d) else { return nil }; j = r
            }
            for r in j.a {
                let day = String(r["day"].s.prefix(10)), end = r["final"].yes; if let L = days, !L.contains(day) { continue }; guard days != nil, r["data"].some else { if days == nil { out.append(Line(day: day, final: end, m: nil)) }; continue }
                if end, NowTest.days(a) == nil, let v = r["data"].v, let d = try? JSONSerialization.data(withJSONObject: v) { NowKeep.write(a, day, d) }; out.append(Line(day: day, final: end, m: NowModel.finished(r["data"], phone: phone)))
            }
            if j.a.count < 1000 { return out }; from += 1000
        }
    }
    @concurrent nonisolated private static func kept(_ a: String, _ days: [String]) async -> [String: NowModel] {
        let phone = await Self.phone; var o: [String: NowModel] = [:]; guard NowTest.days(a) == nil else { return o }; for d in days { if let t = NowKeep.read(a, d), let j = J(data: t) { o[d] = NowModel.finished(j, phone: phone) } }; return o
    }
}

/** The row. A letter for the weekday, the date in a circle. Away from today the first day in sight says its month. */
struct DayRow: View {
    @State private var q = DaysRun.shared
    @State private var pos = ScrollPosition(edge: .trailing)
    /** How many days the row stands away from its end. */
    @State private var far = 0
    @State private var w = DaysRun.wide
    @State private var moves = false
    @State private var dims: Task<Void, Never>?
    private let phone = DaysRun.phone, c: CGFloat = 36
    private var gap: CGFloat { phone ? max(2, (w - c * 7) / 6) : 24 }
    private var most: Int { max(0, q.cells.count - DaysRun.show) }
    private struct Seen: Equatable { let a: Int, n: Int }
    var body: some View {
        let C1 = q.cells, step = c + gap, a = max(0, most - far), live = C1.contains(where: \.now)
        ScrollView(.horizontal) {
            HStack(alignment: .bottom, spacing: gap) {
                ForEach(Array(C1.enumerated()), id: \.element.id) { i, x in Day(x: x, month: x.first || (far > 0 && i == a), on: q.sel.map { $0 == x.d } ?? x.now, c: c) { q.pick(x.now || (!live && q.sel == x.d) ? nil : x.d) } }
            }.padding(.vertical, 2).accessibilityElement(children: .contain).accessibilityLabel("Which day")
        }
        .scrollIndicators(.hidden).scrollPosition($pos).defaultScrollAnchor(.trailing, for: .initialOffset).defaultScrollAnchor(.trailing, for: .sizeChanges).scrollTargetBehavior(Snap(by: step * CGFloat(DaysRun.step)))
        .fixedSize(horizontal: false, vertical: true)
        .onScrollGeometryChange(for: Int.self) { g in let k = CGFloat(DaysRun.step); return max(0, Int(((g.contentSize.width - g.containerSize.width - g.contentOffset.x) / step / k).rounded() * k)) } action: { _, f in if f != far { far = f } }
        .onScrollPhaseChange { _, p in dims?.cancel(); if p != .idle { moves = true } else { dims = Task { try? await Task.sleep(for: .seconds(0.9)); if !Task.isCancelled { moves = false } } } }
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { if phone, $0 > 0, abs($0 - w) > 0.5 { let f = far; w = $0; Task { slide(most - f, quick: true) } } }
        .frame(width: phone ? nil : step * CGFloat(DaysRun.show) - gap)
        #if os(macOS)
        .overlay(alignment: .bottomLeading) { Arrow(left: true, off: a <= 0, bright: moves) { slide(a - DaysRun.step) }.offset(x: -56, y: -4) }
        .overlay(alignment: .bottomTrailing) { Arrow(left: false, off: far == 0, bright: moves) { slide(a + DaysRun.step) }.offset(x: 56, y: -4) }
        #endif
        .frame(maxWidth: .infinity)
        .onChange(of: q.home) { slide(most, quick: q.quick) }
        .onChange(of: C1.count) { if far == 0 { slide(most, quick: true) } }
        .onChange(of: q.see.n) { let g = q.see.i, k = DaysRun.step; if g < a { slide(g / k * k) } else if g > a + DaysRun.show - 1 { slide(g / k * k - k) } }
        .task(id: Seen(a: a, n: C1.count)) {   // the days in sight are here before he presses one
            let L = C1[max(0, a - DaysRun.show)..<min(C1.count, a + DaysRun.show)].filter { $0.on && !$0.now }.map(\.d.iso); try? await Task.sleep(for: .seconds(0.15)); if !Task.isCancelled { await q.bring(L) }
        }
    }
    private func slide(_ i: Int, quick: Bool = false) {
        let to = { if i >= most { pos.scrollTo(edge: .trailing) } else { pos.scrollTo(x: CGFloat(max(0, i)) * (c + gap)) } }   // its end by name: more days may just be coming in
        if quick { to() } else { withAnimation(Move.go(Move.page)) { to() } }
    }

    /** The row always stops with whole days, on the Mac with whole weeks. */
    private struct Snap: ScrollTargetBehavior { let by: CGFloat; func updateTarget(_ t: inout ScrollTarget, context: TargetContext) { let most = max(0, context.contentSize.width - context.containerSize.width); t.rect.origin.x = min(most, max(0, (t.rect.origin.x / by).rounded() * by)) } }
    private struct Day: View {
        let x: DayCell, month: Bool, on: Bool, c: CGFloat, go: () -> Void
        @State private var over = false
        var body: some View {
            let say = month ? Days.months[x.d.m - 1] : String(Days.wdays[x.d.w].prefix(1)), lit = over && x.on
            Button(action: go) {
                VStack(spacing: DaysRun.phone ? 8 : 10) {
                    Text(say).f(DaysRun.word, on ? C.ink : x.on ? C.mute : C.dim, .r).oneLine().frame(width: c)
                    Text("\(x.d.d)").f(.text, on ? C.page : !x.on ? C.dim : lit || x.now ? C.ink : C.ink2, x.on ? .m : .r).monospacedDigit().oneLine().frame(width: c, height: c)
                        .background(Circle().fill(on ? C.ink : !x.on ? .clear : .white.opacity(lit ? 0.12 : 0.05))).overlay { if x.now, !on { Circle().strokeBorder(C.ink.opacity(0.45), lineWidth: 1.5) } }
                }.animation(Move.go(.easeOut(duration: 0.2)), value: on).animation(.easeOut(duration: 0.16), value: lit)
            }
            .buttonStyle(Press()).disabled(!x.on).onHover { over = $0 }
            .accessibilityLabel("\(x.now ? "Today, " : "")\(x.d.wmd)\(x.on ? "" : ", nothing here")").accessibilityAddTraits(on ? .isSelected : [])
        }
    }
    #if os(macOS)
    /** Almost not there. It brightens while the row moves, or when the mouse is on it. */
    private struct Arrow: View {
        let left: Bool, off: Bool, bright: Bool, go: () -> Void
        @State private var over = false
        var body: some View {
            Button(action: go) {
                Path { p in let a: CGFloat = left ? 6.5 : 1.5, b: CGFloat = left ? 1.75 : 6.25; p.addLines([CGPoint(x: a, y: 1.25), CGPoint(x: b, y: 6), CGPoint(x: a, y: 10.75)]) }.stroke(C.ink.opacity(bright || over ? 0.8 : 0.16), style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round)).frame(width: 8, height: 12)
                    .frame(width: 32, height: 32).background(Circle().fill(.white.opacity(over ? 0.08 : 0)))
            }
            .buttonStyle(Press()).onHover { over = $0 }.animation(.easeOut(duration: 0.35), value: bright).animation(.easeOut(duration: 0.16), value: over)
            .opacity(off ? 0 : 1).allowsHitTesting(!off).animation(.easeOut(duration: 0.2), value: off).accessibilityHidden(off).accessibilityLabel(left ? "The week before" : "The week after")
        }
    }
    #endif
}
