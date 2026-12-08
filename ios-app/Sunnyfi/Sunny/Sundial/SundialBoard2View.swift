//
//  SundialBoard2View.swift
//  Sunny
//
//  The Sundial board on the iPhone, Dec 7 (handoff 2026-12-07 §2.2, SunnySundial.dc.html app): one scroll, no bands,
//  the page shows through and every card is raised (#121212 dark, #FFFFFF light). 16 pt sides. The title 34/40 with
//  the who line under it, the name cards (280 wide, a sideways row, no arrows), then To buy, To sell, To close,
//  Working and Banked, 40 apart. Every number and word is the server's (SundialStore2); the app picks the open date.
//

import SwiftUI

// MARK: - Colours (SunnySundial T, app: no bands, cards raised)

enum SD2C {
    static let card = S.dyn(0xFFFFFF, 0x121212)
    static let on = S.dyn(0x212121, 0x424242)
    static let onInk = S.dyn(0xFAFAFA, 0xF2F2F2)
    static let tint = S.dynA(0x212121, 0.05, 0xFFFFFF, 0.06)
    static let hl = S.dynA(0x212121, 0.08, 0xFFFFFF, 0.07)
    static let trk = S.dynA(0x212121, 0.10, 0xFFFFFF, 0.14)
    static let dash = S.dynA(0x212121, 0.28, 0xFFFFFF, 0.10)
    static let dng = Color(hex: 0xC41E24)
    static let wk = S.dyn(0xB4B4B4, 0x4A4A4A)
    static let lock = S.dynA(0x212121, 0.32, 0xFFFFFF, 0.26)
    static let ink = SDC.ink, ink2 = SDC.ink2, mu = SDC.mu, red = SDC.red, grn = SDC.green
}

/// The board's words (the reference's kC, mC, f2).
enum SD2F {
    static func mC(_ x: Double) -> String { SDF.signedC(x) }
    static func pct(_ x: Int) -> String { (x < 0 ? "−" : "") + "\(abs(x))%" }
    static func cm(_ x: Double) -> String { Int(x.rounded()).formatted(.number.grouping(.automatic)) }
    static func safe(_ s: SD2.Safe) -> String { "+" + num(s.pct) + "%" + (s.capped == true ? "+" : "") }
    static func num(_ x: Double) -> String { x.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(x)) : String(format: "%.1f", x) }
    static func at12(_ iso: String?) -> String { SDF.parse(iso).map { SDF.time($0) } ?? "" }
    static func left(_ mins: Double) -> String {
        let m = max(0, Int(mins.rounded(.up)))
        return (m / 60 > 0 ? "\(m / 60) hr " : "") + "\(m % 60) min"
    }
    static func mdy(_ iso: String, _ day: String?) -> String { SDF.md(iso) + (iso.prefix(4) != (day ?? "").prefix(4) ? " \(iso.prefix(4))" : "") }
}

private extension View {
    func t(_ s: CGFloat, _ l: CGFloat, _ w: CGFloat = 400, _ c: Color = SD2C.ink, tr: CGFloat = 0) -> some View {
        sType(IncT.t(s, l, w, tr: tr)).foregroundStyle(c)
    }
    func card(_ r: CGFloat = 24) -> some View { background(RoundedRectangle(cornerRadius: r, style: .continuous).fill(SD2C.card)) }
}

private struct Dot: View {
    let c: Color; var s: CGFloat = 8
    var body: some View { Circle().fill(c).frame(width: s, height: s).accessibilityHidden(true) }
}
private struct NameLine: View {
    let k: String; let name: String; var right: String? = nil
    var body: some View {
        HStack(spacing: 10) {
            IncLogo(t: k, size: 28, ratio: 0.62, ring: true)
            Text(name).t(17, 22, 600).lineLimit(1)
            Spacer(minLength: 8)
            if let right { Text(right).t(13, 16, 400, SD2C.mu).lineLimit(1) }
        }
    }
}
private struct EmptyBox: View {
    let text: String; var r: CGFloat = 24
    var body: some View {
        Text(text).t(15, 20, 400, SD2C.mu)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, r == 24 ? 24 : 20).padding(.vertical, r == 24 ? 20 : 16)
            .overlay { RoundedRectangle(cornerRadius: r, style: .continuous).strokeBorder(SD2C.dash, style: StrokeStyle(lineWidth: 1, dash: [4, 3])) }
    }
}
private struct Ring: View {
    let frac: Double
    var body: some View {
        ZStack {
            Circle().stroke(SD2C.trk, lineWidth: 2)
            Circle().trim(from: 0, to: max(0, min(1, frac))).stroke(SD2C.ink2, style: StrokeStyle(lineWidth: 2, lineCap: .round)).rotationEffect(.degrees(-90))
        }
        .frame(width: 12, height: 12).padding(2)
        .accessibilityHidden(true)
    }
}
private struct ColHead<R: View>: View {
    let title: String; let sum: String; var small = false
    @ViewBuilder var right: R
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 12) {
                Text(title).t(small ? 17 : 22, small ? 22 : 28, small ? 600 : 700).accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
                right
            }
            .frame(height: 28)
            Text(sum).t(15, 20, 400, SD2C.mu).lineLimit(1)
        }
        .padding(.horizontal, 4).padding(.bottom, 4)
    }
}

// MARK: - The board

struct SundialBoard2View: View {
    let board: SD2
    let acct: String
    @Binding var name: String
    @State private var store = SundialStore2.shared

    private func inc(_ k: String) -> Bool { name == "all" || name == k }

