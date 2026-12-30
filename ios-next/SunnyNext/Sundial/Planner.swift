// The Planner on the phone: find a company and see what it does to the score. Looking only: nothing picked here is saved to the
// account, and nothing places an order.
import SwiftUI

@Observable final class PlanStore {
    static let shared = PlanStore()
    struct Row: Equatable { let t: String, n: String; var sh = LookModel.lot; var pu = 1.0 }
    struct Item: Equatable, Sendable, Identifiable { let t: String, n: String, ind: String, find: String; var id: String { t }
        nonisolated init(_ t: String, _ n: String, _ ind: String) { self.t = t; self.n = n; self.ind = ind; find = Self.plain("\(n) \(t) \(ind)") }
        nonisolated static func plain(_ s: String) -> String { var o = " ", gap = true; for c in s.lowercased().unicodeScalars { if c == "’" || c == "'" { continue }; if (c >= "a" && c <= "z") || (c >= "0" && c <= "9") || c == "&" { o.unicodeScalars.append(c); gap = false } else if !gap { o += " "; gap = true } }; return o } }
    /** What the market data answered for a ticker: its price, a put, and a year of moves by date. */
    struct Live { enum S { case busy, ok, gone, down }; var s: S; var S: Double?; var put: Put?; var r: [String: Double]? }
    enum Far: Equatable { case none, busy(String), found([Item]), nothing(String), down }
    private(set) var rows: [Row] = []
    private(set) var live: [String: Live] = [:]
    private(set) var wide: [Item] = []
    private(set) var far: Far = .none
    private(set) var note = false
    @ObservationIgnored private var mine: [Item] = (UserDefaults.standard.array(forKey: "planner.added") as? [[String]] ?? []).filter { $0.count == 2 }.map { Item($0[0], $0[1], "Added by you") }
    @ObservationIgnored private var asked = false
    @ObservationIgnored private var seek: Task<Void, Never>?

