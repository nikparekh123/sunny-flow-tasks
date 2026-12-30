// Right now: the first page. The day as one line, and what touched his account today. The measures are the design's for the Mac (right-now.js, `mac`).
// The line, the dots and the rings are drawn in NowDraw. The words come from the package `now`; while the market is open his own line and his value
// move with the live prices, as on Home and in the menu bar. It only shows.
import SwiftUI

/** The words in the picture: 13, the size of all quiet words here. */
extension Size { static let now = Size.note }

/** The finished days on this Mac, sealed like the pages. */
nonisolated enum NowKeep {
    static func write(_ a: String, _ d: String, _ t: Data) { Kept.write("\(a)/day-\(d)", t) }
    static func read(_ a: String, _ d: String) -> Data? { Kept.read("\(a)/day-\(d)") }
}
/** The tests here ask a pretend server, so there is nothing to put in between. */
nonisolated enum NowTest { static func days(_ a: String) -> J? { nil } }

enum NowStore {
    /** Always everything he has, whatever account is picked elsewhere. */
    static var acct: Acct { AppState.shared.every }
    static var slot: Slot<NowModel> { Pages.shared.slot(acct, "now", NowModel.self) }
    /** The package, with the live prices in it while the market is open: the same sum as on Home, so the two never say something else. */
    static var it: NowModel? {
        guard var d = slot.m else { return nil }; let a = AppState.shared
        guard a.moment == .open, d.when == .open || d.when == .quiet, d.day == Days.today(), d.mine, let s = Live.shared.now, s.today, s.base(acct) > 0 else { return d }
        let b = s.base(acct), v = s.made(acct), m = max(1, Days.since(s.at)); guard m >= (d.L.last?.m ?? 0) - 1 else { return d }
        d.now = m; d.value = s.value(acct); d.usd = v; d.pct = v / b * 100; d.own = b; while let l = d.L.last, d.L.count > 1, l.m >= m - 0.5 { d.L.removeLast() }; d.L.append((m, v)); live(&d, s, v); return d
    }
    /** The list with the live prices: the same rows in the same places, and all together still exactly the number on top. What rounding leaves goes to the others. */
    private static func live(_ d: inout NowModel, _ s: Shot, _ v: Double) {
        var by: [String: (sh: Double, op: Double)] = [:], he = 0.0
        for l in s.of(acct) { if l.part == .hedge { he += l.made } else if l.part == .shares { by[l.t, default: (0, 0)].sh += l.made } else { by[l.t, default: (0, 0)].op += l.made } }
        let whole = { (k: String) in by[k].map { ($0.sh + $0.op).rounded() } }; for i in d.E.indices { if let w = whole(d.E[i].k), w != 0 { d.E[i].good = w > 0 } }
        guard var m = d.made else { return }
        for i in m.rows.indices { let k = m.rows[i].k; guard let o = by[k], let w = whole(k) else { continue }; m.rows[i].sh = o.sh.rounded(); m.rows[i].v = w; m.rows[i].op = w - o.sh.rounded(); m.rows[i].p = s.px[k]?.mv ?? m.rows[i].p; if w != 0 { m.rows[i].ev?.good = w > 0 } }
        if m.hedge != nil { m.hedge!.v = he.rounded() }; for i in m.L.indices { m.L[i].v = whole(m.L[i].k) ?? m.L[i].v }; for i in m.also.indices { m.also[i].p = s.px[m.also[i].k]?.mv ?? m.also[i].p }
        m.rest = v.rounded() - m.rows.reduce(0) { $0 + $1.v } - (m.hedge?.v ?? 0); if m.count == 0, !m.rows.isEmpty { m.rows[0].v += m.rest; if m.rows[0].op != 0 { m.rows[0].op += m.rest } else { m.rows[0].sh += m.rest }; m.rest = 0 }
        m.fv = m.rest - m.L.reduce(0) { $0 + $1.v }; if m.few == 0, !m.L.isEmpty { m.L[0].v += m.fv; m.fv = 0 }; d.made = m
    }
    /** The day he looks at: today, or a finished one. */
    static var shown: NowModel? { DaysRun.shared.sel == nil ? it : DaysRun.shared.day }
    /** At the end of the line. */
    static func tag(_ d: NowModel) -> String { let v = (d.L.last?.v ?? 0).rounded(), p = d.pct ?? 0; return AppState.shared.hidden ? (Fmt.pct1(p).isEmpty ? "0.0%" : Fmt.pct1(p)) : v == 0 ? "$0" : Fmt.usd(v, plus: true) }
    /** The hedge check leads to Sundial, everything else to the company's own page. */
    static func open(_ k: String) { if k == "hedge" { AppState.shared.go(.sundial, .today) } else { AppState.shared.company(k) } }
    /** What "Copy the numbers" takes. */
    static func lines() -> [[String]] {
        guard let d = shown else { return [] }; var L = [[Fmt.full(d.value), d.usd.map { Fmt.usd($0, plus: true) } ?? "", d.pct.map { Fmt.pct1($0) } ?? ""]]
        if let m = d.list { L += m.rows.map { [$0.n, Fmt.usd($0.v, plus: true), $0.p.map { Fmt.pct1($0) } ?? ""] }; if let h = m.hedge { L.append(["The hedge", Fmt.usd(h.v, plus: true), ""]) }; if m.count > 0 { L.append([others(m.count), Fmt.usd(m.rest, plus: true), ""]) } }
        else { L += d.E.reversed().map { [$0.at, $0.t, Fmt.words($0.s), $0.v.map { Fmt.usd($0, plus: true) } ?? "", $0.p.map { Fmt.pct1($0) } ?? ""] } }
        return L
    }
    static func others(_ n: Int) -> String { n == 1 ? "1 other" : "\(n) others" }
}

