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
    var body: some View { VStack(alignment: .leading, spacing: 0) { Text(h).f(52, .m, 56, tr: -0.04).lineLimit(1).fit(0.6); Text(l).f(17, .r, 24, C.ink2).fixedSize(horizontal: false, vertical: true) }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader) }
}
struct H3: View { let t: String; init(_ t: String) { self.t = t }; var body: some View { Text(t).f(15, .m, 20, C.mute).accessibilityAddTraits(.isHeader) } }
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
                    Text(now ? Days.clock(Days.now()).replacingOccurrences(of: " AM", with: "").replacingOccurrences(of: " PM", with: "") : p.h).f(15, .r, 22, now ? C.ink : C.mute).padding(.top, 1).frame(width: 52, alignment: .trailing)
                    VStack(spacing: 6) {
                        Group { if now { Circle().fill(C.ink).frame(width: 13, height: 13).background(Circle().fill(C.ink.opacity(0.14)).frame(width: 23, height: 23)) } else if p.k == 2 { Circle().fill(C.page).frame(width: 9, height: 9).overlay(Circle().strokeBorder(C.yellow, lineWidth: 2)) } else { Circle().fill(C.mute).frame(width: 9, height: 9) } }.padding(.top, 6)
                        Rectangle().fill(last ? .clear : p.k >= 1 ? .white.opacity(0.1) : C.dim).frame(width: 1.5)
                    }.frame(width: 13)
                    VStack(alignment: .leading, spacing: 3) { Text(p.t).f(now ? 15 : 18, .m, 24); if !p.d.isEmpty { Text(Fmt.words(p.d)).f(15, .r, 20, p.c > 0 ? C.green : p.c < 0 ? C.red : C.mute) } }.fixedSize(horizontal: false, vertical: true).padding(.bottom, last ? 0 : 30)
                }.accessibilityElement(children: .combine)
            }
        }.padding(.top, 32)
    }
}

/** Every bet as a box: as big as its share, colored by how it moved. */
private struct BookPage: View {
    let b: PhoneModel.Book
    @Environment(\.dynamicTypeSize) private var dyn
    /** In a small box a name goes over two lines when it can. If it still does not fit, its first word stands for it: "Energy +1". Never cut with dots. */
    @ViewBuilder private func name(_ t: String, _ sm: Bool, _ h: CGFloat) -> some View {
        let p = t.components(separatedBy: " and ")
        if !sm { Text(t) } else {
            ViewThatFits(in: .horizontal) {
                Text(t).lineLimit(1)
                if h >= 84 * Type.grow(dyn), let r = t.range(of: p.count == 2 ? " and " : " ") { Text(t[..<r.lowerBound] + (p.count == 2 ? " and\n" : "\n") + t[r.upperBound...]).lineLimit(2) }
                if p.count == 2 { Text(p[0] + " +1").lineLimit(1) }
                Text(p[0]).lineLimit(1).minimumScaleFactor(0.7)
            }
        }
    }
    @State private var at = 0
    var body: some View {
        Lead(h: "\(b.h) bets", l: b.l)
        let top = max(1, b.B.map { abs($0.m ?? 0) }.max() ?? 1), W: CGFloat = 362
        ZStack(alignment: .topLeading) {
            ForEach(b.B) { x in
                let w = x.r[2], h = x.r[3], sm = w < 108 || h < 73, lg = x.id < 2 && !sm && w >= 134, on = x.id == at, m = x.m ?? 0
                Button { withAnimation(Move.go(.easeOut(duration: 0.25))) { at = x.id } } label: {
                    VStack(alignment: .leading, spacing: 0) {
                        name(x.n, sm, h).f(lg ? 18 : 15, .m).lineLimit(h > 90 ? 3 : 2).multilineTextAlignment(.leading)
                        Spacer(minLength: 0)
                        HStack(spacing: 4) { Text(Fmt.pct1(x.m)).f(lg ? 16 : 15, .m, nil, m < 0 ? .drop : .lift); Spacer(minLength: 0); if w >= 90 { Text(Fmt.fix(x.w, 0) + "%").f(lg ? 16 : 15, .r, nil, C.ink2) } }.lineLimit(1)
                    }
                    .padding(.horizontal, sm ? 11 : 15).padding(.vertical, sm ? min(9, max(1, (h - 4 - 42 * Type.grow(dyn)) / 2)) : 13).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .background((m < 0 ? C.red : C.green).opacity(0.05 + min(1, abs(m) / top) * 0.2)).background(C.card).clipShape(RoundedRectangle(cornerRadius: 14))
                    .overlay { if on { RoundedRectangle(cornerRadius: 14).strokeBorder(C.ink, lineWidth: 2) } }.padding(2)
                }.buttonStyle(Press(to: 0.8)).frame(width: w, height: h).offset(x: x.r[0], y: x.r[1])
                    .accessibilityLabel("\(x.n), \(Fmt.fix(x.w, 0))% of the book, \(Fmt.pct1(x.m)) \(b.on)").accessibilityAddTraits(on ? .isSelected : [])
            }
        }.frame(width: W, height: 430, alignment: .topLeading).padding(.top, 26)
        if b.B.indices.contains(at) {
            let x = b.B[at]
            VStack(alignment: .leading, spacing: 4) {
                HStack(alignment: .firstTextBaseline, spacing: 12) { Text("\(x.n), \(Fmt.fix(x.w, 0))%").f(19, .m, 26); Spacer(minLength: 0); (Text(Fmt.pct1(x.m)).foregroundStyle(C.pop(x.m ?? 0)) + Text(" \(b.on)").font(Type.font(15, .r)).foregroundStyle(C.mute)).f(19, .m, 26).fixedSize() }
                Text(x.s).f(15, .r, 21, C.ink2).fixedSize(horizontal: false, vertical: true)
            }.frame(minHeight: 92, alignment: .top).padding(.top, 18).accessibilityElement(children: .combine)
        }
        VStack(spacing: 0) { ForEach(b.R) { r in Hair(); HStack(spacing: 16) { Text(r.a).f(17, .r, 23, C.mute); Spacer(minLength: 0); Text(Fmt.words(r.b)).f(17, .m, 23).multilineTextAlignment(.trailing) }.frame(minHeight: 55).accessibilityElement(children: .combine) } }.padding(.top, 14)
    }
}

