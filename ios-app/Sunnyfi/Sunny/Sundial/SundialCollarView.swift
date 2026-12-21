//
//  SundialCollarView.swift
//  Sunny
//
//  Sundial as the collar page on the iPhone (handoff-2026-12-18-sundial, the 18 Dec final: SunnyCollar.dc.html with
//  `app`). Top to bottom: the head (it scrolls with the page), Sundial's read (a paragraph, the facts one per line), the
//  book (the account's card with the month day by day, then Puts bought, Calls sold and Real bets with its groups, one
//  card a row), Every position (five chips, one row of cards that scrolls sideways, best since bought first, or the ten
//  richest IV; a tap opens the position under the row), Allocation (one tree map by bet, tap only) and Book metrics.
//  Every number is the server's; SCModel words it once per reply. Dollar amounts follow the privacy switch.
//

import SwiftUI

// MARK: - Look (§9, light and dark)

enum SCC {
    static let card = S.dyn(0xFFFFFF, 0x121212)
    static let ink = S.dyn(0x212121, 0xF2F2F2)
    static let ink2 = S.dyn(0x555555, 0xAAAAAA)
    static let mu = S.dyn(0x6E6E6E, 0x8C8C8C)
    static let hair = S.dynA(0x212121, 0.08, 0xFFFFFF, 0.08)
    static let hair2 = S.dynA(0x212121, 0.24, 0xFFFFFF, 0.22)
    static let ring = S.dynA(0x212121, 0.07, 0xFFFFFF, 0.06)
    static let trk = S.dynA(0x212121, 0.10, 0xFFFFFF, 0.12)
    static let grn = S.dyn(0x1C7840, 0x4CBB6C)
    static let red = S.dyn(0xC41E24, 0xE5484D)
    /// card 1's bar, and the story bars' soft green (what the puts cover)
    static let gray = S.dyn(0xB4B4B4, 0x5A5A5A)
    static let soft = S.dynA(0x2F9E5B, 0.26, 0x4CBB6C, 0.30)
    static func bar(_ c: SCBarC) -> Color {
        switch c { case .clear: .clear; case .gray: gray; case .red: red; case .grn: grn; case .soft: soft }
    }
    static let grnT = S.dyn(0x1C7840, 0x4CBB6C)
    static let redT = S.dyn(0xC41E24, 0xFF6B6F)
    static let amb = S.dyn(0xB87A00, 0xE8A33D)
    static let bkU = S.dyn(0xDFF1E5, 0x0F2E1D)
    static let bkD = S.dyn(0xFBE3E3, 0x35151A)
    /// the 2 pt band on the position line, and the ladder's rail between the put and the first call
    static let band = S.dynA(0x212121, 0.6, 0xF2F2F2, 0.62)
    /// earlier days on the month's bars
    static let old = S.dynA(0x212121, 0.3, 0xF2F2F2, 0.34)
    /// names that move with nothing else: grey tiles
    static let own = S.dyn(0xC2C2C2, 0x4A4A4A)
    static let ownfg = S.dyn(0x161616, 0xF2F2F2)
    /// one flat colour per bet (§6), in this order, the same in both modes, near-black words on them
    static let bets: [Color] = [0x9B8AE6, 0xE0703A, 0x62B58F, 0xA8508F, 0x7FB6E8, 0xD98C84, 0xB7C255, 0xE3B341].map { Color(hex: $0) }
    static let onHue = Color(hex: 0x161616)
    static func bet(_ hue: Int) -> Color { hue >= 0 ? bets[hue % bets.count] : own }
    /// Good news green, bad news red, nothing ink.
    static func good(_ x: Double) -> Color { x < 0 ? redT : x > 0 ? grnT : ink }
}

private enum SCD {
    private static let nyDay: DateFormatter = {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = SDF.ny; f.dateFormat = "yyyy-MM-dd"; return f
    }()
    private static let nyWd: DateFormatter = {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = SDF.ny; f.dateFormat = "EEE"; return f
    }()
    static func nyDate(_ d: Date) -> String { nyDay.string(from: d) }
    static func nyWeekday(_ d: Date) -> String { nyWd.string(from: d) }
}