    /** The big list, 1,000 rows at a time (the database gives no more in one answer). Read once. */
    func load(_ plan: Plan) async {
        guard !asked else { return }; asked = true; var L: [[String]] = []
        if let fx = Debug.fx { L = J(data: (try? Data(contentsOf: URL(fileURLWithPath: "\(fx)/../companies.json"))) ?? Data())?.a.map { $0.a.map(\.s) } ?? [] }
        else { var i = 0; while true { guard let d = try? await API.shared.get("companies?select=ticker,name,sector&in_planner=eq.true&order=ticker&limit=1000&offset=\(i)"), let j = J(data: d) else { asked = false; break }; let a = j.a; L += a.map { [$0["ticker"].s, $0["name"].s, $0["sector"].str ?? "Other"] }; if a.count < 1000 { break }; i += 1000 } }
        let own = plan.list, add = mine
        wide = await Task.detached(priority: .userInitiated) {
            var has = Set<String>(), o: [Item] = []
            for x in own where has.insert(x.0).inserted { o.append(Item(x.0, Self.said(x.0, x.1, x.2), x.2)) }
            for x in L where x.count == 3 && has.insert(x[0]).inserted { o.append(Item(x[0], x[1], x[2])) }
            for x in add where has.insert(x.t).inserted { o.append(x) }
            return o.sorted { $0.n.lowercased() < $1.n.lowercased() }
        }.value
        for t in Debug.plan { if let x = wide.first(where: { $0.t == t }) { pick(x, plan) } }
    }
    /** A fund reads "XLK, technology"; a company is only its name. */
    nonisolated private static func said(_ t: String, _ n: String, _ ind: String) -> String { ind != "Funds" || n == t ? n : "\(t), " + (["S&P", "Nasdaq", "China", "Treas"].contains { n.hasPrefix($0) } ? n : n.prefix(1).lowercased() + n.dropFirst()) }
    /** Up to six matches. A ticker typed in full comes first: F is Ford. */
    func hits(_ q: String) -> [Item] {
        let k = Item.plain(q).trimmingCharacters(in: .whitespaces); guard !k.isEmpty else { return [] }
        let W = q.trimmingCharacters(in: .whitespaces).uppercased(); var a = wide.filter { $0.find.contains(" " + k) }; if a.isEmpty { a = wide.filter { $0.find.contains(k) } }
        let full = a.filter { $0.t == W }, rest = a.filter { $0.t != W }, name = rest.filter { Item.plain($0.n).hasPrefix(" " + k) }
        return Array((full + name + rest.filter { x in !name.contains(x) }).prefix(6))
    }
    /** Nothing on the list: ask the market after a short pause in typing. */
    func look(_ q: String) {
        seek?.cancel(); let w = q.trimmingCharacters(in: .whitespaces); guard !w.isEmpty, !wide.isEmpty, hits(q).isEmpty else { far = .none; return }
        if Debug.fx != nil { far = .nothing(w.uppercased()); return }; far = .busy(w.uppercased())
        seek = Task { try? await Task.sleep(for: .milliseconds(350)); if Task.isCancelled { return }; let r = await API.shared.call("sundial", ["mode": "plan_find", "q": w]); if Task.isCancelled { return }
            guard let r else { far = .down; return }; let m = r["matches"].a.prefix(6).map { Item($0["t"].s, $0["name"].s, $0["kind"].s.lowercased() == "etf" ? "Funds" : "") }; far = m.isEmpty ? .nothing(w.uppercased()) : .found(m) }
    }
    func pick(_ x: Item, _ plan: Plan, fresh: Bool = false) {
        if rows.contains(where: { $0.t == x.t }) { drop(x.t); return }
        rows.insert(Row(t: x.t, n: x.n), at: 0); far = .none; need(plan)
        if fresh, !mine.contains(where: { $0.t == x.t }) { mine.append(x); wide.append(x); UserDefaults.standard.set(mine.map { [$0.t, $0.n] }, forKey: "planner.added"); note = true; Task { try? await Task.sleep(for: .seconds(4)); note = false } }
    }
    func drop(_ t: String) { rows.removeAll { $0.t == t } }
    /** A pick asks for a live price and a put; the score itself is ready at once when its year of prices is here. */
    func need(_ plan: Plan) { for r in rows where Debug.fx == nil || plan.r[r.t] == nil || plan.put[r.t] == nil { ask(r.t, r.n) } }
    func ask(_ t: String, _ n: String) {
        if let w = live[t], w.s != .down { return }; live[t] = Live(s: .busy)
        Task {
            let j: J?; if let fx = Debug.fx { let x = J(data: (try? Data(contentsOf: URL(fileURLWithPath: "\(fx)/../plan.json"))) ?? Data()); j = x?["t"].s == t ? x : J(["err": "not found"]) } else { j = await API.shared.call("sundial", ["mode": "plan", "t": t.replacingOccurrences(of: "-", with: "."), "name": n]) }
            guard let j else { live[t] = Live(s: .down); return }; live[t] = j["err"].yes || !j["S"].yes ? Live(s: .gone) : Live(s: .ok, S: j["S"].d, put: Put(j["put"]), r: j["rets"].o.mapValues(\.d))
        }
    }
    func puts(_ t: String, _ by: Double) { guard let i = rows.firstIndex(where: { $0.t == t }) else { return }; rows[i].pu = max(0, rows[i].pu + by) }
    /** Less than none only for a company he holds. */
    func type(_ t: String, _ sh: Double, held: Double) { guard let i = rows.firstIndex(where: { $0.t == t }) else { return }; let v = min(999_999, max(-held.rounded(), sh)); if rows[i].sh != v { rows[i].sh = v } }
    func ready(_ r: Row, _ plan: Plan) -> (k: Picked?, w: Live?, days: Int) {
        let w = live[r.t], x: [Double?]? = plan.r[r.t].map { Plan.unpack($0) } ?? w?.r.map { m in plan.days.map { m[$0] } }, S = w?.S ?? plan.px[r.t], P = w?.s == .ok ? w?.put : plan.put[r.t]
        guard let x, let S else { return (nil, w, 0) }
        return (Picked(t: r.t, n: r.n, S: S, r: x, put: P, none: w?.s == .ok && w?.put == nil, sh: r.sh, pu: P != nil ? r.pu : 0), w, x.reduce(0) { $0 + ($1 == nil ? 0 : 1) })
    }
    func clear() { rows = []; live = [:]; far = .none }
}

