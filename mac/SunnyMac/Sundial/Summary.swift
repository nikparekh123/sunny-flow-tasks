// Today's summary (Nik, 29 December 2026): the read, what the five parts made today, this week or this month, the warnings, what is to do today, and
// eight numbers of the whole book. It follows the picked account. A company's name opens it.
import SwiftUI

struct Summary: View {
    let d: SundialModel, tight: Bool, open: (String) -> Void
    @State private var app = AppState.shared
    @State private var live = Live.shared
    @State private var mine = MineStore.shared
    @State private var tf = "d"
    @State private var wait = RowWait()
    var body: some View {
        let on = app.moment == .open && live.now?.today ?? false, F = five(on), nm = Dictionary(d.names.map { ($0.nm, $0.t) }, uniquingKeysWith: { a, _ in a }), all = d.gone.merging(d.names.map { ($0.t, $0.nm) }) { _, b in b }
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("Sundial\u{2019}s read, " + stamp).f(.note, C.mute).oneLine()
                Spoken(s: Fmt.words(d.read(live.now, app.acct)), names: nm, z: .big, open: open).frame(maxWidth: 820, alignment: .leading).padding(.top, 8).accessibilityAddTraits(.isHeader)
                HStack(spacing: 24) { Text(F.note).f(.text, C.mute).wraps(); Spacer(minLength: 0); span }.padding(.top, 32)
                VStack(spacing: 0) {
                    ForEach(Array(F.R.enumerated()), id: \.offset) { i, x in
                        let more = i < 4 && F.M[i]?.some ?? false, lit = more && wait.lit == i
                        if i > 0 { Hair(color: C.ring) }
                        HStack(spacing: 20) {
                            Text(x.0).f(.text, i < 5 && !lit ? C.ink2 : C.ink).oneLine().modifier(Dotted(on: more, lit: lit)).animation(.easeOut(duration: 0.15), value: lit).frame(width: 200, alignment: .leading)
                            Bar(k: x.1.map { $0 / F.mx } ?? 0, up: (x.1 ?? 0) >= 0, none: x.1 == nil, tf: tf)
                            Text(x.1.map { Fmt.usd($0, plus: true) } ?? "None").f(.part, x.1 == nil ? C.ink2 : nil, .m).rolls(x.1.map { Fmt.usd($0, plus: true) } ?? "None", by: x.1 ?? 0).oneLine().frame(width: 84, alignment: .trailing)
                        }.frame(height: 46).accessibilityElement(children: .combine).accessibilityHint(more ? spoken(F.M[i]!, all) : "")
                    }
                }.overlay(alignment: .topLeading) { moved(F.M, all, F.R.prefix(5).map(\.0)) }.padding(.top, 10).zIndex(1)
                let M = marks; if !M.isEmpty {
                    Grid(alignment: .topLeading, horizontalSpacing: 20, verticalSpacing: 12) { ForEach(M, id: \.0) { m in GridRow {
                        HStack(spacing: 10) { Circle().fill(m.2 == "r" ? C.red : C.yellow).frame(width: 6, height: 6); Text(m.0).f(.text, C.mute) }.oneLine()
                        Spoken(s: m.1, names: nm, z: .text, w: .m, open: open)
                    }.accessibilityElement(children: .combine) } }.padding(.top, 26)
                }
                Text(Say.todo()).f(.part).padding(.top, 44).padding(.bottom, 6).accessibilityAddTraits(.isHeader)
                Todo(d: d, only: nil, open: open)
                if !d.metrics.isEmpty { Text("Your whole book").f(.part).padding(.top, 44).padding(.bottom, 18).accessibilityAddTraits(.isHeader); Cells(L: book, n: tight ? 3 : 4) }
            }.frame(maxWidth: 940, alignment: .leading).padding(EdgeInsets(top: 40, leading: tight ? 28 : Dist.beside, bottom: Dist.part, trailing: tight ? 28 : Dist.beside)).frame(maxWidth: .infinity, alignment: .leading)
        }.tells("today")
    }
    private var today: Bool { d.sess == Days.today() }
    private var stamp: String { let at = Pages.shared.slot(app.acct, "sundial", SundialModel.self).at; return today ? at.map { Days.clock($0) } ?? "" : Days.weekday(d.sess) }
    private var span: some View {
        Switch2(L: [("d", today ? "Today" : Days.weekday(d.sess)), ("w", "1 week"), ("m", "This month")], on: $tf, name: "Over how long")
    }
    /** The five parts and all of them together. While the market is open today is counted live, and it is in the week and the month too. */
    private func five(_ on: Bool) -> (R: [(String, Double?)], mx: Double, note: String, M: [Movers?]) {
        let L = d.legs[tf], D = d.legs["d"], now = on ? live.now!.parts(app.acct) : [], base = today ? D?.v ?? [] : []
        var V: [Double?] = L?.v ?? []; while V.count < 5 { V.append(nil) }
        if on { for i in 0..<5 where V[i] != nil || now[i] != 0 { V[i] = tf == "d" ? now[i] : (V[i] ?? 0) - (i < base.count ? base[i] ?? 0 : 0) + now[i] } }
        // the first four are made from their companies, the same ones the card shows
        let M = movers(on); for i in 0..<4 { if let m = M[i], V[i] != nil || m.some { V[i] = m.sum } }
        let all = !on ? L?.tot ?? 0 : tf == "d" ? live.now!.made(app.acct) : (L?.tot ?? 0) - (today ? D?.tot ?? 0 : 0) + live.now!.made(app.acct)
        let x = V.map { $0 ?? 0 }, pr = x[2] + x[3] + x[4], wd = tf == "d" ? today ? "Today" : Days.weekday(d.sess) : tf == "w" ? "This week" : "This month"
        let N = ["Shares", "Calls bought", L?.ps ?? false ? "Calls and puts sold" : "Calls sold", "Puts bought", "Hedge"], n = V.filter { $0 != nil }.count
        let note = "Shares \(x[0] < 0 ? "lost" : "made") \(Fmt.usd(abs(x[0]))), and protection \(pr < 0 ? "cost" : x[0] < 0 && pr <= -x[0] ? "gave back" : "made") \(Fmt.usd(abs(pr)))."
        return (zip(N, V).map { ($0, $1) } + [("\(wd), all \(["", "one", "two", "three", "four", "five"][n]) together", all)], max(1, x.map(abs).max() ?? 1), note, M)
    }
    /** What each company made in the four rows: the settled days from the server, and today live while the market is open. */
    private func movers(_ on: Bool) -> [Movers?] {
        var M = [Movers](repeating: Movers(), count: 4); let live1 = on && tf == "d"
        if !live1 {
            guard let L = d.legs[tf]?.by else { return [nil, nil, nil, nil] }
            for x in L { for i in 0..<4 where x.v[i] != 0 { M[i].v[x.t, default: 0] += x.v[i] } }
            if on, today { for x in d.legs["d"]?.by ?? [] { for i in 0..<4 where x.v[i] != 0 { M[i].v[x.t, default: 0] -= x.v[i] } } }
        }
        if on { for l in live.now!.of(app.acct) where l.part.rawValue < 4 { M[l.part.rawValue].v[l.t, default: 0] += l.made } }
        return M
    }
    /** The place where the mouse opens a card, and the card: right beside the words (Nik, 29 December 2026), at one place for all four, so it does not jump
     from row to row. It covers no word, and it ends above the line with the sum. */
    private func moved(_ M: [Movers?], _ names: [String: String], _ words: [String]) -> some View {
        GeometryReader { g in
            let x0 = (words.map { Size.text.width($0) }.max() ?? 0) + 16, room = max(0, g.size.width - x0 - 104)
            MouseAt { p in
                let i = p.flatMap { p -> Int? in let i = Int(p.y / 47); return p.y >= 0 && i < 4 && M[i]?.some ?? false ? i : nil }
                wait.on(i) { M[$0]?.order ?? [] }
            }.frame(height: 47 * 4)
            if let c = wait.card, let m = M[c.i], m.some {
                let high = MovedCard.high(m), y = max(-2, min(47 * CGFloat(c.i) - 2, 47 * 5 - high - 4)), low = g.bounds(of: .scrollView).map { $0.maxY - high - 12 } ?? y
                MovedCard(m: m, order: c.order, names: names, room: room).offset(x: x0, y: min(y, low)).transition(.opacity)
            }
        }.onChange(of: "\(tf)\(app.acct.rawValue)") { wait.on(nil) { _ in [] } }
    }
    private func spoken(_ m: Movers, _ names: [String: String]) -> String {
        let L = m.order.compactMap { t in m.v[t].map { (names[t] ?? t, $0) } }.filter { abs($0.1) >= 0.5 }, say = { (A: [(String, Double)]) in A.isEmpty ? "none" : A.prefix(5).map { "\($0.0) \(Fmt.usd($0.1, plus: true))" }.joined(separator: ", ") }
        return "Up: \(say(L.filter { $0.1 > 0 })). Down: \(say(L.filter { $0.1 < 0 }))."
    }
    /** Only what is true now. The delta comes first: under the range his view keeps, or by the board's own test where he has set no view. */
    private var marks: [(String, String, String)] {
        let g = mine.rg.isEmpty ? d.rg : mine.rg, low = d.names.filter { n in let v = (mine.set[n.t] ?? d.views[n.t])?.v; return v.flatMap { n.sh != 0 ? g[$0] : nil }.map { n.d < n.sh * $0.lo / 100 } ?? n.bad }.sorted { $0.d / max(1, $0.sh) < $1.d / max(1, $1.sh) }.map(\.nm)
        let N = Say.names(low); return (N.isEmpty ? [] : [("Delta in danger", N.count > 1 ? N.dropLast().joined(separator: ", ") + " and " + N[N.count - 1] : N[0], "r")]) + d.marks.filter { $0.1 != "None" && !$0.1.isEmpty }
    }
    private var book: [Cell] {
        let as1 = ["Max loss": "Most you can lose", "No floor": "Shares with no put", "10% drop": "If every price falls 10%", "Puts bought": "Puts bought", "Calls sold": "Calls sold", "Puts paid for": "Puts paid for by calls", "Calls protect": "Calls protect", "Delta": "Delta"]
        return ["Max loss", "No floor", "10% drop", "Puts bought", "Calls sold", "Puts paid for", "Calls protect", "Delta"].compactMap { k in d.metrics.first { $0.l == k }.map { m in
            Cell(l: as1[k]!, v: Fmt.words(k == "Delta" ? m.v.replacingOccurrences(of: " of shares (", with: ", ").replacingOccurrences(of: ")", with: "") : m.v)) } }
    }
    /** From the middle: to the left in red, to the right in green. It moves only when he picks another time, a new price is simply there. */
    private struct Bar: View {
        let k: Double, up: Bool, none: Bool, tf: String
        var body: some View { GeometryReader { g in let w = g.size.width, b = none ? 0 : min(w / 2, max(w * 0.004, w / 2 * abs(k))); ZStack(alignment: .topLeading) { Capsule().fill(.white.opacity(0.07)).frame(height: 4).offset(y: 4); Capsule().fill(up ? C.green : C.red).frame(width: b, height: 4).grows(up ? .leading : .trailing).offset(x: up ? w / 2 : w / 2 - b, y: 4).animation(Move.go(Move.ease(0.5)), value: tf); Rectangle().fill(C.ink2).frame(width: 1, height: 12).offset(x: w / 2) } }.frame(height: 12).accessibilityHidden(true) }
    }
}
/** A label, its value, and a few small words beside it. */
struct Cell: Identifiable { let l: String, v: String; var c: Color? = nil, s = "", /** the arrow beside a delta */ off = 0.0; var id: String { l } }
struct Cells: View {
    let L: [Cell], n: Int
    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 24, alignment: .topLeading), count: max(1, n)), alignment: .leading, spacing: 22) {
            ForEach(L) { x in VStack(alignment: .leading, spacing: 2) {
                Text(x.l).f(.note, C.mute).wraps()
                HStack(alignment: .firstTextBaseline, spacing: 5) { (Text(x.v).font(Size.part.font()).foregroundStyle(x.c ?? C.ink) + Text(x.s.isEmpty ? "" : "  \(x.s)").font(Size.note.font()).foregroundStyle(C.mute)).lineHeight(.exact(points: 24)).wraps(); DeltaArrow(off: x.off) }
            }.accessibilityElement(children: .combine) }
        }
    }
}
/** What is to do: the steps a close reached, written by Sunny, and his own notes. A press on the circle and a note is done. Never an order. */
struct Todo: View {
    let d: SundialModel, /** one company's notes only, without its name */ only: String?, open: (String) -> Void
    @State private var app = AppState.shared
    @State private var mine = MineStore.shared
    @State private var edit: String?
    @State private var words = ""
    @FocusState private var typing: Bool
    var body: some View {
        let nm = Dictionary(d.names.map { ($0.t, $0.nm) }, uniquingKeysWith: { a, _ in a }), at = Dictionary(d.names.enumerated().map { ($1.t, $0) }, uniquingKeysWith: { a, _ in a }), B = app.acct == .T ? ["S", "N"] : [app.acct.rawValue]
        let R = only != nil ? [] : d.names.compactMap { n -> (String, Double, Double)? in let H = Book.steps(d, n.t, n.nm).flatMap(\.hit); return H.isEmpty ? nil : (n.t, H.reduce(0) { $0 + $1.q }, H.reduce(0) { $0 + $1.u }) }
        let L = mine.notes.filter { B.contains($0.b) && at[$0.t] != nil && (only == nil || $0.t == only) }.enumerated().sorted { (at[$0.element.t]!, $0.offset) < (at[$1.element.t]!, $1.offset) }.map(\.element), un = mine.un.flatMap { u in B.contains(u.n.b) && at[u.n.t] != nil && (only == nil || u.n.t == only) ? u : nil }
        let bad = mine.bad.isEmpty ? nil : L.first { $0.id == mine.bad }
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(R.enumerated()), id: \.element.0) { i, x in line(i > 0) {
                Circle().fill(C.yellow).frame(width: 8, height: 8).frame(width: 18)
                HStack(spacing: 0) { Name(n: nm[x.0] ?? x.0) { open(x.0) }; Text(", step ready: buy \(Fmt.com(x.1)) shares").f(.text, nil, .m) }.oneLine(); Spacer(minLength: 12); Text(x.2 > 0 ? "and \(S1.pts(x.2))" : "").f(.text, C.mute).oneLine()
            } }
            ForEach(Array(L.enumerated()), id: \.element.id) { i, y in line(i > 0 || !R.isEmpty) {
                let can = mine.own.contains(y.b)
                Button { mine.end(y.id, done: true) } label: { ZStack { Circle().fill(y.d ? C.ink : .clear); Circle().strokeBorder(y.d ? C.ink : C.dim, lineWidth: 1.5); if y.d { Glyph(d: "M1 4l3 3 5-6", box: 10).stroke(Color(0x161616), style: StrokeStyle(lineWidth: 1.8, lineCap: .round, lineJoin: .round)).frame(width: 10, height: 10).offset(y: 1) } }.frame(width: 18, height: 18).contentShape(Rectangle()) }.buttonStyle(Press()).disabled(!can).accessibilityLabel("Done: \(nm[y.t] ?? y.t), \(y.x)")
                if edit == y.id { TextField("", text: $words).textFieldStyle(.plain).font(Size.text.font()).foregroundStyle(C.ink).focused($typing).onSubmit { keep(y) }.onExitCommand { edit = nil }.onChange(of: typing) { _, on in if !on, edit == y.id { keep(y) } } }
                else { HStack(alignment: .firstTextBaseline, spacing: 0) { if only == nil { Name(n: nm[y.t] ?? y.t, c: y.d ? C.mute : C.ink) { open(y.t) } }; Text(only == nil ? ", \(Say.low(y.x))" : y.x).f(.text, y.d ? C.mute : C.ink).strikethrough(y.d).wraps() } }
                Spacer(minLength: 0)
            }.contextMenu { if mine.own.contains(y.b), !y.d { if let s = Said.read(y.x) { Button(s.more.t) { mine.edit(y.id, s.more.t) }; if s.n > 1 { Button(s.less.t) { mine.edit(y.id, s.less.t) } }; Divider() }; Button("Change the Note") { words = y.x; edit = y.id; typing = true }; Button("Remove the Note") { mine.end(y.id, done: false) } } } }
            if !mine.bad.isEmpty, un == nil { line(!L.isEmpty || !R.isEmpty) { Text(bad.map { "\(nm[$0.t] ?? $0.t), \(Say.low($0.x)), not saved" } ?? "That note was not saved").f(.text, C.mute).wraps(); Spacer(minLength: 0) } }
            if let u = un { line(!L.isEmpty || !R.isEmpty) { Text((only == nil ? "\(nm[u.n.t] ?? u.n.t), \(Say.low(u.n.x))" : u.n.x) + ", \(u.w)").f(.text, C.mute).wraps(); Spacer(minLength: 12); Button { mine.undo() } label: { Text("Undo").f(.text, nil, .m).oneLine() }.buttonStyle(Press()) } }
            if only == nil, R.isEmpty, L.isEmpty, un == nil, mine.bad.isEmpty { Text("Nothing to do.").f(.text, C.mute).padding(.vertical, 10) }
        }
    }
    private func keep(_ y: Note) { let t = Said.tidy(words); edit = nil; if !t.isEmpty, t != y.x { mine.edit(y.id, t) } }
    private func line(_ hair: Bool, @ViewBuilder _ v: () -> some View) -> some View { HStack(spacing: 12) { v() }.frame(minHeight: 44).frame(maxWidth: .infinity, alignment: .leading).overlay(alignment: .top) { if hair { Hair(color: C.ring) } } }
}
/** A company's name inside a sentence: white under the mouse, a press opens it. */
struct Name: View { let n: String; var z = Size.text, w: Type.W? = .m, c = C.ink; let go: () -> Void
    @State private var over = false
    var body: some View { Button(action: go) { Text(n).f(z, over ? .white : c, w) }.buttonStyle(Press()).onHover { over = $0 }.animation(.easeOut(duration: 0.15), value: over).accessibilityHint("Opens it") }
}
/** A sentence in which every company he has can be pressed. The words are set one by one and break into lines like any text. */
struct Spoken: View {
    let s: String, names: [String: String], z: Size; var w: Type.W? = nil; let open: (String) -> Void
    private struct Bit: Identifiable { let id: Int, name: String?, t: String?, tail: String }
    var body: some View {
        Lines(gap: z.width("a b", w) - z.width("ab", w), high: z.made.lh) { ForEach(bits) { b in if let n = b.name, let t = b.t { HStack(spacing: 0) { Name(n: n, z: z, w: w) { open(t) }; if !b.tail.isEmpty { Text(b.tail).f(z, nil, w) } }.oneLine() } else { Text(b.tail).f(z, nil, w).oneLine() } } }
            .accessibilityElement(children: .contain).accessibilityLabel(s)
    }
    private var bits: [Bit] {
        var out: [Bit] = [], i = s.startIndex; let N = names.keys.sorted { $0.count > $1.count }
        while i < s.endIndex {
            if s[i] == " " { i = s.index(after: i); continue }
            let hit = N.first { n in s[i...].hasPrefix(n) && { let e = s.index(i, offsetBy: n.count); return e == s.endIndex || !(s[e].isLetter || s[e].isNumber) }() }, from = hit.map { s.index(i, offsetBy: $0.count) } ?? i, end = s[from...].firstIndex(of: " ") ?? s.endIndex
            out.append(Bit(id: out.count, name: hit, t: hit.flatMap { names[$0] }, tail: String(s[from..<end]))); i = end
        }
        return out
    }
}
/** Words beside each other, in as many lines as they need. */
struct Lines: Layout {
    let gap: CGFloat, high: CGFloat
    private func put(_ W: CGFloat, _ S: Subviews) -> (CGSize, [CGPoint]) { var x: CGFloat = 0, y: CGFloat = 0, m: CGFloat = 0, P: [CGPoint] = []; for v in S { let w = v.sizeThatFits(.unspecified).width; if x > 0, x + w > W { x = 0; y += high }; P.append(CGPoint(x: x, y: y)); x += w; m = max(m, x); x += gap }; return (CGSize(width: m, height: y + high), P) }
    func sizeThatFits(proposal p: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize { put(p.width ?? .infinity, subviews).0 }
    func placeSubviews(in r: CGRect, proposal p: ProposedViewSize, subviews: Subviews, cache: inout ()) { for (v, q) in zip(subviews, put(r.width, subviews).1) { v.place(at: CGPoint(x: r.minX + q.x, y: r.minY + q.y), proposal: .unspecified) } }
}