    var body: some View {
        let buys = (board.toBuy?.cards ?? []).filter { inc($0.k) }.sorted { store.rank("buy|\($0.k)|\($0.kind)") < store.rank("buy|\($1.k)|\($1.kind)") }
        let buyNow = buys.filter { $0.kind != "time" }, buyTime = buys.filter { $0.kind == "time" }
        let sells = (board.toSell?.cards ?? []).filter { inc($0.k) }.sorted { store.rank("sell|\($0.k)") < store.rank("sell|\($1.k)") }
        let drops = (board.toSell?.drops ?? []).filter { inc($0.k) }
        let closeAll = (board.toClose?.cards ?? []).filter { inc($0.k) }
            .sorted { store.rank("close|" + SundialStore2.closeKey($0)) < store.rank("close|" + SundialStore2.closeKey($1)) }
        let close = closeAll.filter { $0.due == true } + closeAll.filter { $0.due != true }
        let work = (board.working?.rows ?? []).filter { inc($0.k) }
        let bank = (board.banked?.groups ?? []).filter { inc($0.k) }

        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 24) {
                header
                SD2NameRow(board: board, acct: acct, name: $name)
            }
            .padding(.bottom, 40)
            VStack(alignment: .leading, spacing: 40) {
                buyColumn(buyNow, buyTime)
                sellColumn(sells, drops)
                closeColumn(close)
                VStack(alignment: .leading, spacing: 16) {
                    let tot = work.reduce(0) { $0 + ($1.toGo ?? 0) }
                    ColHead(title: "Working", sum: work.isEmpty ? "None" : "\(SDF.kC(tot)) to go", small: true) { EmptyView() }
                    SD2Working(rows: work)
                }
                VStack(alignment: .leading, spacing: 16) {
                    let tot = bank.reduce(0) { $0 + $1.total }
                    ColHead(title: "Banked this week", sum: bank.isEmpty ? "None" : SD2F.mC(tot), small: true) { EmptyView() }
                    SD2Banked(groups: bank)
                }
            }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 2) {
            SundialHead2.title
            TimelineView(.everyMinute) { tl in
                Text("\(board.who ?? "") · \(board.dayLab ?? "") · \(SDF.time(tl.date))").t(15, 20, 400, SD2C.mu)
            }
        }
    }

    private func buyColumn(_ now: [SD2.BuyCard], _ time: [SD2.BuyCard]) -> some View {
        let names = now.map { $0.name ?? $0.k }
        let sum = names.count > 2 ? "\(names.count) names" : !names.isEmpty ? names.joined(separator: " · ")
            : !time.isEmpty ? "Time to buy · " + time.map { $0.name ?? $0.k }.joined(separator: " · ") : "None"
        return VStack(alignment: .leading, spacing: 16) {
            ColHead(title: "To buy", sum: sum) { EmptyView() }
            ForEach(now, id: \.k) { SD2BuyCard(c: $0, day: board.day) }
            ForEach(time, id: \.k) { SD2BuyCard(c: $0, day: board.day) }
            if now.isEmpty && time.isEmpty { EmptyBox(text: "Nothing to buy") }
        }
    }

    private func sellColumn(_ cards: [SD2.SellCard], _ drops: [SD2.Drop]) -> some View {
        let left = cards.reduce(0) { $0 + ($1.dim == true ? 0 : $1.hero) } + drops.reduce(0) { $0 + $1.credit }
        let sum = left > 0 ? "\(SDF.kC(left)) left to sell" : cards.contains { $0.caption == "sold" } ? "All sold" : "None today"
        return VStack(alignment: .leading, spacing: 16) {
            ColHead(title: "To sell", sum: sum) { SD2UpTimer(at: store.loadedAt[acct] ?? .now, every: board.open == true ? 10 : 60) }
            ForEach(drops, id: \.k) { SD2DropCard(d: $0, day: board.day) }
            ForEach(cards, id: \.k) { c in SD2SellCard(c: c, buy: (board.toBuy?.cards ?? []).first { $0.k == c.k && $0.kind != "time" }) }
            if cards.isEmpty && drops.isEmpty { EmptyBox(text: "None today") }
        }
    }

    private func closeColumn(_ cards: [SD2.CloseCard]) -> some View {
        let tot = cards.reduce(0) { $0 + ($1.kind == "expires" && $1.itm != true ? 0 : ($1.buyBack ?? 0)) }
        let sum = cards.isEmpty ? "None today" : tot > 0 ? "\(SDF.kC(tot)) to buy back" : "\(cards.count) expiring today"
        return VStack(alignment: .leading, spacing: 16) {
            ColHead(title: "To close", sum: sum) { SD2CloseTimer(closeMins: board.closeMins ?? 960, open: board.open == true) }
            ForEach(cards, id: \.self.key) { SD2CloseCard(c: $0) }
            if cards.isEmpty { EmptyBox(text: "None today") }
        }
    }
}

private extension SD2.CloseCard { var key: String { SundialStore2.closeKey(self) } }

/// The title (and How Sundial works beside it, Nik 27 Nov).
enum SundialHead2 {
    static var title: some View {
        HStack(alignment: .center, spacing: 10) {
            Text("Sundial").sType(IncT.t(34, 40, 700, tr: -0.02), tabular: false).foregroundStyle(SD2C.ink).accessibilityAddTraits(.isHeader)
            SundialInfoButton(size: 24)
        }
    }
}

// MARK: - Timers

/// The ring on To sell counts down to the next update (§2.8).
private struct SD2UpTimer: View {
    let at: Date; let every: Double
    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { tl in
            let rem = max(0, Int((at.addingTimeInterval(every).timeIntervalSince(tl.date)).rounded(.up)))
            let t = rem >= 60 ? "\(rem / 60) min" : "\(rem) sec"
            HStack(spacing: 6) { Ring(frac: Double(rem) / every); Text(t).t(13, 16, 500, SD2C.mu) }
                .accessibilityElement(children: .ignore).accessibilityLabel("Next update in \(t)")
        }
    }
}
/// To close's clock: the time to the close.
private struct SD2CloseTimer: View {
    let closeMins: Int; let open: Bool
    var body: some View {
        TimelineView(.everyMinute) { tl in
            let m = Double(closeMins) - Double(SDF.nyMinutes(tl.date))
            if !open || m <= 0 { Text("Closed").t(13, 16, 500, SD2C.mu) } else {
                HStack(spacing: 6) { Ring(frac: m / 390); Text(SD2F.left(m)).t(13, 16, 500, SD2C.mu) }
                    .accessibilityElement(children: .ignore).accessibilityLabel("\(SD2F.left(m)) to the close")
            }
        }
    }
}

// MARK: - Name cards (§2.3)

private struct SD2NameRow: View {
    let board: SD2; let acct: String
    @Binding var name: String
    @State private var ends = (true, true)

    var body: some View {
        let all = board.all
        ScrollView(.horizontal) {
            HStack(alignment: .top, spacing: 16) {
                SD2NameCard(k: "all", n: nil, all: all, on: name == "all", acct: acct) { name = "all" }
                ForEach(board.names ?? [], id: \.k) { n in
                    SD2NameCard(k: n.k, n: n, all: nil, on: name == n.k, acct: acct) { name = name == n.k ? "all" : n.k }
                }
            }
            .padding(.horizontal, 16)
        }
        .scrollIndicators(.hidden)
        .onScrollGeometryChange(for: [Bool].self) { g in
            [g.contentOffset.x + g.contentInsets.leading <= 1, g.contentOffset.x + g.containerSize.width >= g.contentSize.width - 1]
        } action: { _, v in ends = (v[0], v[1]) }
        .mask {
            HStack(spacing: 0) {
                LinearGradient(colors: [ends.0 ? .black : .clear, .black], startPoint: .leading, endPoint: .trailing).frame(width: 32)
                Rectangle()
                LinearGradient(colors: [.black, ends.1 ? .black : .clear], startPoint: .leading, endPoint: .trailing).frame(width: 32)
            }
        }
        .padding(.horizontal, -16)
        .sensoryFeedback(.selection, trigger: name)
    }
}

private struct SD2NameCard: View {
    let k: String; let n: SD2.Name?; let all: SD2.All?; let on: Bool; let acct: String; let pick: () -> Void