struct PlannerTab: View, Equatable {
    let a: Acct, y: (CGFloat) -> Void
    nonisolated static func == (a: Self, b: Self) -> Bool { a.a == b.a }
    @State private var s = PlanStore.shared
    @State private var app = AppState.shared
    @State private var q = Debug.pop == "find" ? "am" : ""
    @State private var to = ""
    @FocusState private var typing: Bool
    var body: some View {
        let d = Pages.shared.slot(a, "forecast", ForecastModel.self).m, h = Pages.shared.slot(a, "look", LookModel.self).m
        TabScroll(y: y, go: $to) {
            VStack(alignment: .leading, spacing: 5) { Text("Planner").f(.title).accessibilityAddTraits(.isHeader); Text("Find a company and see what it does to your score.").f(.text, C.mute).wraps() }.padding(.bottom, 12)
            if let d, let plan = d.plan { find(plan, h).id("find"); PlanBody(p: d, plan: plan, hide: app.hide, a: a, bare: h?.top.isEmpty == false).padding(.top, 20).task { await s.load(plan) }.onChange(of: s.rows.map(\.t)) { s.need(plan) }
                // a press adds the card above, so the page goes up to the score it changes
                if let h, !h.top.isEmpty, !s.wide.isEmpty { PlanHelps(m: h, now: Calc.plan(d, [])?.now ?? 0, held: Set(d.cs.map(\.t)), plan: plan) { x in let new = !s.rows.contains { $0.t == x.t }; withAnimation(Move.go(Move.fold)) { s.pick(x, plan) }; if new { to = "find" } }.padding(.top, 20) }
            }
        }
    }
    @ViewBuilder private func find(_ plan: Plan, _ h: LookModel?) -> some View {
        let hits = s.hits(q), on = Set(s.rows.map(\.t))
        HStack(spacing: 9) {
            LineIcon(d: "M18 11a7 7 0 1 1-14 0a7 7 0 1 1 14 0M20 20l-3.8-3.8", size: 16, w: 2.2, color: C.mute)
            TextField("", text: $q, prompt: Text("Find a company").foregroundStyle(C.mute)).font(Size.text.font()).foregroundStyle(C.ink).tint(C.ink).focused($typing).submitLabel(.search).autocorrectionDisabled().onSubmit { if let x = hits.first { take(x, plan) } }.onChange(of: q) { s.look(q) }.accessibilityLabel("Find a company by name, ticker or industry")
            if !q.isEmpty { Button { q = "" } label: { LineIcon(d: "M1 1l8 8M9 1L1 9", size: 10, w: 1.6, color: C.mute, box: 10).frame(width: 30, height: 44).contentShape(Rectangle()) }.buttonStyle(Press()).accessibilityLabel("Clear what you typed") }
        }.padding(.leading, 18).padding(.trailing, 10).frame(height: 50).background(C.low, in: Capsule()).contentShape(Capsule()).onTapGesture { typing = true }
        if !q.trimmingCharacters(in: .whitespaces).isEmpty {
            VStack(spacing: 0) {
                ForEach(hits) { x in line(x, on.contains(x.t), h?.d[x.t]) { take(x, plan) } }
                if hits.isEmpty { switch s.far {
                    case .none: quiet(s.wide.isEmpty ? "Getting the list." : "Nothing on your list matches that.")
                    case .busy(let w): quiet("Looking for \(w)...")
                    case .down: quiet("Can’t look it up right now. Try again.")
                    case .nothing(let w): quiet("We couldn’t find \(w). Check the spelling.")
                    case .found(let L): ForEach(L) { x in line(x, on.contains(x.t)) { take(x, plan, fresh: true) } }
                } }
            }.padding(.vertical, 6).background(C.card, in: RoundedRectangle(cornerRadius: 22)).padding(.top, 8)
        }
        if s.note { Text("Added to your list.").f(.text, C.mute).padding(.leading, 18).padding(.top, 8).transition(.opacity) }
    }
    private func take(_ x: PlanStore.Item, _ plan: Plan, fresh: Bool = false) { withAnimation(Move.go(Move.fold)) { s.pick(x, plan, fresh: fresh); q = "" }; typing = false }
    private func quiet(_ t: String) -> some View { Text(t).f(.text, C.mute).wraps().padding(.horizontal, 20).frame(maxWidth: .infinity, minHeight: 50, alignment: .leading) }
    private func line(_ x: PlanStore.Item, _ on: Bool, _ v: Double? = nil, _ go: @escaping () -> Void) -> some View {
        Button(action: go) { HStack(spacing: 12) { Text(x.n).f(.text, nil, on ? .m : .r).multilineTextAlignment(.leading).wraps(); Spacer(minLength: 0); if let v { let z = LookModel.said(v); Text(z.0).f(.text, z.1).oneLine() }; if on { PlanTick() } }.padding(.horizontal, 20).padding(.vertical, 6).frame(minHeight: 50).background(.white.opacity(on ? 0.06 : 0)) }.buttonStyle(RowPress(radius: 0)).accessibilityAddTraits(on ? .isSelected : [])
    }
}