/// The model's private amounts, shown or masked: every dollar figure inside a marked part becomes $•••.
private func scMask(_ s: String, _ on: Bool) -> String {
    guard s.contains(SCF.o) else { return s }
    guard on else { return s.replacingOccurrences(of: SCF.o, with: "").replacingOccurrences(of: SCF.c, with: "") }
    var out = "", rest = Substring(s)
    while let a = rest.range(of: SCF.o) {
        out += rest[..<a.lowerBound]
        let after = rest[a.upperBound...]
        guard let b = after.range(of: SCF.c) else { out += after; rest = ""; break }
        out += String(after[..<b.lowerBound]).replacingOccurrences(of: #"\$[\d,.]+[KM]?"#, with: BriefMask.shown, options: .regularExpression)
        rest = after[b.upperBound...]
    }
    return out + rest
}

// MARK: - Small parts

private extension View {
    func sc(_ s: CGFloat, _ l: CGFloat, _ w: CGFloat = 400, _ c: Color = SCC.ink, tr: CGFloat = 0, num: Bool = true) -> some View {
        sType(IncT.t(s, l, w, tr: tr), tabular: num).foregroundStyle(c)
    }
    /// A sentence: proportional figures, so "1-year" does not read "1 - year" (tabular widens the 1 and the hyphen).
    func scP(_ s: CGFloat, _ l: CGFloat, _ w: CGFloat = 400, _ c: Color = SCC.ink, tr: CGFloat = 0) -> some View {
        sc(s, l, w, c, tr: tr, num: false)
    }
    /// A flat card: the fill, the 1 px inner ring, no shadow.
    func scCard(_ r: CGFloat, fill: Color = SCC.card) -> some View {
        background(RoundedRectangle(cornerRadius: r, style: .continuous).fill(fill))
            .overlay(RoundedRectangle(cornerRadius: r, style: .continuous).strokeBorder(SCC.ring, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: r, style: .continuous))
    }
}

/// Inter for a run inside a sentence, at the phone's text size where the page follows it.
private struct SCFont {
    let dts: DynamicTypeSize
    let on: Bool
    func callAsFunction(_ s: CGFloat, _ w: CGFloat, tab: Bool = true) -> Font { .inter(on ? SDynamic.scaled(s, dts) : s, w, tabular: tab) }
}

/// The direction mark: red down, green up, grey flat.
private struct SCTri: View {
    let d: Double
    var s: CGFloat = 6
    var body: some View {
        let d = abs(self.d) < 0.05 ? 0 : self.d
        Path { p in
            let w = 2 * s, h = s
            if d < 0 { p.move(to: .zero); p.addLine(to: CGPoint(x: w, y: 0)); p.addLine(to: CGPoint(x: s, y: h)) }
            else { p.move(to: CGPoint(x: 0, y: h)); p.addLine(to: CGPoint(x: w, y: h)); p.addLine(to: CGPoint(x: s, y: 0)) }
            p.closeSubpath()
        }
        .fill(d < 0 ? SCC.red : d > 0 ? SCC.grn : SCC.mu)
        .frame(width: 2 * s, height: s)
        .accessibilityHidden(true)
    }
}

private struct SCHairline: View {
    var body: some View { Rectangle().fill(SCC.hair).frame(height: 1) }
}

/// A section heading: the title at 22 and its grey note running on after it.
private struct SCHead: View {
    let t: String
    let s: String
    @Environment(\.dynamicTypeSize) private var dts
    @Environment(\.sTypeScales) private var scales
    var body: some View {
        let f = SCFont(dts: dts, on: scales)
        (Text(t).font(f(22, 600, tab: false)).foregroundStyle(SCC.ink) + Text("  " + s).font(f(15, 400, tab: false)).foregroundStyle(SCC.mu))
            .sType(IncT.t(22, 28, 600, tr: -0.01), tabular: false)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityAddTraits(.isHeader)
    }
}

// MARK: - The page

struct SundialCollarView: View {
    let m: SCModel
    let acct: String
    /// the QQQ hedge's slot at the front of Every position (nil = nothing open)
    var hedge: SCHedgeCard? = nil
    @AppStorage(BriefPrivacy.key) private var privacy = false
    @Environment(\.accessibilityReduceMotion) private var reduce
    @Environment(\.dynamicTypeSize) private var dts
    @Environment(\.sTypeScales) private var scales

    private var r: SCReply { m.r }
    private func M(_ s: String) -> String { scMask(s, privacy) }
    private var f: SCFont { SCFont(dts: dts, on: scales) }

    var body: some View {
        let now = Date()
        let sessToday = r.sess == SCD.nyDate(now)
        let todayW = sessToday ? "Today" : String(SCF.weekday(r.sess ?? "").prefix(3))
        let sinceW = sessToday ? "today" : "on \(todayW)"
        ScrollViewReader { proxy in
            VStack(alignment: .leading, spacing: 44) {
                VStack(alignment: .leading, spacing: 28) {
                    head
                    readCard
                }
                bookSection(sinceW, todayW)
                SCEvery(m: m, hedge: hedge, privacy: privacy) {
                    // an opened position: bring the row of cards to the top, so the card and its position show together
                    Task { @MainActor in
                        try? await Task.sleep(for: .milliseconds(60))
                        withAnimation(reduce ? nil : .easeInOut(duration: 0.45)) { proxy.scrollTo("sc-row", anchor: .top) }
                    }
                }
                SCAllocation(m: m)
                metrics
            }
        }
    }

    // MARK: Head (§2): kept as the phone has it; scrolls with the page

    private var head: some View {
        TimelineView(.periodic(from: .now, by: 15)) { tl in
            let sy = syncLine(tl.date)
            VStack(alignment: .leading, spacing: 2) {
                Text("Sundial").sc(34, 40, 700, tr: -0.02).accessibilityAddTraits(.isHeader)
                Text("\(SDF.whoLine(tl.date)) · \(r.label ?? "")").sc(15, 20, 400, SCC.mu)
                HStack(spacing: 8) {
                    Circle().fill(sy.dot).frame(width: 8, height: 8)
                    Text(sy.t).sc(13, 18, 500, SCC.mu)
                }
                .padding(.top, 6)
                .accessibilityElement(children: .combine)
            }
        }
    }

    private func syncLine(_ now: Date) -> (dot: Color, t: String) {
        guard let at = SDF.parse(r.syncAt) else { return (SCC.red, "IBKR not checked yet") }
        let lab = (SCD.nyDate(at) == SCD.nyDate(now) ? "" : "\(SCD.nyWeekday(at)) ") + SDF.time(at)
        if r.state != "open" { return (SCC.mu, "Closed · IBKR checked \(lab)") }
        return now.timeIntervalSince(at) > 20 * 60 ? (SCC.red, "IBKR last checked \(lab)") : (SCC.grn, "IBKR checked \(lab)")
    }

    // MARK: Sundial's read (§3): one paragraph, the facts one per line

    private var readCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Sundial's read").sc(13, 18, 600, SCC.mu)
            // 21 Dec: the server's read with money in it (why the account moved), else the old read
            Text(M(r.today?.saidH ?? r.said ?? "")).scP(20, 26, 600, tr: -0.015).fixedSize(horizontal: false, vertical: true)
            let facts = r.facts ?? []
            let legs = r.today?.legs ?? []
            if !facts.isEmpty || !legs.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
                    if !legs.isEmpty {
                        HStack(alignment: .firstTextBaseline, spacing: 8) {
                            Circle().fill((r.today?.usd ?? 0) < 0 ? SCC.red : SCC.grn).frame(width: 6, height: 6)
                                .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 5 }
                            Text(legLine(legs)).scP(15, 20, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
                        }
                        .accessibilityElement(children: .combine)
                    }
                    ForEach(Array(facts.enumerated()), id: \.offset) { _, x in
                        HStack(alignment: .firstTextBaseline, spacing: 8) {
                            Circle().fill(tone(x.tone)).frame(width: 6, height: 6)
                                .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 5 }
                            (Text(x.l + " ") + Text(x.v).font(f(15, 600, tab: false)).foregroundStyle(SCC.ink))
                                .scP(15, 20, 400, SCC.mu)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
                .padding(.top, 4)
            }
        }
        .padding(20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .scCard(28)
    }

    private func tone(_ t: String?) -> Color {
        switch t { case "grn": SCC.grn; case "amb": SCC.amb; case "red": SCC.red; default: SCC.mu }
    }

    /// "Today by leg Shares −$3.2K · Calls bought −$2.9K · …": the labels quiet, the dollars ink and semibold
    private func legLine(_ legs: [SCReply.Today.Leg]) -> AttributedString {
        var out = AttributedString("Today by leg ")
        // a leg never breaks inside itself ("Puts bought −$5.9K" stays on one line): no-break spaces, and a word joiner
        // after the sign; lines break only at the dots
        for (i, x) in legs.enumerated() {
            out += AttributedString((i > 0 ? " · " : "") + x.l.replacingOccurrences(of: " ", with: "\u{00A0}") + "\u{00A0}")
            var v = AttributedString(M(SCF.hid(SCF.sgn(x.usd) + "\u{2060}" + SCF.kV(abs(x.usd)))))
            v.font = f(15, 600, tab: false); v.foregroundColor = SCC.ink
            out += v
        }
        return out
    }

    // MARK: The book (§4): the account's card full width, then the three cards one per row

    @ViewBuilder private func bookSection(_ sinceW: String, _ todayW: String) -> some View {
        let bk = r.book, chg = bk?.change ?? 0, dn = chg < 0, mo = r.month
        VStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 22) {
                HStack(alignment: .firstTextBaseline, spacing: 16) {
                    Text(r.label ?? "").sc(15, 20, 600)
                    Spacer(minLength: 0)
                    if let mo {
                        let mu = mo.usd ?? 0
                        (Text(mo.label ?? "") + Text(mo.pct.map { "  \(SCF.pc($0)) · \(M(SCF.hid(SCF.sV(mu))))" } ?? "")
                            .font(f(15, 600)).foregroundStyle(mu < 0 ? SCC.redT : SCC.grnT))
                            .sc(13, 18, 400, SCC.mu)
                    }
                }
                if let bars = mo?.bars, !bars.isEmpty {
                    VStack(spacing: 6) {
                        SCMonthBars(bars: bars, sess: r.sess ?? "")
                        HStack {
                            Text(SCF.dm(bars[0].d))
                            Spacer()
                            Text("Each bar is one day")
                            Spacer()
                            Text(todayW)
                        }
                        .sc(12, 16, 400, SCC.mu)
                        .accessibilityHidden(true)
                    }
                }
                VStack(alignment: .leading, spacing: 6) {
                    Text(M(SCF.hid("$" + SCF.cm(bk?.value ?? 0)))).sc(40, 44, 700, tr: -0.035).lineLimit(1).minimumScaleFactor(0.6)
                    HStack(alignment: .center, spacing: 7) {
                        SCTri(d: chg, s: 6)
                        (Text(SCF.sgn(chg) + M(SCF.hid("$" + SCF.cm(abs(chg)))) + (bk?.pct.map { " (\(SCF.pc($0)))" } ?? ""))
                            .foregroundStyle(dn ? SCC.redT : SCC.grnT)
                         + Text("  \(sinceW)").font(f(17, 400)).foregroundStyle(SCC.mu))
                            .sc(17, 22, 600)
                    }
                }
            }
            .padding(20)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 28, style: .continuous).fill(dn ? SCC.bkD : SCC.bkU))
            .accessibilityElement(children: .combine)
            ForEach(m.cards) { c in SCStoryCard(c: c, bets: c.groups ? m.bets : [], sinceW: sinceW, privacy: privacy) }
        }
    }

    // MARK: Book metrics (§7): one column on the phone

    private var metrics: some View {
        VStack(alignment: .leading, spacing: 12) {
            SCHead(t: "Book metrics", s: "The whole book, in plain words")
            VStack(spacing: 0) {
                ForEach(Array(m.metrics.enumerated()), id: \.offset) { i, row in
                    HStack(alignment: .firstTextBaseline, spacing: 16) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(row.l).sc(15, 20, 600)
                            Text(row.d).scP(13, 18, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        Text(M(row.v)).sc(15, 20, 600).multilineTextAlignment(.trailing)
                            .frame(maxWidth: 160, alignment: .trailing).fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(.vertical, 14)
                    .overlay(alignment: .top) { if i > 0 { SCHairline() } }
                    .accessibilityElement(children: .combine)
                }
            }
            .padding(.horizontal, 20).padding(.vertical, 4)
            .scCard(24)
        }
    }
}