struct NowScreen: View {
    @State private var app = AppState.shared
    @State private var r = NowRun(phone: false)
    @State private var q = DaysRun.shared
    @State private var W: CGFloat = 1470
    @Environment(\.showing) private var showing
    private struct Sig: Equatable { let at: Date?, day: String, beat: Int, hide: Bool, sel: Days.D? }
    var body: some View {
        let d = NowStore.shown, side = Dist.side(W), small = W < Dist.turn
        GeometryReader { g in
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    DayRow().padding(.top, -10).padding(.bottom, 36)
                    if let d { VStack(alignment: .leading, spacing: 0) {
                        NowHead(r: r)
                        ZStack(alignment: .topLeading) { NowPicture(r: r); NowHands(r: r, stir: r.stir, on: showing) }
                            .frame(height: d.mine || d.night ? min(340, max(250, g.size.height * 0.37)) : 150).padding(.top, 28)
                            .accessibilityElement().accessibilityLabel("The day as one line, with a dot for each moment. " + d.E.map { "\($0.at), \($0.t)" }.joined(separator: ". "))
                        if d.night { Others(d: d, r: r).padding(.top, 28) }
                        HStack(alignment: .top, spacing: small ? 36 : 56) {
                            NowFeed(d: d, r: r).frame(maxWidth: .infinity, alignment: .leading); NowCards(d: d).frame(width: small ? 290 : 340)
                        }.padding(.top, 44)
                    }.id(q.sel).transition(.asymmetric(insertion: .opacity, removal: .identity)) } else if q.sel != nil || NowStore.slot.missing { Late(what: q.sel == nil ? "This page" : "This day", wait: q.sel != nil).padding(.top, 16) }
                }.padding(.top, Dist.first).padding(.bottom, 96).padding(.horizontal, side)
            }.tells("now").contentMargins(.top, Dist.bar, for: .scrollIndicators)
        }
        .background { GeometryReader { q in Color.clear.onChange(of: q.size.width, initial: true) { _, w in W = w } } }
        .keeps(NowStore.acct, "now", on: showing)
        .onChange(of: Sig(at: NowStore.slot.at, day: d?.day ?? "", beat: q.sel == nil && app.moment == .open ? Live.shared.beat : 0, hide: app.hidden, sel: d == nil ? nil : q.sel), initial: true) { was, new in if let d { if was.sel != new.sel || was.day != new.day, !was.day.isEmpty { r.other(d, tag: NowStore.tag(d), still: Move.less) } else { r.take(d, tag: NowStore.tag(d), still: Move.less) } } }
        .animation(Move.go(.easeOut(duration: 0.3)), value: q.sel)
        .task(id: showing) { if showing { await q.keep() } }
        .task(id: app.at.tab == .now) { if app.at.tab != .now { try? await Task.sleep(for: .seconds(0.5)); if !Task.isCancelled, q.sel != nil { q.back(slide: false) } } }
        .task(id: q.sel) { while !Task.isCancelled, let s = q.sel, q.day == nil { await q.bring([s.iso]); try? await Task.sleep(for: .seconds(5)) } }
        .onChange(of: showing, initial: true) { _, s in if s { r.begin(still: Move.less) } else { r.leave(); r.hot = -1 } }
    }
}
/** Only when it takes long: a day is almost always here before he presses it. */
private struct Late: View {
    let what: String, wait: Bool
    @State private var on = false
    var body: some View { Text("\(what) could not be loaded. It tries again by itself.").f(.text, C.ink2).opacity(on || !wait ? 1 : 0).task { try? await Task.sleep(for: .seconds(4)); on = true } }
}
/** His account, and the sentence under it (Nik, 30 Dec: the account on top, as on Home). They go back in time with the mouse, at once. */
private struct NowHead: View {
    let r: NowRun
    @State private var app = AppState.shared
    var body: some View {
        TimelineView(.periodic(from: .now, by: 5)) { _ in
            VStack(alignment: .leading, spacing: 8) {
                HStack(alignment: .firstTextBaseline, spacing: 0) { under }.oneLine().frame(minHeight: 21, alignment: .leading)
                Text(r.title(Days.since(Days.now()))).f(.big).lineLimit(1).fixedSize().accessibilityAddTraits(.isHeader)
            }
        }
    }
    @ViewBuilder private var under: some View {
        if let d = r.d {
            let l = r.look
            if r.early, let q = d.M.first { Text(NowModel.clock(l.m)).f(.text); Text(q.n).f(.text, C.mute).padding(.leading, 9); NowPct(v: d.market(0, l.m), c: C.mute, w: .r).padding(.leading, 9) }
            else if l.live {
                if app.accts.count > 1 { Text(NowStore.acct.name).f(.text, C.icon).padding(.trailing, 9) }
                Text(Fmt.full(d.value)).f(.text, C.mute).rolls(Fmt.full(d.value), by: d.value)
                if let u = d.usd, d.when != .pre, d.when != .weekend { NowTri(v: u, flat: 0.5).padding(.leading, 9); Text("\(Fmt.usd(abs(u))) \(d.dl)").f(.text, C.mute).rolls(Fmt.usd(abs(u)), by: abs(u)).padding(.leading, abs(u) < 0.5 ? 0 : 5) }
            } else {
                let v = d.made(l.m); Text(NowModel.clock(l.m)).f(.text); if let o = d.own { Text(Fmt.full(o + v)).f(.text, C.mute).padding(.leading, 9) }
                NowTri(v: v, flat: 0.5).padding(.leading, 9); Text("\(Fmt.usd(abs(v))) at that moment").f(.text, C.mute).padding(.leading, abs(v) < 0.5 ? 0 : 5)
            }
        }
    }
}
private struct NowTri: View { let v: Double, flat: Double; var body: some View { if abs(v) >= flat { Triangle(up: v > 0).fill(v > 0 ? C.green : C.red).frame(width: 13, height: 11).alignmentGuide(.firstTextBaseline) { $0[.bottom] } } } }
private struct NowPct: View { let v: Double; var c: Color? = nil, w: Type.W = .m; var body: some View { HStack(alignment: .firstTextBaseline, spacing: 5) { NowTri(v: v, flat: 0.05); Text(Fmt.fix(abs(v), 1) + "%").f(.text, c, w) } } }