/** Up to the right, down to the left. A tap says what it meant for him. */
private struct MoversPage: View {
    let m: PhoneModel.Movers, avg: Avg
    @State private var open: Int?
    var body: some View {
        Lead(h: "\(m.up) up", l: m.l)
        GeometryReader { g in
            let n = CGFloat(max(1, m.up + m.fl + m.dn)), w = g.size.width - 3 * CGFloat([m.up, m.fl, m.dn].filter { $0 > 0 }.count - 1)
            HStack(spacing: 3) { ForEach(Array([(m.up, C.green), (m.fl, Color(0x3A3C41)), (m.dn, C.red)].enumerated()), id: \.offset) { _, q in if q.0 > 0 { RoundedRectangle(cornerRadius: 4).fill(q.1).frame(width: w * CGFloat(q.0) / n) } } }
        }.frame(height: 14).padding(.top, 24).accessibilityHidden(true)
        let big = max(0.1, m.M.map { abs($0.v) }.max() ?? 1)
        VStack(spacing: 0) { ForEach(m.M) { r in
            Button { withAnimation(Move.go(Move.fold)) { open = open == r.id ? nil : r.id } } label: { bar(r, big) }.buttonStyle(Press(to: 0.75)).accessibilityLabel("\(r.n), \(Fmt.pct1(r.v))").accessibilityValue(open == r.id ? Fmt.words(r.t) : "")
            Fold(on: open == r.id) { Text(Fmt.words(r.t)).f(15, .r, 20, C.ink2).multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.top, 2).padding(.bottom, 14) }
        } }.padding(.top, 28)
        H3(m.wt).padding(.top, 28)
        VStack(spacing: 0) { ForEach(m.W) { r in
            if r.id > 0 { Hair() }
            Button { Picks.from(r.a, r.tk, delta: r.d) } label: { HStack(spacing: 0) { Text(r.k).f(26, .m, 32, tr: -0.02).frame(width: 48, alignment: .leading); VStack(alignment: .leading, spacing: 1) { Text(r.a).f(17, .m, 23); Text(Fmt.words(r.b)).f(15, .r, 20, C.mute) }; Spacer(minLength: 0) }.frame(minHeight: 68).contentShape(Rectangle()) }.buttonStyle(Press()).accessibilityHint("Opens Sundial")
        } }.padding(.top, 4)
        if !avg.P.isEmpty { Averages(v: avg).padding(.top, 36) }
    }
    private func bar(_ r: PhoneModel.Mv, _ big: Double) -> some View {
        let up = r.v > 0, w = 181 * CGFloat(abs(r.v) / big), name = Text(r.n).f(17, .m, 23).lineLimit(1), val = Text(Fmt.pct1(r.v)).f(15, .s, 20, up ? .lift : .drop)
        return ZStack {
            Rectangle().fill(.white.opacity(0.1)).frame(width: 1, height: 52)
            UnevenRoundedRectangle(topLeadingRadius: up ? 2 : 8, bottomLeadingRadius: up ? 2 : 8, bottomTrailingRadius: up ? 8 : 2, topTrailingRadius: up ? 8 : 2).fill(up ? C.green.opacity(0.2) : C.red.opacity(0.24)).frame(width: max(3, w), height: 30).offset(x: (up ? 1 : -1) * max(3, w) / 2)
            HStack(spacing: 0) {
                Group { if up { name.padding(.trailing, 14) } else { val.padding(.trailing, 10) } }.frame(width: 181, alignment: .trailing)
                Group { if up { val.padding(.leading, 10) } else { name.padding(.leading, 14) } }.frame(width: 181, alignment: .leading)
            }
        }.frame(width: 362, height: 52)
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
                VStack(alignment: .leading, spacing: 1) { (Text("\(h.filter { $0 >= 0 }.count)") + Text(" of \(h.count)").font(Type.font(15, .r)).tracking(0).foregroundStyle(C.mute)).f(26, .m, 32, tr: -0.02); Text(Self.AV[i]).f(15, .r, 20, C.mute) }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine)
            } }.padding(.top, 12)
            H3("Crossed \(v.on)").padding(.top, 28)
            VStack(alignment: .leading, spacing: 0) {
                if X.isEmpty { Text("None").f(17, .r, 44, C.ink2) }
                ForEach(Array(X.enumerated()), id: \.offset) { i, x in
                    if i > 0 { Hair() }
                    HStack(spacing: 0) { Triangle(up: x.1 > 0).fill(x.1 > 0 ? C.green : C.red).frame(width: 10, height: 9).frame(width: 20, alignment: .leading); Text(x.0.n).f(17, .m, 23); Spacer(minLength: 8); Text(Self.which(x.0, x.1)).f(15, .r, 20, C.ink2) }.frame(minHeight: 52).accessibilityElement(children: .ignore).accessibilityLabel("\(x.0.n) crossed \(x.1 > 0 ? "above" : "below") its \(Self.which(x.0, x.1)) average")
                }
            }.padding(.top, 6)
            Hair()
            Button { withAnimation(Move.go(Move.fold)) { all.toggle() } } label: { HStack { Text(all ? "Show less" : "See all \(v.P.count)").f(17, .r, 23, C.ink2); Spacer(); LineIcon(d: Ic.down, size: 16, w: 2.4, color: C.dim).rotationEffect(.degrees(all ? 180 : 0)) }.frame(height: 52) }.buttonStyle(Press())
            Fold(on: all) { list(v.P.first { $0.id == pick } ?? X.first?.0 ?? v.P[0]) }
        }
    }
    private func list(_ h: Avg.Co) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 8) { Text(h.n).f(17, .s, 23); HStack(spacing: 0) { ForEach(0..<4, id: \.self) { i in VStack(alignment: .leading, spacing: 0) { Text(Self.num(h.a[i])).f(15, .m, 20, h.a[i].map { $0 >= 0 ? C.gain : C.loss } ?? C.mute); Text(Self.AV[i]).f(15, .r, 20, C.mute) }.frame(maxWidth: .infinity, alignment: .leading) } } }.padding(.horizontal, 16).padding(.vertical, 14).background(Color(0x1F2024), in: RoundedRectangle(cornerRadius: 18)).accessibilityElement(children: .combine)
            ForEach(Self.LV, id: \.0) { lv, name in
                let L = v.P.filter { $0.level == lv }.sorted { ($0.ups + $0.dns, $0.total) > ($1.ups + $1.dns, $1.total) }
                if !L.isEmpty {
                    (Text("\(L.count)").font(Type.font(15, .s)).foregroundStyle(C.ink) + Text(" \(name)")).f(15, .r, 20, C.mute).padding(.top, 24)
                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 20), GridItem(.flexible())], spacing: 0) { ForEach(L) { c in
                        Button { pick = c.id } label: { HStack(spacing: 8) { Text(c.n).f(16, c.id == h.id ? .s : .r, 22, c.id == h.id ? C.ink : C.icon).lineLimit(1).fit(0.8); Spacer(minLength: 0); HStack(spacing: 3) { ForEach(0..<4, id: \.self) { i in RoundedRectangle(cornerRadius: 2).fill(c.a[i].map { $0 >= 0 ? C.ink : .white.opacity(0.14) } ?? .clear).frame(width: 4, height: 13) } } }.frame(height: 44) }.buttonStyle(Press()).accessibilityLabel("\(c.n), \(name)")
                    } }.padding(.top, 4)
                }
            }
            Text("The four small bars are the 20, 50, 100 and 200-day average. Bright means above.").f(15, .r, 20, C.mute).fixedSize(horizontal: false, vertical: true).padding(.top, 16)
        }
    }
}