// MARK: - The book's parts

/// The month, one bar per trading day on a baseline: up days rise, down days hang; today's in colour.
private struct SCMonthBars: View {
    let bars: [SCReply.Month.Bar]
    let sess: String
    var body: some View {
        let H: CGFloat = 104
        let mxU = max(0.4, bars.map { $0.pct ?? 0 }.max() ?? 0), mxD = max(0.4, bars.map { -($0.pct ?? 0) }.max() ?? 0)
        let base = CGFloat(mxU / (mxU + mxD)) * H
        HStack(spacing: 5) {
            ForEach(Array(bars.enumerated()), id: \.offset) { i, b in
                let x = b.pct ?? 0, h = max(2, CGFloat(abs(x) / (mxU + mxD)) * H)
                let last = i == bars.count - 1 && b.d == sess
                Color.clear
                    .frame(maxWidth: .infinity)
                    .overlay(alignment: .top) {
                        if b.pct != nil {
                            RoundedRectangle(cornerRadius: 2, style: .continuous).fill(last ? (x < 0 ? SCC.red : SCC.grn) : SCC.old)
                                .frame(height: h).offset(y: x >= 0 ? base - h : base)
                        }
                    }
            }
        }
        .frame(height: H)
        .background(alignment: .top) { Rectangle().fill(SCC.hair2).frame(height: 1).offset(y: base) }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("The month so far, day by day: " + bars.map { $0.pct.map { SCF.pc($0) } ?? "no report yet" }.joined(separator: ", "))
    }
}

/// One of the top cards (§4.2, 18 Dec final): title with today's change, one or two big numbers, the 10 pt bar on the
/// value of all shares, two smaller numbers, then a hairline and what they add up to. Real bets lists its groups (one a
/// row on the phone): the bet's colour, "Moves with X", its share and the other names. Green is good news.
private struct SCStoryCard: View {
    let c: SCCard
    let bets: [SCModel.Bet]
    let sinceW: String
    let privacy: Bool
    @Environment(\.dynamicTypeSize) private var dts
    @Environment(\.sTypeScales) private var scales
    private func M(_ s: String) -> String { scMask(s, privacy) }
    private func col(_ t: Int, _ none: Color) -> Color { t > 0 ? SCC.grnT : t < 0 ? SCC.redT : none }

