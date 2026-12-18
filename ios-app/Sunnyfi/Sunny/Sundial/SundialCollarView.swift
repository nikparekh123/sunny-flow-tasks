//
//  SundialCollarView.swift
//  Sunny
//
//  Sundial as the collar page on the iPhone (handoff 2026-12-16-collar, Dec 17 final: SunnyCollar.dc.html with `app`,
//  README §10). Top to bottom: the head (it scrolls with the page), Sundial's read (a paragraph, the facts one per line),
//  the book (the account's card with the month day by day, then the three-step story and Real bets, one card a row),
//  Every position (one row of cards that scrolls sideways, best since bought first; a tap opens that position below),
//  Today (names up past their own line, names down past it, then every other position as a list; any of them shows
//  the same position view, its price line as a ladder), Allocation (one tree map by bet, tap only) and Book metrics.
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
    /// the band on the tiny strip
    static let mini = S.dynA(0x212121, 0.5, 0xF2F2F2, 0.5)
    /// earlier days on the month's bars
    static let old = S.dynA(0x212121, 0.3, 0xF2F2F2, 0.34)
    /// the ten small bars before today
    static let g1 = S.dyn(0xB4B4B4, 0x5C5C5C)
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
    /// Where a tap on Every position scrolls to: a point a little above the card or row, clear of the top fade.
    func scAnchor(_ t: String) -> some View {
        background(alignment: .top) { Color.clear.frame(width: 1, height: 1).alignmentGuide(.top) { _ in 28 }.id("pos-\(t)") }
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

private let scEase: Animation = .timingCurve(0.3, 0.7, 0.2, 1, duration: 0.34)
/// A row opens in place: the height grows with the caller's ease, the view fades in a little after.
private let scOpenIn: AnyTransition = .asymmetric(insertion: .opacity.animation(.easeOut(duration: 0.25).delay(0.1)),
                                                  removal: .opacity.animation(.easeOut(duration: 0.1)))

// MARK: - The page

struct SundialCollarView: View {
    let m: SCModel
    let acct: String
    @AppStorage(BriefPrivacy.key) private var privacy = false
    @Environment(\.accessibilityReduceMotion) private var reduce
    @Environment(\.dynamicTypeSize) private var dts
    @Environment(\.sTypeScales) private var scales
    @State private var open: String?
    @State private var so: SCSort = .mv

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
                SCEvery(m: m, privacy: privacy) { go($0, proxy) }
                today
                SCAllocation(m: m)
                metrics
            }
        }
    }

    /// Every position: open that position (a list row opens; a sell or buy card is open already) and bring it up.
    private func go(_ t: String, _ proxy: ScrollViewProxy) {
        let inList = m.restKeys.contains(t)
        if inList && open != t { withAnimation(reduce ? nil : scEase) { open = t } }
        Task { @MainActor in
            if inList { try? await Task.sleep(for: .milliseconds(380)) }
            withAnimation(reduce ? nil : .easeInOut(duration: 0.5)) { proxy.scrollTo("pos-\(t)", anchor: .top) }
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
            Text(r.said ?? "").scP(20, 26, 600, tr: -0.015).fixedSize(horizontal: false, vertical: true)
            let facts = r.facts ?? []
            if !facts.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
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

    // MARK: The book (§4): the account's card full width, then the four cards one per row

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
            ForEach(m.cards) { c in SCStoryCard(c: c, sinceW: sinceW, privacy: privacy) }
        }
    }

    // MARK: Today (§5): up past their line, down past it, then every other position as a list

    private var today: some View {
        let rest = m.rest[so] ?? []
        let some = !m.sells.isEmpty || !m.buys.isEmpty
        return VStack(alignment: .leading, spacing: 28) {
            SCHead(t: "Today", s: m.todaySub)
            if !m.sells.isEmpty {
                VStack(alignment: .leading, spacing: 12) {
                    groupHead("Up enough to sell calls", "Up \(SCF.n1(r.rules?.k ?? 2)) of its normal days or more. Each name has its own line, \(m.lineW) today. Highest volatility first.", SCC.grn)
                    ForEach(m.sells) { p in SCBig(p: p, privacy: privacy).scAnchor(p.n.t) }
                }
            }
            if !m.buys.isEmpty {
                VStack(alignment: .leading, spacing: 12) {
                    groupHead(r.rules?.buy.map { "Down \(SCF.n1($0))% or more" } ?? "Down \(SCF.n1(r.rules?.k ?? 2)) normal days or more", "A chance to buy, if the fundamentals hold.", SCC.red)
                    ForEach(m.buys) { p in SCBig(p: p, privacy: privacy).scAnchor(p.n.t) }
                }
            }
            VStack(alignment: .leading, spacing: 10) {
                groupHead(some ? "The other \(rest.count) positions" : "All \(rest.count) positions", "Tap a row to open the position.", nil)
                sorter
                if rest.isEmpty {
                    Text("No other positions.").sc(15, 20, 400, SCC.mu).padding(.vertical, 14)
                } else {
                    VStack(spacing: 0) {
                        ForEach(Array(rest.enumerated()), id: \.element.id) { i, p in
                            SCRow(p: p, open: open == p.n.t, last: i == rest.count - 1, privacy: privacy, tog: tog).scAnchor(p.n.t)
                        }
                    }
                    .scCard(24)
                    .padding(.top, 2)
                }
            }
        }
    }

    private func groupHead(_ t: String, _ s: String, _ dot: Color?) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 9) {
                if let dot { Circle().fill(dot).frame(width: 9, height: 9) }
                Text(t).sc(17, 22, 600)
            }
            .accessibilityAddTraits(.isHeader)
            Text(s).scP(15, 20, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
        }
    }

    private func tog(_ t: String) {
        withAnimation(reduce ? nil : scEase) { open = open == t ? nil : t }
    }

    /// Sort, under the heading on the phone: Today (default), Size, IV, Delta, Earnings.
    private var sorter: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 8) {
                Text("Sort").sc(13, 18, 400, SCC.mu)
                sortTrack(14)
            }
            sortTrack(10)
            ScrollView(.horizontal) { sortTrack(10) }.scrollIndicators(.hidden)
        }
    }

    private func sortTrack(_ pad: CGFloat) -> some View {
        HStack(spacing: 0) {
            ForEach(SCSort.allCases, id: \.self) { s in
                Button {
                    withAnimation(reduce ? nil : .easeOut(duration: 0.2)) { so = s }
                } label: {
                    Text(s.label).sc(13, 18, 600, so == s ? SCC.card : SCC.ink).lineLimit(1).fixedSize()
                        .padding(.horizontal, pad).frame(minHeight: 36)
                        .background(Capsule().fill(so == s ? SCC.ink : .clear))
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Sort by \(s.label)")
                .accessibilityAddTraits(so == s ? .isSelected : [])
            }
        }
        .padding(3)
        .background(Capsule().fill(SCC.trk))
        .fixedSize()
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

/// One of the top cards (§4.2, 17 Dec): step and title with today's change, one or two big numbers, the 10 pt bar on
/// the value of all shares, two smaller numbers, then a hairline and what they add up to. Green is good news.
private struct SCStoryCard: View {
    let c: SCCard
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
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    if let st = c.step { Text(st).sc(12, 16, 600, SCC.mu) }
                    Text(c.title).sc(15, 20, 600)
                }
                .lineLimit(1)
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

// MARK: - Every position (§4.3): one row of cards, best since bought first, snapping to a card

private struct SCEvery: View {
    let m: SCModel
    let privacy: Bool
    let go: (String) -> Void
    /// Nik, 18 Dec: a filter on the cards, All or Out of range (below or above its delta range). Always shown, so the
    /// row never moves when a name comes back into range.
    @State private var out = false
    @Environment(\.accessibilityReduceMotion) private var reduce
    var body: some View {
        let bad = m.every.filter(\.cBad), shown = out ? bad : m.every
        VStack(alignment: .leading, spacing: 12) {
            SCHead(t: "Every position", s: m.everySub)
            HStack(spacing: 0) {
                chip("All \(m.every.count)", !out) { out = false }
                chip("Out of range \(bad.count)", out) { out = true }
            }
            .padding(3)
            .background(Capsule().fill(SCC.trk))
            .fixedSize()
            if shown.isEmpty {
                Text("Every delta is in its range.").sc(15, 20, 400, SCC.mu).padding(.vertical, 8)
            } else {
                ScrollView(.horizontal) {
                    HStack(alignment: .top, spacing: 12) {
                        ForEach(shown) { p in SCEveryCard(p: p, privacy: privacy, go: go) }
                    }
                    .scrollTargetLayout()
                }
                .scrollIndicators(.hidden)
                .scrollTargetBehavior(.viewAligned)
                .contentMargins(.horizontal, 16, for: .scrollContent)
                .padding(.horizontal, -16)
            }
        }
    }

    private func chip(_ l: String, _ on: Bool, _ act: @escaping () -> Void) -> some View {
        Button { withAnimation(reduce ? nil : .easeOut(duration: 0.2)) { act() } } label: {
            Text(l).sc(13, 18, 600, on ? SCC.card : SCC.ink).lineLimit(1).fixedSize()
                .padding(.horizontal, 14).frame(minHeight: 36)
                .background(Capsule().fill(on ? SCC.ink : .clear))
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Show \(l)")
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

/// Logo colours for the Every position cards (handoff 2026-12-18 §3): the card is a pastel of the logo's main colour, its
/// bottom a stronger shade; a delta out of range is said in a deep shade of the same colour, never red. A black or grey
/// logo, or a name not listed, gives a neutral grey card. Add a ticker here when it joins the book (and on the web).
private enum SCBrand {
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
    static func deep(_ t: String) -> Color { S.dyn(mix(c(t), 0x101010, 0.58), mix(c(t), 0xFFFFFF, 0.50)) }
    static let pillFg = S.dyn(0xFFFFFF, 0x141414)
}

/// One position card (handoff 2026-12-18): 284 wide, taller than wide. Top: status, name and logo, four facts two by two
/// (one number each). Bottom, a stronger shade: the share delta as the largest thing, "of N shares", the range in words.
private struct SCEveryCard: View {
    let p: SCPos
    let privacy: Bool
    let go: (String) -> Void
    @Environment(\.dynamicTypeSize) private var dts
    @Environment(\.sTypeScales) private var scales
    private func M(_ s: String) -> String { scMask(s, privacy) }
    var body: some View {
        let n = p.n, bad = p.cBad, deep = SCBrand.deep(n.t)
        let w: CGFloat = scales ? SDynamic.scaled(284, dts) : 284
        Button { go(n.t) } label: {
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 16) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(p.cZone.uppercased()).sc(11, 14, 600, bad ? SCBrand.pillFg : SCC.mu, tr: 0.06)
                            .padding(.horizontal, bad ? 8 : 0).padding(.vertical, 2)
                            .background(Capsule().fill(bad ? deep : Color.clear))
                        HStack(spacing: 10) {
                            // Nik, 18 Dec: the live share price beside the name, smaller and grey
                            HStack(alignment: .firstTextBaseline, spacing: 8) {
                                Text(n.name).sc(26, 32, 600, tr: -0.02).lineLimit(1).minimumScaleFactor(0.7)
                                if n.px > 0 { Text(SCF.px(n.px)).sc(15, 20, 500, SCC.mu).lineLimit(1).fixedSize() }
                            }
                            Spacer(minLength: 0)
                            IncLogo(t: n.t, size: 32, ratio: 0.74, ring: true)
                        }
                    }
                    Grid(alignment: .leading, horizontalSpacing: 14, verticalSpacing: 16) {
                        GridRow {
                            fact("Since bought", p.since.map { SCF.pc($0) } ?? "None", p.since.map { SCC.good($0) } ?? SCC.mu, M(p.cSinceUsd))
                            fact("Today", SCF.pc(n.mv), SCC.good(n.mv), M(p.cTodayUsd))
                        }
                        GridRow {
                            fact("Calls sold", SCF.cm(Double(n.sold)), SCC.ink, p.cCallsSub)
                            fact("Calls worth now", M(p.cWorth), SCC.ink, M(p.cSoldFor))
                        }
                    }
                }
                .padding(EdgeInsets(top: 26, leading: 26, bottom: 22, trailing: 26))
                VStack(alignment: .leading, spacing: 0) {
                    Text("Delta").sc(13, 18, 400, SCC.mu)
                    Text(p.cDelta).sc(60, 60, 600, bad ? deep : SCC.ink, tr: -0.04).lineLimit(1).minimumScaleFactor(0.5)
                    Text(p.cOf).sc(13, 18, 400, SCC.mu).padding(.top, 4)
                    (Text(p.cRange == nil ? "No range: " : "Range ").foregroundStyle(SCC.mu)
                        + Text(p.cRange ?? "no shares held").fontWeight(.semibold).foregroundStyle(SCC.ink))
                        .sc(14, 20, 400, SCC.mu).lineLimit(1).minimumScaleFactor(0.8).padding(.top, 6)
                }
                .padding(EdgeInsets(top: 22, leading: 26, bottom: 24, trailing: 26))
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(SCBrand.bottom(n.t))
            }
            .frame(width: w, alignment: .leading)
            .scCard(28, fill: SCBrand.top(n.t))
            .contentShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(n.name)\(n.px > 0 ? ", " + SCF.px(n.px) : ""), \(p.cZone), \(p.since.map { SCF.pc($0) } ?? "none") since bought, \(SCF.pc(n.mv)) today, \(SCF.plural(n.sold, "call", "calls")) sold, delta \(p.cDelta)\(p.cRange.map { ", range \($0)" } ?? ""). Open the position")
        .accessibilityAddTraits(.isButton)
    }

    /// One fact: a grey label, one number, a grey note.
    private func fact(_ l: String, _ v: String, _ c: Color, _ note: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(l).sc(12, 16, 400, SCC.mu)
            Text(v).sc(18, 24, 600, c, tr: -0.015).padding(.top, 2)
            Text(note).sc(12, 16, 400, SCC.mu)
        }
        .lineLimit(1).minimumScaleFactor(0.75)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - Today's parts

/// A name up past its line, or down past it: logo and name left, the move right, the sentence on its own line, then
/// the position view, always open.
private struct SCBig: View {
    let p: SCPos
    let privacy: Bool
    var body: some View {
        let n = p.n
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 14) {
                IncLogo(t: n.t, size: 40, ratio: 0.74, ring: true)
                Text(n.name).sc(20, 24, 600, tr: -0.01).lineLimit(1).minimumScaleFactor(0.8)
                Spacer(minLength: 8)
                VStack(alignment: .trailing, spacing: 0) {
                    HStack(spacing: 8) { SCTri(d: n.mv, s: 7); Text(SCF.pc(n.mv)).sc(22, 30, 700, tr: -0.02) }
                    Text(SCF.px(n.px)).sc(13, 18, 400, SCC.mu)
                }
                .fixedSize()
            }
            .padding(.horizontal, 16).padding(.top, 18).padding(.bottom, 14)
            .accessibilityElement(children: .combine)
            if let w = n.why2, !w.isEmpty {
                Text(w).scP(15, 20, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal, 16).padding(.bottom, 14)
            }
            SCPosView(p: p, privacy: privacy)
                .padding(.horizontal, 16).padding(.bottom, 20)
        }
        .scCard(24)
    }
}

/// One row of the list (§10): logo, name and one grey line; the move and since bought at the right; the tiny strip under.
/// A tap opens the position view under the row; a second tap closes it.
private struct SCRow: View {
    let p: SCPos
    let open: Bool
    let last: Bool
    let privacy: Bool
    let tog: (String) -> Void
    var body: some View {
        let n = p.n
        VStack(spacing: 0) {
            Button { tog(n.t) } label: {
                VStack(spacing: 10) {
                    HStack(spacing: 12) {
                        IncLogo(t: n.t, size: 28, ratio: 0.74, ring: true)
                        VStack(alignment: .leading, spacing: 0) {
                            Text(n.name).sc(15, 20, 600).lineLimit(1)
                            (Text(p.sub) + Text(p.dz ? " · delta \(p.cDelta) · below range" : "").foregroundStyle(SCC.redT))
                                .sc(13, 18, 400, SCC.mu).lineLimit(2)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        Spacer(minLength: 8)
                        VStack(alignment: .trailing, spacing: 0) {
                            HStack(spacing: 6) { SCTri(d: n.mv, s: 5); Text(SCF.pc(n.mv)).sc(15, 20, 600) }
                            Text(p.since.map { SCF.pc($0) } ?? "None").sc(13, 18, 500, p.since.map { SCC.good($0) } ?? SCC.mu)
                        }
                        .fixedSize()
                    }
                    SCMiniStrip(m: p.mini, mv: n.mv).padding(.horizontal, 2)
                }
                .padding(.horizontal, 16).padding(.vertical, 14)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(n.name), \(SCF.pc(n.mv)) today\(p.dz ? ", delta \(p.cDelta), below range" : ""). \(open ? "Close" : "Open") the position")
            if open {
                SCPosView(p: p, privacy: privacy)
                    .padding(.horizontal, 16).padding(.top, 4).padding(.bottom, 22)
                    .transition(scOpenIn)
            }
        }
        .overlay(alignment: .bottom) { if !last { SCHairline() } }
    }
}

/// The tiny strip: the position on one shared scale (half the price to three times it, log), so every row compares at a
/// glance. A hairline, the band from the put to the first call, rings at the strikes, the dot for now.
private struct SCMiniStrip: View {
    let m: SCMini?
    let mv: Double
    var body: some View {
        Canvas { cx, size in
            let W = size.width
            cx.fill(Path(CGRect(x: 0, y: 10, width: W, height: 1)), with: .color(SCC.hair2))
            guard let m else { return }
            if let b = m.band {
                cx.fill(Path(roundedRect: CGRect(x: b.lowerBound / 100 * W, y: 9.5, width: (b.upperBound - b.lowerBound) / 100 * W, height: 2), cornerRadius: 1), with: .color(SCC.mini))
            }
            for x in m.puts { cx.fill(Path(ellipseIn: CGRect(x: x / 100 * W - 3, y: 7.5, width: 6, height: 6)), with: .color(SCC.ink2)) }
            for x in m.calls { cx.fill(Path(ellipseIn: CGRect(x: x / 100 * W - 3, y: 7.5, width: 6, height: 6)), with: .color(SCC.ink)) }
            cx.fill(Path(ellipseIn: CGRect(x: m.now / 100 * W - 4, y: 6.5, width: 8, height: 8)), with: .color(mv < 0 ? SCC.red : mv > 0 ? SCC.grn : SCC.ink))
        }
        .frame(height: 20)
        .accessibilityHidden(true)
    }
}

// MARK: - The position view (§5.4, phone)

private struct SCPosView: View {
    let p: SCPos
    let privacy: Bool
    @Environment(\.dynamicTypeSize) private var dts
    @Environment(\.sTypeScales) private var scales
    private func M(_ s: String) -> String { scMask(s, privacy) }

    var body: some View {
        let f = SCFont(dts: dts, on: scales), st = p.st
        let fg = st.strong ? SCC.card : SCC.ink
        VStack(alignment: .leading, spacing: 22) {
            (Text(st.st).font(f(15, 600, tab: false)) + Text("  " + M(st.sub)).foregroundStyle(fg.opacity(0.72)))
                .scP(15, 20, 400, fg)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, 16).padding(.vertical, 12)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(st.strong ? SCC.ink : SCC.trk))
            SCLadder(p: p)
            Grid(alignment: .topLeading, horizontalSpacing: 16, verticalSpacing: 20) {
                GridRow { col(0); col(1) }
                GridRow { col(2); col(3) }
            }
            VStack(alignment: .leading, spacing: 10) {
                ForEach(Array(p.ctx.enumerated()), id: \.offset) { _, c in
                    HStack(alignment: .firstTextBaseline, spacing: 7) {
                        if c.dot {
                            Circle().fill(c.red ? SCC.red : SCC.amb).frame(width: 7, height: 7)
                                .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 4.5 }
                        }
                        (Text(c.l + "  ") + Text(c.v).font(f(15, 600)).foregroundStyle(c.red ? SCC.redT : SCC.ink)
                         + Text(c.s.isEmpty ? "" : "  " + c.s).foregroundStyle(c.red ? SCC.redT : SCC.mu))
                            .scP(13, 18, 400, SCC.mu)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .accessibilityElement(children: .combine)
                }
                SCTenBars(p: p).padding(.top, 4)
            }
            .padding(.top, 16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(alignment: .top) { SCHairline() }
        }
    }

    @ViewBuilder private func col(_ i: Int) -> some View {
        if i < p.cols.count {
            let c = p.cols[i]
            VStack(alignment: .leading, spacing: 3) {
                Text(c.l).sc(13, 18, 500, SCC.mu)
                Text(M(c.a)).sc(17, 22, 600, tr: -0.01).fixedSize(horizontal: false, vertical: true)
                if !c.res.isEmpty {
                    HStack(spacing: 6) {
                        SCTri(d: c.x ?? 0, s: 5)
                        Text(M(c.res)).sc(15, 20, 600, c.x.map { SCC.good($0) } ?? SCC.ink).fixedSize(horizontal: false, vertical: true)
                    }
                }
                Text(M(c.s)).scP(13, 18, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
        } else {
            Color.clear.frame(height: 1)
        }
    }
}

/// The phone's position line (§10): the same levels as a ladder, highest price on top, 42 pt rows, a ring on a vertical
/// rail; the rail is the band between the put and the first call, a hairline outside it. Not to scale, so nothing collides.
private struct SCLadder: View {
    let p: SCPos
    var body: some View {
        let nc = p.n.mv < 0 ? SCC.red : p.n.mv > 0 ? SCC.grn : SCC.ink
        VStack(spacing: 0) {
            ForEach(Array(p.ladder.enumerated()), id: \.offset) { _, m in
                HStack(spacing: 12) {
                    Color.clear.frame(width: 20, height: 1)
                    Text(m.l1).sc(m.now ? 17 : 15, 20, m.now ? 700 : 500).lineLimit(1).minimumScaleFactor(0.75)
                    Spacer(minLength: 8)
                    Text(m.l2).scP(13, 18, 400, SCC.mu).lineLimit(1).minimumScaleFactor(0.8)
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
                        } else {
                            Circle().fill(SCC.card).frame(width: 8, height: 8)
                                .overlay(Circle().strokeBorder(m.call ? SCC.ink : SCC.ink2, lineWidth: 1.5))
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

/// Ten small bars on a baseline, one per day, today's in colour.
private struct SCTenBars: View {
    let p: SCPos
    var body: some View {
        let se = p.bars, mx = max(4, se.map { abs($0) }.max() ?? 0), H: CGFloat = 18
        HStack(spacing: 10) {
            Text("Last 10 days").sc(13, 18, 400, SCC.mu)
            HStack(spacing: 3) {
                ForEach(Array(se.enumerated()), id: \.offset) { i, x in
                    let h = max(1.5, CGFloat(abs(x) / mx) * H)
                    Color.clear.frame(maxWidth: .infinity)
                        .overlay(alignment: .top) {
                            RoundedRectangle(cornerRadius: 1.5, style: .continuous)
                                .fill(i == se.count - 1 ? (x >= 0 ? SCC.grn : SCC.red) : SCC.g1)
                                .frame(height: h).offset(y: x >= 0 ? H - h : H)
                        }
                }
            }
            .frame(width: 128, height: 36)
            .background(alignment: .top) { Rectangle().fill(SCC.hair2).frame(height: 1).offset(y: H) }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(p.barsAl)
    }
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
