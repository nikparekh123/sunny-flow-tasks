// Calls sold (Nik, 29 December 2026: "I really want to know what I have sold and how much it's gone up, how much it's gone up today"). The web's page, as a
// page in the window: the chart, today, when they end, and under it every call he sold. The list adds up to the totals over it. It only shows.
import SwiftUI

struct CallsScreen: View {
    @State private var app = AppState.shared
    @State private var line = SoldLine()
    @State private var W: CGFloat = 1470
    @State private var way = SoldView.shared
    @State private var today = false
    /** The right side can be higher than the chart: then the chart stays in sight while he scrolls. */
    @State private var high: (l: CGFloat, r: CGFloat) = (0, 0)
    @Environment(\.showing) private var showing
    var body: some View {
        let slot = Pages.shared.slot(app.every, "timevalue", SoldModel.self), d = slot.m, side = Dist.side(W), small = W < Dist.turn, gap: CGFloat = small ? 48 : 88, left = max(200, (W - side * 2 - gap) * 1.3 / 2.3)
        Color.clear.onGeometryChange(for: CGFloat.self) { $0.size.width } action: { W = $0 }.overlay { ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("Calls sold").f(.title).oneLine().accessibilityAddTraits(.isHeader).padding(.bottom, 20)
                if let d {
                    HStack(alignment: .top, spacing: gap) {
                        VStack(alignment: .leading, spacing: 0) {
                            if d.none { Text("No calls sold right now.").f(.text, C.ink2).padding(.top, 12) } else {
                                story(d, small ? 440 : 448)
                            }
                        }.frame(width: left, alignment: .leading).onGeometryChange(for: CGFloat.self) { $0.size.height } action: { high.l = $0 }
                            .visualEffect { [high] c, g in c.offset(y: max(0, min(high.r - high.l, 112 - g.frame(in: .scrollView).minY))) }
                        VStack(alignment: .leading, spacing: 0) {
                            if !d.none { SoldDay(d: d, on: $today); Text("When they end").f(.text, C.mute, .m).oneLine().frame(height: 20).padding(.top, 26).padding(.bottom, 10); ForEach(Array(d.ends.enumerated()), id: \.element.l) { i, e in Hair(); SoldEnd(e: e, d: d, on: way.end == i) { withAnimation(Move.go(Move.ease(0.32))) { way.open(i) } } } }
                            if let p = d.puts { if !d.none { Hair() }; HStack(spacing: 14) { Text("Puts you bought for \(Fmt.usd(p.paid))").f(.text, C.mute).oneLine(); Spacer(minLength: 0); Text("\(Fmt.usd(p.worth)) now").f(.part, nil, .m).oneLine() }.padding(.trailing, 26).frame(height: 56) }
                        }.frame(maxWidth: .infinity, alignment: .leading).onGeometryChange(for: CGFloat.self) { $0.size.height } action: { high.r = $0 }
                    }
                    if !d.none, d.list { SoldList(d: d, key: "\(app.every.rawValue)\(showing)", small: small, W: W - side * 2).padding(.top, 48) }
                } else if slot.missing { Text("No calls sold right now.").f(.text, C.ink2) }
            }.frame(maxWidth: .infinity, alignment: .topLeading).padding(EdgeInsets(top: Dist.first, leading: side, bottom: 96, trailing: side))
        }
        .tells("calls").contentMargins(.top, Dist.bar, for: .scrollIndicators) }
        .onChange(of: "\(app.every.rawValue)\(way.view)\(way.end ?? -1)\(slot.at?.timeIntervalSince1970 ?? 0)\(app.hidden)", initial: true) { line.set(d, app.every.rawValue, view: way.view, mark: way.end) }
        .onChange(of: app.every) { way.clean(); today = false }
        .onChange(of: showing) { _, s in if s { line.again(); line.set(d, app.every.rawValue, view: way.view, mark: way.end) } else { way.clean(); today = false } }   // it opens clean
        .keeps(app.every, "timevalue", on: showing)
    }
    @ViewBuilder private func story(_ d: SoldModel, _ H: CGFloat) -> some View {
        chart(d, H)
        if d.ahead != nil { SoldSwitch(v: way.view) { way.turn($0) }.frame(maxWidth: .infinity).padding(.top, 26).padding(.bottom, 24) } else { Color.clear.frame(height: 14) }
        Text("All of it becomes yours if each stock stays under its strike." + left(d)).f(.text, C.ink2).wraps()
    }
    private func by(_ d: SoldModel) -> String { d.ahead.flatMap { SoldMost($0.M, $0.last, Days.D(Days.now())) }.map { " Three quarters of it by \($0.by)." } ?? "" }
    private func left(_ d: SoldModel) -> String { let n = d.ahead?.miss ?? 0; return n == 0 ? "" : " \(n) \(n == 1 ? "call has" : "calls have") no price now and \(n == 1 ? "is" : "are") left out of Ahead." }
    private func chart(_ d: SoldModel, _ H: CGFloat) -> some View {
        ZStack(alignment: .topLeading) {
            VStack(alignment: .leading, spacing: 0) { Text(line.big).f(.big).oneLine().frame(height: 36).padding(.bottom, 20); Text(line.small).f(.part, C.ink2, .r).oneLine() }.allowsHitTesting(false)
            Apart(v: SoldPicture(b: line)).overlay { SoldHands(b: line, stir: line.stir, on: showing) }.frame(height: H - 92).padding(.horizontal, -SoldLine.L).padding(.top, 92)
        }.frame(height: H, alignment: .top).padding(.top, 12).accessibilityElement(children: .ignore)
            .accessibilityLabel("You sold calls for \(Fmt.usd(d.sold)). They are worth \(Fmt.usd(d.worth)) now\(d.sold > d.worth ? ", so \(Fmt.usd(d.sold - d.worth)) is yours" : "").\(d.ahead.map { " \(Fmt.usd($0.M[0])) becomes yours in the next month, if the stocks stay here." } ?? "")\(by(d))")
    }
}
/** So far or Ahead, under the chart. The left and right keys do the same (Shortcuts). */
private struct SoldSwitch: View {
    let v: Int, set: (Int) -> Void
    var body: some View {
        HStack(spacing: 0) { One(t: "So far", on: v == 0) { set(0) }; One(t: "Ahead", on: v == 1) { set(1) } }
            .background(alignment: .leading) { Capsule().fill(C.ink).frame(width: 80).offset(x: v == 0 ? 0 : 80) }.padding(4).background(Color(0x2A2B2E), in: Capsule()).animation(Move.go(Move.glide), value: v)
    }
    private struct One: View {
        let t: String, on: Bool, go: () -> Void
        @State private var over = false
        var body: some View { Button(action: go) { Text(t).f(.note, on ? C.page : over ? C.ink : C.ink2, .m).oneLine().frame(width: 80, height: 28).contentShape(Capsule()) }.buttonStyle(Press(to: 1)).onHover { over = $0 }.accessibilityAddTraits(on ? .isSelected : []) }
    }
}
/** A word with an amount at the right that opens, with what is inside it. */
private struct Fold<V: View>: View {
    let t: String, s: String, v: String; var c: Color? = nil, dot = false; let on: Bool, go: () -> Void; @ViewBuilder let inside: () -> V
    @State private var over = false
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button(action: go) {
                HStack(spacing: 14) {
                    VStack(alignment: .leading, spacing: 1) { HStack(spacing: 8) { Text(t).f(.part, nil, .m).oneLine(); if dot { Circle().fill(C.yellow).frame(width: 8, height: 8) } }; Text(s).f(.text, C.mute).oneLine().frame(height: 20) }
                    Spacer(minLength: 0); Text(v).f(.part, c, .m).oneLine(); Down(on: on)
                }.frame(height: 76).background { RowLight(on: over) }.contentShape(Rectangle())
            }.buttonStyle(Press(to: 1)).onHover { over = $0 }.animation(.easeOut(duration: 0.16), value: over).accessibilityElement(children: .combine).accessibilityAddTraits(.isButton).accessibilityValue(on ? "open" : "closed")
            Opens(on: on, inside: inside)
        }
    }
}
/** What is under a row: it grows out of it and is as high as its lines. */
struct Opens<V: View>: View {
    let on: Bool; @ViewBuilder let inside: () -> V
    @State private var h: CGFloat = 0
    var body: some View { inside().fixedSize(horizontal: false, vertical: true).onGeometryChange(for: CGFloat.self) { $0.size.height } action: { h = $0 }.frame(height: on ? h : 0, alignment: .top).clipped().opacity(on ? 1 : 0).allowsHitTesting(on).accessibilityHidden(!on) }
}
/** The small arrow of a row that opens. */
private struct Down: View { let on: Bool; var body: some View { Glyph(d: "M1.500 3.500L6 8l4.500-4.500", box: 12).stroke(C.mute, style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round)).frame(width: 12, height: 12).rotationEffect(.degrees(on ? 180 : 0)).accessibilityHidden(true) } }
/** A row under the mouse: a little light that goes out at both ends. */
private struct RowLight: View { let on: Bool; var a = 0.035; var body: some View { LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .white.opacity(a), location: 0.1), .init(color: .white.opacity(a), location: 0.9), .init(color: .clear, location: 1)], startPoint: .leading, endPoint: .trailing).opacity(on ? 1 : 0) } }
private func tone(_ v: Double) -> Color { abs(v) < 0.5 ? C.mute : v < 0 ? C.red : C.green }
/** A company with one amount. Its name opens its page. */
private struct Name1: View {
    let nm: String, s: String, t: String?, v: String; var c: Color? = nil, dot = false
    @State private var over = false
    var body: some View {
        HStack(spacing: 12) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Button { if let t { AppState.shared.company(t) } } label: { Text(nm).f(.part, over ? .white : nil, .m).oneLine() }.buttonStyle(Press()).onHover { over = $0 && t != nil }.disabled(t == nil).accessibilityHint("Opens its page")
                if dot { Circle().fill(C.yellow).frame(width: 8, height: 8).alignmentGuide(.firstTextBaseline) { $0[.bottom] + 2 } }
                Text(s).f(.text, C.mute).oneLine()
            }
            Spacer(minLength: 0); Text(v).f(.part, c, .m).oneLine()
        }.padding(.trailing, 26).frame(height: 48).contentShape(Rectangle()).contextMenu { if let t { CoMenuView(t: t) } }
    }
}
/** What today made him on the calls: a call that got dearer lost him money, one that got cheaper made him money. */
private struct SoldDay: View {
    let d: SoldModel
    @Binding var on: Bool
    var body: some View {
        let R = d.co.filter { abs($0.day) >= 0.5 }.sorted { abs($0.day) > abs($1.day) }, lost = R.filter { $0.day < 0 }, won = R.filter { $0.day > 0 }, sum = { (A: [SoldModel.Co]) in A.reduce(0) { $0 + $1.day } }
        let s = R.isEmpty ? "No change" : [won.isEmpty ? nil : "\(won.count) made money", lost.isEmpty ? nil : won.isEmpty ? "\(lost.count) lost money" : "\(lost.count) lost"].compactMap { $0 }.joined(separator: ", "), then = d.day == "Today" ? "today" : "on \(d.day)"
        Fold(t: d.day, s: s, v: Fmt.usd(d.made, plus: true), c: tone(d.made), on: on, go: { withAnimation(Move.go(Move.ease(0.32))) { on.toggle() } }) {
            VStack(alignment: .leading, spacing: 0) {
                if !lost.isEmpty { head("Lost \(then)", sum(lost)); ForEach(lost) { row($0) } }
                if !won.isEmpty { head("Made money \(then)", sum(won)).padding(.top, lost.isEmpty ? 0 : 16); ForEach(won) { row($0) } }
            }.padding(.bottom, 16)
        }
    }
    private func head(_ t: String, _ v: Double) -> some View { HStack { Text(t).f(.text, C.mute).oneLine(); Spacer(minLength: 0); Text(Fmt.usd(v, plus: true)).f(.text, C.mute).oneLine() }.frame(height: 20).padding(.trailing, 26) }
    private func row(_ c: SoldModel.Co) -> some View { Name1(nm: c.nm, s: c.mv.map { abs($0) < 0.05 ? "stock flat" : "stock \($0 > 0 ? "up" : "down") \(Fmt.pct1(abs($0), plus: false))" } ?? "", t: c.t.isEmpty ? nil : c.t, v: Fmt.usd(c.day, plus: true), c: tone(c.day)) }
}
private struct SoldEnd: View {
    let e: SoldModel.End, d: SoldModel, on: Bool, go: () -> Void
    var body: some View {
        let of = Dictionary(d.co.filter { !$0.t.isEmpty }.map { ($0.nm, $0.t) }, uniquingKeysWith: { a, _ in a }), n = e.look.count
        // two names fit the row, more are counted
        let s = n == 0 ? e.s : "\(e.s.split(separator: ",").first.map(String.init) ?? ""), \(n > 2 ? "\(n) need" : e.look.joined(separator: " and ") + (n == 1 ? " needs" : " need")) a look"
        Fold(t: e.l, s: s, v: Fmt.usd(e.v), dot: n > 0, on: on, go: go) {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(e.r, id: \.n) { r in Name1(nm: r.n, s: r.k, t: of[r.n], v: Fmt.usd(r.v), dot: e.look.contains(r.n)) }
                ForEach(e.why, id: \.self) { Text($0).f(.text, C.mute).wraps().padding(.top, 8).padding(.trailing, 26) }
            }.padding(.bottom, n > 0 ? 16 : 12)
        }
    }
}