    var body: some View {
        let f = SCFont(dts: dts, on: scales)
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(c.title).sc(15, 20, 600).lineLimit(1)
                Spacer(minLength: 0)
                if let td = c.td {
                    (Text(sinceW) + Text("  " + M(td)).font(f(13, 600)).foregroundStyle(col(c.tdTone, SCC.ink)))
                        .sc(13, 18, 400, SCC.mu)
                        .lineLimit(1)
                }
            }
            HStack(alignment: .bottom, spacing: 10) {
                ForEach(c.big, id: \.l) { p in big(p) }
                if c.big.count == 1 { Color.clear.frame(maxWidth: .infinity, maxHeight: 1) }
            }
            if let b = c.bar {
                GeometryReader { g in
                    HStack(spacing: 0) {
                        Rectangle().fill(SCC.bar(b.ac)).frame(width: g.size.width * b.a)
                        Rectangle().fill(SCC.bar(b.bc)).frame(width: g.size.width * b.b)
                        Rectangle().fill(SCC.bar(b.rest))
                    }
                }
                .frame(height: 10)
                .background(SCC.trk)
                .clipShape(RoundedRectangle(cornerRadius: 5, style: .continuous))
                .accessibilityHidden(true)
            }
            if !c.x.isEmpty {
                HStack(alignment: .top, spacing: 16) {
                    ForEach(c.x, id: \.l) { y in
                        VStack(alignment: .leading, spacing: 1) {
                            Text(y.l).scP(13, 18, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
                            (Text(M(y.v)) + Text(y.s.isEmpty ? "" : "  " + y.s).font(f(13, 500)).foregroundStyle(col(y.tone, SCC.mu)))
                                .sc(17, 24, 600, tr: -0.01)
                                .lineLimit(1).minimumScaleFactor(0.7)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
            }
            if !bets.isEmpty {
                VStack(alignment: .leading, spacing: 14) {
                    ForEach(bets) { b in
                        VStack(alignment: .leading, spacing: 2) {
                            HStack(spacing: 8) {
                                RoundedRectangle(cornerRadius: 2, style: .continuous).fill(SCC.bet(b.hue)).frame(width: 8, height: 8)
                                Text(b.title).sc(12, 16, 400, SCC.mu).lineLimit(1)
                            }
                            Text(SCF.p1(b.money)).sc(18, 24, 600, tr: -0.015)
                            Text(b.list.isEmpty ? "No other names" : b.list).scP(12, 16, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .accessibilityElement(children: .combine)
                    }
                }
            }
            (Text(M(c.res)).font(f(15, 600, tab: false)).foregroundStyle(SCC.ink) + Text("  " + M(c.resS)))
                .scP(15, 20, 400, SCC.mu)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 12)
                .overlay(alignment: .top) { SCHairline() }
        }
        .padding(.horizontal, 20).padding(.vertical, 18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .scCard(24)
        .accessibilityElement(children: .combine)
    }

    private func big(_ p: SCPair) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(p.l).scP(13, 18, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
            Text(M(p.v)).sc(22, 28, 700, tr: -0.02).lineLimit(1).minimumScaleFactor(0.6)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - Every position (§5): five chips, one row of cards, the opened position under it

private struct SCEvery: View {
    let m: SCModel
    let hedge: SCHedgeCard?
    let privacy: Bool
    /// called when a position opens, so the page can bring the row and the position into view
    let opened: () -> Void
    @State private var f: SCFilter = .all
    @State private var open: String?
    /// bumps on every open, so the opened position's parts rise in again
    @State private var k = 0
    @Environment(\.accessibilityReduceMotion) private var reduce

    var body: some View {
        let shown = m.shown(f), op = open.flatMap { t in m.every.first { $0.n.t == t } }
        VStack(alignment: .leading, spacing: 12) {
            SCHead(t: "Every position", s: f == .iv ? m.ivSub : m.everySub)
            TodoFlow(spacing: 6) {
                chip(.all, "All", "\(m.every.count)")
                chip(.sell, "Up enough to sell calls", "\(m.shown(.sell).count)")
                chip(.buy, "Down enough to buy", "\(m.shown(.buy).count)")
                chip(.out, "Delta outside range", "\(m.shown(.out).count)")
                chip(.iv, "IV", "richest \(m.ivList.count)")
            }
            .id("sc-row")
            if shown.isEmpty {
                Text(empty).sc(15, 20, 400, SCC.mu).padding(.vertical, 14)
            }
            if !shown.isEmpty || hedge != nil {
                ScrollView(.horizontal) {
                    HStack(alignment: .top, spacing: 12) {
                        // the QQQ hedge leads the row whatever chip is picked; it stretches to the tallest card's height
                        if let hedge { SCHedgeSlot(h: hedge, privacy: privacy) }
                        ForEach(Array(shown.enumerated()), id: \.element.id) { i, p in
                            SCEveryCard(p: p, m: m, iv: f == .iv ? i : nil, of: shown.count, on: open == p.n.t, privacy: privacy) { pick(p.n.t) }
                        }
                    }
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.vertical, 6)
                    .scrollTargetLayout()
                }
                .scrollIndicators(.hidden)
                .scrollTargetBehavior(.viewAligned)
                .contentMargins(.horizontal, 16, for: .scrollContent)
                .padding(.horizontal, -16)
                .padding(.vertical, -6)
            }
            if let op {
                SCOpen(p: op, privacy: privacy)
                    .id("\(op.n.t)-\(k)")
                    .padding(.top, 4)
            }
        }
        .onChange(of: f) { _, nf in
            // a chip that hides the open card closes its position too
            if let o = open, !m.shown(nf).contains(where: { $0.n.t == o }) { open = nil }
        }
    }

    private var empty: String {
        switch f {
        case .all: "No positions."
        case .sell: "Nothing is up past its line today."
        case .buy: "Nothing is down past its line today."
        case .out: "Every delta is in its range."
        case .iv: "No volatility read yet."
        }
    }

    private func pick(_ t: String) {
        let on = open != t
        withAnimation(reduce ? nil : .easeOut(duration: 0.22)) { open = on ? t : nil }
        k += 1
        if on { opened() }
    }

    /// A chip (§5.3): ink when chosen, the track colour when not; its count lighter.
    private func chip(_ c: SCFilter, _ l: String, _ n: String) -> some View {
        let on = f == c
        return Button { withAnimation(reduce ? nil : .easeOut(duration: 0.2)) { f = c } } label: {
            (Text(l) + Text("  " + n).fontWeight(.regular).foregroundStyle((on ? SCC.card : SCC.ink).opacity(0.7)))
                .sc(13, 18, 600, on ? SCC.card : SCC.ink).lineLimit(1).fixedSize()
                .padding(.horizontal, 14).frame(minHeight: 36)
                .background(Capsule().fill(on ? SCC.ink : SCC.trk))
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Show \(l), \(n)")
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

/// The QQQ hedge's slot at the front of Every position (design 2026-12-21, "Sundial hedge card", looks F, F1, F2; the
/// web's HedgeSlot): one flat blue in light and dark, one position card wide and as tall as the row. Short and calls open
/// = two small cards stacked, the short on top; one leg = one full card laid out like a position card so the big Delta
/// lines up. It only shows: no tap, counts in no chip, bet, max loss or range.
private struct SCHedgeSlot: View {
    let h: SCHedgeCard
    let privacy: Bool
    @Environment(\.dynamicTypeSize) private var dts
    @Environment(\.sTypeScales) private var scales
    private func M(_ s: String) -> String { scMask(s, privacy) }
    private static let blue = S.dyn(0x2B63F0, 0x2B63F0), white = S.dyn(0xFFFFFF, 0xFFFFFF)
    private static let mu = white.opacity(0.74), hl = white.opacity(0.26), seg = white.opacity(0.28)
    private static let gain = S.dyn(0xBFF5CF, 0xBFF5CF), loss = S.dyn(0xFFC2C2, 0xFFC2C2)
    private static func res(_ v: Double?) -> Color { guard let v, v != 0 else { return white }; return v > 0 ? gain : loss }

    var body: some View {
        // the row is as tall as its tallest card (the slot's parts give way first); at larger text, if the pair needs
        // more, the row grows rather than the slot spilling under it
        slot(scales ? SDynamic.scaled(284, dts) : 284)
    }

    private func slot(_ w: CGFloat) -> some View {
        Group {
            switch h.kind {
            case .pair:
                VStack(spacing: 8) {
                    small(h.st, h.st2, strip: true, "QQQ short", down: true,
                          (fact("Short", "\(h.shares) shares", h.at), fact("Since opened", M(h.sSince), "today \(M(h.sToday))", Self.res(h.sSinceV))),
                          h.sDelta, "Ends", h.end)
                    small("\(h.kindC) held with it", "expire \(h.exW)", strip: false, "QQQ \(h.kindW)", down: !h.up,
                          (fact(h.kindC, "\(h.nC) at \(h.kW)", "worth \(M(h.worth))"), fact("Since opened", M(h.cSince), "paid \(M(h.paid))", Self.res(h.cSinceV))),
                          h.cDelta, "Together", h.together)
                }
            case .short:
                full(h.st, h.st2, strip: true, "QQQ short", down: true,
                     [fact("Since opened", M(h.sSince), h.sSinceW, Self.res(h.sSinceV)), fact("Today", M(h.sToday), h.move, Self.res(h.sTodayV)),
                      fact("Short", h.shares, h.at), fact("QQQ now", h.qNow, h.rule)],
                     h.sDelta, "shares short", [("Ends", h.end, h.endNote), ("Calls held with it", "None", "")])
            case .calls:
                full("\(h.kindC) only", "expire \(h.exW)", strip: false, "QQQ \(h.kindW)", down: !h.up,
                     [fact("Since opened", M(h.cSince), h.cSinceW, Self.res(h.cSinceV)), fact("Today", M(h.cToday), h.move, Self.res(h.cTodayV)),
                      fact("\(h.kindC) held", h.nC, h.heldNote), fact("Worth", M(h.worth), "paid \(M(h.paid))")],
                     h.cDelta, "shares, from the \(h.nC) \(h.kindW)", [("Expire", h.exW, h.exNote), ("Short", "None", " open")])
            }
        }
        .frame(width: w)
        .frame(maxHeight: .infinity, alignment: .top)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(M(h.aria))
    }

    private struct Fact { let l: String, v: String, note: String, c: Color }
    private func fact(_ l: String, _ v: String, _ note: String, _ c: Color = SCHedgeSlot.white) -> Fact { Fact(l: l, v: v, note: note, c: c) }

    private func status(_ a: String, _ b: String) -> some View {
        (Text(a) + Text(" / ").fontWeight(.regular).foregroundStyle(Self.mu) + Text(b).foregroundStyle(Self.mu))
            .sc(13, 18, 600, Self.white).lineLimit(1).minimumScaleFactor(0.8)
    }
    /// the rule's 20 sessions: gone ones white; on a calls-only card the space stays, empty
    private func strip(_ show: Bool) -> some View {
        HStack(spacing: 3) {
            ForEach(0..<SCHedgeCard.days, id: \.self) { i in Capsule().fill(i < h.gone ? Self.white : Self.seg).frame(height: 6) }
        }
        .opacity(show ? 1 : 0)
    }
    private func name(_ nm: String, down: Bool, big: Bool) -> some View {
        let d: CGFloat = big ? 36 : 32, s: CGFloat = big ? 18 : 16
        return HStack(spacing: 12) {
            Text(nm).sc(big ? 26 : 24, 32, 600, Self.white, tr: -0.02).lineLimit(1).minimumScaleFactor(0.8)
            Spacer(minLength: 0)
            Circle().fill(Self.white).frame(width: d, height: d)
                .overlay {
                    SCArrow(down: down).stroke(Self.blue, style: StrokeStyle(lineWidth: (big ? 2.2 : 2.4) * s / 24, lineCap: .round, lineJoin: .round))
                        .frame(width: s, height: s)
                }
                .accessibilityHidden(true)
        }
    }
    /// a fact as on a position card: label, value, note
    private func factView(_ f: Fact) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(f.l).sc(12, 16, 400, Self.mu)
            Text(f.v).sc(18, 24, 600, f.c, tr: -0.015).padding(.top, 2)
            Text(f.note).sc(12, 16, 400, Self.mu)
        }
        .lineLimit(1).minimumScaleFactor(0.75)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
    private func card(_ r: CGFloat) -> some View { RoundedRectangle(cornerRadius: r, style: .continuous).fill(Self.blue) }

    /// One of the pair: status, name, two facts, then Delta and one more figure on a line. The phone's position card is
    /// about 448 pt tall (the web's 478), so the pair sits a little tighter than the design (16/14 in, 10 between parts)
    /// to stay one card tall; what is left over goes above the line.
    private func small(_ a: String, _ b: String, strip withStrip: Bool, _ nm: String, down: Bool, _ fs: (Fact, Fact), _ d: String, _ rl: String, _ rv: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 10) {
                VStack(alignment: .leading, spacing: 6) {
                    status(a, b)
                    if withStrip { strip(true) }
                }
                name(nm, down: down, big: false)
                HStack(alignment: .top, spacing: 14) { factView(fs.0); factView(fs.1) }
            }
            Spacer(minLength: 8)
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text("Delta").sc(13, 18, 400, Self.mu)
                    Text(d).sc(26, 32, 600, Self.white, tr: -0.03)
                }
                Spacer(minLength: 0)
                (Text(rl + " ").foregroundStyle(Self.mu) + Text(rv).fontWeight(.semibold)).sc(14, 20, 400, Self.white)
            }
            .lineLimit(1).minimumScaleFactor(0.8)
            .padding(.top, 8)
            .overlay(alignment: .top) { Rectangle().fill(Self.hl).frame(height: 1) }
        }
        .padding(EdgeInsets(top: 16, leading: 26, bottom: 14, trailing: 26))
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(card(24))
    }

    /// One leg alone: a full card laid out on the phone's position card (26 in, status and name 12 apart, 16 to the facts,
    /// the line where the card's lower block starts, 22 to Delta, rows 10 below), so the big Delta lines up beside it.
    private func full(_ a: String, _ b: String, strip withStrip: Bool, _ nm: String, down: Bool, _ fs: [Fact], _ d: String, _ ds: String, _ rows: [(String, String, String)]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 16) {
                VStack(alignment: .leading, spacing: 12) {
                    VStack(alignment: .leading, spacing: 8) {
                        status(a, b)
                        strip(withStrip)
                    }
                    name(nm, down: down, big: true)
                }
                Grid(alignment: .leading, horizontalSpacing: 14, verticalSpacing: 16) {
                    GridRow { factView(fs[0]); factView(fs[1]) }
                    GridRow { factView(fs[2]); factView(fs[3]) }
                }
            }
            // 4 to the line (the card has 22, but the strip and the 36 pt mark sit 18 taller than its status and logo)
            .padding(EdgeInsets(top: 26, leading: 26, bottom: 4, trailing: 26))
            VStack(alignment: .leading, spacing: 0) {
                Text("Delta").sc(13, 18, 400, Self.mu)
                Text(d).sc(60, 60, 600, Self.white, tr: -0.04).lineLimit(1).minimumScaleFactor(0.5)
                Text(ds).sc(13, 18, 400, Self.mu).lineLimit(1).padding(.top, 4)
                VStack(spacing: 3) {
                    ForEach(rows, id: \.0) { r in
                        HStack(spacing: 10) {
                            Text(r.0).sc(14, 20, 400, Self.mu)
                            Spacer(minLength: 0)
                            (Text(r.1).fontWeight(.semibold) + Text(r.2).foregroundStyle(Self.mu)).sc(14, 20, 400, Self.white)
                        }
                        .lineLimit(1).minimumScaleFactor(0.8)
                    }
                }
                .padding(.top, 10)
            }
            .padding(.top, 22)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(alignment: .top) { Rectangle().fill(Self.hl).frame(height: 1) }
            .padding(EdgeInsets(top: 0, leading: 26, bottom: 24, trailing: 26))
            // a taller row's spare room goes under the rows, so the line and the big Delta stay level with the cards
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(card(28))
    }
}

/// The hedge's mark, drawn on a 24 grid: down-right for the short, up-right for calls.
private struct SCArrow: Shape {
    let down: Bool
    func path(in r: CGRect) -> Path {
        let k = r.width / 24, P = { (x: CGFloat, y: CGFloat) in CGPoint(x: r.minX + x * k, y: r.minY + y * k) }
        var p = Path()
        if down {
            p.move(to: P(7, 7)); p.addLine(to: P(17, 17))
            p.move(to: P(17, 9)); p.addLine(to: P(17, 17)); p.addLine(to: P(9, 17))
        } else {
            p.move(to: P(7, 17)); p.addLine(to: P(17, 7))
            p.move(to: P(9, 7)); p.addLine(to: P(17, 7)); p.addLine(to: P(17, 15))
        }
        return p
    }
}

/// Logo colours for the Every position cards (§5.5): the card is a pastel of the logo's main colour, its bottom a stronger
/// shade; every label and note is the soft shade (no grey on a card); a delta out of range, or rich IV, is the deep shade,
/// never red. A black or grey logo, or a name not listed, gives a neutral grey card. Add a ticker here when it joins the
/// book (and on the web).
enum SCBrand {
    static let hex: [String: UInt32] = [
        "NVDA": 0x76B900, "ADBE": 0xEB1000, "INTU": 0x236CFF, "CVS": 0xCC0000, "ACN": 0xA100FF, "PYPL": 0x003087, "OXY": 0xD52B1E,
        "AVGO": 0xCC092F, "CRM": 0x00A1E0, "GOOGL": 0x4285F4, "ANT": 0xD97757, "SNDK": 0xED1C24, "CCJ": 0x0066B3, "BABA": 0xFF6A00,
        "FIS": 0x5BAE3A, "LULU": 0xD31334, "NFLX": 0xE50914, "NKE": 0x444444, "PEP": 0x004B93, "SPCX": 0x3A3F4A, "TLT": 0x444444,
        "UBER": 0x3A3A3A, "KO": 0xF40009, "SCHW": 0x00A0DF,
    ]
    private static func mix(_ a: UInt32, _ b: UInt32, _ k: Double) -> UInt32 {
        let ch = { (x: UInt32, sh: UInt32) in Double((x >> sh) & 0xFF) }
        return [16, 8, 0].reduce(UInt32(0)) { acc, sh in acc | (UInt32((ch(a, UInt32(sh)) * k + ch(b, UInt32(sh)) * (1 - k)).rounded()) << UInt32(sh)) }
    }
    private static func c(_ t: String) -> UInt32 { hex[t] ?? 0x444444 }
    static func top(_ t: String) -> Color { S.dyn(mix(c(t), 0xFFFFFF, 0.10), mix(c(t), 0x141414, 0.16)) }
    static func bottom(_ t: String) -> Color { S.dyn(mix(c(t), 0xFFFFFF, 0.20), mix(c(t), 0x141414, 0.28)) }
    static func deep(_ t: String) -> Color { S.dyn(mix(c(t), 0x101010, 0.58), mix(c(t), 0xFFFFFF, 0.36)) }
    static func soft(_ t: String) -> Color { S.dyn(mix(c(t), 0x1A1A1A, 0.38), mix(c(t), 0xFFFFFF, 0.42)) }
    static func ink(_ tone: SCTone, _ t: String) -> Color {
        switch tone { case .ink: SCC.ink; case .deep: deep(t); case .soft: soft(t); case .good(let x): SCC.good(x) }
    }
}

/// The status line (§5.5) on a card and on the opened position: plain words, no pill. A plain status is the soft shade;
/// a callout (Short, Below range, Above range, Rich IV) the text colour. Today's signal follows a slash.
private struct SCStatusLine: View {
    let st: String
    let strong: Bool
    let sig: String?
    let soft: Color
    /// Need to act leads the line in the card's deep shade and stands in for the day's signal
    var act: Color? = nil
    var body: some View {
        HStack(spacing: 8) {
            if let act {
                Text("Need to act").sc(13, 18, 600, act)
                Text("/").sc(13, 18, 400, soft).accessibilityHidden(true)
            }
            Text(st).sc(13, 18, 600, strong ? SCC.ink : soft)
            if act == nil, let sig {
                Text("/").sc(13, 18, 400, soft).accessibilityHidden(true)
                Text(sig).sc(13, 18, 600)
            }
        }
        .lineLimit(1)
        .frame(minHeight: 18)
    }
}

/// One position card (§5.5): 284 wide, taller than wide, the logo's colour. Top: status, name, price and logo, four
/// facts two by two. Bottom: the share delta (or, in the IV view, IV against its usual) as the largest thing, then two
/// rows: Range and Calls protect (Read and Delta in the IV view). Open: a 2 pt ring and a 2 pt lift.
private struct SCEveryCard: View {
    let p: SCPos
    let m: SCModel
    /// the card's place in the IV view, or nil
    let iv: Int?
    let of: Int
    let on: Bool
    let privacy: Bool
    let tap: () -> Void
    @Environment(\.dynamicTypeSize) private var dts
    @Environment(\.sTypeScales) private var scales
    private func M(_ s: String) -> String { scMask(s, privacy) }
    var body: some View {
        let n = p.n, soft = SCBrand.soft(n.t), deep = SCBrand.deep(n.t)
        let w: CGFloat = scales ? SDynamic.scaled(284, dts) : 284
        let x = ((p.ivX ?? 0) * 10).rounded() / 10, rich = iv != nil && x >= m.richAt
        let st = iv.map { "\($0 + 1) of \(of)" + (rich ? " · Rich IV" : "") } ?? p.cZone
        Button(action: tap) {
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 16) {
                    VStack(alignment: .leading, spacing: 12) {
                        SCStatusLine(st: st, strong: iv == nil ? p.cCallout : rich, sig: p.cSig, soft: soft, act: iv == nil && p.near?.act == true ? deep : nil)
                        HStack(spacing: 10) {
                            // Nik, 18 Dec: the live share price beside the name, smaller, in the soft shade
                            HStack(alignment: .firstTextBaseline, spacing: 8) {
                                Text(n.name).sc(26, 32, 600, tr: -0.02).lineLimit(1).minimumScaleFactor(0.7)
                                if n.px > 0 { Text(SCF.px(n.px)).sc(15, 20, 500, soft).lineLimit(1).fixedSize() }
                            }
                            Spacer(minLength: 0)
                            IncLogo(t: n.t, size: 32, ratio: 0.74, ring: true)
                        }
                    }
                    Grid(alignment: .leading, horizontalSpacing: 14, verticalSpacing: 16) {
                        GridRow {
                            fact("Since bought", p.since.map { SCF.pc($0) } ?? "None", p.since.map { SCC.good($0) } ?? soft, M(p.cSinceUsd), soft)
                            fact("Today", SCF.pc(n.mv), SCC.good(n.mv), M(p.cTodayUsd), soft)
                        }
                        GridRow {
                            fact("Calls sold", SCF.cm(Double(n.sold)), SCC.ink, p.cCallsSub, soft)
                            fact("Calls worth now", M(p.cWorth), SCC.ink, M(p.cSoldFor), soft)
                        }
                    }
                }
                .padding(EdgeInsets(top: 26, leading: 26, bottom: 22, trailing: 26))
                VStack(alignment: .leading, spacing: 0) {
                    Text(iv == nil ? "Delta" : "IV against its usual").sc(13, 18, 400, soft)
                    Text(iv == nil ? p.cDelta : String(format: "%.1f×", x))
                        .sc(60, 60, 600, (iv == nil ? p.cBad : rich) ? deep : SCC.ink, tr: -0.04).lineLimit(1).minimumScaleFactor(0.5)
                    Text(iv == nil ? p.cOf : p.ivNow).sc(13, 18, 400, soft).padding(.top, 4)
                    VStack(spacing: 3) {
                        if iv != nil {
                            line("Read", m.ivRead(x), SCC.ink, "", soft)
                            line("Delta", p.cDelta, SCC.ink, n.sh > 0 ? "of \(SCF.cm(n.sh))" : "from the calls", soft)
                        } else {
                            line(p.cRange == nil ? "No range:" : "Range · \(["less": "Less", "more": "More"][p.n.delta?.lean ?? ""] ?? "Normal")", p.cRange ?? "no shares held", SCC.ink, "", soft)
                            line("Calls protect", p.prot.v, p.prot.zero ? soft : SCC.ink, M(p.prot.card), soft)
                        }
                    }
                    .padding(.top, 10)
                }
                .padding(EdgeInsets(top: 22, leading: 26, bottom: 24, trailing: 26))
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(SCBrand.bottom(n.t))
            }
            .frame(width: w, alignment: .leading)
            .scCard(28, fill: SCBrand.top(n.t))
            .overlay {
                if on { RoundedRectangle(cornerRadius: 30, style: .continuous).strokeBorder(SCC.ink, lineWidth: 2).padding(-2) }
            }
            .offset(y: on ? -2 : 0)
            .contentShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(n.name)\(n.px > 0 ? ", " + SCF.px(n.px) : ""), \(iv.map { "number \($0 + 1) by IV, \(String(format: "%.1f", x)) times its usual, \(m.ivRead(x))" } ?? p.cZone)\(p.cSig.map { ", \($0)" } ?? ""), \(p.since.map { SCF.pc($0) } ?? "none") since bought, \(SCF.pc(n.mv)) today, \(SCF.plural(n.sold, "call", "calls")) sold, delta \(p.cDelta)\(p.cRange.map { ", range \($0)" } ?? ""), calls protect \(p.prot.v), \(p.near.map { "nearest call sold \(SCF.kS($0.k)), \($0.away) away, \($0.days) days left, \($0.act ? "need to act: add \($0.add) shares" : $0.st)" } ?? "no calls sold"). \(on ? "Close" : "Open") the position")
        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
    }

    /// One fact: a soft label, one number, a soft note.
    private func fact(_ l: String, _ v: String, _ c: Color, _ note: String, _ soft: Color) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(l).sc(12, 16, 400, soft)
            Text(v).sc(18, 24, 600, c, tr: -0.015).padding(.top, 2)
            Text(note).sc(12, 16, 400, soft)
        }
        .lineLimit(1).minimumScaleFactor(0.75)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// A row under the big number: the label left, the value (600) and its note right.
    private func line(_ l: String, _ v: String, _ vc: Color, _ note: String, _ soft: Color) -> some View {
        HStack(spacing: 10) {
            Text(l).sc(14, 20, 400, soft)
            Spacer(minLength: 0)
            (Text(v).fontWeight(.semibold).foregroundStyle(vc) + Text(note.isEmpty ? "" : "  " + note).foregroundStyle(soft))
                .sc(14, 20, 400, soft)
        }
        .lineLimit(1).minimumScaleFactor(0.8)
    }
}