private struct PlanBody: View {
    let p: ForecastModel, plan: Plan, hide: Bool, a: Acct, bare: Bool
    @State private var s = PlanStore.shared
    private func sg(_ v: Double) -> String { (v >= 0.005 ? "+" : v <= -0.005 ? Fmt.minus : "") + Fmt.fix(abs(v), 2) }
    var body: some View {
        let R = s.rows.map { r in let x = s.ready(r, plan); return (r: r, k: x.k, w: x.w, days: x.days) }, good = R.compactMap(\.k), B = Calc.plan(p, good) ?? PlanBook(now: 0, worst0: 0, asked: 0, cards: [], all: nil)
        let d = B.all.map { $0.rb - B.now } ?? 0, was = Fmt.fix(B.now, 2), one = good.count < 2, more = "Higher is better: more bets that don’t move together."
        let who = good.count > 3 ? "\(good.prefix(2).map(\.n).joined(separator: ", ")) and \(good.count - 2) more" : Calc.and(good.map(\.n))
        let words = good.isEmpty ? (s.rows.isEmpty ? "Nothing picked yet. " : "Working it out. ") + more : d >= 0.02 ? "\(one ? "It helps" : "Together they help"). It was \(was). \(more)" : d <= -0.02 ? "\(one ? "It hurts" : "Together they hurt"). It was \(was). \(more)" : "Barely moves it. It was \(was)."
        VStack(alignment: .leading, spacing: 24) {
            VStack(alignment: .leading, spacing: 2) {
                Text(good.isEmpty ? "Real bets, your score today" : "Real bets, your score, with \(who)").f(.text, C.mute).wraps()
                HStack(alignment: .firstTextBaseline, spacing: 12) { Text(Fmt.fix(B.all?.rb ?? B.now, 2)).f(.big).contentTransition(.numericText()); if !good.isEmpty { Text(abs(d) < 0.005 ? "no change" : sg(d)).f(.name, d >= 0.02 ? C.gain : d <= -0.02 ? C.loss : C.mute) } }
                Text(words).f(.text, C.mute).wraps()
            }.accessibilityElement(children: .combine)
            if s.rows.isEmpty { if !bare { Text("Its card shows here").f(.text, C.mute).frame(maxWidth: .infinity, minHeight: 140).overlay(RoundedRectangle(cornerRadius: 28).strokeBorder(.white.opacity(0.1), style: StrokeStyle(lineWidth: 1.5, dash: [4, 4]))) } }
            else { VStack(spacing: 12) { ForEach(R, id: \.r.t) { x in card(x.r, x.k, x.w, x.days, B).transition(.asymmetric(insertion: .opacity.combined(with: .offset(y: 8)), removal: .opacity)) } } }
            if good.count > 1, let t = B.all { let z = size(B, t.more)
                Text("\(Text(good.count == 2 ? "Both together:" : "All \(good.count) together:").font(Size.text.font(.m)).foregroundStyle(C.ink)) cost \(Fmt.usd(t.cost)), the most they can lose \(Fmt.usd(t.most)), \(B.asked + t.more <= 0 ? "still no hedge needed" : t.more != 0 ? "hedge \(z.v) of QQQ, now \(B.asked != 0 ? Fmt.com(B.asked) : "none")" : "hedge unchanged at \(z.v) of QQQ"). Puts set the most a company can lose. They do not change Real bets.").f(.text, C.mute).wraps().padding(.top, -8) }
        }
    }
    private func size(_ B: PlanBook, _ m: Double) -> (v: String, s: String) { B.asked + m > 0 ? ("\(Fmt.com(B.asked + m)) delta", m != 0 ? "of QQQ, now \(B.asked != 0 ? Fmt.com(B.asked) : "none")" : "of QQQ, no change") : ("None", "needed, no change") }
    private func card(_ r: PlanStore.Row, _ k: Picked?, _ w: PlanStore.Live?, _ days: Int, _ B: PlanBook) -> some View {
        let c = k == nil ? nil : B.cards.first { $0.t == r.t }, nm = { (t: String) in p.cs.first { $0.t == t }?.n ?? t }, H = p.cs.first { $0.t == r.t }, dd = c.map { $0.sum.rb - B.now } ?? 0, top = p.drivers.filter { $0.k == .bet && !$0.own }.map { $0.w ?? 0 }.max() ?? 0
        let verdict = c != nil ? (dd >= 0.02 ? "Helps" : dd <= -0.02 ? "Hurts" : "No change") : w?.s == .gone ? "Not found" : w?.s == .down ? "Not in yet" : "Working it out", joins = c == nil ? "" : H != nil ? "Adds to \(H!.n)" : c!.join.map { "Joins \($0.n ?? $0.names.map(nm).joined(separator: ", "))" } ?? "On its own", months = max(1, Int((Double(days) / 21).rounded()))
        let why: String = c == nil ? (w?.s == .gone ? "We couldn’t find \(r.t). Check the spelling." : w?.s == .down ? "Can’t look it up right now." : "Working it out.") : [
            H != nil ? "You already hold it, so this makes \(H!.n) bigger\(c!.join.map { ". It moves with \(Calc.and($0.top.map(nm)))" } ?? "")." : c!.join != nil ? "It moves with \(Calc.and(c!.join!.top.map(nm))), so it \(dd >= 0.02 ? "spreads the book less than it looks" : c!.join!.w >= top ? "adds to your biggest bet" : "adds to a bet you already hold")." : dd >= 0.02 ? "It moves with nothing you hold, so it spreads the book." : dd <= -0.02 ? "It is big next to the rest, so the book leans on it more." : "It moves on its own, but the position is small.",
            days < 230 ? "Listed \(Fmt.many(months, "month", "months")) ago, so this is a rough guide." : "", k!.none ? "No options, so no floor." : ""].filter { !$0.isEmpty }.joined(separator: " ")
        let P = k?.put, wait = P == nil && !(k?.none ?? false), cov = c != nil && r.sh > 0 && P != nil ? min(1, r.pu * 100 / r.sh) : 0, held = H?.sh ?? 0
        let F: [(String, String, String)] = c.map { c in let z = size(B, c.sum.more); return [("Cost", Fmt.usd(c.sum.cost), P != nil ? "\(Fmt.usd(c.sum.puts)) of it puts" : k!.none ? "no put listed" : w?.s == .busy ? "looking up the put" : "put price not in yet"), ("Most it can lose", Fmt.usd(c.sum.most), P != nil && r.pu > 0 && cov < 1 && r.sh > 0 ? "\(Fmt.fix(cov * 100, 0))% has a put" : P != nil && r.pu > 0 ? "no put: \(Fmt.usd(max(0, r.sh) * k!.S))" : "with no put"), ("Worst day", Fmt.usd(c.sum.worst, plus: true), "now \(Fmt.usd(B.worst0, plus: true))"), ("Hedge size", z.v, z.s)] } ?? []
        return VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 16) {
                VStack(alignment: .leading, spacing: 8) {
                    HStack(alignment: .top, spacing: 10) {
                        Text("\(Text(verdict).font(Size.text.font(.m)))\(joins.isEmpty ? "" : " / ")\(Text(joins).foregroundStyle(C.mute))").f(.text).wraps(); Spacer(minLength: 0)
                        Button { withAnimation(Move.go(Move.fold)) { s.drop(r.t) } } label: { LineIcon(d: "M1 1l8 8M9 1L1 9", size: 9, w: 1.7, color: C.mute, box: 10).frame(width: 24, height: 24).background(.white.opacity(0.08), in: Circle()).contentShape(Rectangle().inset(by: -10)) }.buttonStyle(Press()).accessibilityLabel("Take \(r.n) off")
                    }
                    Text(r.n).f(.part).wraps()
                }
                HStack(spacing: 8) { Shares(n: r.n, sh: r.sh, off: k == nil, sell: held > 0) { s.type(r.t, $0, held: held) }; step("Puts", wait && k != nil ? "0" : Fmt.com(k?.pu ?? r.pu), P == nil, r) { s.puts(r.t, $0) }.accessibilityHint(P.map { "\(Fmt.strike($0.K)) put, \(Days.mdy($0.ex)), \(Fmt.price($0.mid)) a share" } ?? "") }
                if !F.isEmpty { LazyVGrid(columns: [GridItem(.flexible(), spacing: 14, alignment: .topLeading), GridItem(.flexible(), alignment: .topLeading)], alignment: .leading, spacing: 16) { ForEach(F, id: \.0) { f in VStack(alignment: .leading, spacing: 0) { Text(f.0).f(.text, C.mute); Text(f.1).f(.name).oneLine().padding(.top, 2); Text(f.2).f(.text, C.mute).wraps() }.accessibilityElement(children: .combine) } } }
            }.padding(EdgeInsets(top: 22, leading: 22, bottom: 22, trailing: 22))
            VStack(alignment: .leading, spacing: 0) {
                Text("Real bets after").f(.text, C.mute); Text(c.map { Fmt.fix($0.sum.rb, 2) } ?? " ").f(.big)
                Text("now \(Fmt.fix(B.now, 2))" + (c != nil ? " · \(dd < 0 ? Fmt.minus : "+")\(Fmt.fix(abs(dd), 2))" : "")).f(.text, C.mute).padding(.top, 2)
                Text(why).f(.text, C.mute).wraps().padding(.top, 10)
                if w?.s == .down, c == nil { Button("Try again") { s.ask(r.t, r.n) }.font(Size.text.font(.m)).foregroundStyle(C.ink).frame(minHeight: 44).buttonStyle(Press()) }
            }.padding(EdgeInsets(top: 22, leading: 22, bottom: 22, trailing: 22)).frame(maxWidth: .infinity, alignment: .leading).background(C.low)
        }.background(C.card).clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous)).overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).strokeBorder(.white.opacity(0.05))).accessibilityElement(children: .contain).accessibilityLabel(r.n)
    }
    private func step(_ l: String, _ v: String, _ off: Bool, _ r: PlanStore.Row, _ by: @escaping (Double) -> Void) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(l).f(.text, C.mute)
            HStack(spacing: 4) { ForEach([-1.0, 1], id: \.self) { k in
                if k > 0 { Text(v).f(.name).oneLine().frame(maxWidth: .infinity) }
                Button { withAnimation(Move.go(Move.fade)) { by(k) } } label: { LineIcon(d: k > 0 ? Fc.plus : Fc.less, size: 14, w: 2.4, color: C.ink).frame(width: 24, height: 24).background(.white.opacity(0.08), in: Circle()).contentShape(Rectangle().inset(by: -10)) }.buttonStyle(Press()).disabled(off).accessibilityLabel("\(k < 0 ? "Fewer" : "More") \(l.lowercased()) of \(r.n)")
            } }
        }.padding(10).frame(maxWidth: .infinity, alignment: .leading).background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 14)).opacity(off ? 0.5 : 1)
    }
    /** How many shares: he types it. A press empties the field and leaves the old number gray behind it; the score follows while he types. Nothing typed keeps it, all of it deleted goes back to 100. */
    private struct Shares: View {
        let n: String, sh: Double, off: Bool, sell: Bool, set: (Double) -> Void
        @State private var x = ""
        @State private var was = 0.0
        @FocusState private var on: Bool
        private func said(_ v: Double) -> String { (v < 0 ? Fmt.minus : "") + Fmt.com(abs(v)) }
        var body: some View {
            VStack(alignment: .leading, spacing: 4) {
                Text("Shares").f(.text, C.mute)
                TextField("", text: Binding(get: { on ? x : said(sh) }, set: { if on { typed($0) } }), prompt: Text(said(on ? was : sh)).foregroundStyle(C.mute))
                    .font(Size.name.font(.m)).foregroundStyle(C.ink).tint(C.ink).keyboardType(sell ? .numbersAndPunctuation : .numberPad).focused($on).submitLabel(.done).autocorrectionDisabled().frame(minHeight: 24)
                    .accessibilityLabel("Shares of \(n)")
                    .toolbar { if on && !sell { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { on = false } } } }
            }.padding(10).frame(maxWidth: .infinity, alignment: .leading).background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 14))
                .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(.white.opacity(on ? 0.4 : 0)) }.contentShape(Rectangle()).onTapGesture { on = true }.opacity(off ? 0.5 : 1).disabled(off)
                .onChange(of: on) { x = ""; was = sh }
        }
        private func typed(_ s: String) {
            let minus = sell && (s.hasPrefix("-") || s.hasPrefix(Fmt.minus)), d = String(s.filter { ("0"..."9").contains($0) }.prefix(6)); x = (minus ? Fmt.minus : "") + d
            if let v = Double(d) { set(minus ? -v : v) } else if !minus { set(LookModel.lot) }
        }
    }
}
