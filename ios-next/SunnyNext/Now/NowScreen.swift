// Right now on the phone: the day as one line, and what touched his account today. The measures are the design's for the phone (right-now.js, `ph`).
// The line, the dots and the rings are drawn in NowDraw, the same file as on the Mac. A finger on the line goes back in time. It only shows.
import SwiftUI

/** The words in the picture: 15, as the design writes them on this page. */
extension Size { static let now = Size.text }

nonisolated extension Days {
    /** Minutes after 9:30 in New York, with the seconds. */
    static func since(_ t: Date) -> Double { let c = cal.dateComponents([.hour, .minute, .second], from: t); return Double(c.hour! * 60 + c.minute! - 570) + Double(c.second!) / 60 }
}

/** The finished days on this phone, beside the pages. */
nonisolated enum NowKeep {
    static func write(_ a: String, _ d: String, _ t: Data) { try? t.write(to: Kept.url(a, "day-\(d)"), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
    static func read(_ a: String, _ d: String) -> Data? { try? Data(contentsOf: Kept.url(a, "day-\(d)")) }
}
/** Only for checking: the days of the test pages (-fx). */
nonisolated enum NowTest { static func days(_ a: String) -> J? { Debug.fx.map { p in (try? Data(contentsOf: URL(fileURLWithPath: p).appending(path: "saved_days.json"))).flatMap { J(data: $0) }?[a] ?? J([Any]()) } } }

enum NowStore {
    /** Always everything he has: this page has no account to pick. */
    static var acct: Acct { AppState.shared.every }
    static var slot: Slot<NowModel> { Pages.shared.slot(acct, "now", NowModel.self) }
    /** The hedge check leads to Sundial, everything else to the company's own page. */
    static func open(_ k: String) { if k == "hedge" { let a = AppState.shared; a.acct = a.every; a.go(.sundial); a.sundial = .forecast } else { Nav.shared.open(.company(k)) } }
}

struct NowScreen: View, Equatable {
    let on: Bool
    nonisolated static func == (a: Self, b: Self) -> Bool { a.on == b.on }
    @State private var app = AppState.shared
    @State private var nav = Nav.shared
    @State private var r = NowRun(phone: true)
    @State private var clock = NowClock()
    @State private var q = DaysRun.shared
    @State private var pos = ScrollPosition(y: Debug.y)
    @State private var line = false
    @Environment(\.scenePhase) private var phase
    private struct Sig: Equatable { let at: Date?, day: String, hide: Bool, sel: Days.D? }
    var body: some View {
        let d = q.sel == nil ? NowStore.slot.m : q.day, here = on && nav.pile.isEmpty && phase != .background
        ZStack(alignment: .top) {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    DayRow().padding(.top, 4).padding(.bottom, 28)
                    if let d { VStack(alignment: .leading, spacing: 0) {
                        NowHead(r: r)
                        NowPicture(r: r).frame(height: d.mine || d.night ? 250 : 150).contentShape(Rectangle()).gesture(Hold(move: hand)).gesture(Scrub { p, down in hand(p.x, down) }).padding(.top, 20)
                            .accessibilityElement().accessibilityLabel("The day as one line, with a dot for each moment. " + d.E.map { "\($0.at), \($0.t)" }.joined(separator: ". "))
                        if d.list != nil, !d.step.isEmpty { Steps(d: d).padding(.top, 20) }
                        if d.night { Others(d: d, r: r).padding(.top, 24) }
                        NowFeed(d: d, r: r).padding(.top, 40)
                        NowCards(d: d).padding(.top, 36)
                    }.id(q.sel).transition(.asymmetric(insertion: .opacity, removal: .identity)) } else if q.sel != nil || NowStore.slot.missing { Late(what: q.sel == nil ? "This page" : "This day", wait: q.sel != nil).padding(.top, 16) }
                }.padding(.horizontal, 20).padding(.top, TopBack.START).padding(.bottom, 128).containerRelativeFrame(.horizontal, alignment: .leading)
            }
            .scrollIndicators(.hidden).scrollPosition($pos)
            .onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > 2 } action: { _, l in line = l }
            NowTop(line: line)
        }
        .ignoresSafeArea()
        .keeps(NowStore.acct, "now", NowModel.self, on: on)
        .onChange(of: app.topNow) { q.back(slide: true); withAnimation(Move.go(Move.page)) { pos.scrollTo(edge: .top) } }
        .onChange(of: Sig(at: NowStore.slot.at, day: d?.day ?? "", hide: app.hide, sel: d == nil ? nil : q.sel), initial: true) { was, new in if let d { if was.sel != new.sel || was.day != new.day, !was.day.isEmpty { r.other(d, tag: "", still: Move.less) } else { r.take(d, tag: "", still: Move.less) } } }
        .animation(Move.go(.easeOut(duration: 0.3)), value: q.sel)
        .task(id: on) { if on { await q.keep() } else { try? await Task.sleep(for: .seconds(0.5)); if !Task.isCancelled, q.sel != nil { q.back(slide: false) } } }
        .task(id: q.sel) { while !Task.isCancelled, let s = q.sel, q.day == nil { await q.bring([s.iso]); try? await Task.sleep(for: .seconds(5)) } }
        .onChange(of: here, initial: true) { clock.on = here; if here { r.begin(still: Move.less) } else { r.leave() } }
        .onChange(of: r.stir, initial: true) { clock.run(r) }
    }
    private func hand(_ x: CGFloat, _ down: Bool) { if down { r.hand(x) } else { r.leave() } }
}
/** Only when it takes long: a day is almost always here before he presses it. */
private struct Late: View {
    let what: String, wait: Bool
    @State private var on = false
    var body: some View { Text("\(what) could not be loaded. It tries again by itself.").f(.name, C.ink2, .r).wraps().opacity(on || !wait ? 1 : 0).task { try? await Task.sleep(for: .seconds(4)); on = true } }
}
/** The clock of the picture. It sleeps when nothing moves, and behind another page. */
private final class NowClock {
    private var link: CADisplayLink?, last: CFTimeInterval = 0; private weak var r: NowRun?
    var on = false { didSet { if !on { stop() } else if !oldValue, let r { run(r) } } }
    private final class Weak: NSObject { weak var c: NowClock?; init(_ c: NowClock) { self.c = c }; @objc func tick(_ l: CADisplayLink) { if let c { c.tick(l) } else { l.invalidate() } } }
    func run(_ q: NowRun) { r = q; guard on, link == nil else { return }; let l = CADisplayLink(target: Weak(self), selector: #selector(Weak.tick(_:))); l.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 120, preferred: 120); l.add(to: .main, forMode: .common); link = l; last = 0 }
    private func stop() { link?.invalidate(); link = nil; last = 0 }
    private func tick(_ l: CADisplayLink) { let dt = last > 0 ? min(0.1, l.timestamp - last) : 0; last = l.timestamp; if !(r?.tick(dt) ?? false), dt > 0 { stop() } }
}
/** A finger that rests on the line for a moment. Then it may go anywhere; a finger that moves up or down before that scrolls the page. */
private struct Hold: UIGestureRecognizerRepresentable {
    let move: (CGFloat, Bool) -> Void
    func makeUIGestureRecognizer(context: Context) -> UILongPressGestureRecognizer { let g = UILongPressGestureRecognizer(); g.minimumPressDuration = 0.12; g.allowableMovement = 8; return g }
    func handleUIGestureRecognizerAction(_ g: UILongPressGestureRecognizer, context: Context) { move(context.converter.localLocation.x, g.state == .began || g.state == .changed) }
}
/** The bar on top: always both accounts, so there is no arrow. */
private struct NowTop: View {
    let line: Bool
    @State private var app = AppState.shared
    var body: some View { ZStack(alignment: .top) { TopBack(line: line); HStack(spacing: 10) { Logo(size: 26); Text(app.every.name).f(.part).oneLine(); Spacer(); Bell() }.frame(height: 44).padding(.leading, 20).padding(.trailing, 10).padding(.top, 60) } }
}

/** His account, and the sentence under it (Nik, 30 Dec: the account on top, as on Home). They go back in time with the finger, at once. Two lines have room, so the picture never moves. */
private struct NowHead: View {
    let r: NowRun
    @State private var app = AppState.shared
    var body: some View {
        TimelineView(.periodic(from: .now, by: 5)) { _ in
            VStack(alignment: .leading, spacing: 0) {
                ViewThatFits(in: .horizontal) { under(true); under(false) }
                Text(r.title(Days.since(Days.now()))).f(.title).wraps().frame(minHeight: 58, alignment: .topLeading).padding(.top, 8).accessibilityAddTraits(.isHeader)
            }.frame(maxWidth: .infinity, alignment: .leading)
        }
    }
    /** With his largest text the name of the accounts, which stands on top already, makes room first. */
    private func under(_ name: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 0) {
            if let d = r.d {
                let l = r.look
                if r.early, let q = d.M.first { Text(NowModel.clock(l.m)).f(.name, nil, .r); Text(q.n).f(.name, C.mute, .r).padding(.leading, 9); NowPct(v: d.market(0, l.m), z: .name, c: C.mute, w: .r).padding(.leading, 9) }
                else if l.live {
                    if name, app.accts.count > 1 { Text(NowStore.acct.name).f(.name, C.icon, .r).padding(.trailing, 9) }
                    Text(Fmt.full(d.value)).f(.name, C.mute, .r)
                    if let u = d.usd, d.when != .pre, d.when != .weekend { NowTri(v: u, flat: 0.5).padding(.leading, 9); Text("\(Fmt.usd(abs(u))) \(d.dl)").f(.name, C.mute, .r).padding(.leading, abs(u) < 0.5 ? 0 : 5) }
                } else {
                    let v = d.made(l.m); Text(NowModel.clock(l.m)).f(.name, nil, .r); if let o = d.own { Text(Fmt.full(o + v)).f(.name, C.mute, .r).padding(.leading, 9) }
                    NowTri(v: v, flat: 0.5).padding(.leading, 9); Text(Fmt.usd(abs(v))).f(.name, C.mute, .r).padding(.leading, abs(v) < 0.5 ? 0 : 5)
                }
            }
        }.oneLine().frame(minHeight: 22, alignment: .leading)
    }
}
private struct NowTri: View { let v: Double, flat: Double; var body: some View { if abs(v) >= flat { Triangle(up: v > 0).fill(v > 0 ? C.green : C.red).frame(width: 13, height: 11).alignmentGuide(.firstTextBaseline) { $0[.bottom] } } } }
private struct NowPct: View { let v: Double; var z: Size = .name, c: Color? = nil, w: Type.W = .m; var body: some View { HStack(alignment: .firstTextBaseline, spacing: 5) { NowTri(v: v, flat: 0.05); Text(Fmt.fix(abs(v), 1) + "%").f(z, c, w) } } }

/** The other markets before the open, two in a row. A press on one brings its line forward, a second one lets it go. */
private struct Others: View {
    let d: NowModel, r: NowRun
    var body: some View {
        let e = r.early
        VStack(alignment: .leading, spacing: 18) {
            HStack(alignment: .firstTextBaseline) { Text("Other markets").f(.text, C.mute).oneLine(); Spacer(minLength: 12); Text(e ? NowModel.clock(r.look.m) : d.mine ? "Before the open" : NowModel.clock(-390 + d.om)).f(.text, C.mute).oneLine() }
            ForEach(Array(stride(from: 0, to: d.M.count, by: 2)), id: \.self) { i in
                HStack(alignment: .top, spacing: 20) { cell(i, e); if i + 1 < d.M.count { cell(i + 1, e) } else { Color.clear.frame(maxWidth: .infinity, maxHeight: 1) } }
            }
        }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .contain).accessibilityLabel("Other markets before the open")
    }
    private func cell(_ j: Int, _ e: Bool) -> some View {
        let l = d.M[j]
        return Button { r.ol = r.ol == j ? -1 : j } label: {
            VStack(alignment: .leading, spacing: 4) { HStack(spacing: 8) { Capsule().fill(r.ol == j ? C.ink : l.c).frame(width: 12, height: 2); Text(l.n).f(.text, r.ol == j ? C.ink : C.mute) }; NowPct(v: d.market(j, e ? r.look.m : 0)) }.oneLine().frame(maxWidth: .infinity, alignment: .leading)
        }.buttonStyle(Press()).accessibilityElement(children: .combine)
    }
}