// MARK: - The opened position (§8, phone): head, ladder, the four columns two by two, the foot of seven facts

private struct SCOpen: View {
    let p: SCPos
    let privacy: Bool
    @State private var up = false
    @Environment(\.accessibilityReduceMotion) private var reduce
    private func M(_ s: String) -> String { scMask(s, privacy) }

    var body: some View {
        let n = p.n, soft = SCBrand.soft(n.t)
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 20) {
                VStack(alignment: .leading, spacing: 10) {
                    SCStatusLine(st: p.cZone, strong: p.cCallout, sig: p.cSig, soft: soft, act: p.near?.act == true ? SCBrand.deep(p.n.t) : nil)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(n.name).sc(26, 32, 600, tr: -0.02).lineLimit(1).minimumScaleFactor(0.7)
                        if let w = n.why2, !w.isEmpty { Text(w).scP(15, 20, 400, soft).fixedSize(horizontal: false, vertical: true) }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                IncLogo(t: n.t, size: 44, ratio: 0.74, ring: true)
            }
            .padding(EdgeInsets(top: 22, leading: 16, bottom: 18, trailing: 16))
            .accessibilityElement(children: .combine)
            VStack(alignment: .leading, spacing: 22) {
                SCLadder(p: p, soft: soft).rise(up, 0.06, reduce)
                Grid(alignment: .topLeading, horizontalSpacing: 16, verticalSpacing: 20) {
                    GridRow { col(0, soft); col(1, soft) }
                    GridRow { col(2, soft); col(3, soft) }
                }
                .rise(up, 0.10, reduce)
                Grid(alignment: .topLeading, horizontalSpacing: 24, verticalSpacing: 20) {
                    ForEach(0..<((p.foot.count + 1) / 2), id: \.self) { i in
                        GridRow {
                            foot(p.foot[2 * i], soft)
                            if 2 * i + 1 < p.foot.count { foot(p.foot[2 * i + 1], soft) } else { Color.clear.frame(height: 1) }
                        }
                    }
                }
                .padding(EdgeInsets(top: 20, leading: 16, bottom: 22, trailing: 16))
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(SCBrand.bottom(n.t))
                .padding(EdgeInsets(top: 0, leading: -16, bottom: -20, trailing: -16))
                .rise(up, 0.14, reduce)
            }
            .padding(EdgeInsets(top: 0, leading: 16, bottom: 20, trailing: 16))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .scCard(28, fill: SCBrand.top(n.t))
        .rise(up, 0, reduce)
        .onAppear { up = true }
    }