    var body: some View {
        let isAll = n == nil
        let title = isAll ? "All" : (n?.name ?? k)
        let under = isAll ? (all?.under == true) : (n?.under == true)
        Button(action: pick) {
            VStack(alignment: .leading, spacing: 20) {
                HStack(spacing: 10) {
                    if !isAll { IncLogo(t: k, size: 28, ratio: 0.62, ring: true) }
                    Text(title).t(17, 22, 600).lineLimit(1)
                    Spacer(minLength: 4)
                    if under {
                        Text("Buy now").t(13, 16, 600, .white).padding(.horizontal, 10).frame(height: 24)
                            .background(Capsule().fill(SD2C.dng))
                    }
                    Color.clear.frame(width: 30, height: 28)
                }
                .frame(height: 28)
                price
                Grid(alignment: .leading, horizontalSpacing: 16, verticalSpacing: 16) {
                    let cs = cells
                    GridRow { cell(cs[0]); cell(cs[1]) }
                    GridRow { cell(cs[2]); cell(cs[3]) }
                }
                Spacer(minLength: 0)
                Text(foot).t(13, 16, 400, SD2C.mu).lineLimit(2)
            }
            .padding(24)
            .frame(width: 280, alignment: .leading)
            .frame(maxHeight: .infinity, alignment: .top)
            .card()
            .overlay { if on { RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(SD2C.ink, lineWidth: 2) } }
            .contentShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        }
        .buttonStyle(Dim())
        .overlay(alignment: .topTrailing) {
            Button { SundialControlsUI.shared.show(isAll ? nil : k, acct: acct) } label: {
                SlidersMark().stroke(style: StrokeStyle(lineWidth: 1.8, lineCap: .round)).frame(width: 18, height: 18)
                    .foregroundStyle(SD2C.ink).opacity(0.6)
                    .frame(width: 44, height: 44).contentShape(.rect)
            }
            .buttonStyle(Dim())
            .padding(.top, 16).padding(.trailing, 10)
            .accessibilityLabel(isAll ? "Controls for every name" : "\(title) controls")
        }
        .accessibilityElement(children: .contain)
        .accessibilityAddTraits(on ? [.isSelected] : [])
    }

    @ViewBuilder private var price: some View {
        if let n {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text(SDF.money2(n.price ?? 0)).t(34, 40, 700, tr: -0.02).lineLimit(1).minimumScaleFactor(0.7)
                if let c = n.chg {
                    HStack(spacing: 3) {
                        SundialChipArrow().stroke(style: StrokeStyle(lineWidth: 1.7, lineCap: .round, lineJoin: .round))
                            .frame(width: 11, height: 11).rotationEffect(.degrees(c < 0 ? 180 : 0))
                        Text(String(format: "%.1f%%", abs(c))).sType(IncT.t(15, 20, 500))
                    }
                    .foregroundStyle(SD2C.mu)
                    .accessibilityLabel("\(c < 0 ? "down" : "up") \(String(format: "%.1f", abs(c))) percent")
                }
            }
        } else {
            Text("\(all?.names ?? 0) names").t(34, 40, 700, tr: -0.02).lineLimit(1)
        }
    }

    private var cells: [(String, String, Bool)] {
        if let n {
            let avg = (n.shares ?? 0) > 0 ? n.shareAvg.map { SDF.money2($0) } ?? "None" : "None"
            return [("Share avg", avg, false), ("Collected", SD2F.mC(n.collected ?? 0), false),
                    ("Weeks in", "\(n.weeksIn ?? 0)", false), ("Safe to", n.safe.map { SD2F.safe($0) } ?? "", n.under == true)]
        }
        let lo = all?.safeLo ?? 0, hi = all?.safeHi ?? 0
        return [("Shares", SD2F.cm(all?.shares ?? 0), false), ("Collected", SD2F.mC(all?.collected ?? 0), false),
                ("Weeks in", "\(all?.weeksIn ?? 0)", false), ("Safe to", lo == hi ? "+\(SD2F.num(lo))%" : "+\(SD2F.num(lo))–\(SD2F.num(hi))%", all?.under == true)]
    }
    private func cell(_ c: (String, String, Bool)) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(c.0).t(13, 16, 400, SD2C.mu).lineLimit(1)
            HStack(spacing: 6) {
                if c.2 { Dot(c: SD2C.red, s: 7) }
                Text(c.1).t(17, 22, 500, c.2 ? SD2C.red : SD2C.ink).lineLimit(1).minimumScaleFactor(0.8)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
    private var foot: String {
        if let n { return n.earnings?.label ?? "No earnings date" }
        guard let e = all?.earnings, let k = e.k else { return "No earnings ahead" }
        return "Next earnings · \(k), " + (e.label ?? "").replacingOccurrences(of: "Earnings ", with: "")
    }
}

// MARK: - To buy (§2.4)

private struct Pulse: View {
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var go = false
    var body: some View {
        ZStack {
            if !reduce {
                Circle().fill(.white).scaleEffect(go ? 2.8 : 1).opacity(go ? 0 : 0.55)
                    .animation(.easeOut(duration: 2.2).repeatForever(autoreverses: false), value: go)
            }
            Circle().fill(.white)
        }
        .frame(width: 8, height: 8)
        .onAppear { go = true }
        .accessibilityHidden(true)
    }
}

private struct SD2BuyCard: View {
    let c: SD2.BuyCard; let day: String?
    var body: some View {
        switch c.kind {
        case "now":
            VStack(spacing: 0) {
                HStack(spacing: 12) {
                    HStack(spacing: 8) { Pulse(); Text("Buy now").t(15, 20, 700, .white) }
                    Spacer(minLength: 0)
                    Text("Since \(SD2F.at12(c.since))").t(13, 16, 500, .white)
                }
                .padding(EdgeInsets(top: 12, leading: 24, bottom: 13, trailing: 24))
                .background(SD2C.dng)
                body2
            }
            .card()
            .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
            .overlay { RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(SD2C.dng, lineWidth: 1.5) }
        case "more":
            body2.card()
        default:
            VStack(alignment: .leading, spacing: 12) {
                NameLine(k: c.k, name: c.name ?? c.k, right: "Since \(SD2F.at12(c.since))")
                HStack(spacing: 8) { Dot(c: SD2C.grn); Text(c.done == true ? "Bought today" : "Time to buy").t(17, 22, 600) }
                if let l = c.line { Text(l).t(15, 22, 400, SD2C.mu) }
                if let s = c.sub, c.done != true { Text(s).t(13, 17, 400, SD2C.mu) }
            }
            .padding(24).frame(maxWidth: .infinity, alignment: .leading).card()
        }
    }

