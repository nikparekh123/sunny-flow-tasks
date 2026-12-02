//
//  SundialBuy.swift
//  Sunny
//
//  To buy, first on the Sundial board (Nik, 29 Nov 2026, option A): the stay-long buys on NVDA. On a buy day a card in
//  the To sell card's format: what crossed ("Rally · 10:42 AM · $156.90"), the logo row with what it costs as the hero,
//  the line it crossed (20 bold, after the breathing dot), then the legs: the shares, the calls, then the puts against
//  them. Under a hairline, why, and the score as context (tap to see the 8 reads; it never changes a size). Bought legs
//  are marked Done as IBKR reports them. Other days one quiet line under the title: "NVDA · 0 of 15,000 · ready for a
//  rally or dip". Calls due out with 45 days left sit in a quiet box under it.
//  Every number and word comes from the server (sundial toBuy); the app only lays it out.
//
//  2 Dec 2026 (Nik: "I'll control the how many calls I buy or how many shares I add"): the card is timing only (timing:
//  true): what crossed, the line, "A good moment to add" and "Shares or 6-month calls, your size"; Done once shares or
//  calls are bought that day. The Floor card sits first: how much of the stock the 2029 puts cover, the worst case in a
//  crash against his loss limit (Controls), and over it the 2029 puts to buy.
//

import SwiftUI

struct SDToBuy: View {
    let board: SDBoard
    var body: some View {
        let floors = board.floor?.cards ?? []
        let b = board.toBuy
        let cards = b?.cards ?? [], progress = b?.progress ?? [], out = b?.out ?? []
        if !(floors.isEmpty && cards.isEmpty && progress.isEmpty && out.isEmpty) {
            let live = cards.filter { $0.done != true }
            let prog = progress.map { "\($0.t) · \($0.line)" }
            let today = progress.compactMap(\.today).first
            let over = floors.contains { $0.over == true }
            VStack(alignment: .leading, spacing: 12) {
                SDHead(title: "To buy",
                       sum: !live.isEmpty ? ((b?.total ?? 0) > 0 ? SDF.kC(b?.total ?? 0) : "Time to add") : over ? "Over your loss limit" : (prog.first ?? "None"),
                       note: live.isEmpty ? today : prog.first)
                ForEach(Array(floors.enumerated()), id: \.element.t) { i, f in
                    SDFloorCard(card: f, name: board.label(f.t)).sdEnter(0, i)
                }
                ForEach(Array(cards.enumerated()), id: \.offset) { i, c in
                    SDBuyCard(card: c, name: board.label(c.t)).sdEnter(0, floors.count + i)
                }
                if !out.isEmpty { SDBuyOut(rows: out, board: board) }
            }
        }
    }
}

/// One leg of a buy: the title (15/20, as To sell's legs), and under it what it is ("Jun 17 · $24.98 each · 825 delta"), with Done
/// once IBKR reports it bought.
private struct SDBuyLeg: View {
    let title: String
    let meta: String
    var done: Bool? = nil
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title).sType(IncT.t(15, 20, 500)).foregroundStyle(done == true ? SDC.dim : SDC.ink)
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                if let d = done { SDTag(done: d) }
                Text(meta).sType(IncT.t(13, 17), tabular: false).foregroundStyle(SDC.mu)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

struct SDBuyCard: View {
    let card: SDBoard.BuyCard
    let name: String
    @State private var showScore = false
    @Environment(\.colorScheme) private var scheme

    private var kicker: String {
        var p = [card.kind == "dip" ? "Dip" : "Rally"]
        if let d = SDF.parse(card.at) { p.append(SDF.time(d)) }
        if let x = card.price { p.append(SDF.money2(x)) }
        return p.joined(separator: " · ")
    }
    private var crossed: String {
        guard let l = card.line else { return "" }
        return (card.kind == "dip" ? "Under " : "Over ") + SDF.money2(l)
    }
    /// The reason's second half ("short 2,500 delta at +1 weekly SD"), the first half being the line above.
    private var why: String? {
        guard let r = card.reason else { return nil }
        let parts = r.components(separatedBy: " · ")
        let w = parts.count > 1 ? parts.dropFirst().joined(separator: " · ") : r
        return w.prefix(1).uppercased() + w.dropFirst()
    }
    private var anyDone: Bool {
        (card.shares.map { $0.qty < $0.of } ?? false) || card.calls.contains { $0.qty < $0.of }
    }

    var body: some View {
        if card.timing == true { timingCard } else { fullCard }
    }