/** The other markets before the open. The mouse on a name brings its line forward. */
private struct Others: View {
    let d: NowModel, r: NowRun
    var body: some View {
        let e = r.early
        HStack(alignment: .top, spacing: 16) {
            cell { Text("Other markets").f(.note, C.mute) } b: { Text(e ? NowModel.clock(r.look.m) : d.mine ? "Before the open" : NowModel.clock(-390 + d.om)).f(.text, C.mute) }
            ForEach(Array(d.M.enumerated()), id: \.offset) { j, l in
                cell { HStack(spacing: 8) { Capsule().fill(l.c).frame(width: 12, height: 2); Text(l.n).f(.note, C.mute) } } b: { NowPct(v: d.market(j, e ? r.look.m : 0)) }
                    .contentShape(Rectangle()).onHover { r.ol = $0 ? j : -1 }.accessibilityElement(children: .combine)
            }
        }.accessibilityElement(children: .contain).accessibilityLabel("Other markets before the open")
    }
    private func cell<A: View, B: View>(@ViewBuilder _ a: () -> A, @ViewBuilder b: () -> B) -> some View { VStack(alignment: .leading, spacing: 4) { a(); b() }.oneLine().frame(maxWidth: .infinity, alignment: .leading) }
}

/** A step that is ready, and the list that adds up. Before the open: what already moved, the newest on top. */
private struct NowFeed: View {
    let d: NowModel, r: NowRun
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let m = d.list {
                if !d.step.isEmpty { steps.padding(.bottom, 36) }
                head(d.when == .post || d.when == .past ? "What made the day" : "Today so far"); NowList(m: m, day: d.when == .past ? "" : d.dl, r: r).padding(.top, 8)
            } else {
                head(d.h); if !d.step.isEmpty { steps.padding(.top, 20).padding(.bottom, 8) }
                if d.E.isEmpty { Text(d.none).f(.text, C.ink2).wraps().padding(.top, 16) } else { VStack(spacing: 0) { ForEach(Array(d.E.enumerated().reversed()), id: \.element.id) { i, e in NowRow(e: e, new: i == d.E.count - 1, lit: r.look.on == i) { r.hot = $0 ? i : -1 } } }.padding(.top, 12) }
            }
        }
    }
    private func head(_ t: String) -> some View { Text(t).f(.title).oneLine().accessibilityAddTraits(.isHeader) }
    private var steps: some View { VStack(spacing: 8) { ForEach(d.step, id: \.k) { Ready(s: $0) } } }
    private struct Ready: View {
        let s: NowModel.Step1
        var body: some View {
            Button { NowStore.open(s.k) } label: { HStack(spacing: 20) { Text("\(s.n), step ready").f(.text, Color(0x161616), .s); Spacer(minLength: 0); Text("Buy \(Fmt.num(s.q)) \(s.q == 1 ? "share" : "shares")").f(.text, Color(0x161616), .s) }.oneRow().padding(.vertical, 18).padding(.horizontal, 22).background(C.yellow, in: RoundedRectangle(cornerRadius: 18, style: .continuous)) }
                .buttonStyle(Press()).contextMenu { CoMenuView(t: s.k) }
        }
    }
}
/** What made the day. All rows together are exactly the number on top. The mouse on a row lights its dot on the line, a press opens the company. */
private struct NowList: View {
    let m: NowModel.Made, day: String, r: NowRun
    @State private var more = false
    @State private var app = AppState.shared
    var body: some View {
        let open = more, on = r.look.on, lit = r.d.flatMap { on >= 0 && $0.E.indices.contains(on) ? $0.E[on].k : nil }
        VStack(alignment: .leading, spacing: 0) {
            VStack(spacing: 0) {
                ForEach(Array(m.rows.enumerated()), id: \.element.k) { i, x in
                    Row(k: x.k, first: i == 0, hot: hot) { over in name(x.n, over); note(x.only.isEmpty ? "Shares \(Fmt.usd(x.sh, plus: true)), options \(Fmt.usd(x.op, plus: true))" : x.only) } mid: { What(e: x.ev, on: lit == x.k) } end: { amount(x.v); if let p = x.p { note(Fmt.pct1(p)) } }
                }
                if let h = m.hedge { Row(k: nil, first: m.rows.isEmpty, hot: hot) { _ in name("The hedge", false); note("QQQ sold, and its calls") } mid: { What(e: h.ev, on: lit == "hedge") } end: { amount(h.v) } }
                if m.count > 0 {
                    if m.L.isEmpty { Row(k: nil, hot: hot) { _ in name(NowStore.others(m.count), false) } mid: { EmptyView() } end: { amount(m.rest) } }
                    else {
                        Row(k: nil, press: { withAnimation(Move.go(Move.ease(0.6))) { more.toggle() } }, hot: hot) { over in name(NowStore.others(m.count), over); note(open ? "Click to close" : "Click to see more") } mid: { EmptyView() } end: { amount(m.rest) }
                        VStack(spacing: 0) {
                            ForEach(m.L, id: \.k) { x in Little(k: x.k, n: x.n, v: x.v, hot: hot) }
                            if m.few > 0 { Little(k: nil, n: "\(m.few) smaller \(m.few == 1 ? "one" : "ones")", v: m.fv, hot: hot) }
                        }.padding(.bottom, 12).fixedSize(horizontal: false, vertical: true).frame(height: open ? nil : 0, alignment: .top).clipped().opacity(open ? 1 : 0).allowsHitTesting(open).accessibilityHidden(!open)
                    }
                }
                Hair(color: .white.opacity(0.2)); HStack { Text((app.accts.count > 1 ? NowStore.acct.name : "All of it") + (day.isEmpty ? "" : ", \(day)")); Spacer(minLength: 16); Text(Fmt.usd(m.total, plus: true)).rolls(Fmt.usd(m.total, plus: true), by: m.total) }.f(.text, nil, .s).oneRow().padding(.vertical, 12).accessibilityElement(children: .combine)
            }
            if !m.also.isEmpty {
                Text(day.isEmpty ? "Also that day" : "Also today").f(.note, C.mute).oneLine().padding(.top, 28).padding(.bottom, 6).accessibilityAddTraits(.isHeader)
                ForEach(m.also, id: \.k) { x in Row(k: x.k, first: true, pad: 7, hot: hot) { over in name(x.n, over) } mid: { What(e: x.ev, on: lit == x.k) } end: { if let p = x.p { note(Fmt.pct1(p)) } } }
            }
        }
    }
    private func hot(_ k: String, _ on: Bool) { r.hot = on ? r.d?.E.firstIndex { $0.k == k } ?? -1 : -1 }
    private func name(_ t: String, _ over: Bool) -> some View { Text(t).f(.text, over ? .white : nil, .m) }
    private func note(_ t: String) -> some View { Text(t).f(.note, C.mute) }
    private func amount(_ v: Double) -> some View { let t = Fmt.usd(v, plus: true); return Text(t).f(.text, v.rounded() == 0 ? C.mute : C.pop(v), .m).rolls(t, by: v) }
    /** The dot and the few gray words. */
    private struct What: View {
        let e: NowModel.Ev?, on: Bool
        var body: some View { if let e { HStack(spacing: 9) { Circle().fill(e.good ? C.green : C.red).frame(width: 7, height: 7); Text(e.t).f(.note, on ? C.ink : C.ink2) }.animation(.easeOut(duration: 0.2), value: on) } }
    }
    private struct Row<A: View, B: View, E: View>: View {
        let k: String?; var first = false, pad: CGFloat = 12, press: (() -> Void)?; let hot: (String, Bool) -> Void
        @ViewBuilder let a: (Bool) -> A; @ViewBuilder let mid: () -> B; @ViewBuilder let end: () -> E
        @State private var over = false
        var body: some View {
            VStack(spacing: 0) {
                if !first { Hair() }
                if k != nil || press != nil { Button { if let press { press() } else if let k { NowStore.open(k) } } label: { line }.buttonStyle(Press()).onHover { over = $0; if let k { hot(k, $0) } }.animation(.easeOut(duration: 0.16), value: over).contextMenu { if let k { CoMenuView(t: k) } } } else { line }
            }
        }
        private var line: some View {
            HStack(spacing: 16) {
                VStack(alignment: .leading, spacing: 2) { a(over) }.oneLine().frame(maxWidth: .infinity, alignment: .leading)
                mid().oneLine().frame(width: 190, alignment: .leading); VStack(alignment: .trailing, spacing: 2) { end() }.oneLine().frame(width: 72, alignment: .trailing)
            }.padding(.vertical, pad).contentShape(Rectangle()).accessibilityElement(children: .combine)
        }
    }
    private struct Little: View {
        let k: String?, n: String, v: Double, hot: (String, Bool) -> Void
        @State private var over = false
        var body: some View { if let k { Button { NowStore.open(k) } label: { line }.buttonStyle(Press()).onHover { over = $0; hot(k, $0) }.contextMenu { CoMenuView(t: k) } } else { line } }
        private var line: some View { HStack { Text(n); Spacer(minLength: 16); Text(Fmt.usd(v, plus: true)) }.f(.note, k == nil ? C.mute : over ? C.ink : C.ink2).oneRow().padding(.vertical, 7).contentShape(Rectangle()).accessibilityElement(children: .combine) }
    }
}
private struct NowRow: View {
    let e: NowModel.Moment1, new: Bool, lit: Bool, hot: (Bool) -> Void
    @State private var over = false
    var body: some View {
        let v = e.v.flatMap { $0.rounded() == 0 ? nil : $0 }, on = over || lit
        Button { NowStore.open(e.k) } label: {
            VStack(spacing: 0) {
                if !new { Hair() }
                HStack(spacing: 20) {
                    Text(e.at).f(.note, new ? C.ink : C.mute).oneLine().frame(width: 84, alignment: .leading)
                    Circle().fill(lit ? C.yellow : new ? C.ink : .clear).overlay { if !lit, !new { Circle().strokeBorder(C.mute, lineWidth: 1.75) } }.frame(width: 10, height: 10)
                    VStack(alignment: .leading, spacing: 2) { Text(e.t).f(.text, nil, .m); Text(Fmt.words(e.s)).f(.note, C.mute) }.oneLine()
                    Spacer(minLength: 0)
                    VStack(alignment: .trailing, spacing: 2) { if let v { Text(Fmt.usd(v, plus: true)).f(.text, C.pop(v), .m) }; if let p = e.p { if v != nil { Text(Fmt.pct1(p)).f(.note, C.mute) } else { Text(Fmt.pct1(p)).f(.text, nil, .m) } } }.oneLine()
                }.frame(height: 72)
            }.background { LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .white.opacity(0.04), location: 0.1), .init(color: .white.opacity(0.04), location: 0.9), .init(color: .clear, location: 1)], startPoint: .leading, endPoint: .trailing).opacity(on ? 1 : 0) }.contentShape(Rectangle())
        }
        .buttonStyle(Press(to: 1)).onHover { over = $0; hot($0) }.animation(.easeOut(duration: 0.2), value: on).contextMenu { if e.k != "hedge" { CoMenuView(t: e.k) } }.accessibilityElement(children: .combine).accessibilityHint("Opens \(e.n)")
    }
}