    @ViewBuilder private func col(_ i: Int, _ soft: Color) -> some View {
        if i < p.cols.count {
            let c = p.cols[i]
            VStack(alignment: .leading, spacing: 3) {
                Text(c.l).sc(12, 16, 400, soft)
                Text(M(c.a)).sc(18, 24, 600, tr: -0.015).fixedSize(horizontal: false, vertical: true)
                if !c.res.isEmpty {
                    HStack(spacing: 6) {
                        SCTri(d: c.x ?? 0, s: 5)
                        Text(M(c.res)).sc(15, 20, 600, c.x.map { SCC.good($0) } ?? SCC.ink).fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
        } else {
            Color.clear.frame(height: 1)
        }
    }

    private func foot(_ x: SCFoot, _ soft: Color) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(x.l).sc(12, 16, 400, soft)
            Text(M(x.v)).sc(26, 32, 600, SCBrand.ink(x.tone, p.n.t), tr: -0.025).padding(.top, 2).minimumScaleFactor(0.7)
            Text(M(x.s)).sc(12, 16, 400, soft)
        }
        .lineLimit(1)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

private extension View {
    /// §10: a part of the opened position rises 6 pt as it fades in, after the panel; nothing moves under reduced motion.
    func rise(_ up: Bool, _ delay: Double, _ reduce: Bool) -> some View {
        opacity(up || reduce ? 1 : 0)
            .offset(y: up || reduce ? 0 : 6)
            .animation(reduce ? nil : .timingCurve(0.2, 0.7, 0.2, 1, duration: 0.34).delay(delay), value: up)
    }
}

/// The phone's position line (§8): the same levels as a ladder, highest price on top, 42 pt rows, a ring on a vertical
/// rail; the rail is the band between the put and the first call, a hairline outside it. Not to scale, so nothing collides.
private struct SCLadder: View {
    let p: SCPos
    let soft: Color
    var body: some View {
        let nc = p.n.mv < 0 ? SCC.red : p.n.mv > 0 ? SCC.grn : SCC.ink
        VStack(spacing: 0) {
            ForEach(Array(p.ladder.enumerated()), id: \.offset) { _, m in
                HStack(spacing: 12) {
                    Color.clear.frame(width: 20, height: 1)
                    Text(m.l1).sc(m.now ? 17 : 15, 20, m.now ? 700 : 500).lineLimit(1).minimumScaleFactor(0.75)
                    Spacer(minLength: 8)
                    Text(m.l2).scP(13, 18, 400, soft).lineLimit(1).minimumScaleFactor(0.8)
                }
                .frame(minHeight: 42)
                .background(alignment: .leading) {
                    ZStack {
                        VStack(spacing: 0) {
                            Rectangle().fill(rail(m.ra)).frame(width: 1.5)
                            Rectangle().fill(rail(m.rb)).frame(width: 1.5)
                        }
                        if m.now {
                            Circle().fill(nc.opacity(0.2)).frame(width: 22, height: 22)
                            Circle().fill(nc).frame(width: 12, height: 12)
                        } else if m.own == 3 {
                            Capsule().fill(SCC.ink2).frame(width: 2, height: 12)
                        } else if m.own == 1 {
                            Circle().fill(SCC.ink).frame(width: 10, height: 10)
                        } else {
                            Circle().fill(SCC.card).frame(width: 10, height: 10)
                                .overlay(Circle().strokeBorder(SCC.ink, lineWidth: 2))
                        }
                    }
                    .frame(width: 20)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(p.ladderAl)
    }
    private func rail(_ k: Int) -> Color { k == 1 ? SCC.band : k == 2 ? SCC.hair2 : .clear }
}

// MARK: - Allocation (§6): one tree map by bet, 400 pt tall; a tap on a bet or a tile singles it out, nothing animates

private struct SCAllocation: View {
    let m: SCModel
    @State private var sel: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            SCHead(t: "Allocation", s: "A bigger tile is a bigger share. A colour is one bet: names that move together.")
            VStack(alignment: .leading, spacing: 22) {
                Text(m.alHead).scP(17, 22, 600, tr: -0.01).fixedSize(horizontal: false, vertical: true)
                treeMap
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(m.bets) { b in betRow(b) }
                    Text(m.alNote).scP(13, 18, 400, SCC.mu).fixedSize(horizontal: false, vertical: true).padding(.top, 10)
                }
                .padding(.top, 8)
                .overlay(alignment: .top) { SCHairline() }
            }
            .padding(20)
            .scCard(24)
        }
    }

    private func pick(_ id: String) { sel = sel == id ? nil : id }

    private var treeMap: some View {
        GeometryReader { g in
            let sx = (g.size.width + 3) / SCModel.tmW, sy = (SCModel.tmH + 3) / SCModel.tmH
            ZStack(alignment: .topLeading) {
                ForEach(m.tiles) { t in
                    let r = CGRect(x: t.r.minX * sx - 1.5, y: t.r.minY * sy - 1.5, width: t.r.width * sx, height: t.r.height * sy)
                    let big = t.size == 2
                    let fs: CGFloat = big ? 13 : 9.5, lh: CGFloat = big ? 16 : 12.5
                    ZStack(alignment: .bottomLeading) {
                        RoundedRectangle(cornerRadius: min(r.width, r.height) < 26 ? 5 : 8, style: .continuous).fill(SCC.bet(t.hue))
                        if t.size >= 0 {
                            VStack(alignment: .leading, spacing: 0) {
                                Text(t.nm).font(.inter(fs, 600)).lineLimit(1).minimumScaleFactor(0.7).frame(height: lh)
                                if !t.v.isEmpty { Text(t.v).font(.inter(fs, 500, tabular: true)).opacity(0.8).lineLimit(1).minimumScaleFactor(0.7).frame(height: lh) }
                            }
                            .foregroundStyle(t.own ? SCC.ownfg : SCC.onHue)
                            .padding(.horizontal, big ? 11 : 4).padding(.vertical, big ? 9 : t.size == 1 ? 4 : 2)
                        }
                    }
                    .padding(1.5)
                    .frame(width: r.width, height: r.height)
                    .contentShape(Rectangle())
                    .onTapGesture { pick(t.bet) }
                    .opacity(sel != nil && sel != t.bet ? 0.28 : 1)
                    .offset(x: r.minX, y: r.minY)
                }
            }
        }
        .frame(height: SCModel.tmH)
        .accessibilityHidden(true)
    }

    private func betRow(_ b: SCModel.Bet) -> some View {
        let on = sel == b.id
        return Button { pick(b.id) } label: {
            VStack(alignment: .leading, spacing: 6) {
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        RoundedRectangle(cornerRadius: 3, style: .continuous).fill(SCC.bet(b.hue)).frame(width: 12, height: 12)
                            .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 5 }
                        Text(b.title).sc(15, 20, 600).fixedSize(horizontal: false, vertical: true)
                    }
                    .layoutPriority(1)
                    Spacer(minLength: 8)
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text(SCF.p1(b.money)).sc(15, 20, 600)
                        Text("was \(SCF.p1(b.buy))").sc(13, 18, 400, SCC.mu)
                    }
                    .fixedSize()
                }
                if !b.list.isEmpty {
                    Text(b.list).scP(15, 20, 400, SCC.ink2).fixedSize(horizontal: false, vertical: true)
                }
            }
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(on ? SCC.trk : .clear))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.horizontal, -12)
        .opacity(sel != nil && !on ? 0.5 : 1)
        .accessibilityLabel("\(b.title), \(SCF.p1(b.money)) of the money, was \(SCF.p1(b.buy)) at buy\(b.list.isEmpty ? "" : ". \(b.list)")")
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}
