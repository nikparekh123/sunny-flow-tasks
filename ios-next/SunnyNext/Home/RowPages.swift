// The pages behind Home's rows. Each is made when it is opened and forgotten when it has slid away, so everything opened closes again.
import SwiftUI

struct RowPage: View {
    let row: Row
    @State private var app = AppState.shared
    var body: some View {
        let a = app.every, s = Pages.shared.slot(a, "phone", PhoneModel.self), m = app.moment
        if row == .sold { SoldPage(a: a) } else {
            PageTop(title: row.title) {
                if let p = s.m, let t = p.at(m) {
                    switch row {
                    case .now: if let n = t.now { NowPage(n: n) } else { Lead(h: "Closed", l: "Right now shows while the market is open.") }
                    case .book: BookPage(b: t.book)
                    case .movers: MoversPage(m: t.movers, avg: p.avg)
                    case .markets: MarketsPage(k: t.markets)
                    case .economy: if let e = p.econ { EconPage(e: e) }
                    case .next: NextPage(n: t.next)
                    case .money: MoneyPage(y: p.money)
                    case .sold: EmptyView()
                    }
                }
            }.keeps(a, "phone", PhoneModel.self)
        }
    }
}
struct Lead: View {
    let h: String, l: String
    var body: some View { VStack(alignment: .leading, spacing: 2) { Text(h).f(.big).wraps(); Text(l).f(.text, C.ink2).wraps() }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader) }
}
struct H3: View { let t: String; init(_ t: String) { self.t = t }; var body: some View { Text(t).f(.text, C.mute, .m).accessibilityAddTraits(.isHeader) } }
/** Opens and closes with its content sliding, never changing the size of anything around it but the room it needs. */
struct Fold<V: View>: View {
    let on: Bool; @ViewBuilder let content: V
    var body: some View { VStack(spacing: 0) { if on { content.transition(.opacity) } }.frame(maxWidth: .infinity, alignment: .leading).clipped() }
}
extension Color { static let lift = Color(0x5FF0C0), drop = Color(0xFF7A88) }

private struct NowPage: View {
    let n: PhoneModel.Now
    var body: some View {
        Lead(h: Fmt.usd(n.v, plus: true), l: n.l)
        VStack(alignment: .leading, spacing: 0) {
            ForEach(n.T) { p in
                let now = p.k == 1, last = p.id == n.T.count - 1
                HStack(alignment: .top, spacing: 14) {
                    Text(now ? Days.clock(Days.now()).replacingOccurrences(of: " AM", with: "").replacingOccurrences(of: " PM", with: "") : p.h).f(.text, now ? C.ink : C.mute).oneLine().padding(.top, 1).frame(minWidth: 52, alignment: .trailing)
                    VStack(spacing: 6) {
                        Group { if now { Circle().fill(C.ink).frame(width: 13, height: 13).background(Circle().fill(C.ink.opacity(0.14)).frame(width: 23, height: 23)) } else if p.k == 2 { Circle().fill(C.page).frame(width: 9, height: 9).overlay(Circle().strokeBorder(C.yellow, lineWidth: 2)) } else { Circle().fill(C.mute).frame(width: 9, height: 9) } }.padding(.top, 6)
                        Rectangle().fill(last ? .clear : p.k >= 1 ? .white.opacity(0.1) : C.dim).frame(width: 1.5)
                    }.frame(width: 13)
                    VStack(alignment: .leading, spacing: 2) { Text(p.t).f(.name); if !p.d.isEmpty { Text(Fmt.words(p.d)).f(.text, p.c > 0 ? C.green : p.c < 0 ? C.red : C.mute) } }.wraps().padding(.bottom, last ? 0 : 30)
                }.accessibilityElement(children: .combine)
            }
        }.padding(.top, 32)
    }
}

