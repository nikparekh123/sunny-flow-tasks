// The panels behind the words of the sentence. A tap changes the chart above at once and the panel stays, until Done or a tap beside it.
import SwiftUI

struct PerfPanel: View {
    @State private var perf = Perf.shared
    @State private var app = AppState.shared
    @Environment(\.dynamicTypeSize) private var dyn
    static func open(_ k: Perf.Panel) { Perf.shared.panel = k; Sheets.shared.show(.inset, closed: { Perf.shared.panel = nil }) { PerfPanel() } }
    private struct Row: Identifiable { let id: String, t: String, on: Bool; var more = false; let go: () -> Void }
    private struct Group: Identifiable { let id: String; var t = "", cols = 1, date = false; let rows: [Row] }
    /** Stays as it was while the panel slides away. */
    @State private var kept: Perf.Panel?

    var body: some View {
        let k = perf.panel ?? kept ?? .show, G = groups(k), g = Type.grow(dyn)
        VStack(spacing: 0) {
            HStack {
                Text(Self.title(k)).f(17, .s, 22).accessibilityAddTraits(.isHeader); Spacer()
                Button { if k == .stock { perf.panel = .show } else if k == .date { perf.panel = .since } else { Sheets.shared.close() } } label: { Text(k == .stock || k == .date ? "Back" : "Done").f(16, .m, 22, C.ink2).padding(.horizontal, 10).frame(minWidth: 44, minHeight: 44) }.buttonStyle(Press())
            }.padding(.leading, 14).padding(.trailing, 6).frame(height: 44)
            if k == .date { PerfCalendar() } else { ScrollView {
                VStack(alignment: .leading, spacing: 0) { ForEach(G) { q in
                    if !q.t.isEmpty { Text(q.t).f(13, .r, 18, C.mute).padding(.top, 10).padding(.bottom, 4).padding(.horizontal, 14).accessibilityAddTraits(.isHeader) }
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 0), count: q.cols), spacing: 0) { ForEach(q.rows) { row($0) } }
                    if q.date { PerfOwnDate() }
                } }
            }.id(k).scrollIndicators(.hidden).scrollBounceBehavior(.basedOnSize).frame(height: min(276, G.reduce(0) { $0 + ($1.t.isEmpty ? 0 : 14 + (18 * g).rounded()) + CGFloat(($1.rows.count + $1.cols - 1) / $1.cols) * 46 + ($1.date ? 52 : 0) })) }
        }.padding(.horizontal, 8).padding(.top, 8).padding(.bottom, 12)
            .onChange(of: perf.panel, initial: true) { _, p in if let p { kept = p } }
    }
    private static func title(_ k: Perf.Panel) -> String { switch k { case .show: "Show"; case .stock: "One stock"; case .since: "Since"; case .date: "Your own date"; case .vs: "Against" } }
    private func row(_ r: Row) -> some View {
        Button(action: r.go) {
            HStack(spacing: 10) {
                Text(r.t).f(17, r.on ? .s : .r, 22, r.on ? Color(PerfNames.white) : C.icon).lineLimit(1).minimumScaleFactor(0.7); Spacer(minLength: 0)
                if r.more { LineIcon(d: "M4.5 2.2 8.3 6 4.5 9.8", size: 14, w: 1.6, color: C.mute, box: 12) } else if r.on { LineIcon(d: "M2.2 6.4 4.8 9l5-6", size: 14, w: 1.6, color: Color(PerfNames.white), box: 12) }
            }.padding(.horizontal, 14).frame(height: 46).background(.white.opacity(r.on ? 0.06 : 0), in: RoundedRectangle(cornerRadius: 14))
        }.buttonStyle(RowPress(radius: 14)).accessibilityAddTraits(r.on ? .isSelected : [])
    }
    private func groups(_ k: Perf.Panel) -> [Group] {
        guard let v = perf.v, let b = perf.b else { return [] }; let p = perf.pick
        switch k {
        case .date: return []
        case .show:
            func one(_ o: String, _ t: String) -> Row { Row(id: o, t: t, on: v.of == o) { perf.pick.of = o } }
            let s = v.of.hasPrefix("k:") ? b.nm[String(v.of.dropFirst(2))] ?? String(v.of.dropFirst(2)) : nil
            return [Group(id: "a", rows: [one("book", "The whole book")] + (v.bets ? [one("bets", "Bets")] : []) + (v.secs ? [one("secs", "Sectors")] : []) + (v.top ? [one("top", "Top five")] : []) + [one("cos", "Every stock"), Row(id: "one", t: s.map { "One stock: \($0)" } ?? "One stock", on: s != nil, more: true) { perf.panel = .stock }])]
        case .stock: return [Group(id: "s", cols: 2, rows: v.stocks.map { t in Row(id: t, t: b.nm[t] ?? t, on: v.of == "k:\(t)") { perf.pick.of = "k:\(t)" } })]
        case .since:
            let M = b.months; var Y: [String] = []; for m in M { let y = String(m.prefix(4)); if Y.first != y { Y.insert(y, at: 0) } }
            return [Group(id: "d", date: true, rows: [Row(id: "start", t: "The start", on: v.i0 == 0) { perf.pick.since = "start" }])] + Y.map { y in Group(id: y, t: y, cols: 3, rows: M.filter { $0.hasPrefix(y) }.map { m in Row(id: m, t: PerfNames.m3("\(m)-01"), on: p.since == m) { perf.pick.since = m } }) }
        case .vs:
            func fund(_ f: String) -> Row { Row(id: f, t: PerfNames.fund[f] ?? f, on: p.vs.contains(f)) { perf.pick.vs = p.vs.contains(f) ? p.vs.filter { $0 != f } : Array((p.vs + [f]).suffix(3)) } }
            return [Group(id: "i", t: "Index", rows: [Row(id: "none", t: "Nothing", on: p.vs.isEmpty) { perf.pick.vs = [] }] + ["QQQ", "SPY", "IWM"].map(fund)), Group(id: "s", t: "Sectors", rows: ["XLK", "XLF", "XLV", "XLY", "XLI", "XLC", "XLE", "TLT"].map(fund)), Group(id: "g", t: "Groups", rows: ["SMH", "IGV", "XRT", "KWEB"].map(fund))]
        }
    }
}
/** His own date: the field of the design. It opens the phone's own calendar, in the panel. */
private struct PerfOwnDate: View {
    @State private var perf = Perf.shared
    var body: some View {
        let d = perf.b.flatMap { b in Days.D(iso: b.D[min(b.n - 1, perf.v?.i0 ?? 0)]) }, t = d.map { "\($0.md), \($0.y)" } ?? ""
        HStack {
            Text("Your own date").f(17, .r, 22, C.icon).accessibilityHidden(true); Spacer()
            Button { perf.panel = .date } label: {
                HStack(spacing: 12) { Text(verbatim: t).f(16, .m, 22).fixedSize(); LineIcon(d: "M3.5 5.5h17v15h-17zM3.5 9h17M8 3v2.5M16 3v2.5", size: 18, w: 2, color: C.ink) }.padding(.horizontal, 12).frame(minWidth: 160, alignment: .trailing).frame(height: 40).background(.white.opacity(0.07), in: RoundedRectangle(cornerRadius: 12)).padding(.vertical, 6)
            }.buttonStyle(Press()).accessibilityLabel("Your own date, \(t)")
        }.padding(.leading, 14).padding(.trailing, 6).frame(height: 52)
    }
}
private struct PerfCalendar: View {
    @State private var perf = Perf.shared
    private static func date(_ iso: String) -> Date { Date(timeIntervalSince1970: Double(Days.D(iso: iso)?.n ?? 0) * 86400 + 43200) }
    private static let utc: Calendar = { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(secondsFromGMT: 0)!; c.locale = Locale(identifier: "en_US"); return c }()
    var body: some View {
        if let b = perf.b, let a = b.D.first, let z = b.D.last {
            let at = b.D[min(b.n - 1, perf.v?.i0 ?? 0)]
            DatePicker("Your own date", selection: Binding(get: { Self.date(at) }, set: { t in let x = Days.D(n: whole((t.timeIntervalSince1970 / 86400).rounded(.down))).iso; perf.pick.since = x <= a ? "start" : min(x, z) }), in: Self.date(a)...Self.date(z), displayedComponents: .date)
                .datePickerStyle(.graphical).labelsHidden().environment(\.calendar, Self.utc).environment(\.timeZone, Self.utc.timeZone).padding(.horizontal, 6).frame(height: 320)
        }
    }
}