    private var body2: some View {
        VStack(alignment: .leading, spacing: 24) {
            VStack(alignment: .leading, spacing: 12) {
                NameLine(k: c.k, name: c.name ?? c.k, right: c.kind == "more" ? "Since \(SD2F.at12(c.since))" : nil)
                if c.kind == "more", let t = c.title { Text(t).t(17, 22, 600) }
                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text(SD2F.cm(c.delta ?? 0)).t(34, 40, 700, tr: -0.02)
                        Text("delta").t(17, 22, 500, SD2C.ink2)
                    }
                    if let l = c.line { Text(l).t(15, 22, 400, SD2C.mu) }
                }
            }
            VStack(alignment: .leading, spacing: 16) {
                if let s = c.shares { opt("\(SD2F.cm(Double(s.n))) shares", SDF.kC(s.cost), "at \(SDF.money2(s.price))") }
                if c.shares != nil && c.calls != nil { Text("or").t(13, 16, 500, SD2C.mu) }
                if let k = c.calls {
                    opt(SDF.contract(k.n, k.K, "call"), SDF.kC(k.cost),
                        "\(SD2F.mdy(k.ex, day)) · \(String(format: "%.2f", k.delta ?? 0)) delta · \(SDF.money2(k.price)) each")
                }
            }
        }
        .padding(24).frame(maxWidth: .infinity, alignment: .leading)
    }
    private func opt(_ t: String, _ c: String, _ m: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: 12) { Text(t).t(17, 22, 600); Spacer(minLength: 0); Text(c).t(17, 22, 600) }
            Text(m).t(15, 20, 400, SD2C.mu)
        }
        .accessibilityElement(children: .combine)
    }
}

// MARK: - To sell (§2.5)

private struct Step2: Identifiable {
    enum Mark { case red, todo, wait }
    let id: String; let t: String; let amt: String; let m: String; let mark: Mark; let dim: Bool
    var bar: (sold: Int, left: Int, waiting: Bool)? = nil
    var ex: [String] = []
}

private struct SD2SellCard: View {
    let c: SD2.SellCard; let buy: SD2.BuyCard?
    @State private var pick: String?

    var body: some View {
        let ds = c.dates
        let sel = ds.first { $0.ex == pick } ?? (c.open.flatMap { ds.indices.contains($0) ? ds[$0] : nil }) ?? ds.first
        VStack(alignment: .leading, spacing: 24) {
            VStack(alignment: .leading, spacing: 12) {
                NameLine(k: c.k, name: c.name ?? c.k)
                VStack(alignment: .leading, spacing: 2) {
                    Text(SD2F.mC(c.hero)).t(34, 40, 700, c.dim == true ? SD2C.ink2 : SD2C.ink, tr: -0.02)
                    Text(c.caption ?? "").t(15, 20, 400, SD2C.mu)
                }
                // the mood (Nik, 8 Dec 2026): Careful, Normal or Lean in, the size, and when
                if let m = c.mood {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(m.key) · \(m.pct)%").t(15, 20, 500)
                        Text(m.why + (m.tide.map { " " + $0 } ?? "")).t(15, 22, 400, SD2C.mu).fixedSize(horizontal: false, vertical: true)
                    }
                    .accessibilityElement(children: .combine)
                }
                if c.caption == "waits on the buy" {
                    HStack(spacing: 8) { Dot(c: SD2C.red); Text("Calls wait on the buy").t(15, 20, 500) }
                }
            }
            if !ds.isEmpty { tiles(ds, sel) }
            if let d = sel { SD2DateBody(d: d, buy: buy) }
            if (c.ladder?.isEmpty == false) && (c.hero > 0 || c.made > 0 || c.size?.acts == true) { SD2Ladder(c: c) }
            if let e = c.earnings, let d = ds.first(where: { x in x.ex != sel?.ex && x.notes.contains { $0.tag == "Earnings" } && x.steps.contains { $0.kind == "sell" } }) {
                Text("\(e.label ?? "Earnings"), \(e.when ?? ""). Before \(d.lab).").t(15, 22, 500)
            }
        }
        .padding(24).frame(maxWidth: .infinity, alignment: .leading).card()
    }

    private func tiles(_ ds: [SD2.DateX], _ sel: SD2.DateX?) -> some View {
        let cols = ds.count == 4 ? 2 : max(1, min(3, ds.count))
        let rows = stride(from: 0, to: ds.count, by: cols).map { Array(ds[$0..<min($0 + cols, ds.count)]) }
        return VStack(alignment: .leading, spacing: 12) {
            HStack { Text("Made so far").t(15, 20, 500, SD2C.mu); Spacer(); Text(SDF.kC(c.made)).t(15, 20, 600) }
            VStack(spacing: 8) {
                ForEach(rows.indices, id: \.self) { r in
                    HStack(spacing: 8) {
                        ForEach(rows[r], id: \.ex) { d in tile(d, on: d.ex == sel?.ex) }
                        ForEach(0..<(cols - rows[r].count), id: \.self) { _ in Color.clear.frame(maxWidth: .infinity) }
                    }
                }
            }
        }
    }
    private func tile(_ d: SD2.DateX, on: Bool) -> some View {
        let red = d.waits == true || (d.short ?? 0) > 0 || d.status == "Waits"
        return Button { pick = d.ex } label: {
            VStack(spacing: 0) {
                Text(d.lab).t(13, 16, 500, on ? SD2C.onInk : SD2C.mu, tr: -0.01).lineLimit(1).minimumScaleFactor(0.8)
                Text(SDF.kC(d.made)).t(22, 28, 700, on ? SD2C.onInk : d.made != 0 ? SD2C.ink : SD2C.mu, tr: -0.02).padding(.top, 4)
                HStack(spacing: 6) {
                    if d.need == true || red { Dot(c: red ? SD2C.red : on ? SD2C.onInk : SD2C.ink, s: 6) }
                    Text(d.status).t(13, 16, 500, on ? SD2C.onInk : d.need == true ? SD2C.ink : SD2C.mu).lineLimit(1).minimumScaleFactor(0.8)
                }
                .padding(.top, 6)
            }
            .padding(EdgeInsets(top: 12, leading: 2, bottom: 13, trailing: 2))
            .frame(maxWidth: .infinity)
            .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(on ? SD2C.on : SD2C.tint))
            .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(Dim())
        .accessibilityLabel("\(d.lab), made \(SDF.kC(d.made)), \(d.status)\(d.need == true ? ", needs you" : "")")
        .accessibilityAddTraits(on ? [.isSelected] : [])
    }
}