/** Beside the list: what comes, what stands close to a line, and he against the market. */
private struct NowCards: View {
    let d: NowModel
    var body: some View {
        VStack(spacing: 16) {
            if !d.next.isEmpty { Card(l: "Coming up") { TimelineView(.periodic(from: .now, by: 5)) { _ in VStack(alignment: .leading, spacing: 18) { ForEach(Array(d.next.enumerated()), id: \.offset) { _, x in coming(x) } } }.padding(.top, 18) } }
            if !d.near.isEmpty { Card(l: "Close to") { VStack(alignment: .leading, spacing: 18) { ForEach(d.near, id: \.k) { Close(x: $0) } }.padding(.top, 18) } }
            if let x = d.vs { Card(l: "Against the market") {
                let top = max(1e-9, x.b.max() ?? 1)
                VStack(spacing: 0) { ForEach(0..<2, id: \.self) { i in HStack(spacing: 10) { Text(i == 0 ? "You" : "QQQ").f(.note, C.mute).frame(width: 44, alignment: .leading); GeometryReader { g in Capsule().fill(i == 0 ? C.ink : Color(0x4A4B50)).frame(width: max(2, g.size.width * 0.7 * x.b[i] / top)) }.frame(height: 8) }.frame(height: 24) } }.padding(.top, 14).accessibilityHidden(true)
                Text(x.t).f(.title).oneLine().padding(.top, 12); Text(x.s).f(.note, C.mute).wraps().padding(.top, 2)
            } }
        }
    }
    private func coming(_ x: NowModel.Next1) -> some View {
        let now = Days.since(Days.now()), s = x.m.flatMap { d.when != .pre && $0 > now ? "In \(NowModel.until(($0 - now).rounded(.up)))" : nil } ?? x.s
        return HStack(alignment: .firstTextBaseline, spacing: 12) { Text(x.w).f(.note, x.y ? C.yellow : C.mute).oneLine().frame(width: 68, alignment: .leading); VStack(alignment: .leading, spacing: 2) { Text(x.t).f(.text, nil, .m).wraps(); Text(s).f(.note, C.mute).wraps() } }.accessibilityElement(children: .combine)
    }
    private struct Close: View {
        let x: NowModel.Near1
        @State private var over = false
        var body: some View {
            Button { NowStore.open(x.k) } label: { HStack(alignment: .top, spacing: 16) { VStack(alignment: .leading, spacing: 2) { Text(x.n).f(.text, over ? .white : nil, .m); Text(x.s).f(.note, C.mute) }.oneLine(); Spacer(minLength: 0); Text(NowModel.away(x.p)).f(.text, C.ink2).oneLine() }.contentShape(Rectangle()) }
                .buttonStyle(Press()).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).contextMenu { CoMenuView(t: x.k) }.accessibilityElement(children: .combine).accessibilityHint("Opens \(x.n)")
        }
    }
    private struct Card<V: View>: View {
        let l: String; @ViewBuilder let v: () -> V
        var body: some View { VStack(alignment: .leading, spacing: 0) { Text(l).f(.note, C.mute).oneLine(); v() }.frame(maxWidth: .infinity, alignment: .leading).padding(EdgeInsets(top: 24, leading: 26, bottom: 26, trailing: 26)).background(C.card, in: RoundedRectangle(cornerRadius: 24, style: .continuous)).overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(C.ring, lineWidth: 1)) }
    }
}

