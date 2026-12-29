// The page Coverage: where shares are added on the way up, so every call he sold is covered before its strike. One sentence, four
// filters, then one row a company, what needs him first. A row opens in its place. It only shows. Nothing here can place an order.
import SwiftUI

struct CoverageTab: View, Equatable {
    let a: Acct, y: (CGFloat) -> Void
    nonisolated static func == (a: Self, b: Self) -> Bool { a.a == b.a }
    enum Show { case all, now, close, weeks }
    /** How far ahead he looks stays while the app is open. */
    @State private var days = 10
    @State private var f = Show.all
    @State private var open = Debug.pop ?? ""
    @State private var cov = false
    /** The prices the rows were put in order by. New prices change the numbers, never the order while he reads. */
    @State private var at: [String: Cover.At] = [:]
    @State private var ids = ""
    @State private var go = ""
    @State private var mine = MineStore.shared
    @State private var app = AppState.shared
    @Environment(\.scenePhase) private var phase
    var body: some View {
        let d = Pages.shared.slot(a, "sundial", SundialModel.self).m, A = d.map { m in m.names.flatMap { S1.of(m.steps[$0.t], $0.t, $0.nm, mine.set[$0.t] ?? .none) } } ?? [], key = "\(a.rawValue)\(d?.sess ?? "")" + A.map { "\($0.id)\($0.o.state)\($0.o.miss)\($0.view ?? 9)" }.joined()
        TabScroll(y: y, go: $go) {
            VStack(alignment: .leading, spacing: 2) { Text("Coverage").f(.title).accessibilityAddTraits(.isHeader); Text("Shares to add, so every call is covered").f(.text, C.mute).wraps() }.padding(.bottom, 16)
            if d != nil { board(A, ids == key ? at : [:]) }
        }
        .onChange(of: key, initial: true) { sort(A); ids = key }
        .background { Comes(t: .coverage) { was, n in if n, was != n { sort(A) } } }.onChange(of: phase) { if phase == .active, app.at(.coverage) { sort(A) } }
        .onChange(of: a) { f = .all; open = ""; cov = false }
        .environment(\.openURL, OpenURLAction { u in if u.scheme == "row", let id = u.host(percentEncoded: false) { sort(A); reveal(id) }; return .handled })
    }
    private func sort(_ A: [S1]) { at = Dictionary(A.map { ($0.id, Cover.At(px: $0.i.px, away: $0.o.away, iv: $0.iv)) }, uniquingKeysWith: { a, _ in a }) }
    /** A name in the sentence opens its row and brings it under the top bar. */
    /** The row opens at once and another open one closes at once, so the way down is measured on the page as it will stand. Only the scroll moves. */
    private func reveal(_ id: String) { var t = Transaction(); t.disablesAnimations = true; withTransaction(t) { f = .all; open = id }; Task { try? await Task.sleep(for: .milliseconds(60)); go = "top " + id } }   // its own mark: the row itself is as tall as its race

    private struct Name: Equatable { let t: String, nm: String, id: String; var amt: Double }
    /** Two rows of one company, one for each account, are one company in a sentence and in a count. */
    private func once(_ L: [Cover.Line]) -> [Name] { var o: [Name] = []; for z in L { if let i = o.firstIndex(where: { $0.t == z.s.t }) { o[i].amt += z.amt } else { o.append(Name(t: z.s.t, nm: z.s.nm, id: z.s.id, amt: z.amt)) } }; return o }
    private func join(_ L: [AttributedString], _ most: Int) -> AttributedString {
        let B = Array(L.prefix(most)), more = L.count - B.count; var o = AttributedString()
        for (i, x) in B.enumerated() { if i > 0 { o += AttributedString(i == B.count - 1 && more == 0 ? " and " : ", ") }; o += x }
        return more > 0 ? o + AttributedString(" and \(more) more") : o
    }
    private func name(_ x: Name) -> AttributedString { var t = AttributedString(x.nm.replacingOccurrences(of: " ", with: "\u{00A0}")); t.link = URL(string: "row://\(x.id.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "")"); t.foregroundColor = C.ink; t.underlineStyle = Text.LineStyle(pattern: .solid, color: C.dim); return t }
    private func say(_ F: Cover.Filters, _ T: Cover.Time, _ any: Bool) -> AttributedString {
        let need = once(F.now.filter { $0.s.o.state == "past" || !$0.s.hit.isEmpty }), blind = once(F.now.filter { $0.s.o.state == "noview" }), most = once(F.weeks).sorted { $0.amt > $1.amt }, only = need.count == 1 && most.count == 1 && most[0].t == need[0].t
        var a = AttributedString(), b = AttributedString(), n = AttributedString(Fmt.usd(F.weeksUsd))
        if !need.isEmpty { a += join(need.map(name), 4) + AttributedString(need.count == 1 ? " needs you now. " : " need you now. ") } else if blind.isEmpty { a += AttributedString("Nothing needs you now. ") }
        if !blind.isEmpty { a += join(blind.map(name), 3) + AttributedString(blind.count == 1 ? " needs your view. " : " need your view. ") }
        n.foregroundColor = C.ink; n.font = Size.line.font()
        if F.weeksUsd > 0 { b = AttributedString("Up to ") + n + AttributedString(" of shares might need to be added \(T.say)"); if most.count > 1 { b += AttributedString(", most for ") + name(most[0]) } else if !only { b += AttributedString(", for ") + name(most[0]) }; b += AttributedString(".") }
        else { b = AttributedString(any ? "No step is near enough to be reached \(T.say)." : "Every call you sold is covered.") }
        for r in b.runs where r.foregroundColor == nil { b[r.range].foregroundColor = C.ink2; b[r.range].font = Size.line.font() }
        return a + b
    }