/** Every bet as a box: as big as its share, colored by how it moved. */
private struct BookPage: View {
    let b: PhoneModel.Book
    @Environment(\.dynamicTypeSize) private var dyn
    @Environment(\.room) private var room
    /** In a small box a name goes over two lines when it can. If it still does not fit, its first word stands for it: "Energy +1". Never cut with dots, never smaller. */
    @ViewBuilder private func name(_ t: String, _ sm: Bool, _ h: CGFloat) -> some View {
        let p = t.components(separatedBy: " and ")
        if !sm { Text(t) } else {
            ViewThatFits(in: .horizontal) {
                Text(t).lineLimit(1)
                if h >= 84 * Type.grow(dyn), let r = t.range(of: p.count == 2 ? " and " : " ") { Text(t[..<r.lowerBound] + (p.count == 2 ? " and\n" : "\n") + t[r.upperBound...]).lineLimit(2) }
                if p.count == 2 { Text(p[0] + " +1").lineLimit(1) }
                Text(p[0]).lineLimit(1)
                Color.clear.frame(width: 1, height: 1)   // no room for a name: the line under the boxes says it
            }
        }
    }
    /** A low box whose name needs two lines: the name takes them, and the day's percent stands at the end of the second one when it fits there. Its share is in the line under the boxes. */
    private func low(_ x: PhoneModel.Box, _ w: CGFloat, _ h: CGFloat) -> (a: String, b: String, both: Bool)? {
        let g = Type.grow(dyn), in1 = (w - 26) / g, W = { (t: String) in Size.text.width(t, .m) }
        guard h < 84 * g, h >= 46 * g, W(x.n) > in1 else { return nil }
        let p = x.n.split(separator: " ").map(String.init); guard p.count > 1 else { return nil }
        let L = (1..<p.count).map { (p[..<$0].joined(separator: " "), p[$0...].joined(separator: " ")) }.filter { max(W($0.0), W($0.1)) <= in1 }
        guard let r = L.min(by: { max(W($0.0), W($0.1)) < max(W($1.0), W($1.1)) }) else { return nil }
        return (r.0, r.1, W(r.1) + 8 + W(Fmt.pct1(x.m)) <= in1)
    }
    @State private var at = 0
    var body: some View {
        Lead(h: "\(b.h) bets", l: b.l)
        let top = max(1, b.B.map { abs($0.m ?? 0) }.max() ?? 1), k = room / 362
        ZStack(alignment: .topLeading) {
            ForEach(b.B) { x in
                let w = x.r[2] * k, h = x.r[3], sm = w < 108 || h < 73, lg = x.id < 2 && !sm && w >= 134, on = x.id == at, m = x.m ?? 0
                Button { withAnimation(Move.go(.easeOut(duration: 0.25))) { at = x.id } } label: {
                    if let t = low(x, w, h) {
                        VStack(alignment: .leading, spacing: 0) { Text(t.a).f(.text, nil, .m).oneLine(); HStack(alignment: .firstTextBaseline, spacing: 0) { Text(t.b).f(.text, nil, .m).oneLine(); Spacer(minLength: 0); if t.both { move(x) } } }
                            .padding(.horizontal, 11).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).modifier(Boxed(m: m, top: top, on: on))
                    } else { VStack(alignment: .leading, spacing: 0) {
                        name(x.n, sm, h).f(lg ? .name : .text, nil, .m).multilineTextAlignment(.leading)
                        Spacer(minLength: 0)
                        ViewThatFits(in: .horizontal) { HStack(alignment: .firstTextBaseline, spacing: 8) { move(x); Spacer(minLength: 0); Text(Fmt.fix(x.w, 0) + "%").f(.text, C.ink2).oneLine() }; move(x) }
                    }
                    .padding(.horizontal, sm ? 11 : 15).padding(.vertical, sm ? min(9, max(1, (h - 4 - 43 * Type.grow(dyn)) / 2)) : 13).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading).modifier(Boxed(m: m, top: top, on: on)) }
                }.buttonStyle(Press(to: 0.8)).frame(width: w, height: h).offset(x: x.r[0] * k, y: x.r[1])
                    .accessibilityLabel("\(x.n), \(Fmt.fix(x.w, 0))% of the book, \(Fmt.pct1(x.m)) \(b.on)").accessibilityAddTraits(on ? .isSelected : [])
            }
        }.frame(width: room, height: 430, alignment: .topLeading).padding(.top, 26)
        if b.B.indices.contains(at) {
            let x = b.B[at]
            VStack(alignment: .leading, spacing: 4) {
                HStack(alignment: .firstTextBaseline, spacing: 12) { Text("\(x.n), \(Fmt.fix(x.w, 0))%").f(.name).wraps(); Spacer(minLength: 0); HStack(alignment: .firstTextBaseline, spacing: 5) { Text(Fmt.pct1(x.m)).f(.name, C.pop(x.m ?? 0)); Text(b.on).f(.text, C.mute) }.oneLine() }
                Text(x.s).f(.text, C.ink2).wraps()
            }.frame(minHeight: 88, alignment: .top).padding(.top, 18).accessibilityElement(children: .combine)
        }
        VStack(spacing: 0) { ForEach(b.R) { r in Hair(); HStack(alignment: .firstTextBaseline, spacing: 16) { Text(r.a).f(.text, C.mute).oneLine(); Spacer(minLength: 0); Text(Fmt.words(r.b)).f(.name).multilineTextAlignment(.trailing).wraps() }.padding(.vertical, 8).frame(minHeight: 55).accessibilityElement(children: .combine) } }.padding(.top, 14)
    }
    private func move(_ x: PhoneModel.Box) -> some View { Text(Fmt.pct1(x.m)).f(.text, (x.m ?? 0) < 0 ? .drop : .lift, .m).oneLine() }
    private struct Boxed: ViewModifier { let m: Double, top: Double, on: Bool
        func body(content: Content) -> some View { content.background((m < 0 ? C.red : C.green).opacity(0.05 + min(1, abs(m) / top) * 0.2)).background(C.card).clipShape(RoundedRectangle(cornerRadius: 14)).overlay { if on { RoundedRectangle(cornerRadius: 14).strokeBorder(C.ink, lineWidth: 2) } }.padding(2) } }
}