    /// Timing only (2 Dec 2026): the moment, no counts and no amount.
    private var timingCard: some View {
        let done = card.done == true
        return VStack(alignment: .leading, spacing: 14) {
            Text(kicker).sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(SDC.mu)
            HStack(spacing: 10) {
                IncLogo(t: card.t, size: 32, ring: true)
                Text(name).sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(SDC.ink).lineLimit(1)
                Spacer(minLength: 0)
            }
            .accessibilityElement(children: .combine)
            HStack(spacing: 8) {
                if !done { SDPulseDot() }
                Text(crossed).sType(IncT.t(20, 24, 700)).foregroundStyle(SDC.ink)
            }
            SDBuyLeg(title: card.title ?? "A good moment to add", meta: card.sub ?? "", done: done ? true : nil)
            if let w = why {
                Text(w).sType(IncT.t(13, 17), tabular: false).foregroundStyle(SDC.mu)
                    .padding(.top, 12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .overlay(alignment: .top) { Rectangle().fill(SDC.l8).frame(height: 1) }
            }
        }
        .padding(.horizontal, 18).padding(.top, 16).padding(.bottom, 18)
        .background(
            RoundedRectangle(cornerRadius: 18).fill(SDC.sell)
                .shadow(color: .black.opacity(scheme == .light ? 0.16 : 0), radius: 14, y: 12)
                .shadow(color: .black.opacity(scheme == .light ? 0.04 : 0), radius: 2, y: 2)
        )
        .overlay { if scheme == .dark { RoundedRectangle(cornerRadius: 18).strokeBorder(SDC.sellRing, lineWidth: 1) } }
    }

    private var fullCard: some View {
        let done = card.done == true
        return VStack(alignment: .leading, spacing: 14) {
            Text(kicker).sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(SDC.mu)
            HStack(spacing: 10) {
                IncLogo(t: card.t, size: 32, ring: true)
                Text(name).sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(SDC.ink).lineLimit(1)
                Spacer(minLength: 8)
                Text(SDF.kC(card.cost ?? 0)).sType(IncT.t(24, 28, 700, tr: -0.02).heroic).foregroundStyle(done ? SDC.dim : SDC.ink).lineLimit(1)
            }
            .accessibilityElement(children: .combine)
            HStack(spacing: 8) {
                if !done { SDPulseDot() }
                Text(crossed).sType(IncT.t(20, 24, 700)).foregroundStyle(SDC.ink)
            }
            VStack(alignment: .leading, spacing: 10) {
                if let s = card.shares, s.of > 0 {
                    SDBuyLeg(title: s.qty > 0 ? "\(s.qty.formatted()) shares" : "\(s.of.formatted()) shares",
                             meta: s.qty == 0 ? "Bought" : (s.qty < s.of ? "\(s.qty.formatted()) of \(s.of.formatted()) left" : "At about \(SDF.money2(s.price ?? card.price ?? 0))"),
                             done: anyDone ? s.qty == 0 : nil)
                }
                ForEach(Array(card.calls.enumerated()), id: \.offset) { _, c in
                    SDBuyLeg(title: SDF.contract(c.qty > 0 ? c.qty : c.of, c.strike, "call"),
                             meta: callMeta(c), done: anyDone ? c.qty == 0 : nil)
                }
                if let p = card.puts, p.qty > 0 {
                    SDBuyLeg(title: "Then sell " + SDF.contract(p.qty, p.strike, "put"),
                             meta: [p.expiry.map(SDF.md), p.price.map { "\(SDF.money2($0)) each" }, "in To sell"].compactMap { $0 }.joined(separator: " · "))
                } else if let n = card.putsPlanned, n > 0 {
                    SDBuyLeg(title: "Then sell about \(n) \(n == 1 ? "put" : "puts")", meta: "They show in To sell once the buy fills")
                }
            }
            VStack(alignment: .leading, spacing: 6) {
                if let w = why { Text(w).sType(IncT.t(13, 17), tabular: false).foregroundStyle(SDC.mu) }
                if let sc = card.score {
                    Button { withAnimation(S.standard(0.3)) { showScore.toggle() } } label: {
                        HStack(spacing: 6) {
                            Text("Score \(sc.total > 0 ? "+" : sc.total < 0 ? "\u{2212}" : "")\(abs(sc.total)) of 8 · context only, never the size")
                                .sType(IncT.t(13, 17), tabular: false).foregroundStyle(SDC.mu)
                            Image(systemName: showScore ? "chevron.up" : "chevron.down").font(.system(size: 11, weight: .semibold)).foregroundStyle(SDC.mu)
                        }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityHint(showScore ? "Hides the eight reads" : "Shows the eight reads")
                    if showScore { SDScoreList(score: sc) }
                }
            }
            .padding(.top, 12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(alignment: .top) { Rectangle().fill(SDC.l8).frame(height: 1) }
        }
        .padding(.horizontal, 18).padding(.top, 16).padding(.bottom, 18)
        .background(
            RoundedRectangle(cornerRadius: 18).fill(SDC.sell)
                .shadow(color: .black.opacity(scheme == .light ? 0.16 : 0), radius: 14, y: 12)
                .shadow(color: .black.opacity(scheme == .light ? 0.04 : 0), radius: 2, y: 2)
        )
        .overlay { if scheme == .dark { RoundedRectangle(cornerRadius: 18).strokeBorder(SDC.sellRing, lineWidth: 1) } }
    }

    private func callMeta(_ c: SDBoard.BuyCall) -> String {
        if c.qty == 0 { return "\(SDF.md(c.expiry)) · Bought" }
        var p = [SDF.md(c.expiry)]
        if c.qty < c.of { p.append("\(c.qty) of \(c.of) left") }
        if let x = c.price { p.append("\(SDF.money2(x)) each") }
        if let d = c.delta { p.append("\(Int(d.rounded()).formatted()) delta") }
        if c.add == true { p.append("adds to the one held") }
        return p.joined(separator: " · ")
    }
}

/// The 8 reads: the label and its read, the piece's +1, 0 or −1 on the right (signs, no colour: focus).
private struct SDScoreList: View {
    let score: SDBoard.Score
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(score.pieces, id: \.key) { p in
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(p.label).sType(IncT.t(13, 17, 500), tabular: false).foregroundStyle(SDC.ink)
                        Text(p.read).sType(IncT.t(13, 17), tabular: false).foregroundStyle(SDC.mu)
                    }
                    Spacer(minLength: 8)
                    Text(p.v > 0 ? "+1" : p.v < 0 ? "\u{2212}1" : "0").sType(IncT.t(13, 17, 500)).foregroundStyle(SDC.ink)
                }
                .accessibilityElement(children: .combine)
            }
        }
        .padding(.top, 4)
    }
}