/** The steps to cover that are ready, in yellow. */
private struct Steps: View {
    let d: NowModel
    var body: some View { VStack(spacing: 8) { ForEach(d.step, id: \.k) { Ready(s: $0) } } }
    private struct Ready: View {
        let s: NowModel.Step1
        var body: some View {
            Button { NowStore.open(s.k) } label: {
                ViewThatFits(in: .horizontal) { HStack(alignment: .firstTextBaseline, spacing: 14) { what; Spacer(minLength: 0); buy }; VStack(alignment: .leading, spacing: 2) { what; buy } }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 16).padding(.horizontal, 18).background(C.yellow, in: RoundedRectangle(cornerRadius: 16))
            }.buttonStyle(Press())
        }
        private var what: some View { Text("\(s.n), step ready").f(.name, Color(0x161616), .s).oneLine() }
        private var buy: some View { Text("Buy \(Fmt.num(s.q)) \(s.q == 1 ? "share" : "shares")").f(.name, Color(0x161616), .s).oneLine() }
    }
}
/** The list that adds up. Before the open: what already moved, the newest on top. */
private struct NowFeed: View {
    let d: NowModel, r: NowRun
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(d.list == nil ? d.h : d.when == .post || d.when == .past ? "What made the day" : "Today so far").f(.say, nil, .s).wraps().accessibilityAddTraits(.isHeader)
            if let m = d.list { NowList(m: m, day: d.when == .past ? "" : d.dl, r: r).padding(.top, 8) } else {
                if !d.step.isEmpty { Steps(d: d).padding(.top, 20).padding(.bottom, 8) }
                if d.E.isEmpty { Text(d.none).f(.name, C.ink2, .r).wraps().padding(.top, 16) } else { VStack(spacing: 0) { ForEach(Array(d.E.enumerated().reversed()), id: \.element.id) { i, e in NowRow(e: e, new: i == d.E.count - 1) } }.padding(.top, 2) }
            }
        }
    }
}
/** What made the day. All rows together are exactly the number on top. A tap on a row opens the company. */
private struct NowList: View {
    let m: NowModel.Made, day: String, r: NowRun
    @State private var more = false
    @State private var app = AppState.shared
    var body: some View {
        let open = more, others = m.count == 1 ? "1 other" : "\(m.count) others"
        VStack(alignment: .leading, spacing: 0) {
            VStack(spacing: 0) {
                ForEach(Array(m.rows.enumerated()), id: \.element.k) { i, x in
                    if i > 0 { Hair() }
                    Button { NowStore.open(x.k) } label: { row(x.n, x.only.isEmpty ? "Shares \(Fmt.usd(x.sh, plus: true)), options \(Fmt.usd(x.op, plus: true))" : x.only, x.ev, x.v, x.p) }.buttonStyle(RowPress(radius: 0)).accessibilityHint("Opens \(x.n)")
                }
                if let h = m.hedge { if !m.rows.isEmpty { Hair() }; row("The hedge", "QQQ sold, and its calls", h.ev, h.v, nil) }
                if m.count > 0 {
                    Hair()
                    if m.L.isEmpty { row(others, nil, nil, m.rest, nil) } else {
                        Button { withAnimation(Move.go(.timingCurve(0.32, 0.72, 0, 1, duration: 0.6))) { more.toggle() } } label: { row(others, open ? "Tap to close" : "Tap to see more", nil, m.rest, nil) }.buttonStyle(RowPress(radius: 0))
                        VStack(spacing: 0) {
                            ForEach(m.L, id: \.k) { x in Button { NowStore.open(x.k) } label: { little(x.n, x.v, C.ink2) }.buttonStyle(RowPress(radius: 0)) }
                            if m.few > 0 { little("\(m.few) smaller \(m.few == 1 ? "one" : "ones")", m.fv, C.mute) }
                        }.padding(.bottom, 12).fixedSize(horizontal: false, vertical: true).frame(height: open ? nil : 0, alignment: .top).clipped().opacity(open ? 1 : 0).allowsHitTesting(open).accessibilityHidden(!open)
                    }
                }
                Hair(color: .white.opacity(0.2))
                HStack(alignment: .firstTextBaseline, spacing: 14) { Text((app.accts.count > 1 ? NowStore.acct.name : "All of it") + (day.isEmpty ? "" : ", \(day)")).wraps(); Spacer(minLength: 0); Text(Fmt.usd(m.total, plus: true)).oneLine() }.f(.name, nil, .s).padding(.vertical, 18).accessibilityElement(children: .combine)
            }
            if !m.also.isEmpty {
                Text(day.isEmpty ? "Also that day" : "Also today").f(.text, C.mute).oneLine().padding(.top, 28).padding(.bottom, 6).accessibilityAddTraits(.isHeader)
                ForEach(m.also, id: \.k) { x in
                    Button { NowStore.open(x.k) } label: { HStack(alignment: .top, spacing: 14) { VStack(alignment: .leading, spacing: 5) { Text(x.n).f(.name).wraps(); What(e: x.ev) }.frame(maxWidth: .infinity, alignment: .leading); if let p = x.p { Text(Fmt.pct1(p)).f(.text, C.mute).oneLine() } }.multilineTextAlignment(.leading).padding(.vertical, 12).accessibilityElement(children: .combine) }.buttonStyle(RowPress(radius: 0)).accessibilityHint("Opens \(x.n)")
                }
            }
        }
    }
    /** The name, how its shares and its options did, what happened; on the right the amount and the move of the stock. */
    private func row(_ n: String, _ s: String?, _ e: NowModel.Ev?, _ v: Double, _ p: Double?) -> some View {
        HStack(alignment: .top, spacing: 14) {
            VStack(alignment: .leading, spacing: 0) { Text(n).f(.name); if let s { Text(s).f(.text, C.mute).padding(.top, 2) }; if let e { What(e: e).padding(.top, 5) } }.wraps().multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
            VStack(alignment: .trailing, spacing: 2) { Text(Fmt.usd(v, plus: true)).f(.name, v.rounded() == 0 ? C.mute : C.pop(v)); if let p { Text(Fmt.pct1(p)).f(.text, C.mute) } }.oneLine()
        }.padding(.vertical, 18).accessibilityElement(children: .combine)
    }
    private func little(_ n: String, _ v: Double, _ c: Color) -> some View { HStack(alignment: .firstTextBaseline, spacing: 14) { Text(n).wraps(); Spacer(minLength: 0); Text(Fmt.usd(v, plus: true)).oneLine() }.f(.text, c).padding(.vertical, 9).accessibilityElement(children: .combine) }
    /** The dot and the few gray words. */
    private struct What: View { let e: NowModel.Ev; var body: some View { HStack(alignment: .firstTextBaseline, spacing: 9) { Circle().fill(e.good ? C.green : C.red).frame(width: 7, height: 7).alignmentGuide(.firstTextBaseline) { $0[.bottom] + 2 }; Text(e.t).f(.text, C.ink2).wraps() } } }
}
private struct NowRow: View {
    let e: NowModel.Moment1, new: Bool
    var body: some View {
        let v = e.v.flatMap { $0.rounded() == 0 ? nil : $0 }
        Button { NowStore.open(e.k) } label: {
            VStack(alignment: .leading, spacing: 0) {
                if !new { Hair() }
                Text(e.at).f(.text, new ? C.ink : C.mute).oneLine().padding(.top, 18)
                HStack(alignment: .top, spacing: 14) {
                    VStack(alignment: .leading, spacing: 2) { Text(e.t).f(.name); if !e.s.isEmpty { Text(Fmt.words(e.s)).f(.text, C.mute) } }.wraps().multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
                    VStack(alignment: .trailing, spacing: 2) { if let v { Text(Fmt.usd(v, plus: true)).f(.name, C.pop(v)) }; if let p = e.p { if v != nil { Text(Fmt.pct1(p)).f(.text, C.mute) } else { Text(Fmt.pct1(p)).f(.name) } } }.oneLine()
                }.padding(.top, 4).padding(.bottom, 18)
            }
        }
        .buttonStyle(RowPress(radius: 0)).accessibilityElement(children: .combine).accessibilityHint("Opens \(e.n)")
    }
}