/// The open date: the To do box, the rounds, the grey lists and notes, or "Nothing on this date yet."
private struct SD2DateBody: View {
    let d: SD2.DateX; let buy: SD2.BuyCard?
    var body: some View {
        let (steps, num) = Self.steps(d, buy)
        let rounds = d.rounds == true && d.after != nil
        let groups = rounds ? [] : Self.groups(d)
        VStack(alignment: .leading, spacing: 20) {
            if !steps.isEmpty { SD2ToDo(steps: steps, num: num) }
            if rounds, let a = d.after { SD2Rounds(d: d, a: a) }
            if !groups.isEmpty || !d.notes.isEmpty {
                VStack(alignment: .leading, spacing: 16) {
                    ForEach(groups, id: \.0) { g in
                        VStack(alignment: .leading, spacing: 8) {
                            Text(g.0).t(13, 16, 500, SD2C.mu)
                            ForEach(g.1.indices, id: \.self) { i in
                                HStack(alignment: .firstTextBaseline, spacing: 12) {
                                    Text(g.1[i].0).t(15, 20, 400, SD2C.ink2)
                                    Spacer(minLength: 0)
                                    Text(g.1[i].1).t(15, 20, 400, SD2C.mu).lineLimit(1)
                                }
                            }
                        }
                    }
                    ForEach(d.notes, id: \.text) { n in
                        HStack(alignment: .firstTextBaseline, spacing: 8) {
                            Text(n.tag).t(13, 16, 600).padding(.horizontal, 8).padding(.vertical, 2)
                                .background(RoundedRectangle(cornerRadius: 6, style: .continuous).fill(SD2C.tint))
                            Text(n.text + ".").t(15, 20, 400, SD2C.ink2)
                        }
                    }
                }
            }
            if steps.isEmpty && !rounds && groups.isEmpty && d.notes.isEmpty { Text("Nothing on this date yet.").t(15, 20, 400, SD2C.mu) }
        }
    }

    /// The steps (227a): a buy first when part of the sale waits on it (red disc), a buy-back first when the date sells
    /// again after it, then the sales; numbered only when the order matters.
    static func steps(_ d: SD2.DateX, _ buy: SD2.BuyCard?) -> ([Step2], Bool) {
        var out: [Step2] = []
        let short = d.short ?? 0
        if let b = buy, short > 0 {
            let alt = b.calls.map { "or " + SDF.contract($0.n, $0.K, "call") } ?? ""
            if let s = b.shares {
                out.append(Step2(id: "buy", t: "Buy \(SD2F.cm(Double(s.n))) \(b.name ?? b.k) shares", amt: SDF.kC(s.cost), m: alt, mark: .red, dim: false, ex: [b.line].compactMap { $0 }))
            } else if let k = b.calls {
                out.append(Step2(id: "buy", t: "Buy " + SDF.contract(k.n, k.K, "call"), amt: SDF.kC(k.cost), m: "", mark: .red, dim: false, ex: [b.line].compactMap { $0 }))
            }
        }
        for s in d.steps {
            if s.kind == "buyback" {
                out.append(Step2(id: "b\(s.K)", t: "Buy back " + SDF.contract(s.n, s.K, s.type), amt: SD2F.mC(s.amount ?? 0), m: s.line ?? "", mark: .todo, dim: false))
                continue
            }
            var ex: [String] = []
            if let z = s.sizeLine { ex.append(z) }
            if let k = s.keep, k > 0 { ex.append("Keeps \(k) for later in the day") }
            if d.rounds == true, let a = d.after, s.type == "call" { ex.append("Takes \(d.lab) to \(SDF.kC(a.made))") }
            let wait = s.wait == true, mid = SDF.money2(s.mid ?? 0)
            var st = Step2(id: "s\(s.type)\(s.K)", t: "Sell " + SDF.contract(s.n, s.K, s.type), amt: "+" + SDF.kC(s.credit ?? 0),
                           m: wait ? "Opens after the buy-back · \(mid) each" : "\(mid) each · \(s.how ?? "")", mark: wait ? .wait : .todo, dim: wait, ex: ex)
            if (s.sold ?? 0) > 0 { st.bar = (s.sold ?? 0, s.n, wait) }
            out.append(st)
        }
        if short > 0, let K = d.plan?.K, let mid = d.plan?.mid {
            out.append(Step2(id: "short", t: "Sell \(short) more $\(SDF.strike(K)) calls", amt: "+" + SDF.kC(Double(short) * mid * 100),
                             m: "Opens after the buy · \(SDF.money2(mid)) each", mark: buy != nil ? .wait : .todo, dim: true))
        }
        let num = out.count > 1 && (out.contains { $0.id == "buy" } || d.steps.contains { $0.kind == "buyback" })
        return (out, num)
    }

    static func groups(_ d: SD2.DateX) -> [(String, [(String, String)])] {
        var g: [(String, [(String, String)])] = []
        func add(_ h: String, _ rows: [(String, String)]) { if !rows.isEmpty { g.append((h, rows)) } }
        add("Working", d.working.map { (SDF.contract($0.n, $0.K, $0.type), "kept \($0.keptPct ?? 0)%") })
        add("Sold today", d.soldToday.map { (SDF.contract($0.n, $0.K, $0.type), SDF.money2($0.px) + ($0.at != nil ? " · \(SD2F.at12($0.at))" : "")) })
        if !d.steps.contains(where: { $0.kind == "buyback" }) {
            add("To close", d.closing.map { (SDF.contract($0.n, $0.K, $0.type), "day \($0.day ?? 1) of 2 · kept \($0.keptPct)%") })
        }
        var bk: [(String, Int, Double, Double)] = []   // type, n, K, kept
        for b in d.banked {
            if let i = bk.firstIndex(where: { $0.0 == b.type && $0.2 == b.K }) { bk[i].1 += b.n; bk[i].3 += b.kept } else { bk.append((b.type, b.n, b.K, b.kept)) }
        }
        add("On this date", bk.map { ("Bought back " + SDF.contract($0.1, $0.2, $0.0), "\($0.3 < 0 ? "lost" : "kept") \(SDF.kC($0.3))") })
        return g
    }
}

private struct Hatch: View {
    var body: some View {
        Canvas { ctx, size in
            var p = Path(), x: CGFloat = -size.height
            while x < size.width { p.move(to: CGPoint(x: x, y: size.height)); p.addLine(to: CGPoint(x: x + size.height, y: 0)); x += 5 }
            ctx.stroke(p, with: .color(SD2C.wk), lineWidth: 2)
        }
    }
}

