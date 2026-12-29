// "Helps your score" (Nik, 29 December 2026): the twenty companies that would raise Real bets most with $25,000 in each, worked out once a day after
// the close (supabase/functions/sunny-pages/score.ts). The words under a name follow the web's PlanWhy.ts.
import SwiftUI

nonisolated struct LookModel: PageModel {
    struct Fact: Sendable, Equatable { let px: Double, low: String, down: Int? }
    let day: String, d: [String: Double], top: [String], drop: [String], all: (Double, Double), facts: [String: Fact]
    init(_ j: J) {
        let s = j["sc"], D = j["d"]; day = j["day"].s; d = s["d"].o.mapValues { $0.d / 100 }; top = s["top"].strs; drop = s["drop"].strs; all = (s["all"][0].d / 100, s["all"][1].d / 100)
        // the last close is needed for every one of them (the shares $25,000 buys), the words only for the two lists
        var o: [String: Fact] = [:]; let L = Set(s["top"].strs + s["drop"].strs)
        for (t, x) in D.o { let px = x[0].d; guard px > 0 else { continue }; let m = x[3].n.map { Self.off(px, $0) }; o[t] = Fact(px: px, low: L.contains(t) ? Self.words(x, px, m) : "", down: m) }
        facts = o
    }
    static func off(_ px: Double, _ v: Double) -> Int { v == 0 ? 0 : Int((px / v * 100 - 100).rounded()) }
    static func words(_ x: J, _ px: Double, _ m: Int?) -> String {
        if let lo = x[1].n, px <= lo * 1.02 { return "Lowest in a year" }
        if let m, m <= -20 { return "Down \(-m)% in 3 months" }
        if let an = x[8].n, an > 0 { let u = off(an, px); if u >= 15 { return "Analysts see \(Fmt.com(Double(u)))% more" } }
        guard let v = x[7].n else { return m.map { $0 >= 20 ? "Up \($0)% in 3 months" : "" } ?? "" }
        let a = off(px, v), its = "its 200\u{2011}day average"; if a <= -1 { return "\(-a)% below \(its)" }
        if let m, m >= 20 { return "Up \(m)% in 3 months" }
        return a == 0 ? "Right at \(its)" : "\(a)% above \(its)"
    }
    /** The shares $25,000 buys: whole ones, from 100 on in tens. The server counts with the same number. */
    static let each = 25_000.0
    static func shares(_ px: Double) -> Double { let n = each / px; return n >= 100 ? (n / 10).rounded() * 10 : max(1, n.rounded()) }
    /** What a company does to the score, as the rows say it. */
    static func said(_ v: Double) -> (String, Color) { abs(v) < 0.005 ? ("0.00", C.mute) : ((v > 0 ? "+" : Fmt.minus) + Fmt.fix(abs(v), 2), v >= 0.02 ? C.gain : v <= -0.02 ? C.loss : C.mute) }
}

struct PlanHelps: View {
    let m: LookModel, now: Double, held: Set<String>, plan: Plan, take: (PlanStore.Item) -> Void
    @State private var s = PlanStore.shared
    @State private var drop = false
    @State private var all = false
    private let few = 6
    var body: some View {
        let on = Set(s.rows.map(\.t)), L = (drop ? m.drop : m.top).filter { !held.contains($0) }.compactMap { t in s.wide.first { $0.t == t } }, up = drop ? m.all.1 : m.all.0
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 12) {
                VStack(alignment: .leading, spacing: 3) {
                    Text("Helps your score").f(.part, nil, .s).accessibilityAddTraits(.isHeader)
                    Text("What $\(Fmt.com(LookModel.each)) of each adds to your \(Fmt.fix(now, 2)).\(L.count > 1 ? " All \(L.count) together: \(Fmt.fix(now + up, 2))." : "")").f(.text, C.mute).wraps()
                }
                if !m.drop.isEmpty { Button { withAnimation(Move.go(Move.fade)) { drop.toggle() } } label: { Text("Dropped 20% or more").f(.text, drop ? C.page : C.ink, .m).padding(.horizontal, 16).frame(minHeight: 36).background(drop ? C.ink : .white.opacity(0.08), in: Capsule()).contentShape(Rectangle().inset(by: -6)) }.buttonStyle(Press()).accessibilityAddTraits(drop ? .isSelected : []) }
            }.padding(EdgeInsets(top: 22, leading: 22, bottom: 12, trailing: 22))
            ForEach(all ? L : Array(L.prefix(few))) { x in row(x, on.contains(x.t)) }
            if L.count > few { Button { withAnimation(Move.go(Move.fold)) { all.toggle() } } label: { Text(all ? "Show fewer" : "Show all \(L.count)").f(.text, C.ink, .m).frame(maxWidth: .infinity, minHeight: 52).contentShape(Rectangle()) }.buttonStyle(RowPress(radius: 0)) }
            else { Color.clear.frame(height: 10) }
        }.frame(maxWidth: .infinity, alignment: .leading).background(C.card).clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous)).overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).strokeBorder(.white.opacity(0.05)))
    }
    private func row(_ x: PlanStore.Item, _ on: Bool) -> some View {
        let f = m.facts[x.t], w = drop ? f?.down.map { "Down \(-$0)% in 3 months" } ?? "" : f?.low ?? "", v = LookModel.said(m.d[x.t] ?? 0)
        return Button { take(x) } label: {
            HStack(alignment: .center, spacing: 12) {
                VStack(alignment: .leading, spacing: 1) { Text(x.n).f(.name, nil, on ? .m : .r).multilineTextAlignment(.leading).wraps(); if !w.isEmpty { Text(w).f(.text, C.mute).multilineTextAlignment(.leading).wraps() } }
                Spacer(minLength: 0)
                VStack(alignment: .trailing, spacing: 1) { Text(v.0).f(.name, v.1).oneLine(); if let f { Text(Fmt.price(f.px)).f(.text, C.mute).oneLine() } }.fixedSize()
                if on { PlanTick() }
            }.padding(.horizontal, 22).padding(.vertical, 9).frame(minHeight: 60).background(.white.opacity(on ? 0.06 : 0)).contentShape(Rectangle())
        }.buttonStyle(RowPress(radius: 0)).accessibilityElement(children: .combine).accessibilityAddTraits(on ? .isSelected : [])
    }
}
struct PlanTick: View { var body: some View { LineIcon(d: "M2.5 6.2L5 8.700L9.5 3.7", size: 12, w: 1.8, color: C.card, box: 12).frame(width: 20, height: 20).background(C.ink, in: Circle()) } }