/// Stay-long calls due out with 45 days left: a quiet box, one row a contract.
private struct SDBuyOut: View {
    let rows: [SDBoard.BuyOut]
    let board: SDBoard
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Calls out with 45 days left").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(SDC.mu)
                .padding(.vertical, 10)
            ForEach(Array(rows.enumerated()), id: \.offset) { _, r in
                VStack(alignment: .leading, spacing: 2) {
                    Text("Sell " + SDF.contract(r.qty, r.strike, "call")).sType(IncT.t(15, 20, 500)).foregroundStyle(SDC.ink2)
                    Text([board.label(r.t), SDF.md(r.expiry), r.daysLeft.map(SDF.days).map { "\($0) left" }, r.value.map { "about \(SDF.kC($0))" }]
                        .compactMap { $0 }.joined(separator: " · ")).sType(IncT.t(13, 17)).foregroundStyle(SDC.mu)
                }
                .padding(.vertical, 9)
                .frame(maxWidth: .infinity, alignment: .leading)
                .overlay(alignment: .top) { Rectangle().fill(SDC.l8).frame(height: 1) }
                .accessibilityElement(children: .combine)
            }
        }
        .padding(.horizontal, 14).padding(.bottom, 3)
        .background(RoundedRectangle(cornerRadius: 16).fill(SDC.box))
        .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(SDC.ring, lineWidth: 1))
    }
}

/// The Floor (Nik, 2 Dec 2026; NVDA and SpaceX): every share buy gets 2029 puts near the buy price, some shares stay
/// naked by choice. The worst case in a crash (the hero, a loss with its sign): covered shares down to the put strike
/// with what the puts cost now, naked shares at -50%, calls bought at -50%. The foot: the loss limit and how far under or
/// over; over it, the 2029 puts that bring it back under. A calm box, the To sell card's look once over the limit.
struct SDFloorCard: View {
    let card: SDBoard.FloorCard
    let name: String
    @Environment(\.colorScheme) private var scheme