private struct SD2ToDo: View {
    let steps: [Step2]; let num: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("To do").t(15, 20, 600)
                Spacer()
                if num { Text("In order").t(13, 16, 500, SD2C.mu) }
            }
            .padding(EdgeInsets(top: 14, leading: 14, bottom: 0, trailing: 14))
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(steps.enumerated()), id: \.element.id) { i, s in row(s, i: i, last: i == steps.count - 1) }
            }
            .padding(EdgeInsets(top: 12, leading: 12, bottom: 16, trailing: 12))
        }
        .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(SD2C.tint))
    }

    private func row(_ s: Step2, i: Int, last: Bool) -> some View {
        HStack(alignment: .top, spacing: 12) {
            if num {
                VStack(spacing: 4) {
                    disc(s, i)
                    if !last { Capsule().fill(SD2C.trk).frame(width: 2).frame(maxHeight: .infinity).padding(.bottom, 4) }
                }
                .frame(width: 24)
            }
            VStack(alignment: .leading, spacing: 4) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(s.t).t(17, 22, 600, s.dim ? SD2C.ink2 : SD2C.ink)
                    Spacer(minLength: 0)
                    Text(s.amt).t(17, 22, 600, s.dim ? SD2C.ink2 : SD2C.ink).lineLimit(1).fixedSize()
                }
                if !s.m.isEmpty { Text(s.m).t(15, 20, 400, SD2C.mu) }
                if let b = s.bar { bar(b, dim: s.dim) }
                ForEach(s.ex, id: \.self) { Text($0).t(13, 16, 400, SD2C.mu).padding(.top, 2) }
            }
            .padding(.bottom, num && !last ? 20 : 0)
        }
        .fixedSize(horizontal: false, vertical: true)
        .padding(.top, !num && i > 0 ? 14 : 0)
        .overlay(alignment: .top) { if !num && i > 0 { Rectangle().fill(SD2C.hl).frame(height: 1) } }
        .padding(.top, !num && i > 0 ? 14 : 0)
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private func disc(_ s: Step2, _ i: Int) -> some View {
        switch s.mark {
        case .red: Circle().fill(SD2C.red).frame(width: 24, height: 24).overlay { Text("\(i + 1)").t(13, 16, 700, .white) }
        case .todo: Circle().fill(SD2C.ink).frame(width: 24, height: 24).overlay { Text("\(i + 1)").t(13, 16, 700, SD2C.card) }
        case .wait:
            Circle().strokeBorder(SD2C.lock, style: StrokeStyle(lineWidth: 1.5, dash: [3, 2])).frame(width: 24, height: 24)
                .overlay { Image(systemName: "lock.fill").font(.system(size: 10, weight: .semibold)).foregroundStyle(SD2C.ink2) }
        }
    }

    private func bar(_ b: (sold: Int, left: Int, waiting: Bool), dim: Bool) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            GeometryReader { g in
                let tot = max(1, b.sold + b.left), w = g.size.width - (b.sold > 0 && b.left > 0 ? 3 : 0)
                HStack(spacing: 3) {
                    if b.sold > 0 { Capsule().fill(b.waiting ? SD2C.ink2 : SD2C.ink).frame(width: max(8, w * CGFloat(b.sold) / CGFloat(tot))) }
                    if b.left > 0 {
                        if b.waiting {
                            Hatch().clipShape(Capsule()).overlay { Capsule().strokeBorder(SD2C.wk, lineWidth: 1) }
                        } else { Capsule().fill(SD2C.wk) }
                    }
                }
            }
            .frame(height: 8)
            HStack {
                Text("\(Text("\(b.sold)").fontWeight(.semibold).foregroundStyle(dim ? SD2C.ink2 : SD2C.ink)) sold").t(13, 16, 400, SD2C.mu)
                Spacer()
                Text("\(Text("\(b.left)").fontWeight(.semibold).foregroundStyle(dim ? SD2C.ink2 : SD2C.ink)) \(b.waiting ? "waiting" : "to sell")").t(13, 16, 400, SD2C.mu)
            }
        }
        .padding(.top, 8)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(b.sold) of \(b.sold + b.left) sold")
    }
}