/** The clock of the picture, and the mouse on it. A press on a dot opens the company. */
private struct NowHands: NSViewRepresentable {
    let r: NowRun, stir: Int, on: Bool
    func makeNSView(context: Context) -> V { let v = V(); v.r = r; v.on = on; return v }
    func updateNSView(_ v: V, context: Context) { _ = stir; v.on = on; v.wake() }
    final class V: NSView {
        var r: NowRun?, on = false
        private var link: CADisplayLink?, last = 0.0
        #if DEBUG
        private var fake: Timer?
        #endif
        override var isFlipped: Bool { true }
        override var mouseDownCanMoveWindow: Bool { false }
        override func acceptsFirstMouse(for e: NSEvent?) -> Bool { true }
        override func viewDidMoveToWindow() { link?.invalidate(); link = nil; guard window != nil else { return }; link = displayLink(target: self, selector: #selector(step(_:))); link?.add(to: .main, forMode: .common); link?.isPaused = true; wake() }
        func wake() {
            guard on else { return }
            #if DEBUG
            if Debug.url != nil { if fake == nil { fake = Timer.scheduledTimer(withTimeInterval: 1 / 60, repeats: true) { [weak self] t in MainActor.assumeIsolated { guard let self, self.on, self.window != nil, self.r?.tick(1 / 60) ?? false else { t.invalidate(); self?.fake = nil; return } } } }; return }
            #endif
            if link?.isPaused ?? false { last = 0; link?.isPaused = false }
        }
        /** Behind another page or another window nothing runs, and when nothing moves the clock sleeps. */
        @objc private func step(_ l: CADisplayLink) {
            guard on, window?.occlusionState.contains(.visible) ?? false else { last = 0; if !on { l.isPaused = true }; return }
            let dt = last == 0 ? 0 : min(0.1, l.targetTimestamp - last); last = l.targetTimestamp; if !(r?.tick(dt) ?? false), dt > 0 { l.isPaused = true; last = 0 }
        }
        override func updateTrackingAreas() { trackingAreas.forEach(removeTrackingArea); addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseMoved, .mouseEnteredAndExited, .activeInActiveApp, .inVisibleRect], owner: self)); super.updateTrackingAreas() }
        /** A small tick at every moment the hand comes to. */
        private func hand(_ e: NSEvent) { let was = r?.picked; r?.hand(convert(e.locationInWindow, from: nil).x); if let p = r?.picked, p != was { Haptic.tick() } }
        override func mouseMoved(with e: NSEvent) { hand(e); (r?.picked != nil ? NSCursor.pointingHand : .arrow).set() }
        override func mouseEntered(with e: NSEvent) { mouseMoved(with: e) }
        override func mouseExited(with e: NSEvent) { NSCursor.arrow.set(); r?.leave() }
        override func mouseDown(with e: NSEvent) { hand(e) }
        override func mouseDragged(with e: NSEvent) { hand(e) }
        override func mouseUp(with e: NSEvent) { if e.clickCount == 1, let i = r?.picked, let d = r?.d, d.E.indices.contains(i) { NowStore.open(d.E[i].k) } }
        override func scrollWheel(with e: NSEvent) { nextResponder?.scrollWheel(with: e) }
        override func isAccessibilityElement() -> Bool { false }
    }
}