/** Under the list: what comes, what stands close to a line, and he against the market. */
private struct NowCards: View {
    let d: NowModel
    var body: some View {
        VStack(spacing: 16) {
            if !d.next.isEmpty { Card(l: "Coming up") { TimelineView(.periodic(from: .now, by: 5)) { _ in VStack(alignment: .leading, spacing: 18) { ForEach(Array(d.next.enumerated()), id: \.offset) { _, x in coming(x) } } }.padding(.top, 18) } }
            if !d.near.isEmpty { Card(l: "Close to") { VStack(alignment: .leading, spacing: 18) { ForEach(d.near, id: \.k) { x in
                Button { NowStore.open(x.k) } label: { HStack(alignment: .top, spacing: 14) { VStack(alignment: .leading, spacing: 2) { Text(x.n).f(.name); Text(x.s).f(.text, C.mute) }.wraps().multilineTextAlignment(.leading); Spacer(minLength: 0); Text(NowModel.away(x.p)).f(.name, C.ink2, .r).oneLine() } }.buttonStyle(Press()).accessibilityElement(children: .combine).accessibilityHint("Opens \(x.n)")
            } }.padding(.top, 18) } }
            if let x = d.vs { Card(l: "Against the market") {
                let top = max(1e-9, x.b.max() ?? 1)
                VStack(spacing: 0) { ForEach(0..<2, id: \.self) { i in HStack(spacing: 10) { Text(i == 0 ? "You" : "QQQ").f(.text, C.mute).oneLine().frame(minWidth: 44, alignment: .leading); GeometryReader { g in Capsule().fill(i == 0 ? C.ink : Color(0x4A4B50)).frame(width: max(2, g.size.width * 0.7 * x.b[i] / top)) }.frame(height: 8) }.frame(minHeight: 26) } }.padding(.top, 14).accessibilityHidden(true)
                Text(x.t).f(.say, nil, .s).wraps().padding(.top, 12); Text(x.s).f(.text, C.mute).wraps().padding(.top, 2)
            } }
        }
    }
    private func coming(_ x: NowModel.Next1) -> some View {
        let now = Days.since(Days.now()), s = x.m.flatMap { d.when != .pre && $0 > now ? "In \(NowModel.until(($0 - now).rounded(.up)))" : nil } ?? x.s
        return HStack(alignment: .firstTextBaseline, spacing: 12) { Text(x.w).f(.text, x.y ? C.yellow : C.mute).oneLine().frame(minWidth: 84, alignment: .leading); VStack(alignment: .leading, spacing: 2) { Text(x.t).f(.name).wraps(); if !s.isEmpty { Text(s).f(.text, C.mute).wraps() } } }.accessibilityElement(children: .combine)
    }
    private struct Card<V: View>: View {
        let l: String; @ViewBuilder let v: () -> V
        var body: some View { VStack(alignment: .leading, spacing: 0) { Text(l).f(.text, C.mute).oneLine(); v() }.frame(maxWidth: .infinity, alignment: .leading).padding(EdgeInsets(top: 20, leading: 20, bottom: 22, trailing: 20)).background(C.card, in: RoundedRectangle(cornerRadius: 24)).overlay(RoundedRectangle(cornerRadius: 24).strokeBorder(C.ring, lineWidth: 1)) }
    }
}