/// Rounds (228a): each round on the date, then After this sale.
private struct SD2Rounds: View {
    let d: SD2.DateX; let a: SD2.After
    var body: some View {
        let rows = rowsOf()
        let sub = ([a.buyBack > 0 ? "−\(SDF.kC(a.buyBack)) to buy back" : ""] + d.steps.filter { $0.kind == "sell" }.map { "+\(SDF.kC($0.credit ?? 0)) from the \(SDF.contract($0.n, $0.K, $0.type))" })
            .filter { !$0.isEmpty }.joined(separator: " · ")
        VStack(alignment: .leading, spacing: 14) {
            HStack { Text("\(d.lab) so far").t(15, 20, 600); Spacer(); Text(SDF.kC(d.made)).t(15, 20, 600) }
            VStack(alignment: .leading, spacing: 12) {
                ForEach(rows.indices, id: \.self) { i in
                    let r = rows[i]
                    HStack(alignment: .top, spacing: 12) {
                        VStack(alignment: .leading, spacing: 2) { Text(r.0).t(15, 20, 500, SD2C.ink2); Text(r.1).t(13, 16, 400, SD2C.mu) }
                        Spacer(minLength: 0)
                        VStack(alignment: .trailing, spacing: 2) { Text(r.2).t(15, 20, 600); Text(r.3).t(13, 16, 400, SD2C.mu) }
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            HStack(alignment: .top, spacing: 12) {
                VStack(alignment: .leading, spacing: 2) { Text("After this sale").t(15, 20, 600); Text(sub).t(13, 16, 400, SD2C.mu) }
                Spacer(minLength: 0)
                Text(SDF.kC(a.made)).t(15, 20, 600)
            }
            .padding(.top, 14)
            .overlay(alignment: .top) { Rectangle().fill(SD2C.hl).frame(height: 1) }
            .accessibilityElement(children: .combine)
        }
    }
    private func rowsOf() -> [(String, String, String, String)] {
        var out: [(String, String, String, String)] = []
        var bk: [(String, Int, Double, Double, String)] = []
        for b in d.banked {
            if let i = bk.firstIndex(where: { $0.0 == b.type && $0.2 == b.K && $0.4 == (b.day ?? "") }) { bk[i].1 += b.n; bk[i].3 += b.kept } else { bk.append((b.type, b.n, b.K, b.kept, b.day ?? "")) }
        }
        for b in bk { out.append((SDF.contract(b.1, b.2, b.0), "Sold, then bought back", SDF.kC(b.3), b.3 < 0 ? "lost" : "kept")) }
        for w in d.working { out.append((SDF.contract(w.n, w.K, w.type), "Sold · \(w.keptPct ?? 0)% kept so far", SDF.kC(w.premium ?? 0), "working")) }
        let bb = d.steps.contains { $0.kind == "buyback" }
        for x in d.closing { out.append((SDF.contract(x.n, x.K, x.type), "Sold at \(SDF.money2(x.at))" + (bb ? " · buy back in step 1" : " · \(x.keptPct)% kept · to close"), SDF.kC(x.premium), "working")) }
        for x in d.soldToday { out.append((SDF.contract(x.n, x.K, x.type), "Sold today at \(SDF.money2(x.px))", SDF.kC(x.credit), "working")) }
        return out
    }
}

/// If NVDA moves (227f): +30% to −30%, Safe to where it falls, Now between +10% and −10%.
private struct SD2Ladder: View {
    let c: SD2.SellCard
    /// The % and value columns grow with the text size, so +30% and −$58.5K never cut off.
    @ScaledMetric(relativeTo: .subheadline) private var lw: CGFloat = 48
    @ScaledMetric(relativeTo: .subheadline) private var vw: CGFloat = 76
    private enum Row: Identifiable { case m(Double, Double), now, safe; var id: String { switch self { case .m(let m, _): "m\(m)"; case .now: "now"; case .safe: "safe" } } }

    var body: some View {
        let lad = c.ladder ?? [], mx = max(1, lad.map { abs($0.v) }.max() ?? 1)
        let sf = c.safe?.pct ?? 0, line = c.up ?? 20, under = c.safe?.under == true
        let rows = rowsOf(lad, sf)
        let sells = c.dates.flatMap { $0.steps.filter { $0.kind == "sell" } }
        // Nothing left to sell (SpaceX on 8 Dec 2026: every date held its share, the card shown for today's sale): no
        // "Delta sold −0" or "This sale $0"; the ladder is the book as it stands (Nik: "Book now"). Both facts count
        // calls only, so they show only with a call to sell. The web's Board2.tsx does the same.
        let calls = sells.filter { $0.type == "call" }
        let name = c.name ?? c.k
        VStack(alignment: .leading, spacing: 16) {
            Text("If \(name) moves").t(17, 22, 600).accessibilityAddTraits(.isHeader)
            if !calls.isEmpty {
                HStack(alignment: .top, spacing: 12) {
                    fact("Delta sold", "−" + SD2F.cm(((c.deltaSold ?? 0) / 10).rounded() * 10))
                    fact("\(calls.count > 1 ? "These sales" : "This sale") at +\(SD2F.num(line))%", SD2F.mC(c.saleAtUp ?? 0))
                }
            }
            VStack(alignment: .leading, spacing: 12) {
                Text(sells.isEmpty ? "Overall book now" : "Overall book after this sale").t(13, 16, 500, SD2C.mu)
                VStack(spacing: 0) {
                    ForEach(rows) { r in
                        switch r {
                        case .now:
                            HStack(spacing: 12) {
                                Text("Now").t(13, 16, 500, SD2C.mu).lineLimit(1).minimumScaleFactor(0.7).frame(width: lw, alignment: .leading)
                                Rectangle().fill(SD2C.trk).frame(height: 1)
                                Text(SDF.money2(c.price ?? 0)).t(13, 16, 500, SD2C.mu).lineLimit(1).minimumScaleFactor(0.7).frame(width: vw, alignment: .trailing)
                            }
                            .frame(height: 28)
                        case .safe:
                            let lc = under ? SD2C.red : SD2C.ink2
                            HStack(spacing: 10) {
                                Line().stroke(lc, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3])).frame(height: 1.5)
                                HStack(spacing: 6) {
                                    if under { Dot(c: SD2C.red, s: 7) }
                                    Text(c.safe?.capped == true ? "Safe past +\(SD2F.num(sf))%" : "Safe to +\(SD2F.num(sf))% · \(SDF.money2(c.safe?.price ?? 0))").t(13, 16, 600, lc)
                                }
                                .fixedSize()
                            }
                            .frame(height: 28)
                        case .m(let m, let v):
                            let p = Int((m * 100).rounded()), isL = Double(p) == line
                            HStack(spacing: 12) {
                                Text("\(p > 0 ? "+" : "−")\(abs(p))%").t(15, 20, isL ? 600 : 400, isL ? SD2C.ink : SD2C.mu).lineLimit(1).minimumScaleFactor(0.7).frame(width: lw, alignment: .leading)
                                GeometryReader { g in
                                    let half = g.size.width / 2, w = max(g.size.width * 0.008, CGFloat(abs(v) / mx) * half)
                                    ZStack(alignment: .topLeading) {
                                        Rectangle().fill(SD2C.trk).frame(width: 1, height: 32).offset(x: half)
                                        RoundedRectangle(cornerRadius: 2).fill(v >= 0 ? SD2C.ink : SD2C.wk)
                                            .frame(width: w, height: 8).offset(x: v >= 0 ? half : half - w, y: 12)
                                    }
                                }
                                .frame(height: 32)
                                HStack(spacing: 6) {
                                    if isL && v < 0 { Dot(c: SD2C.red, s: 7) }
                                    Text(SD2F.mC(v)).t(15, 20, 500)
                                }
                                .lineLimit(1).minimumScaleFactor(0.7).frame(width: vw, alignment: .trailing)
                            }
                            .frame(height: 32)
                            .accessibilityElement(children: .ignore)
                            .accessibilityLabel("\(p > 0 ? "Up" : "Down") \(abs(p)) percent, \(SD2F.mC(v))")
                        }
                    }
                }
            }
        }
        .padding(.top, 20)
        .overlay(alignment: .top) { Rectangle().fill(SD2C.hl).frame(height: 1) }
    }

    private func rowsOf(_ lad: [SD2.Rung], _ sf: Double) -> [Row] {
        var out: [Row] = [], inS = false
        for r in lad.filter({ $0.m > 0 }).sorted(by: { $0.m > $1.m }) {
            if !inS && sf > r.m * 100 { out.append(.safe); inS = true }
            out.append(.m(r.m, r.v))
        }
        if !inS { out.append(.safe) }
        out.append(.now)
        for r in lad.filter({ $0.m < 0 }).sorted(by: { $0.m > $1.m }) { out.append(.m(r.m, r.v)) }
        return out
    }
    private func fact(_ l: String, _ v: String) -> some View {
        VStack(alignment: .leading, spacing: 2) { Text(l).t(13, 16, 500, SD2C.mu); Text(v).t(17, 22, 600).lineLimit(1) }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
    }
}
private struct Line: Shape {
    func path(in r: CGRect) -> Path { var p = Path(); p.move(to: CGPoint(x: 0, y: r.midY)); p.addLine(to: CGPoint(x: r.maxX, y: r.midY)); return p }
}

private struct SD2DropCard: View {
    let d: SD2.Drop; let day: String?
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            VStack(alignment: .leading, spacing: 12) {
                NameLine(k: d.k, name: d.name ?? d.k, right: "Since \(SD2F.at12(d.at))")
                VStack(alignment: .leading, spacing: 2) {
                    Text(SD2F.mC(d.credit)).t(34, 40, 700, tr: -0.02)
                    Text("puts after the drop · \(d.line ?? "")").t(15, 20, 400, SD2C.mu)
                }
            }
            SD2ToDo(steps: [Step2(id: "drop", t: "Sell " + SDF.contract(d.n, d.K, "put"), amt: "+" + SDF.kC(d.credit),
                                  m: "\(SD2F.mdy(d.ex, day)) · \(SDF.money2(d.mid)) each", mark: .todo, dim: false)], num: false)
        }
        .padding(24).frame(maxWidth: .infinity, alignment: .leading).card()
    }
}

// MARK: - To close (§2.6)