    @ViewBuilder private func board(_ A: [S1], _ at: [String: Cover.At]) -> some View {
        // the sentence is worked out for all three times, and the longest one keeps its room: the switch and all under it never move
        let said = Cover.times.map { t in let z = Cover.sorted(A, t.days, at); return (t.days, z, say(Cover.filters(z), t, z.contains { $0.s.o.miss > 0 })) }, Z = said.first { $0.0 == days }?.1 ?? []
        let T = Cover.times.first { $0.days == days } ?? Cover.times[1], F = Cover.filters(Z)
        if Z.isEmpty { Text("No calls sold in this account.").f(.text, C.mute).wraps() } else {
            ZStack(alignment: .topLeading) { ForEach(said, id: \.0) { d, _, s in let on = d == days; Text(s).f(.line).tint(C.ink).wraps().opacity(on ? 1 : 0).allowsHitTesting(on).accessibilityHidden(!on) } }
            HStack(spacing: 0) { ForEach(Cover.times, id: \.days) { t in let on = t.days == days; Button { days = t.days } label: { Text(t.name).f(.text, on ? Color(0x161616) : C.ink2, .m).oneLine().padding(.horizontal, 14).frame(height: 34).background(on ? C.ink : .clear, in: Capsule()).padding(3).contentShape(Rectangle()) }.buttonStyle(Press()).accessibilityAddTraits(on ? .isSelected : []).padding(.horizontal, -3) } }
                .padding(.horizontal, 3).background(C.raised, in: Capsule()).padding(.top, 14).accessibilityElement(children: .contain).accessibilityLabel("How far ahead")
            Grid(horizontalSpacing: 10, verticalSpacing: 10) {
                GridRow { tile(.now, "Needs you now", once(F.now).count, F.nowUsd); tile(.close, "Within 2%", once(F.close).count, F.closeUsd) }
                GridRow { tile(.weeks, T.tile, once(F.weeks).count, F.weeksUsd); tile(.all, "Everything", once(Z).count, 0) }
            }.padding(.top, 14)
            if f == .weeks { part(T.tile, F.weeks, fold: false) } else {
                if f != .close { part("Needs you now", F.now, fold: false) }
                if f != .now { part("Within 2%", F.close, fold: false) }
                if f == .all { part(T.group, Z.filter { $0.g == .weeks }, fold: false); part("Later", Z.filter { $0.g == .later }, fold: false); part("All calls covered", Z.filter { $0.g == .covered }, fold: true) }
            }
        }
    }
    private func tile(_ k: Show, _ l: String, _ n: Int, _ usd: Double) -> some View {
        let on = f == k
        return Button { withAnimation(Move.go(Move.fade)) { f = on ? .all : k; open = "" } } label: {
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 8) { if k == .now, n > 0 { Circle().fill(C.yellow).frame(width: 8, height: 8) }; Text(l).f(.text, on ? C.ink : C.ink2, .m).wraps() }
                HStack(alignment: .firstTextBaseline, spacing: 8) { Text(String(n)).f(.num); if usd > 0 { Text(Fmt.usd(usd)).f(.text, C.mute) } }.oneLine()
            }.multilineTextAlignment(.leading).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading).padding(.horizontal, 14).padding(.vertical, 10).background(on ? Color(0x2C2D31) : C.card, in: RoundedRectangle(cornerRadius: 20)).overlay { RoundedRectangle(cornerRadius: 20).strokeBorder(on ? C.ink : .white.opacity(0.05), lineWidth: on ? 1.5 : 1) }
        }.buttonStyle(Press()).disabled(n == 0).opacity(n == 0 ? 0.5 : 1).accessibilityAddTraits(on ? .isSelected : [])
    }
    @ViewBuilder private func part(_ l: String, _ R: [Cover.Line], fold: Bool) -> some View {
        if !R.isEmpty {
            let N = once(R)
            VStack(alignment: .leading, spacing: 6) {
                HStack(alignment: .firstTextBaseline, spacing: 9) { Text(l).f(.part); Text(String(N.count)).f(.text, C.mute) }.accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
                VStack(spacing: 0) {
                    if fold, !cov, R.count > 3 {
                        Button { withAnimation(Move.go(Move.fold)) { cov = true } } label: { HStack(alignment: .firstTextBaseline, spacing: 16) { Text(short(N.map(\.nm))).f(.text, C.ink2).multilineTextAlignment(.leading).wraps(); Spacer(minLength: 0); Text("Show").f(.text, C.mute).oneLine() }.frame(minHeight: 56).padding(.vertical, 4) }.buttonStyle(Press())
                    } else { ForEach(Array(R.enumerated()), id: \.element.id) { i, z in VStack(spacing: 0) { if i > 0 { Hair() }; row(z) }.background(alignment: .top) { Color.clear.frame(height: 1).id("top " + z.id) } } }
                }.padding(.vertical, 2).padding(.horizontal, 16).background(C.card, in: RoundedRectangle(cornerRadius: 22))
            }.padding(.top, 24)
        }
    }
    private func short(_ L: [String]) -> String { L.count > 3 ? "\(L[0]), \(L[1]) and \(L.count - 2) more" : L.count < 2 ? L.joined() : L.dropLast().joined(separator: ", ") + " and " + L[L.count - 1] }
    /** What a row says: one line under the name, and the words on the right with their color. */
    private func words(_ z: Cover.Line) -> (under: String, right: String, usd: String) {
        let s = z.s, o = s.o, H = s.hit, weeks = f == .weeks && z.amt > 0, usd = weeks ? z.amt : Cover.cost(H.isEmpty ? s.next.map { [$0] } ?? [] : H), m = o.steps.isEmpty ? "" : Fmt.usd(usd), many = weeks && z.soon.count > 1 ? "\(Fmt.com(z.sh)) shares, \(z.soon.count) steps" : ""
        if o.state == "past" { return (many.isEmpty ? "\(Fmt.com(o.miss)) shares missing" : many, "Past \(S1.pr(o.sets[0].k))", m) }
        if o.state == "noview" { return ("\(Fmt.com(o.miss)) shares missing", "Set your view", "") }
        if let l = H.last { return (many.isEmpty ? S1.and(H.reduce(0) { $0 + $1.q }, H.reduce(0) { $0 + $1.u }) : many, "Reached \(S1.pr(l.p))", m) }
        return (many.isEmpty ? s.next.map { "\(S1.shs($0.q)) at \(S1.pr($0.p))" } ?? "" : many, S1.away(o.away), m)
    }
    @ViewBuilder private func row(_ z: Cover.Line) -> some View {
        let s = z.s, can = s.o.miss > 0, on = open == s.id, hot = z.g == .now, soon = z.g == .close, w = words(z)
        let head = HStack(spacing: 14) {
            Circle().fill(hot ? C.yellow : can ? .clear : C.dim).overlay { if can, !hot { Circle().strokeBorder(soon ? C.yellow : C.mute, lineWidth: soon ? 2 : 1.5) } }.frame(width: 9, height: 9).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 0) {
                Flow(gap: 8, line: 0) { Text(s.nm).f(.name).oneLine(); if !s.who.isEmpty { Text(s.who).f(.text, C.mute).oneLine().padding(.top, 1) } }
                Text(can ? w.under : "\(Fmt.many(whole(s.o.cs), "call", "calls")), \(s.i.sh > 0 ? S1.shs(s.i.sh) : "\(Fmt.many(whole(s.i.cb), "call", "calls")) bought")").f(.text, hot ? C.ink : C.mute).wraps()
            }.multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
            VStack(alignment: .trailing, spacing: 0) { if can { if !w.usd.isEmpty { Text(w.usd).f(.name) }; Text(w.right).f(.text, hot || soon ? C.yellow : C.mute, hot ? .m : .r) } else { Text("Covered").f(.text, C.mute) } }.oneLine()
            if can { LineIcon(d: "M5 9l7 7 7-7", size: 16, w: 2.2, color: C.mute).rotationEffect(.degrees(on ? 180 : 0)) }
        }.padding(.vertical, 10).frame(minHeight: 72).contentShape(Rectangle())
        if can { Button { withAnimation(Move.go(Move.fold)) { open = on ? "" : s.id } } label: { head }.buttonStyle(Press()).accessibilityElement(children: .combine).accessibilityValue(on ? "Open" : "Closed") } else { head.accessibilityElement(children: .combine) }
        if on, can { StepDetail(s: s, hide: app.hide).equatable().padding(.top, 4).padding(.bottom, 22).transition(.opacity) }
    }
}
