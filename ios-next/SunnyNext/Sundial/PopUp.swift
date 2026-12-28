// An opened position: its steps, the economy line, and what the whole position makes at any price on any day. It only shows.
import SwiftUI

struct PopUp: View {
    let t: String, a: Acct
    @State private var app = AppState.shared
    @State private var mine = MineStore.shared
    @State private var day: Int?
    @State private var zoom: Int?
    @State private var since = false
    var body: some View {
        let d = Pages.shared.slot(a, "sundial", SundialModel.self).m
        if let d, let n = d.names.first(where: { $0.t == t }) {
            let m = Payoff(n, Days.D(Days.now())), at = min(day ?? m.end, m.end), r = zoom ?? m.wide, L = m.line(at, r, since ? m.so : 0), my = mine.set[t] ?? .none, g = Cards.gap(n, my, mine.rg), W = g.map { m.ways($0) } ?? [], steps = S1.of(d.steps[t], t, n.nm, my).filter { (s: S1) in s.o.miss > 0 && !s.o.steps.isEmpty }
            VStack(spacing: 0) {
                HStack(spacing: 0) {
                    Button { Sheets.shared.close(); Nav.shared.open(.company(t)) } label: { HStack(spacing: 6) { Text(n.nm).f(23, .s, 32, tr: -0.02); LineIcon(d: "M6 3l5 5-5 5", size: 16, w: 1.8, color: C.mute, box: 16) }.frame(minHeight: 44) }.buttonStyle(Press()).accessibilityLabel("\(n.nm). Opens its page").accessibilityAddTraits(.isHeader)
                    Text(Payoff.px(n.px)).f(15, .r, 20, C.ink2).padding(.leading, 12); Spacer(minLength: 8); CloseX().padding(.trailing, -4)
                }.lineLimit(1).padding(.horizontal, 20).padding(.bottom, 8)
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        if !steps.isEmpty {
                            VStack(alignment: .leading, spacing: 14) { Text("Steps to cover").f(17, .s, 24, tr: -0.01).accessibilityAddTraits(.isHeader); ForEach(steps, id: \.b) { s in VStack(alignment: .leading, spacing: 8) { if steps.count > 1 { Text(Acct(rawValue: s.b)?.name ?? "").f(15, .m, 20, C.ink2) }; StepDetail(s: s, hide: app.hide).equatable() } } }.padding(.top, 8).padding(.bottom, 28)
                            Hair().padding(.bottom, 28)
                        }
                        if let e = n.el, e.count > 2 {
                            HStack(alignment: .top, spacing: 8) { Circle().fill(e[2].hasPrefix("Helped") || e[2].hasPrefix("Ahead") ? C.gain : e[2].hasPrefix("Hurt") ? C.loss : e[2].hasPrefix("Behind") ? C.yellow : C.mute).frame(width: 8, height: 8).padding(.top, 6); VStack(alignment: .leading, spacing: 0) { Text(e[0]).f(15, .s, 20); Text(e[1]).f(15, .r, 20, C.ink2) } }.fixedSize(horizontal: false, vertical: true).padding(.bottom, 18)
                        }
                        Since(on: $since)
                        PayChart(m: m, L: L, t: at, r: r, plus: since ? m.so : 0, since: since, hide: app.hide).padding(.top, 14)
                        controls(m, at, r)
                        facts(m, L).padding(.top, 32)
                        if let g, !W.isEmpty { back(g, W, View5.name(my.v) ?? "") }
                    }.padding(.horizontal, 20).padding(.bottom, 44)
                }.scrollIndicators(.hidden)
            }
        }
    }
    private func controls(_ m: Payoff, _ at: Int, _ r: Int) -> some View {
        let q = m.day(at), zt = r > 92 ? "\(Fmt.minus)92% to +\(r)%" : "±\(r)%"
        return VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 0) {
                Text("\(Text("\(Days.wdays[q.w]) \(q.mdy)").fontWeight(.semibold).foregroundStyle(C.ink)) · \(at == 0 ? "today" : "in " + Fmt.many(at, "day", "days"))").f(15, .r, 24, C.mute)
                Slider1(v: Binding { at } set: { v in let w = m.day(v).w; let x = v != 0 && v < m.end ? max(0, v - (w == 6 ? 1 : w == 0 ? 2 : 0)) : v; day = x == m.end ? nil : x }, r: 0...m.end, label: "Date", say: "\(q.mdy)")
                HStack { Text("Today"); Spacer(); Text(m.day(m.end).mdy) }.f(15, .r, 20, C.mute)
            }
            VStack(alignment: .leading, spacing: 0) {
                HStack { Text("Zoom \(Text(zt).fontWeight(.semibold).foregroundStyle(C.ink))").f(15, .r, 24, C.mute); Spacer(); Button { day = nil; zoom = nil } label: { Text("Reset").f(15, .s, 20).padding(.leading, 20).frame(height: 44) }.buttonStyle(Press()).padding(.vertical, -10).opacity(at != m.end || r != m.wide ? 1 : 0).disabled(at == m.end && r == m.wide) }
                Slider1(v: Binding { r } set: { zoom = $0 }, r: 10...120, step: 5, label: "Zoom", say: zt)
                HStack { Text("Closer"); Spacer(); Text("Wider") }.f(15, .r, 20, C.mute)
            }
        }.padding(.top, 18)
    }
    private func facts(_ m: Payoff, _ L: Payoff.Line) -> some View {
        func one(_ l: String, _ v: String, _ s: String, _ x: String = "", small: Bool = false) -> some View { VStack(alignment: .leading, spacing: 2) { Text(l).f(15, .r, 20, C.mute); Text(v).f(small ? 17 : 21, .s, 27, tr: -0.02).lineLimit(1).fit(0.7); Text(s).f(15, .r, 20, C.mute); if !x.isEmpty { Text(x).f(15, .r, 20) } }.frame(maxWidth: .infinity, alignment: .topLeading).accessibilityElement(children: .combine) }
        return Grid(alignment: .topLeading, horizontalSpacing: 16, verticalSpacing: 18) {
            GridRow { one("Most you can make", L.mx.map { Fmt.usd($0, plus: true) } ?? "No limit", L.mxs); one("Most you can lose", L.mn.map { Fmt.usd($0, plus: true) } ?? "No limit", L.mns, L.mnp) }
            GridRow { one("You break even at", L.be, L.bes, small: L.two); There.Delta(m: m, one: { AnyView(one($0, $1, $2)) }) }
            GridRow { There.Decay(m: m, one: { AnyView(one($0, $1, $2)) }) }
        }
    }
    private func back(_ g: Gap, _ W: [Payoff.Way], _ view: String) -> some View {
        func s(_ v: Int) -> String { v < 0 ? "\(Fmt.minus)\(-v)" : "\(v)" }
        return VStack(alignment: .leading, spacing: 16) {
            VStack(alignment: .leading, spacing: 2) { Text("\(Fmt.num(abs(g.off))) delta too \(g.off > 0 ? "high" : "low")").f(17, .s, 24, tr: -0.01); Text("You have \(s(g.have))%. \(view) is \(s(whole(g.want.lo))) to \(s(whole(g.want.hi)))%.").f(15, .r, 20, C.mute) }
            VStack(alignment: .leading, spacing: 14) { ForEach(Array(W.enumerated()), id: \.offset) { i, w in VStack(alignment: .leading, spacing: 0) { Text(i > 0 ? "Or " + Check.low(w.a) : w.a).f(16, .s, 22); Text((w.b.isEmpty ? "B" : w.b + ", b") + "rings you to \(s(w.to))%").f(15, .r, 20, C.mute) } } }
        }.padding(18).frame(maxWidth: .infinity, alignment: .leading).background(C.low, in: RoundedRectangle(cornerRadius: 22)).padding(.top, 36)
    }
}
/** From today, or since bought. */
private struct Since: View {
    @Binding var on: Bool
    @Namespace private var ns
    var body: some View {
        HStack(spacing: 0) { ForEach([false, true], id: \.self) { b in Button { withAnimation(Move.go(Move.thumb)) { on = b } } label: { Text(b ? "Since bought" : "From today").f(15, .s, 20, on == b ? .white : C.ink2).frame(maxWidth: .infinity).frame(height: 36).background { if on == b { Capsule().fill(Color(0x48484A)).matchedGeometryEffect(id: "p", in: ns) } }.contentShape(Capsule()) }.buttonStyle(Press()).accessibilityAddTraits(on == b ? .isSelected : []) } }
            .padding(3).background(C.raised, in: Capsule())
    }
}
/** The price under his finger. Only the chart, its words and two facts read it, so the rest of the panel stays still. */
@Observable final class There { static let shared = There(); var x: Double?; var t = 0
    struct Delta: View { let m: Payoff, one: (String, String, String) -> AnyView; @State private var h = There.shared; var body: some View { let x = h.x ?? m.n.px; one("Your delta there", Fmt.num(m.at(x, h.t).1), "at \(Payoff.px(x))") } }
    struct Decay: View { let m: Payoff, one: (String, String, String) -> AnyView; @State private var h = There.shared; var body: some View { let x = h.x ?? m.n.px, last = h.t >= m.end, a = last ? m.n.px : x, b = last ? 0 : h.t; one("Time value, each day", m.L.isEmpty ? Fmt.usd(0) : Fmt.usd(m.at(a, b + 1).0 - m.at(a, b).0, plus: true), m.L.isEmpty ? "no options" : last || h.t == 0 ? "right now" : "on that date") } }
}
private struct PayChart: View {
    let m: Payoff, L: Payoff.Line, t: Int, r: Int, plus: Double, since: Bool, hide: Bool
    @State private var h = There.shared
    @State private var pop: Mark?
    struct Mark: Equatable { let K: Double, c: Bool, sold: Bool }
    struct Lab { var c: Bool, q: Double, lo: Double, hi: Double, o: Int, x: CGFloat = 0, w: CGFloat = 0, t = "", v = "" }
    private let H: CGFloat = 230, T: CGFloat = 34
    private var B: CGFloat { H - 52 }
    var body: some View {
        let x = min(L.hi, max(L.lo, h.x ?? m.n.px)), a = m.at(x, t), v = a.0 + plus, q = m.day(t), other = since ? a.0 : a.0 + m.so
        VStack(alignment: .leading, spacing: 0) {
            Text(Fmt.usd(v, plus: true)).f(42, .s, 46, tr: -0.035).lineLimit(1).fit(0.7)
            Text("If \(m.n.nm) is at \(em(Payoff.px(x))) on \(Days.wdays[q.w]) \(q.mdy) · \(since ? "from today" : "since bought") \(em(Fmt.glue(Fmt.usd(other, plus: true))))").f(15, .r, 20, C.mute).padding(.top, 4).frame(minHeight: 44, alignment: .top).fixedSize(horizontal: false, vertical: true)
            GeometryReader { g in
                let G = Geo(L, g.size.width, T, B), labs = labels(G), D = m.L.filter { $0.e >= t && $0.K > L.lo && $0.K < L.hi }
                ZStack(alignment: .topLeading) {
                    Base(m: m, L: L, t: t, plus: plus, G: G, T: T, B: B, H: H, labs: labs, hide: hide).equatable()
                    point(G, x, v, a.1)
                    if let p = pop { note(p, G) }
                }
                .contentShape(Rectangle().inset(by: -8))
                .onTapGesture { p in tap(p, G, labs, D) }
                .gesture(Scrub { p, down in pop = nil; let w = min(1, max(0, p.x / G.w)); var v = L.lo + Double(w) * (L.hi - L.lo); if abs(G.X(m.n.px) - p.x) < 4 { v = m.n.px }; h.x = down ? v : nil })
            }.frame(height: H).padding(.top, 14)
        }
        .onChange(of: t, initial: true) { h.t = t; h.x = nil; pop = nil }.onChange(of: r) { h.x = nil; pop = nil }.onDisappear { h.x = nil }
        .accessibilityElement().accessibilityLabel("What it makes. If \(m.n.nm) is at \(Payoff.px(x)) on \(q.mdy): \(Fmt.usd(v, plus: true)). Swipe up or down to change the price").accessibilityAdjustableAction { d in h.x = min(L.hi, max(L.lo, x + (d == .increment ? 1 : -1) * (L.hi - L.lo) / 40)) }
    }
    /** The minus stays with its number at the end of a line. */
    private func em(_ s: String) -> Text { Text(s.replacingOccurrences(of: Fmt.minus, with: Fmt.minus + "\u{2060}")).fontWeight(.semibold).foregroundStyle(C.ink) }
    struct Geo { let w: CGFloat, lo: Double, hi: Double, a: Double, b: Double, T: CGFloat, B: CGFloat
        init(_ L: Payoff.Line, _ w: CGFloat, _ T: CGFloat, _ B: CGFloat) { self.w = max(1, w); lo = L.lo; hi = L.hi; let x = min(0, L.pts.map(\.1).min() ?? 0), y = max(0, L.pts.map(\.1).max() ?? 0), p = (y - x == 0 ? 1 : y - x) * 0.08; a = x - p; b = y + p; self.T = T; self.B = B }
        func X(_ v: Double) -> CGFloat { CGFloat((v - lo) / (hi - lo)) * w }
        func Y(_ v: Double) -> CGFloat { T + CGFloat((b - v) / (b - a)) * (B - T) }
    }
    /** A strike can be tapped, on its dot or its label. A tap beside it closes what was open, or shows the price there. */
    private func tap(_ p: CGPoint, _ G: Geo, _ labs: [Lab], _ D: [Payoff.O]) {
        var k: Mark?
        if p.y > B + 4, let c = labs.filter({ abs($0.x - p.x) <= $0.w }).min(by: { abs($0.x - p.x) < abs($1.x - p.x) }) { k = Mark(K: c.q < 0 ? c.hi : c.lo, c: c.c, sold: c.q < 0) }
        else if let l = D.min(by: { abs(G.X($0.K) - p.x) < abs(G.X($1.K) - p.x) }), abs(G.X(l.K) - p.x) <= 22, abs(G.Y(m.at(l.K, t).0 + plus) - p.y) <= 22 { k = Mark(K: l.K, c: l.c, sold: l.q < 0) }
        withAnimation(Move.go(Move.fade)) { if k == nil || k == pop { pop = nil; h.x = nil } else { pop = k; h.x = min(L.hi, max(L.lo, k!.K)) } }
    }
    private func labels(_ G: Geo) -> [Lab] {
        func half(_ c: Lab) -> CGFloat { max(CGFloat(c.t.count) * 6.2, CGFloat(c.v.count) * 7.9) / 2 + 6 }
        func name(_ c: Lab) -> Lab { var c = c; let n = whole(abs(c.q)); c.t = "\(c.q < 0 ? "Sold" : "Bought") \(n) \(c.c ? "call" : "put")\(n == 1 ? "" : "s")"; c.v = (c.o < 0 ? "← " : "") + (c.lo == c.hi ? Payoff.px(c.lo) : "\(Payoff.px(c.lo)) to \(Payoff.px(c.hi))") + (c.o > 0 ? " →" : ""); c.x = c.o != 0 ? (c.o > 0 ? G.w + 6 : -6) : (G.X(c.lo) + G.X(c.hi)) / 2; c.w = half(c); return c }
        var A = m.L.filter { $0.e >= t }.map { l in name(Lab(c: l.c, q: l.q, lo: l.K, hi: l.K, o: l.K <= L.lo ? -1 : l.K >= L.hi ? 1 : 0)) }.sorted { $0.lo < $1.lo }
        // the same kind, too close to read: joined into one label
        var g = 1; while g < A.count { let p = A[g - 1], n = A[g]; if p.c == n.c, p.q * n.q > 0, p.o == n.o, n.x - p.x < p.w + n.w { A.replaceSubrange(g - 1...g, with: [name(Lab(c: p.c, q: p.q + n.q, lo: p.lo, hi: n.hi, o: p.o))]); g = 1 } else { g += 1 } }
        // nothing is dropped: a label that would touch the price now, or its neighbour, steps aside
        var now = Lab(c: true, q: 0, lo: 0, hi: 0, o: 0); now.t = "Now"; now.v = Payoff.px(m.n.px); now.x = G.X(m.n.px); now.w = half(now)
        var l = Array(A.filter { $0.x < now.x }.reversed()), r = A.filter { $0.x >= now.x }, e0 = now.x - now.w, e1 = now.x + now.w
        for i in l.indices { l[i].x = max(l[i].w - 6, min(l[i].x, e0 - l[i].w)); e0 = l[i].x - l[i].w }
        for i in r.indices { r[i].x = max(r[i].x, e1 + r[i].w); e1 = r[i].x + r[i].w }
        var z = G.w + 6; for i in r.indices.reversed() { r[i].x = min(r[i].x, z - r[i].w); z = r[i].x - r[i].w }
        // no room on the right: the price now and what is left of it give way
        if let f = r.first, f.x - f.w < now.x + now.w { now.x = f.x - f.w - now.w; var e = now.x - now.w; for i in l.indices { l[i].x = max(l[i].w - 6, min(l[i].x, e - l[i].w)); e = l[i].x - l[i].w } }
        return l + r + [now]
    }
    /** The line and everything that stays still while the finger moves. */
    private struct Base: View, Equatable {
        let m: Payoff, L: Payoff.Line, t: Int, plus: Double, G: Geo, T: CGFloat, B: CGFloat, H: CGFloat, labs: [Lab], hide: Bool
        nonisolated static func == (a: Self, b: Self) -> Bool { a.m.n == b.m.n && a.t == b.t && a.plus == b.plus && a.G.lo == b.G.lo && a.G.hi == b.G.hi && a.G.w == b.G.w && a.hide == b.hide }
        var body: some View {
            Canvas { c0, _ in
                var g = c0; g.translateBy(x: 20, y: 20)   // the drawing may reach a little past its frame
                let z = G.Y(0), mv = m.n.iv / 100 * (Double(t) / 365).squareRoot(), l = max(0, G.X(m.n.px * (1 - mv))), r = min(G.w, G.X(m.n.px * (1 + mv)))
                if t > 0 {
                    g.fill(Path(CGRect(x: l, y: T, width: max(0, r - l), height: B - T)), with: .linearGradient(Gradient(stops: [.init(color: .white.opacity(0), location: 0), .init(color: .white.opacity(0.06), location: 0.25), .init(color: .white.opacity(0.06), location: 0.75), .init(color: .white.opacity(0), location: 1)]), startPoint: CGPoint(x: 0, y: T), endPoint: CGPoint(x: 0, y: B)))
                    if r - l > 170 { let low = G.Y(m.at(max(L.lo, m.n.px * (1 - mv)), t).0 + plus) > (T + B) / 2; g.draw(Text("Expected move ±\(Fmt.fix(mv * 100, 0))%").font(Type.font(15, .r)).foregroundStyle(C.mute), at: CGPoint(x: l + 12, y: low ? T + 16 : B - 16), anchor: .leading) }
                }
                // cut the line where it crosses zero, so each side has its own colour
                var S: [(Bool, [CGPoint])] = []; for (i, p) in L.pts.enumerated() { let s = p.1 >= 0, q = CGPoint(x: G.X(p.0), y: G.Y(p.1)); if S.isEmpty { S.append((s, [q])); continue }; if s != S[S.count - 1].0 { let o = L.pts[i - 1], c = CGPoint(x: G.X(o.0 + (p.0 - o.0) * o.1 / (o.1 - p.1)), y: z); S[S.count - 1].1.append(c); S.append((s, [c])) }; S[S.count - 1].1.append(q) }
                for s in S { var a = Path(); a.addLines(s.1); a.addLine(to: CGPoint(x: s.1.last!.x, y: z)); a.addLine(to: CGPoint(x: s.1[0].x, y: z)); a.closeSubpath(); g.fill(a, with: .linearGradient(Gradient(colors: [.white.opacity(0.2), .white.opacity(0.03)]), startPoint: CGPoint(x: 0, y: s.0 ? T : B), endPoint: CGPoint(x: 0, y: z))) }
                g.fill(Path(CGRect(x: 0, y: z - 0.5, width: G.w, height: 1)), with: .color(.white.opacity(0.22)))
                for s in S { var a = Path(); a.addLines(s.1); g.stroke(a, with: .color(s.0 ? C.green : C.red), style: StrokeStyle(lineWidth: 3.5, lineCap: .round, lineJoin: .round)) }
                for o in m.L where o.e >= t && o.K > L.lo && o.K < L.hi { let c = Path(ellipseIn: CGRect(x: G.X(o.K) - 3.5, y: G.Y(m.at(o.K, t).0 + plus) - 3.5, width: 7, height: 7)); g.fill(c, with: .color(.black)); g.stroke(c, with: .color(C.ink), lineWidth: 1.5) }
                for c in labs { let now = c.q == 0; g.draw(Text(c.t).font(Type.font(15, .r)).foregroundStyle(C.mute), at: CGPoint(x: c.x, y: B + 20)); g.draw(Text(c.v).font(Type.font(13, now ? .s : .m)).foregroundStyle(now ? C.ink : Color(0xC7C9CE)), at: CGPoint(x: c.x, y: B + 37.5)) }
            }.frame(width: G.w + 40, height: H + 40).padding(-20).allowsHitTesting(false)
        }
    }
    @ViewBuilder private func point(_ G: Geo, _ x: Double, _ v: Double, _ dl: Double) -> some View {
        let X = G.X(x), Y = G.Y(v), on = h.x != nil, up = dl >= 0, now = abs(x / m.n.px - 1) < 0.0004, d = (x / m.n.px - 1) * 100
        let side: (Bool, Bool) = { var left = X > G.w * 0.72, below = up != left; if below, Y > B - 44, left ? X + 110 < G.w : X > 110 { left.toggle(); below = false }; return (left, below) }()
        if on {
            Rectangle().fill(Color(0xF1F2F4)).frame(width: 1.5, height: B - T).position(x: X, y: (T + B) / 2)
            Text(Payoff.px(x) + (now ? "" : "  ·  \(d < 0 ? "↓" : "↑")\(Fmt.fix(abs(d), 1))%") + "  ·  Δ \(dl < -0.5 ? "short" : "long") \(Fmt.com(abs(dl)))").font(Type.font(15, .m)).foregroundStyle(C.ink).fixedSize().modifier(Keep1(x: X, w: G.w)).frame(width: G.w, alignment: .leading).offset(y: T - 30)
        }
        Circle().fill(.white.opacity(0.12)).frame(width: 26, height: 26).position(x: X, y: Y)
        Circle().fill(.white).frame(width: 14, height: 14).overlay(Circle().stroke(.black, lineWidth: 3)).position(x: X, y: Y)
        if on, pop == nil { Text(Fmt.usd(v, plus: true)).font(Type.font(20, .s)).foregroundStyle(C.ink).fixedSize().frame(width: 120, alignment: side.0 ? .trailing : .leading).position(x: X + (side.0 ? -78 : 78), y: max(T + 11, min(B - 13, Y + (side.1 ? 27 : -27)))) }
    }
    /** Centred over the finger, and inside the edges. */
    private struct Keep1: ViewModifier { let x: CGFloat, w: CGFloat; @State private var me: CGFloat = 180; func body(content: Content) -> some View { content.onGeometryChange(for: CGFloat.self) { $0.size.width } action: { me = $0 }.offset(x: max(0, min(w - me, x - me / 2))) } }
    private func note(_ p: Mark, _ G: Geo) -> some View {
        let u = m.used(p.K, p.c, p.sold), K = min(L.hi, max(L.lo, p.K)), Y = G.Y(m.at(K, t).0 + plus)
        return VStack(alignment: .leading, spacing: 0) { HStack(spacing: 7) { if u.2 { Circle().fill(C.red).frame(width: 7, height: 7) }; Text(u.0).f(16, .s, 22) }; Text(u.1).f(15, .r, 20, C.ink2) }.padding(.horizontal, 14).padding(.vertical, 10).background(Color(0x303136), in: RoundedRectangle(cornerRadius: 14)).shadow(color: .black.opacity(0.35), radius: 12, y: 8).fixedSize().modifier(Keep1(x: G.X(K), w: G.w)).frame(width: G.w, alignment: .leading).offset(y: Y - 76 >= -18 ? Y - 76 : Y + 20).allowsHitTesting(false).transition(.opacity).id("\(p.K)\(p.c)\(p.sold)")
    }
}