/** Up to the right, down to the left. A tap says what it meant for him. */
private struct MoversPage: View {
    let m: PhoneModel.Movers, avg: Avg
    @State private var open: Int?
    @Environment(\.room) private var room
    var body: some View {
        Lead(h: "\(m.up) up", l: m.l)
        GeometryReader { g in
            let n = CGFloat(max(1, m.up + m.fl + m.dn)), w = g.size.width - 3 * CGFloat([m.up, m.fl, m.dn].filter { $0 > 0 }.count - 1)
            HStack(spacing: 3) { ForEach(Array([(m.up, C.green), (m.fl, Color(0x3A3C41)), (m.dn, C.red)].enumerated()), id: \.offset) { _, q in if q.0 > 0 { RoundedRectangle(cornerRadius: 4).fill(q.1).frame(width: w * CGFloat(q.0) / n) } } }
        }.frame(height: 14).padding(.top, 24).accessibilityHidden(true)
        let big = max(0.1, m.M.map { abs($0.v) }.max() ?? 1)
        VStack(spacing: 0) { ForEach(m.M) { r in
            Button { withAnimation(Move.go(Move.fold)) { open = open == r.id ? nil : r.id } } label: { bar(r, big) }.buttonStyle(Press(to: 0.75)).accessibilityLabel("\(r.n), \(Fmt.pct1(r.v))").accessibilityValue(open == r.id ? Fmt.words(r.t) : "")
            Fold(on: open == r.id) { Text(Fmt.words(r.t)).f(.text, C.ink2).multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.top, 2).padding(.bottom, 14) }
        } }.padding(.top, 28)
        H3(m.wt).padding(.top, 28)
        VStack(spacing: 0) { ForEach(m.W) { r in
            if r.id > 0 { Hair() }
            Button { Picks.from(r.a, r.tk, delta: r.d) } label: { HStack(spacing: 0) { Text(r.k).f(.num).oneLine().frame(minWidth: 48, alignment: .leading); VStack(alignment: .leading, spacing: 0) { Text(r.a).f(.name); Text(Fmt.words(r.b)).f(.text, C.mute) }.multilineTextAlignment(.leading).wraps(); Spacer(minLength: 0) }.padding(.vertical, 8).frame(minHeight: 68).contentShape(Rectangle()) }.buttonStyle(Press()).accessibilityHint("Opens Sundial")
        } }.padding(.top, 4)
        if !avg.P.isEmpty { Averages(v: avg).padding(.top, 36) }
    }
    private func bar(_ r: PhoneModel.Mv, _ big: Double) -> some View {
        let up = r.v > 0, half = room / 2, w = half * CGFloat(abs(r.v) / big), name = Text(r.n).f(.name).oneLine(), val = Text(Fmt.pct1(r.v)).f(.text, up ? .lift : .drop, .m).oneLine()
        return ZStack {
            Rectangle().fill(.white.opacity(0.1)).frame(width: 1, height: 52)
            UnevenRoundedRectangle(topLeadingRadius: up ? 2 : 8, bottomLeadingRadius: up ? 2 : 8, bottomTrailingRadius: up ? 8 : 2, topTrailingRadius: up ? 8 : 2).fill(up ? C.green.opacity(0.2) : C.red.opacity(0.24)).frame(width: max(3, w), height: 30).offset(x: (up ? 1 : -1) * max(3, w) / 2)
            HStack(spacing: 0) {
                Group { if up { name.padding(.trailing, 14) } else { val.padding(.trailing, 10) } }.frame(width: half, alignment: .trailing)
                Group { if up { val.padding(.leading, 10) } else { name.padding(.leading, 14) } }.frame(width: half, alignment: .leading)
            }
        }.frame(width: room, height: 52)
    }
}
private struct Averages: View {
    let v: Avg
    @State private var all = false
    @State private var pick: String?
    private static let AV = ["20-day", "50-day", "100-day", "200-day"], LV = [(4, "above all"), (3, "above three"), (2, "above two"), (1, "above one"), (0, "below all")]
    private static func num(_ v: Double?) -> String { v.map { ($0 < 0 ? Fmt.minus : "+") + (abs($0) < 0.95 ? Fmt.fix(abs($0), 1) : Fmt.fix(abs($0), 0)) + "%" } ?? "too new" }
    /** "50, 100 and 200-day", or "all four". */
    private static func which(_ c: Avg.Co, _ d: Int) -> String { let k = (0..<4).filter { c.cross($0) == d }.map { ["20", "50", "100", "200"][$0] }; return k.count == 4 ? "all four" : (k.count > 1 ? k.dropLast().joined(separator: ", ") + " and " + k.last! : k.first ?? "") + "-day" }
    var body: some View {
        let U = v.P.filter { $0.ups > 0 }.sorted { ($0.ups, -$0.i) > ($1.ups, -$1.i) }.map { ($0, 1) }, D = v.P.filter { $0.dns > 0 }.sorted { ($0.dns, -$0.i) > ($1.dns, -$1.i) }.map { ($0, -1) }, X = U + D
        VStack(alignment: .leading, spacing: 0) {
            H3("Above its average")
            HStack(spacing: 0) { ForEach(0..<4, id: \.self) { i in
                let h = v.P.compactMap { $0.a[i] }
                VStack(alignment: .leading, spacing: 0) { HStack(alignment: .firstTextBaseline, spacing: 4) { Text("\(h.filter { $0 >= 0 }.count)").f(.num); Text("of \(h.count)").f(.text, C.mute) }.oneLine(); Text(Self.AV[i]).f(.text, C.mute).oneLine() }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine)
            } }.padding(.top, 12)
            H3("Crossed \(v.on)").padding(.top, 28)
            VStack(alignment: .leading, spacing: 0) {
                if X.isEmpty { Text("None").f(.text, C.ink2).frame(minHeight: 44) }
                ForEach(Array(X.enumerated()), id: \.offset) { i, x in
                    if i > 0 { Hair() }
                    HStack(alignment: .firstTextBaseline, spacing: 0) { Triangle(up: x.1 > 0).fill(x.1 > 0 ? C.green : C.red).frame(width: 10, height: 9).frame(width: 20, alignment: .leading); Text(x.0.n).f(.name).oneLine(); Spacer(minLength: 8); Text(Self.which(x.0, x.1)).f(.text, C.ink2).multilineTextAlignment(.trailing).wraps() }.padding(.vertical, 6).frame(minHeight: 52).accessibilityElement(children: .ignore).accessibilityLabel("\(x.0.n) crossed \(x.1 > 0 ? "above" : "below") its \(Self.which(x.0, x.1)) average")
                }
            }.padding(.top, 6)
            Hair()
            Button { withAnimation(Move.go(Move.fold)) { all.toggle() } } label: { HStack { Text(all ? "Show less" : "See all \(v.P.count)").f(.text, C.ink2); Spacer(); LineIcon(d: Ic.down, size: 16, w: 2.4, color: C.dim).rotationEffect(.degrees(all ? 180 : 0)) }.frame(height: 52) }.buttonStyle(Press())
            Fold(on: all) { list(v.P.first { $0.id == pick } ?? X.first?.0 ?? v.P[0]) }
        }
    }
    private func list(_ h: Avg.Co) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 8) { Text(h.n).f(.name, nil, .s); HStack(alignment: .top, spacing: 0) { ForEach(0..<4, id: \.self) { i in VStack(alignment: .leading, spacing: 0) { Text(Self.num(h.a[i])).f(.text, h.a[i].map { $0 >= 0 ? C.gain : C.loss } ?? C.mute, .m).oneLine(); Text(Self.AV[i]).f(.text, C.mute).oneLine() }.frame(maxWidth: .infinity, alignment: .leading) } } }.padding(.horizontal, 16).padding(.vertical, 14).background(Color(0x1F2024), in: RoundedRectangle(cornerRadius: 18)).accessibilityElement(children: .combine)
            ForEach(Self.LV, id: \.0) { lv, name in
                let L = v.P.filter { $0.level == lv }.sorted { ($0.ups + $0.dns, $0.total) > ($1.ups + $1.dns, $1.total) }
                if !L.isEmpty {
                    HStack(alignment: .firstTextBaseline, spacing: 5) { Text("\(L.count)").f(.text, nil, .m); Text(name).f(.text, C.mute) }.padding(.top, 24)
                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 20), GridItem(.flexible())], spacing: 0) { ForEach(L) { c in
                        Button { pick = c.id } label: { HStack(spacing: 8) { Text(c.n).f(.text, c.id == h.id ? C.ink : C.icon, c.id == h.id ? .m : .r).multilineTextAlignment(.leading).wraps(); Spacer(minLength: 0); HStack(spacing: 3) { ForEach(0..<4, id: \.self) { i in RoundedRectangle(cornerRadius: 2).fill(c.a[i].map { $0 >= 0 ? C.ink : .white.opacity(0.14) } ?? .clear).frame(width: 4, height: 13) } } }.frame(minHeight: 44) }.buttonStyle(Press()).accessibilityLabel("\(c.n), \(name)")
                    } }.padding(.top, 4)
                }
            }
            Text("The four small bars are the 20, 50, 100 and 200-day average. Bright means above.").f(.text, C.mute).wraps().padding(.top, 16)
        }
    }
}