private struct MarketsPage: View {
    let k: PhoneModel.Markets
    private static let gray = [Color(0x4A4C52), Color(0x74777E), Color(0xAEB1B8)]
    var body: some View {
        Lead(h: k.v.map { Fmt.pct($0) } ?? "", l: k.l)
        let L = k.L, lo = min(0, L.flatMap(\.p).min() ?? 0), hi = max(0, L.flatMap(\.p).max() ?? 0), sz = max(0.01, hi - lo), W: CGFloat = 276, H: CGFloat = 232, y = { (v: Double) in CGFloat(10 + (hi - v) / sz * Double(H - 20)) }, at = Self.apart(L.map { y($0.p.last ?? 0) }, H)
        ZStack(alignment: .topLeading) {
            Canvas { g, _ in
                var z = Path(); z.move(to: CGPoint(x: 0, y: y(0))); z.addLine(to: CGPoint(x: W, y: y(0))); g.stroke(z, with: .color(C.mute.opacity(0.25)), lineWidth: 1)
                for (i, l) in L.enumerated() where l.p.count > 1 { var p = Path(); for (j, v) in l.p.enumerated() { let c = CGPoint(x: W * CGFloat(j) / CGFloat(l.p.count - 1), y: y(v)); if j == 0 { p.move(to: c) } else { p.addLine(to: c) } }; let me = l.n == "You"; g.stroke(p, with: .color(me ? C.pop(l.v) : Self.gray[min(2, i)]), style: StrokeStyle(lineWidth: me ? 2.6 : 1.6, lineCap: .round, lineJoin: .round)) }
            }.frame(width: W, height: H)
            ForEach(Array(L.enumerated()), id: \.offset) { i, l in VStack(alignment: .leading, spacing: 0) { Text(Fmt.pct(l.v)).f(17, .s, 23, l.n == "You" ? C.pop(l.v) : C.ink); Text(l.n).f(15, .r, 20, C.mute).fixedSize() }.offset(x: 288, y: at[i] - 18) }
        }.frame(width: 362, height: H, alignment: .topLeading).padding(.top, 22).accessibilityElement(children: .ignore).accessibilityLabel(L.map { "\($0.n) \(Fmt.pct($0.v))" }.joined(separator: ", "))
        HStack { Text(k.a).f(15, .r, 20, C.mute); Spacer(); Text(k.b).f(15, .r, 20, C.mute) }.frame(width: W).padding(.top, 4)
        ForEach(k.G) { q in
            H3(q.t).padding(.top, 30)
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 28), GridItem(.flexible())], spacing: 0) { ForEach(q.R) { r in VStack(spacing: 0) { Hair(color: C.ring); HStack { Text(r.n).f(17, .r, 23).lineLimit(1).fit(0.85); Spacer(minLength: 4); Text(r.v).f(17, .m, 23, r.z > 0 ? C.gain : r.z < 0 ? C.loss : C.ink) }.frame(height: 45) }.accessibilityElement(children: .combine) } }.padding(.top, 4)
        }
    }
    /** The names at the ends keep 41 points from each other. */
    static func apart(_ y: [CGFloat], _ H: CGFloat) -> [CGFloat] {
        let o = y.indices.sorted { y[$0] < y[$1] }; var p = o.map { y[$0] }
        for _ in 0..<60 { for i in p.indices.dropFirst() { let d = 41 - (p[i] - p[i - 1]); if d > 0 { p[i] += d / 2; p[i - 1] -= d / 2 } } }
        if let f = p.first, f < 18 { let d = 18 - f; p = p.map { $0 + d } }; if let l = p.last, l > H - 18 { let d = l - (H - 18); p = p.map { $0 - d } }
        var r = y; for (i, k) in o.enumerated() { r[k] = p[i] }; return r
    }
}
private struct EconPage: View {
    let e: PhoneModel.Econ
    var body: some View {
        Lead(h: e.v, l: e.l)
        H3("What went up most").padding(.top, 32)
        let big = max(0.1, e.C.map { abs($0.v) }.max() ?? 1)
        VStack(spacing: 4) { ForEach(e.C) { r in HStack(spacing: 10) { Text(r.n).f(17, .r, 23).lineLimit(1).fit(0.85).frame(width: 104, alignment: .leading); UnevenRoundedRectangle(topLeadingRadius: 3, bottomLeadingRadius: 3, bottomTrailingRadius: 5, topTrailingRadius: 5).fill(r.v < 0 ? Color(0x3A3C41) : C.icon).frame(width: max(3, 166 * CGFloat(abs(r.v) / big)), height: 10).frame(width: 166, alignment: .leading); Text(Fmt.pct1(r.v)).f(17, .m, 23, r.v < 0 ? C.mute : C.ink).fixedSize().frame(width: 72, alignment: .trailing) }.frame(height: 40).accessibilityElement(children: .combine) } }.padding(.top, 12)
        if !e.B.isEmpty {
            H3("What else changed").padding(.top, 32)
            VStack(spacing: 0) { ForEach(e.B) { r in if r.id > 0 { Hair() }; HStack(spacing: 16) { VStack(alignment: .leading, spacing: 2) { Text(r.n).f(17, .m, 23); Text(r.s).f(15, .r, 20, C.mute) }; Spacer(minLength: 0); Text(r.v).f(24, .m, 30, tr: -0.02) }.frame(minHeight: 76).accessibilityElement(children: .combine) } }.padding(.top, 4)
        }
        Text(e.next).f(15, .r, 20, C.mute).padding(.top, 16)
    }
}
private struct NextPage: View {
    let n: PhoneModel.Next
    var body: some View {
        Lead(h: n.h.isEmpty ? "Nothing" : n.h, l: n.l.isEmpty ? n.say : n.l)
        VStack(alignment: .leading, spacing: 34) { ForEach(n.D) { d in
            HStack(alignment: .top, spacing: 16) {
                VStack(alignment: .leading, spacing: 0) { Text(d.w).f(15, .r, 20, C.mute); Text(d.d).f(30, .m, 34, tr: -0.03, d.today ? C.ink : C.ink2) }.frame(width: 52, alignment: .leading)
                VStack(alignment: .leading, spacing: 20) { ForEach(d.E) { e in VStack(alignment: .leading, spacing: 3) {
                    Text(e.n).f(17, .m, 24); Text(e.h).f(15, .r, 20, C.mute)
                    if let r = e.r { VStack(alignment: .leading, spacing: 5) {
                        ZStack { Capsule().fill(Color(0x1F2024)).frame(height: 8); Capsule().fill(C.dim).frame(width: 294 * min(1, r / 10), height: 8); RoundedRectangle(cornerRadius: 1).fill(C.ink).frame(width: 2, height: 14) }.frame(height: 8)
                        Text("Usually ±\(Fmt.fix(r, 1))%. \(e.c)").f(15, .r, 20, C.mute)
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
        VStack(spacing: 0) { ForEach(Array(y.C.enumerated()), id: \.offset) { i, r in if i > 0 { Hair() }; HStack { Text(r.0).f(17, .r, 23); Spacer(); Text(Fmt.usd(r.1)).f(17, .m, 23) }.frame(height: 55).accessibilityElement(children: .combine) } }.padding(.top, 4)
        Text(y.b > 0 ? "You have borrowed \(Fmt.usd(y.b)) on margin." : "You have borrowed nothing.").f(15, .r, 20, C.mute).padding(.top, 12)
    }
    private func col(_ v: Double, _ l: String, _ big: Double) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            UnevenRoundedRectangle(topLeadingRadius: 14, bottomLeadingRadius: 4, bottomTrailingRadius: 4, topTrailingRadius: 14).fill(C.pop(v).opacity(v < 0 ? 0.24 : 0.22)).frame(height: max(8, 136 * CGFloat(abs(v) / big))).overlay(alignment: .top) { Rectangle().fill(C.pop(v)).frame(height: 3) }.clipShape(UnevenRoundedRectangle(topLeadingRadius: 14, bottomLeadingRadius: 4, bottomTrailingRadius: 4, topTrailingRadius: 14)).frame(height: 154, alignment: .bottom)
            Text(Fmt.usd(v, plus: true)).f(24, .m, 28, tr: -0.02).padding(.top, 14); Text(l).f(15, .r, 20, C.mute)
        }.frame(maxWidth: .infinity, minHeight: 230, alignment: .topLeading).accessibilityElement(children: .combine)
    }
}