    private static func my(_ iso: String) -> String { "\(SDF.md(iso).prefix(3)) \(iso.prefix(4))" }
    private var putsLine: String {
        card.puts.isEmpty ? "No 2029 puts yet"
            : card.puts.map { "\($0.n) \(Self.my($0.ex)) $\(SDF.strike($0.K)) \($0.n == 1 ? "put" : "puts")" }.joined(separator: ", ")
    }
    private var foot: String {
        guard let lim = card.limit else { return "No loss limit set · Controls" }
        let gap = card.worst - lim
        if gap > 0 { return "Your limit \(SDF.kC(lim)) · over by \(SDF.kC(gap))" + ((card.buy?.n ?? 0) > 0 ? "" : ", every share covered") }
        return "Your limit \(SDF.kC(lim)) · \(SDF.kC(-gap)) under it"
    }
    private func row(_ label: String, _ meta: String?, _ v: Double) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text(label).sType(IncT.t(15, 20), tabular: false).foregroundStyle(SDC.ink)
                Spacer(minLength: 8)
                Text(SDF.signedC(-v)).sType(IncT.t(15, 20, 500)).foregroundStyle(SDC.ink)
            }
            if let meta { Text(meta).sType(IncT.t(13, 17), tabular: false).foregroundStyle(SDC.mu) }
        }
        .accessibilityElement(children: .combine)
    }

    var body: some View {
        let over = card.over == true
        VStack(alignment: .leading, spacing: 14) {
            Text("Floor · worst case").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(SDC.mu)
            HStack(spacing: 10) {
                IncLogo(t: card.t, size: 32, ring: true)
                Text(name).sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(SDC.ink).lineLimit(1)
                Spacer(minLength: 8)
                Text(SDF.signedC(-card.worst)).sType(IncT.t(24, 28, 700, tr: -0.02).heroic).foregroundStyle(SDC.ink).lineLimit(1)
            }
            .accessibilityElement(children: .combine)
            VStack(alignment: .leading, spacing: 2) {
                Text("\(card.covered.formatted()) of \(card.shares.formatted()) shares covered").sType(IncT.t(20, 24, 700)).foregroundStyle(SDC.ink)
                Text(putsLine).sType(IncT.t(13, 17), tabular: false).foregroundStyle(SDC.mu)
            }
            .accessibilityElement(children: .combine)
            VStack(alignment: .leading, spacing: 10) {
                if card.covered > 0 { row("Covered, down to the put strike", "With what the puts cost now", card.covLoss) }
                if card.naked > 0 { row("\(card.naked.formatted()) naked shares at \u{2212}50%", nil, card.nakedLoss) }
                if card.calls > 0 { row("\(card.calls.formatted()) calls bought at \u{2212}50%", nil, card.callsLoss) }
            }
            if let by = card.buy, by.n > 0 {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Buy \(by.n) \(Self.my(by.ex)) $\(SDF.strike(by.K)) \(by.n == 1 ? "put" : "puts")").sType(IncT.t(15, 20, 500)).foregroundStyle(SDC.ink)
                    Text(["\(SDF.money2(by.price)) each", "about \(SDF.kC(by.cost))", "worst case \(SDF.signedC(-card.worst)) \u{2192} \(SDF.signedC(-by.after))", by.still == true ? "still over your limit" : nil]
                        .compactMap { $0 }.joined(separator: " · ")).sType(IncT.t(13, 17), tabular: false).foregroundStyle(SDC.mu)
                }
                .accessibilityElement(children: .combine)
            }
            Text(foot).sType(IncT.t(13, 17), tabular: false).foregroundStyle(SDC.mu)
                .padding(.top, 12)
                .frame(maxWidth: .infinity, alignment: .leading)
                .overlay(alignment: .top) { Rectangle().fill(SDC.l8).frame(height: 1) }
        }
        .padding(.horizontal, 18).padding(.top, 16).padding(.bottom, 18)
        .background {
            if over {
                RoundedRectangle(cornerRadius: 18).fill(SDC.sell)
                    .shadow(color: .black.opacity(scheme == .light ? 0.16 : 0), radius: 14, y: 12)
                    .shadow(color: .black.opacity(scheme == .light ? 0.04 : 0), radius: 2, y: 2)
            } else {
                RoundedRectangle(cornerRadius: 18).fill(SDC.box)
            }
        }
        .overlay {
            if over { if scheme == .dark { RoundedRectangle(cornerRadius: 18).strokeBorder(SDC.sellRing, lineWidth: 1) } }
            else { RoundedRectangle(cornerRadius: 18).strokeBorder(SDC.ring, lineWidth: 1) }
        }
    }
}