private struct MarketsPage: View {
    let k: PhoneModel.Markets
    @Environment(\.room) private var room
    private static let gray = [Color(0x4A4C52), Color(0x74777E), Color(0xAEB1B8)]
    var body: some View {
        Lead(h: k.v.map { Fmt.pct($0) } ?? "", l: k.l)
        let L = k.L, lo = min(0, L.flatMap(\.p).min() ?? 0), hi = max(0, L.flatMap(\.p).max() ?? 0), sz = max(0.01, hi - lo), W = room - 86, H: CGFloat = 232, y = { (v: Double) in CGFloat(10 + (hi - v) / sz * Double(H - 20)) }, at = Self.apart(L.map { y($0.p.last ?? 0) }, H)
        ZStack(alignment: .topLeading) {
            Canvas { g, _ in
                var z = Path(); z.move(to: CGPoint(x: 0, y: y(0))); z.addLine(to: CGPoint(x: W, y: y(0))); g.stroke(z, with: .color(C.mute.opacity(0.25)), lineWidth: 1)
                for (i, l) in L.enumerated() where l.p.count > 1 { var p = Path(); for (j, v) in l.p.enumerated() { let c = CGPoint(x: W * CGFloat(j) / CGFloat(l.p.count - 1), y: y(v)); if j == 0 { p.move(to: c) } else { p.addLine(to: c) } }; let me = l.n == "You"; g.stroke(p, with: .color(me ? C.pop(l.v) : Self.gray[min(2, i)]), style: StrokeStyle(lineWidth: me ? 2.6 : 1.6, lineCap: .round, lineJoin: .round)) }
            }.frame(width: W, height: H)
            ForEach(Array(L.enumerated()), id: \.offset) { i, l in VStack(alignment: .leading, spacing: 0) { Text(Fmt.pct(l.v)).font(Size.text.font(.m, fixed: true)).foregroundStyle(l.n == "You" ? C.pop(l.v) : C.ink); Text(l.n).font(Size.chart.font()).foregroundStyle(C.mute) }.oneLine().offset(x: W + 12, y: at[i] - 17) }
        }.frame(width: room, height: H, alignment: .topLeading).padding(.top, 22).accessibilityElement(children: .ignore).accessibilityLabel(L.map { "\($0.n) \(Fmt.pct($0.v))" }.joined(separator: ", "))
        HStack { Text(k.a); Spacer(minLength: 8); Text(k.b) }.font(Size.chart.font()).foregroundStyle(C.mute).frame(width: W).padding(.top, 4)
        ForEach(k.G) { q in
            H3(q.t).padding(.top, 30)
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 28, alignment: .top), GridItem(.flexible(), alignment: .top)], spacing: 0) { ForEach(q.R) { r in VStack(spacing: 0) { Hair(color: C.ring); HStack(alignment: .firstTextBaseline, spacing: 8) { Text(r.n).f(.text).wraps(); Spacer(minLength: 0); Text(r.v).f(.name, r.z > 0 ? C.gain : r.z < 0 ? C.loss : C.ink).oneLine() }.frame(minHeight: 45) }.accessibilityElement(children: .combine) } }.padding(.top, 4)
        }
    }
    /** The names at the ends keep 40 points from each other. */
    static func apart(_ y: [CGFloat], _ H: CGFloat) -> [CGFloat] {
        let o = y.indices.sorted { y[$0] < y[$1] }; var p = o.map { y[$0] }
        for _ in 0..<60 { for i in p.indices.dropFirst() { let d = 40 - (p[i] - p[i - 1]); if d > 0 { p[i] += d / 2; p[i - 1] -= d / 2 } } }
        if let f = p.first, f < 18 { let d = 18 - f; p = p.map { $0 + d } }; if let l = p.last, l > H - 18 { let d = l - (H - 18); p = p.map { $0 - d } }
        var r = y; for (i, k) in o.enumerated() { r[k] = p[i] }; return r
    }
}
private struct EconPage: View {
    let e: PhoneModel.Econ
    @Environment(\.room) private var room
    @Environment(\.dynamicTypeSize) private var dyn
    var body: some View {
        Lead(h: e.v, l: e.l)
        H3("What went up most").padding(.top, 32)
        let big = max(0.1, e.C.map { abs($0.v) }.max() ?? 1), g = Type.grow(dyn), one = max(104, (e.C.map { Size.text.width($0.n) }.max() ?? 0) * g + 4), two = 62 * g, bar = max(40, room - one - two - 20)
        VStack(spacing: 4) { ForEach(e.C) { r in HStack(spacing: 10) { Text(r.n).f(.text).oneLine().frame(width: one, alignment: .leading); UnevenRoundedRectangle(topLeadingRadius: 3, bottomLeadingRadius: 3, bottomTrailingRadius: 5, topTrailingRadius: 5).fill(r.v < 0 ? Color(0x3A3C41) : C.icon).frame(width: max(3, bar * CGFloat(abs(r.v) / big)), height: 10).frame(width: bar, alignment: .leading); Text(Fmt.pct1(r.v)).f(.name, r.v < 0 ? C.mute : C.ink).oneLine().frame(width: two, alignment: .trailing) }.frame(height: 40).accessibilityElement(children: .combine) } }.padding(.top, 12)
        if !e.B.isEmpty {
            H3("What else changed").padding(.top, 32)
            VStack(spacing: 0) { ForEach(e.B) { r in if r.id > 0 { Hair() }; HStack(spacing: 16) { VStack(alignment: .leading, spacing: 0) { Text(r.n).f(.name); Text(r.s).f(.text, C.mute) }.wraps(); Spacer(minLength: 0); Text(r.v).f(.num).oneLine() }.padding(.vertical, 10).frame(minHeight: 76).accessibilityElement(children: .combine) } }.padding(.top, 4)
        }
        Text(e.next).f(.text, C.mute).wraps().padding(.top, 16)
    }
}
private struct NextPage: View {
    let n: PhoneModel.Next
    @Environment(\.room) private var room
    var body: some View {
        Lead(h: n.h.isEmpty ? "Nothing" : n.h, l: n.l.isEmpty ? n.say : n.l)
        VStack(alignment: .leading, spacing: 34) { ForEach(n.D) { d in
            HStack(alignment: .top, spacing: 16) {
                VStack(alignment: .leading, spacing: 0) { Text(d.w).f(.text, C.mute).oneLine(); Text(d.d).f(.num, d.today ? C.ink : C.ink2) }.frame(width: 52, alignment: .leading)
                VStack(alignment: .leading, spacing: 20) { ForEach(d.E) { e in VStack(alignment: .leading, spacing: 2) {
                    Text(e.n).f(.name).wraps(); Text(e.h).f(.text, C.mute).wraps()
                    if let r = e.r { VStack(alignment: .leading, spacing: 5) {
                        ZStack { Capsule().fill(Color(0x1F2024)).frame(height: 8); Capsule().fill(C.dim).frame(width: (room - 68) * min(1, r / 10), height: 8); RoundedRectangle(cornerRadius: 1).fill(C.ink).frame(width: 2, height: 14) }.frame(height: 8)
                        Text("Usually ±\(Fmt.fix(r, 1))%. \(e.c)").f(.text, C.mute).wraps()
                    }.padding(.top, 9) }
                } } }
            }.accessibilityElement(children: .combine)
        } }.padding(.top, 34)
    }
}
private struct MoneyPage: View {
    let y: PhoneModel.Money
    var body: some View {
        Lead(h: Fmt.usd(y.v, plus: true), l: y.l)
        let big = max(1, max(abs(y.r), abs(y.u)))
        HStack(alignment: .top, spacing: 12) { col(y.r, "Realized, in the bank", big); col(y.u, "Unrealized, not sold yet", big) }.padding(.top, 36)
        H3("What it costs you").padding(.top, 44)
        VStack(spacing: 0) { ForEach(Array(y.C.enumerated()), id: \.offset) { i, r in if i > 0 { Hair() }; HStack(alignment: .firstTextBaseline, spacing: 8) { Text(r.0).f(.text); Spacer(minLength: 0); Text(Fmt.usd(r.1)).f(.name).oneLine() }.frame(minHeight: 55).accessibilityElement(children: .combine) } }.padding(.top, 4)
        Text(y.b > 0 ? "You have borrowed \(Fmt.usd(y.b)) on margin." : "You have borrowed nothing.").f(.text, C.mute).wraps().padding(.top, 12)
    }
    private func col(_ v: Double, _ l: String, _ big: Double) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            UnevenRoundedRectangle(topLeadingRadius: 14, bottomLeadingRadius: 4, bottomTrailingRadius: 4, topTrailingRadius: 14).fill(C.pop(v).opacity(v < 0 ? 0.24 : 0.22)).frame(height: max(8, 136 * CGFloat(abs(v) / big))).overlay(alignment: .top) { Rectangle().fill(C.pop(v)).frame(height: 3) }.clipShape(UnevenRoundedRectangle(topLeadingRadius: 14, bottomLeadingRadius: 4, bottomTrailingRadius: 4, topTrailingRadius: 14)).frame(height: 154, alignment: .bottom)
            Text(Fmt.usd(v, plus: true)).f(.num).oneLine().padding(.top, 14); Text(l).f(.text, C.mute).wraps()
        }.frame(maxWidth: .infinity, minHeight: 230, alignment: .topLeading).accessibilityElement(children: .combine)
    }
}