/** What he sold, one row a company; a press opens every call of it, a press on a column sorts by it. Gain: what he sold them for, less what they cost to buy back now. */
private struct SoldList: View {
    let d: SoldModel, key: String, small: Bool, W: CGFloat
    enum By: String, CaseIterable { case name = "Company", n = "Calls", sold = "Sold for", now = "Worth now", gain = "Your gain", day = "Today" }
    @State private var by = By.gain
    @State private var up = false
    @State private var open: Set<String> = []
    /** The order is made when he comes, sorts, or picks another account, and kept while he looks: a new price never moves a row. */
    @State private var order: [String] = []
    var body: some View {
        let of = Dictionary(d.co.map { ($0.t, $0) }, uniquingKeysWith: { a, _ in a }), L = order.compactMap { of[$0] } + d.co.filter { !order.contains($0.t) }, w = Cols(W, small), most = d.co.map(\.sold).max() ?? 1, can = L.filter { !$0.L.isEmpty }.map(\.t), all = !can.isEmpty && can.allSatisfy(open.contains)
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 20) { Text("What you sold").f(.title).oneLine().accessibilityAddTraits(.isHeader); Spacer(minLength: 0); Quietly(t: all ? "Close all" : "Show every call") { withAnimation(Move.go(Move.ease(0.3))) { open = all ? [] : Set(can) } } }.padding(.bottom, 14)
            line(w) { i in let b = By.allCases[i]; Column(b: b, on: by == b, up: up) { if by == b { up.toggle() } else { by = b; up = b == .name } } }.frame(height: 32)
            ForEach(L) { c in Company(c: c, w: w, most: most, on: open.contains(c.t)) { if c.L.isEmpty { return }; withAnimation(Move.go(Move.ease(0.3))) { if open.remove(c.t) == nil { open.insert(c.t) } } } }
            VStack(spacing: 0) {
                Hair(color: .white.opacity(0.16))
                let S = L.reduce((0.0, 0.0, 0.0, 0.0)) { ($0.0 + $1.n, $0.1 + $1.sold, $0.2 + $1.now, $0.3 + $1.day) }
                line(w) { i in switch i { case 0: Text("All together").f(.text, nil, .s).oneLine(); case 1: Text(Fmt.num(S.0)).f(.text, nil, .s).oneLine(); case 2: Text(Fmt.usd(S.1)).f(.text, nil, .s).oneLine(); case 3: Text(Fmt.usd(S.2)).f(.text, nil, .s).oneLine(); case 4: Two(v: S.1 - S.2, of: S.1); default: Two(v: S.3, of: S.2 + S.3) } }.frame(height: 59)
            }.accessibilityElement(children: .combine)
        }
        .onChange(of: "\(key)\(by.rawValue)\(up)\(d.co.map(\.t).sorted().joined())", initial: true) { order = sorted }
        .onChange(of: key) { open = [] }
    }
    private var sorted: [String] {
        d.co.sorted { a, b in
            if by == .name { let c = a.nm.localizedCaseInsensitiveCompare(b.nm); return up ? c == .orderedAscending : c == .orderedDescending }
            let v = { (c: SoldModel.Co) in switch by { case .n: c.n; case .sold: c.sold; case .now: c.now; case .day: c.day; default: c.gain } }, x = v(a), y = v(b); return x == y ? a.nm < b.nm : up ? x < y : x > y
        }.map(\.t)
    }
    /** The columns: the name takes most, the bar is left out in a small window. */
    struct Cols {
        let w: [CGFloat], bar: CGFloat, gap: CGFloat
        init(_ W: CGFloat, _ small: Bool) {
            if small { gap = 14; bar = 0; let u = max(208, W - 6 * 14 - 14 - 172) / 3.4; w = [u * 1.4, 44, 64, 64, u, u]; return }
            gap = 20; let u = (W - 7 * 20 - 14) / 6.3; bar = u * 1.1; w = [u * 1.5, u * 0.5, u * 0.7, u * 0.7, u * 0.9, u * 0.9]
        }
    }
    fileprivate static func bar(_ sold: Double, _ now: Double, _ most: Double, _ w: CGFloat) -> some View {
        let a = w * CGFloat(max(0.03, min(1, sold / max(1, most)))), g = sold - now
        return ZStack(alignment: .leading) { Capsule().fill(.white.opacity(0.16)).frame(width: a); Rectangle().fill(g < 0 ? C.red : C.green).frame(width: a * CGFloat(min(1, abs(g) / max(1, sold)))) }.frame(width: a, height: 4, alignment: .leading).clipShape(Capsule()).frame(width: w, alignment: .leading).accessibilityHidden(true)
    }
    struct Two: View {
        let v: Double?; var of: Double, z = Size.text, w = Type.W.s
        var body: some View { if let v { let p = of > 0 ? v / of * 100 : 0; HStack(alignment: .firstTextBaseline, spacing: 5) { Text(Fmt.usd(v, plus: true)).f(z, tone(v), w).oneLine(); Text((abs(p) < 0.5 ? "" : Fmt.sign(p, true)) + "\(Fmt.com(abs(p)))%").f(.note, C.mute).oneLine().frame(minWidth: 42, alignment: .trailing) } } }
    }
    private struct Column: View {
        let b: By, on: Bool, up: Bool, go: () -> Void
        @State private var over = false
        var body: some View { Button(action: go) { HStack(spacing: 4) { Text(b.rawValue).f(.note, on || over ? C.ink : C.mute); if on { Triangle(up: up).fill(C.ink).frame(width: 9, height: 8) } }.oneLine().frame(height: 32) }.buttonStyle(Press()).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).accessibilityAddTraits(on ? .isSelected : []).accessibilityHint("Sorts the list") }
    }
    private struct Quietly: View {
        let t: String, go: () -> Void
        @State private var over = false
        var body: some View { Button(action: go) { Text(t).f(.note, over ? C.ink : C.mute).oneLine() }.buttonStyle(Press()).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over) }
    }
}
/** Six cells on the columns, the bar between the fourth and the fifth. The numbers stand at the right of their column. */
private func line<V: View>(_ w: SoldList.Cols, bar: AnyView? = nil, down: Bool? = nil, @ViewBuilder _ cell: @escaping (Int) -> V) -> some View {
    HStack(spacing: w.gap) {
        ForEach(0..<6, id: \.self) { i in
            if i == 4, w.bar > 0 { ZStack(alignment: .leading) { Color.clear; if let bar { bar } }.frame(width: w.bar, height: 4) }
            cell(i).frame(width: w.w[i], alignment: i == 0 ? .leading : .trailing)
        }
        ZStack { if let down { Down(on: down) } }.frame(width: 14)
    }
}
private struct Company: View {
    let c: SoldModel.Co, w: SoldList.Cols, most: Double, on: Bool, go: () -> Void
    @State private var over = false
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Hair(color: C.ring)
            Button(action: go) {
                line(w, bar: AnyView(SoldList.bar(c.sold, c.now, most, w.bar)), down: c.L.isEmpty ? nil : on) { i in
                    switch i {
                    case 0: HStack(alignment: .firstTextBaseline, spacing: 0) {
                        Text(c.nm).f(.text, nil, .s); if let p = c.px { Text(Fmt.price(p)).f(.note, C.mute).padding(.leading, 10) }
                        if let m = c.mv { Triangle(up: m >= 0).fill(m < 0 ? C.red : C.green).frame(width: 10, height: 9).alignmentGuide(.firstTextBaseline) { $0[.bottom] }.padding(.leading, 8); Text(Fmt.pct1(abs(m), plus: false)).f(.note, C.ink2).padding(.leading, 4) }
                    }.oneLine()
                    case 1: Text(c.L.isEmpty ? "" : Fmt.num(c.n)).f(.text).oneLine()
                    case 2: Text(c.L.isEmpty ? "" : Fmt.usd(c.sold)).f(.text).oneLine()
                    case 3: Text(c.L.isEmpty ? "" : Fmt.usd(c.now)).f(.text).oneLine()
                    case 4: SoldList.Two(v: c.L.isEmpty ? nil : c.gain, of: c.sold)
                    default: SoldList.Two(v: c.day, of: c.now + c.day)
                    }
                }.frame(height: 59).background { RowLight(on: over, a: 0.03) }.contentShape(Rectangle())
            }.buttonStyle(Press(to: 1)).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).contextMenu { CoMenuView(t: c.t) }.accessibilityElement(children: .combine).accessibilityAddTraits(.isButton).accessibilityValue(on ? "open" : "closed")
            Opens(on: on) { VStack(spacing: 0) { ForEach(c.L) { call($0) } }.padding(.bottom, 14) }
        }
    }
    private func call(_ x: SoldModel.One) -> some View {
        let far = c.px.map { (x.k / $0 - 1) * 100 }
        return line(w, bar: AnyView(SoldList.bar(x.sold, x.now, most, w.bar))) { i in
            switch i {
            case 0: HStack(spacing: 10) { Text(Fmt.strike(x.k)).f(.note, nil, .m); Text(x.e).f(.note, C.mute); if let far { Text(far < 0 ? "past it" : "\(Fmt.com(far))% above").f(.note, far < 5 ? C.yellow : C.mute) } }.oneLine().padding(.leading, 16)
            case 1: Text(Fmt.num(x.n)).f(.note, C.ink2).oneLine()
            case 2: Text(Fmt.usd(x.sold)).f(.note, C.ink2).oneLine()
            case 3: Text(Fmt.usd(x.now)).f(.note, C.ink2).oneLine()
            case 4: SoldList.Two(v: x.gain, of: x.sold, z: .note, w: .m)
            default: SoldList.Two(v: x.day, of: x.now + (x.day ?? 0), z: .note, w: .m)
            }
        }.frame(height: 40).accessibilityElement(children: .combine)
    }
}
extension SoldModel {
    /** What "Copy the Numbers" takes here. */
    @MainActor static func lines() -> [[String]] {
        guard let d = Pages.shared.slot(AppState.shared.every, "timevalue", SoldModel.self).m, !d.none else { return [["No calls sold right now."]] }
        let sum = ["All together", "", "", Fmt.num(d.co.reduce(0) { $0 + $1.n }), Fmt.usd(d.sold), Fmt.usd(d.worth), Fmt.usd(d.sold - d.worth, plus: true), Fmt.usd(d.made, plus: true)]
        return [["Company", "Strike", "Ends", "Calls", "Sold for", "Worth now", "Your gain", d.day]] + d.co.flatMap { c in c.L.map { [c.nm, Fmt.strike($0.k), $0.e, Fmt.num($0.n), Fmt.usd($0.sold), Fmt.usd($0.now), Fmt.usd($0.gain, plus: true), $0.day.map { Fmt.usd($0, plus: true) } ?? ""] } } + [sum]
    }
}
