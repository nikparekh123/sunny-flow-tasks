// The boxes of an opened company: what is going on and his numbers, and his notes. The same five for every company, a number is said once.
import SwiftUI

struct Box<V: View>: View {
    var h = ""
    let tight: Bool
    @ViewBuilder let v: () -> V
    var body: some View {
        VStack(alignment: .leading, spacing: 0) { if !h.isEmpty { Text(h).f(.part).wraps().padding(.bottom, 18).accessibilityAddTraits(.isHeader) }; v() }
            .padding(tight ? EdgeInsets(top: 22, leading: 22, bottom: 24, trailing: 22) : EdgeInsets(top: 26, leading: 28, bottom: 28, trailing: 28)).frame(maxWidth: .infinity, alignment: .leading)
            .background(C.card, in: RoundedRectangle(cornerRadius: 22, style: .continuous)).overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(.white.opacity(0.085)).allowsHitTesting(false)).rises()
    }
}
/** One sentence on why it moved, a short paragraph, and his numbers. A sentence that is not known is not there. */
struct First: View {
    let n: Pos, d: SundialModel, my: Mine, S: [S1], tight: Bool
    @State private var app = AppState.shared
    @State private var facts = Facts.shared
    @State private var wide: CGFloat = 900
    var body: some View {
        let c = Pages.shared.slot(app.acct, "company:\(n.t)", CoSay.self).m, a = Pages.shared.slot(app.acct, "blend", Averages.self).m?.by[n.t], day = d.sess == Days.today()
        let why = c.flatMap { x in app.moment == .open && x.when != "today" ? nil : x.why(n.nm, n.mv) }, t = Say.about(n, field: n.el.flatMap { $0.count > 1 ? "\($0[0]). \($0[1])" : nil } ?? c?.field, avg: a, day: day, report: facts.next[n.t]), L = cells
        Box(tight: tight) {
            if let why { Text(why + ".").f(.num).wraps().frame(maxWidth: 760, alignment: .leading).padding(.bottom, 8).accessibilityAddTraits(.isHeader) }
            if !t.isEmpty { Text(t).f(.text, C.ink2).wraps().frame(maxWidth: 760, alignment: .leading) }
            if why != nil || !t.isEmpty { Hair().padding(.top, 24).padding(.bottom, 22) }
            Cells(L: L, n: per(L)).onGeometryChange(for: CGFloat.self) { $0.size.width } action: { wide = $0 }
        }
    }
    /** All in one row where every fact stays on its one line, else in even rows. */
    private func per(_ L: [Cell]) -> Int {
        let k = L.count, one = L.map { max(Size.note.width($0.l), Size.part.width($0.v) + ($0.s.isEmpty ? 0 : Size.note.width("  " + $0.s))) }.max() ?? 0
        return [k, (k + 1) / 2, 3].first { $0 <= k && CGFloat($0) * (one + 26) - 24 <= wide } ?? 2
    }
    private var cells: [Cell] {
        let M = S.filter { $0.o.miss > 0 && !$0.o.steps.isEmpty }, G = M.compactMap(\.o.goal), fv = Say.Fair(my, n.px)
        func at(_ v: Double?) -> String { v.map { "at \($0 >= 1000 ? Fmt.strike($0.rounded()) : Fmt.price($0))" } ?? "" }
        func strikes(_ f: (Leg) -> Bool) -> String { let t = Cards.between(n, f); return t.contains(" to ") || t.isEmpty ? t : "at \(t)" }
        var L: [Cell] = []
        if n.sh != 0 { L.append(Cell(l: "Shares held", v: Fmt.com(n.sh), s: at(n.avg))) }
        if n.cb > 0 { L.append(Cell(l: "Calls bought", v: Fmt.com(n.cb), s: strikes { !$0.put && $0.q > 0 })) }
        L.append(n.cs > 0 ? Cell(l: "Calls sold", v: Fmt.com(n.cs), s: strikes { !$0.put && $0.q < 0 }) : Cell(l: "Calls sold", v: "None"))
        if n.sh != 0 || n.ph > 0 { L.append(n.ph > 0 ? Cell(l: "Puts bought", v: Fmt.com(n.ph), s: strikes { $0.put && $0.q > 0 }) : Cell(l: "Puts bought", v: "None")) }
        if !M.isEmpty {
            L.append(Cell(l: "Shares missing", v: Fmt.com(M.reduce(0) { $0 + $1.o.miss }), c: C.yellow))
            let P = Array(Set(G.map(\.p))).sorted(); if let a = P.first, let z = P.last { let all = G.reduce(0) { $0 + $1.all }; L += [Cell(l: P.count > 1 ? "Goals" : "Goal", v: a == z ? S1.pr(a) : "\(S1.pr(a)) and \(S1.pr(z))"), Cell(l: P.count > 1 ? "Profit at the goals" : "Profit at the goal", v: Fmt.usd(all, plus: true), c: C.pop(all))] }
        } else {
            if n.cs > 0, !S.contains(where: { $0.o.state == "noview" }) { L.append(Cell(l: "Shares missing", v: "None")) }
            if fv != .none { L += [Cell(l: "Worth", v: Cards.span(my.lo ?? 0, my.hi ?? 0)), Cell(l: "To fair value", v: fv.box)] } else { L.append(Cell(l: "Worth", v: "Not set")) }
        }
        return L
    }
}
/** His notes for this company, the same ones as on the web and the phone. Only notes: nothing here places an order. */
struct Notes5: View {
    let n: Pos, d: SundialModel
    @State private var app = AppState.shared
    @State private var mine = MineStore.shared
    @State private var words = ""
    var body: some View {
        let b = app.acct == .T ? d.book[n.t] ?? "N" : app.acct.rawValue
        VStack(alignment: .leading, spacing: 0) {
            Todo(d: d, only: n.t, open: { _ in })
            if mine.own.contains(b) {
                HStack(spacing: 12) { Text("+").f(.text, C.mute).frame(width: 18); TextField("", text: $words, prompt: Text("Add a note, like Buy 100 shares").foregroundStyle(C.mute)).textFieldStyle(.plain).font(Size.text.font()).foregroundStyle(C.ink).onSubmit { let t = Said.tidy(words); if !t.isEmpty { mine.add(b, n.t, t) }; words = "" }.accessibilityLabel("Add a note") }.frame(minHeight: 44)
            }
        }.padding(.vertical, -8)
    }
}

/** A small round switch of a few words, the same one in the summary and in the payoff chart. */
struct Switch2<K: Hashable>: View {
    let L: [(K, String)]; @Binding var on: K; let name: String
    var body: some View {
        HStack(spacing: 0) {
            ForEach(L, id: \.0) { k, l in
                Button { withAnimation(Move.go(Move.ease(0.5))) { on = k } } label: { Text(l).f(.note, on == k ? C.ink : C.mute, .m).oneLine().padding(.horizontal, 13).frame(height: 28).background(on == k ? .white.opacity(0.11) : .clear, in: Capsule()).contentShape(Capsule()) }
                    .buttonStyle(Press()).accessibilityAddTraits(on == k ? .isSelected : [])
            }
        }.padding(2).background(.white.opacity(0.05), in: Capsule()).fixedSize().accessibilityElement(children: .contain).accessibilityLabel(name)
    }
}