private struct SD2CloseCard: View {
    let c: SD2.CloseCard
    var body: some View {
        let t = SDF.contract(c.n, c.K, c.type)
        let kind = c.kind == "early" ? "Day \(c.day ?? 1) of \(c.of ?? 2)" : "Expires today"
        if c.due == true {
            VStack(spacing: 0) {
                HStack(spacing: 12) {
                    Text(c.band ?? "Buy back").t(15, 20, 700, SD2C.onInk)
                    Spacer(minLength: 0)
                    TimelineView(.everyMinute) { tl in
                        Text(SD2F.left(Double((c.deadlineMins ?? 960) - SDF.nyMinutes(tl.date)))).t(13, 16, 500, SD2C.onInk)
                    }
                }
                .padding(EdgeInsets(top: 12, leading: 24, bottom: 13, trailing: 24))
                .background(SD2C.on)
                VStack(alignment: .leading, spacing: 20) {
                    VStack(alignment: .leading, spacing: 12) {
                        NameLine(k: c.k, name: c.name ?? c.k, right: kind)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(SDF.kC(c.buyBack ?? 0)).t(34, 40, 700, tr: -0.02)
                            Text("to buy back \(t) · " + (c.kind == "expiring" ? (c.itm == true ? "in the money" : "near the strike") : "kept \(c.keptPct ?? 0)%")).t(15, 22, 400, SD2C.mu)
                        }
                    }
                    next
                }
                .padding(24).frame(maxWidth: .infinity, alignment: .leading)
            }
            .card()
            .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        } else {
            let m = c.kind == "early"
                ? "\(SDF.md(c.ex)) · \(SDF.money2(c.at ?? 0)) → \(SDF.money2(c.now ?? 0)) · kept \(c.keptPct ?? 0)%"
                : "\(c.name ?? c.k) \(SDF.money2(c.price ?? 0)) · \(c.itm == true ? "in the money" : "out of the money")"
            let act = c.kind == "early" || c.itm == true ? "Buy back \(SDF.kC(c.buyBack ?? 0))" : "Keep \(SDF.kC(c.keep ?? 0))"
            let by = c.kind == "early" ? (c.by ?? "") : c.itm == true ? "Before 4:00 PM" : "At 4:00 PM"
            VStack(alignment: .leading, spacing: 16) {
                NameLine(k: c.k, name: c.name ?? c.k, right: kind)
                VStack(alignment: .leading, spacing: 2) { Text(t).t(17, 22, 600); Text(m).t(15, 22, 400, SD2C.mu) }
                HStack(alignment: .firstTextBaseline) { Text(act).t(15, 20, 600); Spacer(); Text(by).t(15, 20, 400, SD2C.mu) }
                next
            }
            .padding(EdgeInsets(top: 20, leading: 24, bottom: 22, trailing: 24))
            .frame(maxWidth: .infinity, alignment: .leading).card()
        }
    }
    @ViewBuilder private var next: some View {
        if let r = c.resale {
            VStack(alignment: .leading, spacing: 2) {
                Text(r.text).t(15, 22, 600)
                Text("\(SDF.md(c.ex)) kept \(SDF.kC(((c.at ?? 0) - (c.now ?? 0)) * Double(c.n) * 100))").t(15, 22, 400, SD2C.mu)
            }
            .padding(.top, c.due == true ? 20 : 16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(alignment: .top) { Rectangle().fill(SD2C.hl).frame(height: 1) }
        }
    }
}

// MARK: - Working and Banked (§2.7)

private struct SD2Working: View {
    let rows: [SD2.WorkRow]
    var body: some View {
        if rows.isEmpty { EmptyBox(text: "None", r: 20) } else {
            VStack(spacing: 0) {
                ForEach(Array(rows.enumerated()), id: \.offset) { i, r in
                    HStack(alignment: .top, spacing: 10) {
                        IncLogo(t: r.k, size: 20, ratio: 0.62, ring: true)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(SDF.contract(r.n, r.K, r.type)).t(15, 20, 500, SD2C.ink2)
                            HStack(spacing: 0) {
                                Text("\(r.name ?? r.k) · \(r.lab ?? SDF.md(r.ex)) · ").t(13, 17, 400, SD2C.mu)
                                if r.itm == true {
                                    HStack(spacing: 5) { Dot(c: SD2C.red, s: 7); Text("In the money").t(13, 17, 400, SD2C.mu) }
                                } else {
                                    Text("\(SDF.sd(r.sd ?? 0)) SD").t(13, 17, 400, r.low == true ? SD2C.red : SD2C.mu)
                                }
                            }
                        }
                        Spacer(minLength: 0)
                        Text(SD2F.pct(r.keptPct)).t(15, 20, 500, SD2C.ink2)
                    }
                    .padding(.top, 14).padding(.bottom, 15)
                    .overlay(alignment: .top) { if i > 0 { Rectangle().fill(SD2C.hl).frame(height: 1) } }
                    .accessibilityElement(children: .combine)
                }
            }
            .padding(.horizontal, 20).card(20)
        }
    }
}

private struct SD2Banked: View {
    let groups: [SD2.BankG]
    @State private var open: Set<String> = []
    @Environment(\.accessibilityReduceMotion) private var reduce
    var body: some View {
        if groups.isEmpty { EmptyBox(text: "None yet", r: 20) } else {
            VStack(spacing: 0) {
                ForEach(Array(groups.enumerated()), id: \.element.k) { i, g in
                    let o = open.contains(g.k)
                    VStack(alignment: .leading, spacing: 0) {
                        Button {
                            withAnimation(reduce ? nil : .easeOut(duration: 0.2)) { if o { open.remove(g.k) } else { open.insert(g.k) } }
                        } label: {
                            HStack(spacing: 10) {
                                IncLogo(t: g.k, size: 20, ratio: 0.62, ring: true)
                                Text(g.name ?? g.k).t(15, 20, 500, SD2C.ink2).lineLimit(1)
                                Spacer(minLength: 0)
                                Text(SD2F.mC(g.total)).t(15, 20, 600)
                                Image(systemName: "chevron.down").font(.system(size: 11, weight: .semibold)).foregroundStyle(SD2C.mu).rotationEffect(.degrees(o ? 180 : 0))
                            }
                            .frame(minHeight: 52).contentShape(.rect)
                        }
                        .buttonStyle(Dim())
                        .accessibilityLabel("\(g.name ?? g.k), \(SD2F.mC(g.total)) banked this week")
                        .accessibilityHint(o ? "Hides the legs" : "Shows the legs")
                        if o {
                            VStack(alignment: .leading, spacing: 12) {
                                ForEach(Array(g.legs.enumerated()), id: \.offset) { _, l in
                                    VStack(alignment: .leading, spacing: 2) {
                                        HStack { Text(SDF.contract(l.qty, l.strike, l.type)).t(13, 17, 500, SD2C.ink2); Spacer(); Text(SD2F.mC(l.kept)).t(13, 17, 500, SD2C.ink2) }
                                        Text("\(SDF.md(l.expiry)) · \(l.how)").t(13, 16, 400, SD2C.mu)
                                    }
                                    .accessibilityElement(children: .combine)
                                }
                            }
                            .padding(.leading, 30).padding(.bottom, 16)
                        }
                    }
                    .overlay(alignment: .top) { if i > 0 { Rectangle().fill(SD2C.hl).frame(height: 1) } }
                }
            }
            .padding(.horizontal, 20).card(20)
        }
    }
}
