//
//  SundialCollarView.swift
//  Sunny
//
//  Sundial as the collar page on the iPhone (handoff 2026-12-16, SunnyCollar.dc.html narrow). Replaces Dec 9's To do and
//  the book (SundialQueue). Top to bottom: the head (it scrolls with the page), the book (the account's card tinted by the
//  day, then Max loss, Put cost, Calls kept and Real bets 2 × 2, each against yesterday), Today (Up | Down, 5% movers as
//  thick cards with the ten-day line, the rest as thin rows; a row opens in place to its facts, one at a time),
//  Allocation (headline, tree map, chips, the top six names and Show all) and Book metrics (one column). Every number is
//  the server's; this file words it the way the web's Collar.tsx does. Dollar amounts follow the privacy switch.
//  Nik's answers, 16 Dec 2026: no weekly calls; every name, Nvidia and SpaceX too, gets the 5% flag; fair value is our
//  DCF (buy below = 70% of it) and the DCF discount rate row is dropped; sectors are the fine ones, in plain words.
//

import SwiftUI

// MARK: - Look (§7, light and dark)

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
    static let grnT = S.dyn(0x1C7840, 0x4CBB6C)
    static let redT = S.dyn(0xC41E24, 0xFF6B6F)
    static let bkU = S.dyn(0xDFF1E5, 0x0F2E1D)
    static let bkD = S.dyn(0xFBE3E3, 0x35151A)
    static let line = S.dyn(0x9A9A9A, 0x7A7A7A)
    static let g1 = S.dyn(0xB4B4B4, 0x5C5C5C)
    static let g2 = S.dyn(0xCDCDCD, 0x444444)
    /// words on a grey tile
    static let gfg = S.dyn(0x161616, 0xF2F2F2)
    /// the picked part of Up | Down
    static let seg = S.dyn(0xFFFFFF, 0x424242)
    /// the eight largest holdings (§5.1), the same in both modes, with near-black words on them
    static let pal: [Color] = [0xE0703A, 0x9B8AE6, 0x62B58F, 0xA8508F, 0x7FB6E8, 0xD98C84, 0xB7C255, 0xE3B341].map { Color(hex: $0) }
    static let onHue = Color(hex: 0x161616)
    static func tile(_ hue: Int) -> Color { hue >= 0 ? pal[hue] : hue == -1 ? g1 : g2 }
}

// MARK: - Words and numbers (the web's)

enum SCF {
    private static let grouped: NumberFormatter = {
        let f = NumberFormatter(); f.numberStyle = .decimal; f.maximumFractionDigits = 0; f.locale = Locale(identifier: "en_US"); return f
    }()
    static func cm(_ x: Double) -> String { grouped.string(from: NSNumber(value: x.rounded())) ?? "\(Int(x.rounded()))" }
    static func sgn(_ x: Double) -> String { x < 0 ? "−" : "+" }
    /// A price: "$92.20", "$1,234".
    static func px(_ x: Double) -> String { "$" + (x >= 1000 ? cm(x) : String(format: "%.2f", x)) }
    /// "$12.3K", "$1.50M", "$840"
    static func kK(_ x: Double) -> String {
        let a = abs(x)
        return "$" + (a >= 1e6 ? String(format: "%.2fM", a / 1e6) : a >= 1000 ? String(format: "%.1fK", a / 1000) : cm(a))
    }
    /// The big figures: "$266K" from $100K up, else "$57.6K".
    static func kV(_ x: Double) -> String {
        let a = abs(x)
        let s = a >= 1e6 ? String(format: "%.2fM", a / 1e6) : a >= 1e5 ? "\(Int((a / 1000).rounded()))K" : a >= 1000 ? String(format: "%.1fK", a / 1000) : cm(a)
        return (x < 0 ? "−" : "") + "$" + s
    }
    static func pc(_ x: Double, _ d: Int = 1) -> String { sgn(x) + String(format: "%.\(d)f%%", abs(x)) }
    static func p1(_ x: Double) -> String { String(format: "%.1f%%", x) }
    /// One place, no trailing ".0": "45", "3.6".
    static func n1(_ x: Double) -> String { let s = String(format: "%.1f", x); return s.hasSuffix(".0") ? String(s.dropLast(2)) : s }
    /// A gap in whole percent, or to one place under 1% ("0.5%", not "0%").
    static func gap(_ x: Double) -> String { x < 1 ? String(format: "%.1f%%", x) : "\(Int(x.rounded()))%" }
    static func plural(_ n: Int, _ one: String, _ many: String) -> String { "\(n) \(n == 1 ? one : many)" }
    static func andL(_ xs: [String]) -> String { xs.count < 2 ? xs.joined() : xs.dropLast().joined(separator: ", ") + " and " + xs.last! }

    private static let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    private static let days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    private static func ymd(_ iso: String) -> (Int, Int, Int)? {
        let p = iso.prefix(10).split(separator: "-")
        guard p.count == 3, let y = Int(p[0]), let m = Int(p[1]), let d = Int(p[2]), (1...12).contains(m) else { return nil }
        return (y, m, d)
    }
    /// "3 Dec"
    static func dm(_ iso: String) -> String { guard let (_, m, d) = ymd(iso) else { return iso }; return "\(d) \(months[m - 1])" }
    /// "15 Jan 2027"
    static func dmy(_ iso: String) -> String { guard let (y, _, _) = ymd(iso) else { return iso }; return "\(dm(iso)) \(y)" }
    /// "Monday" for a calendar date
    static func weekday(_ iso: String) -> String {
        guard let (y, m, d) = ymd(iso) else { return "" }
        var cal = Calendar(identifier: .gregorian); cal.timeZone = TimeZone(identifier: "UTC")!
        guard let dt = cal.date(from: DateComponents(year: y, month: m, day: d, hour: 12)) else { return "" }
        return days[cal.component(.weekday, from: dt) - 1]
    }
    private static let nyDay: DateFormatter = {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = SDF.ny; f.dateFormat = "yyyy-MM-dd"; return f
    }()
    private static let nyWd: DateFormatter = {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = SDF.ny; f.dateFormat = "EEE"; return f
    }()
    static func nyDate(_ d: Date) -> String { nyDay.string(from: d) }
    static func nyWeekday(_ d: Date) -> String { nyWd.string(from: d) }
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
    /// A flat card: the fill, the 1 px inner ring (stronger when open), no shadow.
    func scCard(_ r: CGFloat, open: Bool = false, fill: Color = SCC.card) -> some View {
        background(RoundedRectangle(cornerRadius: r, style: .continuous).fill(fill))
            .overlay(RoundedRectangle(cornerRadius: r, style: .continuous).strokeBorder(open ? SCC.hair2 : SCC.ring, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: r, style: .continuous))
    }
}

/// The direction mark: red down, green up, grey flat (§7: by direction, the traditional way).
private struct SCTri: View {
    let d: Double
    var s: CGFloat = 6
    var body: some View {
        Path { p in
            let w = 2 * s, h = s + 1
            if d < 0 { p.move(to: .zero); p.addLine(to: CGPoint(x: w, y: 0)); p.addLine(to: CGPoint(x: s, y: h)) }
            else { p.move(to: CGPoint(x: 0, y: h)); p.addLine(to: CGPoint(x: w, y: h)); p.addLine(to: CGPoint(x: s, y: 0)) }
            p.closeSubpath()
        }
        .fill(d < 0 ? SCC.red : d > 0 ? SCC.grn : SCC.mu)
        .frame(width: 2 * s, height: s + 1)
        .accessibilityHidden(true)
    }
}

private struct SCHairline: View {
    var body: some View { Rectangle().fill(SCC.hair).frame(height: 1) }
}

private let scEase: Animation = .timingCurve(0.3, 0.7, 0.2, 1, duration: 0.38)

// MARK: - The page

struct SundialCollarView: View {
    let m: SCModel
    let acct: String
    @AppStorage(BriefPrivacy.key) private var privacy = false
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var fl: Bool?          // true Up, false Down; nil = the default rule
    @State private var open: String?

    private var r: SCReply { m.r }
    /// A dollar amount behind the privacy switch (prices stay).
    private func money(_ s: String) -> String { privacy ? s.replacingOccurrences(of: #"\$[\d,.]+[KM]?"#, with: BriefMask.shown, options: .regularExpression) : s }

    var body: some View {
        let now = Date()
        let sessToday = r.sess == SCF.nyDate(now)
        let todayW = sessToday ? "Today" : String(SCF.weekday(r.sess ?? "").prefix(3))
        let sinceW = sessToday ? "today" : "on \(todayW)"
        VStack(alignment: .leading, spacing: 40) {
            head
            bookSection(sinceW)
            today(todayW)
            SCAllocation(m: m, acct: acct)
            metrics
        }
    }

    // MARK: Head (§2): scrolls with the page on the phone; the three parts stack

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
        let lab = (SCF.nyDate(at) == SCF.nyDate(now) ? "" : "\(SCF.nyWeekday(at)) ") + SDF.time(at)
        if r.state != "open" { return (SCC.mu, "Closed · IBKR checked \(lab)") }
        return now.timeIntervalSince(at) > 20 * 60 ? (SCC.red, "IBKR last checked \(lab)") : (SCC.grn, "IBKR checked \(lab)")
    }

    // MARK: The book (§3): the account's card full width, then the four cards 2 × 2

    private struct KP: Identifiable { let l: String; let v: String; let d: Double; let chg: String; let ctx: String; var bar: Double?; var id: String { l } }

    @ViewBuilder private func bookSection(_ sinceW: String) -> some View {
        let bk = r.book, chg = bk?.change ?? 0, dn = chg < 0
        VStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 24) {
                Text(r.label ?? "").sc(15, 20, 600)
                VStack(alignment: .leading, spacing: 6) {
                    Text(money("$" + SCF.cm(bk?.value ?? 0))).sc(40, 44, 700, tr: -0.035).lineLimit(1).minimumScaleFactor(0.6)
                    HStack(alignment: .firstTextBaseline, spacing: 7) {
                        SCTri(d: chg, s: 6).alignmentGuide(.firstTextBaseline) { $0[.bottom] - 1 }
                        (Text(SCF.sgn(chg) + money("$" + SCF.cm(abs(chg))) + (bk?.pct.map { " (\(SCF.pc($0)))" } ?? "")).foregroundStyle(dn ? SCC.redT : SCC.grnT)
                         + Text("  \(sinceW)").font(.inter(17, 400, tabular: true)).foregroundStyle(SCC.mu))
                            .sType(IncT.t(17, 22, 600))
                    }
                }
            }
            .padding(20)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 28, style: .continuous).fill(dn ? SCC.bkD : SCC.bkU))
            .accessibilityElement(children: .combine)
            Grid(horizontalSpacing: 12, verticalSpacing: 12) {
                let k = kpis
                GridRow { kpiCard(k[0]); kpiCard(k[1]) }
                GridRow { kpiCard(k[2]); kpiCard(k[3]) }
            }
        }
    }

    private var kpis: [KP] {
        let k = r.kpi
        func chg(_ v: Double, _ was: Double) -> String { SCF.sgn(v - was) + money(SCF.kK(v - was)) + " (\(SCF.pc(was != 0 ? (v - was) / abs(was) * 100 : 0)))" }
        let ml = k?.maxLoss, pt = k?.putCost, ck = k?.callsKept, rb = k?.bets
        let mv = ml?.v ?? 0, mw = ml?.was ?? 0, gone = ml?.gone ?? 0
        let pv = pt?.v ?? 0, pw = pt?.was ?? 0, worth = pt?.worth ?? 0
        let cv = ck?.v ?? 0, cw = ck?.was ?? 0, cWorth = ck?.worth ?? 0, cWas = ck?.worthWas ?? 0
        let corrW: String = {
            guard let c = rb?.corr else { return "Not enough history to link the names yet." }
            let was = rb?.corrWas ?? c
            let how = rb?.corrWas == nil || abs(c - was) < 0.005 ? "Names are moving together as much as before."
                : c > was ? "Names are moving together a little more." : "Names are moving together a little less."
            return "Correlation \(String(format: "%.2f", c)), was \(String(format: "%.2f", was)). \(how)"
        }()
        return [
            KP(l: "Max loss", v: money(SCF.kV(mv)), d: mv - mw, chg: chg(mv, mw),
               ctx: gone > 0 ? "\(money(SCF.kK(gone))) of it is gone already, \(Int((ml?.gonePct ?? 0).rounded()))%" : "None of it is gone yet",
               bar: gone > 0 ? min(100, ml?.gonePct ?? 0) : 0),
            KP(l: "Put cost", v: money(SCF.kV(pv)), d: pv - pw, chg: chg(pv, pw),
               ctx: "Puts are worth \(money(SCF.kK(worth))) now, \(money(SCF.kK(abs(worth - pv)))) \(worth < pv ? "under" : "over") cost"),
            KP(l: "Calls kept", v: money(SCF.kV(cv)), d: cv - cw, chg: chg(cv, cw),
               ctx: "Calls sold are worth \(money(SCF.kK(cWorth))) now, \(abs(cWorth - cWas) < 50 ? "about the same as" : cWorth < cWas ? "down from" : "up from") \(money(SCF.kK(cWas)))"),
            KP(l: "Real bets", v: rb?.v.map { String(format: "%.1f", $0) } ?? "None", d: (rb?.v ?? 0) - (rb?.was ?? 0),
               chg: rb?.was.map { String(format: "%.1f yesterday", $0) } ?? "", ctx: corrW),
        ]
    }

    private func kpiCard(_ x: KP) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(x.l).sc(13, 18, 500, SCC.mu)
            Text(x.v).sc(28, 34, 700, tr: -0.02).lineLimit(1).minimumScaleFactor(0.7)
            if !x.chg.isEmpty {
                // the triangle flows with the words, so a long change wraps after it, never under it alone
                (Text(Image(systemName: x.d < 0 ? "arrowtriangle.down.fill" : "arrowtriangle.up.fill")).font(.system(size: 9)).baselineOffset(1)
                    .foregroundStyle(x.d < 0 ? SCC.red : x.d > 0 ? SCC.grn : SCC.mu)
                 + Text(" " + x.chg))
                    .sc(15, 20, 600, x.d < 0 ? SCC.redT : x.d > 0 ? SCC.grnT : SCC.mu)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Text(x.ctx).scP(13, 18, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
            if let b = x.bar {
                GeometryReader { g in
                    ZStack(alignment: .leading) {
                        Capsule().fill(SCC.trk)
                        Capsule().fill(SCC.ink).frame(width: g.size.width * b / 100)
                    }
                }
                .frame(height: 4).padding(.top, 4).accessibilityHidden(true)
            }
            Spacer(minLength: 0)
        }
        .padding(16)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .scCard(24)
        .accessibilityElement(children: .combine)
    }

    // MARK: Today (§4)

    @ViewBuilder private func today(_ todayW: String) -> some View {
        let up = fl ?? (m.ups.contains { $0.mv >= 5 } || !m.dns.contains { $0.mv <= -5 })
        let list = up ? m.ups : m.dns
        let flg = list.filter { abs($0.mv) >= 5 }, rest = list.filter { abs($0.mv) < 5 }
        VStack(alignment: .leading, spacing: 14) {
            (Text("Today").font(.inter(22, 600)).foregroundStyle(SCC.ink) + Text("  " + todaySub).font(.inter(15, 400)).foregroundStyle(SCC.mu))
                .sType(IncT.t(22, 28, 600, tr: -0.01))
                .accessibilityAddTraits(.isHeader)
            filter(up)
            if list.isEmpty {
                Text(up ? "Nothing is up today." : "Nothing is down today.").sc(17, 24, 400, SCC.mu).padding(.vertical, 8)
            }
            if !flg.isEmpty {
                VStack(alignment: .leading, spacing: 10) {
                    Text(up ? "Up 5% or more" : "Down 5% or more").sc(13, 18, 600, SCC.mu)
                    ForEach(flg, id: \.t) { n in SCThick(n: n, up: up, open: open == n.t, today: todayW, privacy: privacy, tog: tog) }
                }
            }
            if !flg.isEmpty && !rest.isEmpty {
                Text(up ? "Everything else that is up" : "Everything else that is down").sc(13, 18, 600, SCC.mu).padding(.top, 6)
            }
            VStack(spacing: 8) {
                ForEach(rest, id: \.t) { n in SCThin(n: n, up: up, open: open == n.t, today: todayW, privacy: privacy, tog: tog) }
            }
        }
    }

    private var todaySub: String {
        let s = r.sess ?? ""
        let last = "\(SCF.weekday(s)) \(SCF.dm(s)), the last session"
        switch r.state {
        case "open": return "Live · against yesterday's close"
        case "closed": return "Closed · moves at the close"
        case "premarket": return "Before the open · \(last)"
        case "holiday": return "Market holiday · \(last)"
        default: return "Weekend · \(last)"
        }
    }

    private func tog(_ t: String) {
        withAnimation(reduce ? nil : scEase) { open = open == t ? nil : t }
    }

    private func filter(_ up: Bool) -> some View {
        HStack(spacing: 4) {
            ForEach([true, false], id: \.self) { s in
                Button {
                    withAnimation(reduce ? nil : .easeOut(duration: 0.18)) { fl = s; open = nil }
                } label: {
                    HStack(spacing: 8) {
                        SCTri(d: s ? 1 : -1, s: 5)
                        Text(s ? "Up" : "Down").sc(15, 20, 600)
                        Text("\((s ? m.ups : m.dns).count)").sc(15, 20, 400, SCC.mu)
                    }
                    .padding(.horizontal, 16).frame(height: 40)
                    .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(up == s ? SCC.seg : .clear))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("\(s ? "Up" : "Down"), \((s ? m.ups : m.dns).count) names")
                .accessibilityAddTraits(up == s ? .isSelected : [])
            }
        }
        .padding(4)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(SCC.trk))
    }

    // MARK: Book metrics (§6): one column on the phone

    private var metrics: some View {
        let x = r.metrics, cr = x?.corr
        let rs = x?.callsRatio?.shares ?? 0, rc = x?.callsRatio?.calls ?? 0
        let ps = x?.putCover?.shares ?? 0, pp = x?.putCover?.puts ?? 0
        var byEx: [(String, [String])] = []
        for e in x?.floorEnds ?? [] {
            if let i = byEx.firstIndex(where: { $0.0 == e.ex }) { if !byEx[i].1.contains(e.name) { byEx[i].1.append(e.name) } }
            else { byEx.append((e.ex, [e.name])) }
        }
        let rows: [(String, String, String)] = [
            ("Max loss", "Most the book can lose: shares down to their put strike, plus put cost, plus what the bought calls cost", money(SCF.kV(x?.maxLoss ?? 0))),
            ("No floor", "Value of shares with no put under them", money(SCF.kV(x?.noFloor ?? 0))),
            ("Put cost", "Puts held now, at cost", money(SCF.kV(x?.putCost ?? 0))),
            ("Calls kept", "Taken in on calls sold, less paid to buy back, since the book began", money(SCF.kV(x?.callsKept ?? 0))),
            ("Covered", "Calls kept against put cost, and against max loss", "\(Int((x?.covered?.putCost ?? 0).rounded()))% · \(Int((x?.covered?.maxLoss ?? 0).rounded()))%"),
            ("10% drop", "The book if every price fell 10% at once", money(SCF.kV(x?.drop10 ?? 0))),
            ("Floor ends", "Puts ending within 90 days", byEx.isEmpty ? "None" : byEx.map { "\(SCF.andL($0.1)), \(SCF.dmy($0.0))" }.joined(separator: "; ")),
            ("Correlation", "Average link · real bets at equal size · real bets by size",
             cr?.avg.map { "\(String(format: "%.2f", $0)) · \(cr?.equal.map { SCF.n1($0) } ?? "None") · \(cr?.size.map { SCF.n1($0) } ?? "None")" } ?? "None"),
            ("Calls ratio", "Shares to calls sold, across the book", "\(SCF.cm(rs)) : \(Int(rc))" + (rs > 0 ? String(format: " (%.1f%%)", rc * 100 / rs * 100) : "")),
            ("Put cover", "Puts held against shares, across the book", "\(Int(pp)) puts on \(SCF.cm(ps)) shares" + (ps > 0 ? " (\(Int((pp * 100 / ps * 100).rounded()))%)" : "")),
        ]
        return VStack(alignment: .leading, spacing: 12) {
            (Text("Book metrics").font(.inter(22, 600)).foregroundStyle(SCC.ink) + Text("  The whole book, in plain words").font(.inter(15, 400)).foregroundStyle(SCC.mu))
                .sType(IncT.t(22, 28, 600, tr: -0.01))
                .accessibilityAddTraits(.isHeader)
            VStack(spacing: 0) {
                ForEach(Array(rows.enumerated()), id: \.offset) { i, row in
                    HStack(alignment: .firstTextBaseline, spacing: 16) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(row.0).sc(15, 20, 600)
                            Text(row.1).scP(13, 18, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        Text(row.2).sc(15, 20, 600).multilineTextAlignment(.trailing)
                            .frame(maxWidth: 150, alignment: .trailing).fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(.vertical, 12)
                    .overlay(alignment: .top) { if i > 0 { SCHairline() } }
                    .accessibilityElement(children: .combine)
                }
            }
            .padding(.horizontal, 20).padding(.vertical, 4)
            .scCard(24)
        }
    }
}

// MARK: - One name, worded

private struct SCCell: Identifiable { let v: String; let l: String; var id: String { l } }
private struct SCFact: Identifiable { let l: String; let v: String; var s: String? = nil; var c: Color? = nil; var id: String { l } }

private enum SCWords {
    static func cells(_ n: SCReply.Name, up: Bool, privacy: Bool) -> [SCCell] {
        let co = n.callsOnly
        if up {
            return [
                co ? SCCell(v: "\(n.bought) : \(n.sold)", l: "Calls bought : sold") : SCCell(v: "\(SCF.cm(n.sh)) : \(n.sold)", l: "Shares : calls sold"),
                SCCell(v: co ? "\(Int((Double(n.sold) / Double(max(1, n.bought)) * 100).rounded()))%" : "\(Int((n.covered ?? 0).rounded()))%", l: "Covered by calls"),
                SCCell(v: SCF.plural(Int(n.up5 ?? 0), "day", "days"), l: "Up 5% or more, last year"),
            ]
        }
        let price = n.price ?? 0
        let bb: SCCell = {
            guard let b = n.buyBelow, b > 0 else { return SCCell(v: "None", l: n.noFair ?? "No fair value") }
            return SCCell(v: "$\(Int(b.rounded()))", l: "\(SCF.gap(abs(price / b - 1) * 100)) \(price > b ? "above" : "under") buy-below")
        }()
        return [
            SCCell(v: n.offHigh.map { "\(Int($0.rounded()))%" } ?? "None", l: "Off the 1-year high"),
            bb,
            co ? SCCell(v: "Calls only", l: "No shares, no puts")
               : SCCell(v: "\(Int(n.puts ?? 0)) of \(Int(n.putsNeed ?? 0))", l: n.putsSoon.map { "Puts · \(Int($0.n)) end \(SCF.dm($0.ex))" } ?? "Puts held"),
        ]
    }

    static func facts(_ n: SCReply.Name, privacy: Bool) -> [(String, [SCFact])] {
        let M: (String) -> String = { privacy ? $0.replacingOccurrences(of: #"\$[\d,.]+[KM]?"#, with: BriefMask.shown, options: .regularExpression) : $0 }
        let co = n.callsOnly
        let risk = "\(SCF.n1(n.risk ?? 0))% of the risk"
        let pos: [SCFact] = co
            ? [SCFact(l: "Allocation", v: "No shares", s: risk),
               SCFact(l: "Calls bought", v: SCF.plural(n.bought, "call", "calls"), s: "Cost \(M(SCF.kK(n.callsCost ?? 0)))"),
               SCFact(l: "Average cost", v: "None", s: "No shares held"),
               SCFact(l: "Since bought", v: n.callsSince.map { SCF.pc($0) } ?? "None", s: "On the calls", c: n.callsSince.map { $0 < 0 ? SCC.redT : SCC.grnT })]
            : [SCFact(l: "Allocation", v: n.money.map { SCF.p1($0) } ?? "None", s: risk),
               SCFact(l: "Cost paid for shares", v: M(SCF.kK(n.cost ?? 0)), s: "\(SCF.cm(n.sh)) shares"),
               SCFact(l: "Average cost", v: n.avgCost.map { M(SCF.px($0)) } ?? "None", s: "Now \(SCF.px(n.price ?? 0))"),
               SCFact(l: "Since bought", v: n.since.map { SCF.pc($0) } ?? "None",
                      s: n.since == nil ? nil : SCF.sgn(n.sinceUsd ?? 0) + M(SCF.kK(n.sinceUsd ?? 0)), c: n.since.map { $0 < 0 ? SCC.redT : SCC.grnT })]
        let puts = Int(n.puts ?? 0)
        let pc: [SCFact] = [
            puts > 0 ? SCFact(l: "Puts cost", v: M(SCF.kK(n.putCost ?? 0)), s: "\(SCF.plural(puts, "put", "puts")) · worth \(M(SCF.kK(n.putWorth ?? 0))) now")
                     : SCFact(l: "Puts cost", v: "None", s: "No puts held"),
            n.sold > 0 ? SCFact(l: "Calls sold", v: SCF.plural(n.sold, "call", "calls"), s: "\(M(SCF.kK(n.soldIn ?? 0))) taken in")
                       : SCFact(l: "Calls sold", v: "None", s: "Sold only on a 5% up day"),
            co ? SCFact(l: "Covered", v: "None", s: "No shares to cover") : SCFact(l: "Covered", v: "\(Int((n.covered ?? 0).rounded()))%", s: "Of the shares, by calls sold"),
        ]
        let val: [SCFact] = [
            n.fair.map { SCFact(l: "Fair value", v: "$\(Int($0.rounded()))", s: "Buy below $\(Int((n.buyBelow ?? $0 * 0.7).rounded()))") } ?? SCFact(l: "Fair value", v: "None", s: n.noFair),
            n.pe.map { SCFact(l: "P/E", v: "\(Int($0.rounded()))") } ?? SCFact(l: "P/E", v: "None", s: n.noPe),
        ]
        let peers = n.sectorPeers ?? []
        let rk: [SCFact] = [
            SCFact(l: "Sector", v: n.sector ?? "None"),
            n.sectorShare.map { SCFact(l: "Sector concentration", v: SCF.p1($0), s: peers.isEmpty ? "The only name in it" : "With \(SCF.andL(peers))") } ?? SCFact(l: "Sector concentration", v: "No shares"),
            SCFact(l: "IV", v: n.iv1y.map { "\(Int(($0 * 100).rounded()))%" } ?? "None", s: "Implied volatility, 1 year"),
        ]
        return [("Your position", pos), ("Puts and calls", pc), ("Value", val), ("Sector and risk", rk)]
    }

    static func say(_ n: SCReply.Name, _ today: String, open: Bool) -> String {
        "\(n.name), \(SCF.pc(n.mv)) \(today.lowercased()). \(open ? "Close" : "Open")"
    }
}

private struct SCCells: View {
    let C: [SCCell]
    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            ForEach(C) { c in
                VStack(alignment: .leading, spacing: 0) {
                    Text(c.v).sc(15, 20, 600).lineLimit(1).minimumScaleFactor(0.8)
                    Text(c.l).scP(13, 18, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }
}

/// The facts (§4.4): four groups, one column on the phone, plain hairline rows.
private struct SCFacts: View {
    let n: SCReply.Name
    let privacy: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 26) {
            ForEach(SCWords.facts(n, privacy: privacy), id: \.0) { g in
                VStack(alignment: .leading, spacing: 0) {
                    Text(g.0).sc(13, 18, 600, SCC.mu).padding(.bottom, 8)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .overlay(alignment: .bottom) { SCHairline() }
                        .accessibilityAddTraits(.isHeader)
                    ForEach(g.1) { f in
                        HStack(alignment: .firstTextBaseline, spacing: 16) {
                            Text(f.l).scP(15, 20, 400, SCC.ink2).fixedSize()
                            Spacer(minLength: 0)
                            VStack(alignment: .trailing, spacing: 0) {
                                Text(f.v).sc(15, 20, 600, f.c ?? SCC.ink)
                                if let s = f.s { Text(s).scP(13, 18, 400, SCC.mu).multilineTextAlignment(.trailing).fixedSize(horizontal: false, vertical: true) }
                            }
                        }
                        .padding(.vertical, 11)
                        .overlay(alignment: .bottom) { SCHairline() }
                        .accessibilityElement(children: .combine)
                    }
                }
            }
        }
        .padding(.top, 22).padding(.bottom, 26)
        .overlay(alignment: .top) { SCHairline() }
        .padding(.horizontal, 16)
    }
}

/// Opens in place: the card's height grows (the caller's .38 s ease-out), the facts fade in over .3 s a little after.
private let scFactsIn: AnyTransition = .asymmetric(insertion: .opacity.animation(.easeOut(duration: 0.3).delay(0.12)),
                                                   removal: .opacity.animation(.easeOut(duration: 0.12)))

private struct SCFlag: View {
    let n: SCReply.Name
    var body: some View {
        let jump = n.mv >= 5
        HStack(spacing: 6) {
            Circle().fill(jump ? SCC.grn : SCC.red).frame(width: 7, height: 7)
            Text(jump ? "Jump · 5% or more" : "Dip · 5% or more").sc(13, 18, 500, SCC.ink2).lineLimit(1).minimumScaleFactor(0.85)
        }
    }
}

/// A 5% mover (§4.2): why the move matters, the ten-day line, then the three cells.
private struct SCThick: View {
    let n: SCReply.Name
    let up: Bool
    let open: Bool
    let today: String
    let privacy: Bool
    let tog: (String) -> Void
    var body: some View {
        VStack(spacing: 0) {
            Button { tog(n.t) } label: {
                VStack(alignment: .leading, spacing: 18) {
                    HStack(spacing: 12) {
                        IncLogo(t: n.t, size: 36, ratio: 0.62, ring: true)
                        VStack(alignment: .leading, spacing: 0) {
                            Text(n.name).sc(20, 24, 600, tr: -0.01).lineLimit(1).minimumScaleFactor(0.8)
                            SCFlag(n: n)
                        }
                        Spacer(minLength: 4)
                        VStack(alignment: .trailing, spacing: 0) {
                            HStack(spacing: 7) { SCTri(d: n.mv, s: 7); Text(SCF.pc(n.mv)).sc(26, 32, 700, tr: -0.02) }
                            Text(SCF.px(n.price ?? 0)).sc(13, 18, 400, SCC.mu)
                        }
                        .fixedSize()
                    }
                    VStack(alignment: .leading, spacing: 16) {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(n.why?.head ?? "").scP(17, 22, 600, tr: -0.01).fixedSize(horizontal: false, vertical: true)
                            Text(n.why?.sub ?? "").scP(15, 20, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
                        }
                        SCTenDays(n: n, today: today)
                    }
                    .padding(.vertical, 16)
                    .overlay(alignment: .top) { SCHairline() }
                    .overlay(alignment: .bottom) { SCHairline() }
                    SCCells(C: SCWords.cells(n, up: up, privacy: privacy))
                }
                .padding(.horizontal, 16).padding(.vertical, 18)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(SCWords.say(n, today, open: open))
            if open { SCFacts(n: n, privacy: privacy).transition(scFactsIn) }
        }
        .scCard(24, open: open)
    }
}

/// Every other name (§4.3): the move and the price on the name line, the three cells under it.
private struct SCThin: View {
    let n: SCReply.Name
    let up: Bool
    let open: Bool
    let today: String
    let privacy: Bool
    let tog: (String) -> Void
    var body: some View {
        VStack(spacing: 0) {
            Button { tog(n.t) } label: {
                VStack(spacing: 12) {
                    HStack(spacing: 12) {
                        IncLogo(t: n.t, size: 36, ratio: 0.62, ring: true)
                        Text(n.name).sc(17, 22, 600).lineLimit(1)
                        Spacer(minLength: 4)
                        VStack(alignment: .trailing, spacing: 0) {
                            HStack(spacing: 6) { SCTri(d: n.mv, s: 5); Text(SCF.pc(n.mv)).sc(20, 24, 700, tr: -0.01) }
                            Text(SCF.px(n.price ?? 0)).sc(13, 18, 400, SCC.mu)
                        }
                        .fixedSize()
                    }
                    SCCells(C: SCWords.cells(n, up: up, privacy: privacy))
                        .padding(.top, 12)
                        .overlay(alignment: .top) { SCHairline() }
                }
                .padding(.horizontal, 16).padding(.vertical, 14)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(SCWords.say(n, today, open: open))
            if open { SCFacts(n: n, privacy: privacy).transition(scFactsIn) }
        }
        .scCard(20, open: open)
    }
}

/// The price over the ten sessions to today as one line (start = 100): nine grey days, today's stretch in colour with a
/// soft fill under it and a dot at the end. No axes, no grid.
private struct SCTenDays: View {
    let n: SCReply.Name
    let today: String
    var body: some View {
        let days = n.days ?? []
        var pts: [Double] = [100]
        for x in days { pts.append(pts[pts.count - 1] * (1 + x.r / 100)) }
        let lo = pts.min() ?? 0, hi = pts.max() ?? 1, rg = hi - lo == 0 ? 1 : hi - lo, last = pts.count - 1
        let col = n.mv >= 0 ? SCC.grn : SCC.red
        let before = last > 0 ? (pts[last - 1] / 100 - 1) * 100 : 0
        return VStack(spacing: 6) {
            GeometryReader { g in
                let w = g.size.width - 5, h: CGFloat = 76
                let P = pts.enumerated().map { i, v in CGPoint(x: CGFloat(i) / CGFloat(max(1, last)) * w, y: 8 + (1 - CGFloat((v - lo) / rg)) * 60) }
                ZStack(alignment: .topLeading) {
                    if last > 0 {
                        Path { p in p.move(to: P[last - 1]); p.addLine(to: P[last]); p.addLine(to: CGPoint(x: P[last].x, y: h)); p.addLine(to: CGPoint(x: P[last - 1].x, y: h)); p.closeSubpath() }
                            .fill(col.opacity(0.14))
                        Path { p in p.move(to: P[0]); for q in P[1..<last] { p.addLine(to: q) } }
                            .stroke(SCC.line, style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
                        Path { p in p.move(to: P[last - 1]); p.addLine(to: P[last]) }
                            .stroke(col, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                    }
                    Circle().fill(col).frame(width: 9, height: 9)
                        .background(Circle().fill(SCC.card).frame(width: 15, height: 15))
                        .position(P[last])
                }
            }
            .frame(height: 76)
            HStack {
                Text(days.first.map { SCF.dm($0.d) } ?? "")
                Spacer()
                Text("\(today) \(SCF.pc(n.mv))")
            }
            .sc(12, 16, 400, SCC.mu)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(n.name), price over the last ten days: \(SCF.pc(before)) to yesterday, then \(SCF.pc(n.mv)) \(today.lowercased())")
    }
}

// MARK: - Allocation (§5)

private struct SCAllocation: View {
    let m: SCModel
    let acct: String
    @State private var al: String?        // a ticker or "g:<id>"
    @State private var more = false
    @Environment(\.accessibilityReduceMotion) private var reduce

    var body: some View {
        let groups = m.r.groups ?? []
        let grp = al?.hasPrefix("g:") == true ? groups.first { "g:\($0.id)" == al } : nil
        let one = al != nil && grp == nil ? m.alloc.first { $0.n.t == al } : nil
        let keys: [String]? = grp?.names ?? one.map { [$0.n.t] }
        let (head, sub) = words(grp, one)
        let rows = more || m.alloc.count <= 6 ? m.alloc : Array(m.alloc.prefix(6))
        VStack(alignment: .leading, spacing: 12) {
            (Text("Allocation").font(.inter(22, 600)).foregroundStyle(SCC.ink) + Text("  A bigger tile is a bigger share").font(.inter(15, 400)).foregroundStyle(SCC.mu))
                .sType(IncT.t(22, 28, 600, tr: -0.01))
                .accessibilityAddTraits(.isHeader)
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 6) {
                    Text(head).scP(17, 22, 600, tr: -0.01).fixedSize(horizontal: false, vertical: true)
                    Text(sub).scP(15, 20, 400, SCC.mu).fixedSize(horizontal: false, vertical: true)
                }
                .frame(minHeight: 96, alignment: .topLeading)
                .accessibilityElement(children: .combine)
                treeMap(keys)
                TodoFlow(spacing: 8) {
                    chip("All", on: al == nil) { pick(nil) }
                    ForEach(groups, id: \.id) { g in chip(g.label, on: al == "g:\(g.id)") { pick("g:\(g.id)") } }
                }
                VStack(spacing: 4) {
                    ForEach(rows) { w in listRow(w, keys) }
                }
                .padding(.top, 10)
                .overlay(alignment: .top) { SCHairline() }
                if m.alloc.count > 6 {
                    Button {
                        withAnimation(reduce ? nil : .easeOut(duration: 0.25)) { more.toggle() }
                    } label: {
                        Text(more ? "Show fewer" : "Show all \(m.alloc.count) names").sc(13, 18, 600)
                            .padding(.horizontal, 14).padding(.vertical, 9)
                            .overlay(Capsule().strokeBorder(SCC.hair2, lineWidth: 1))
                            .contentShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(20)
            .scCard(24)
        }
        .onChange(of: acct) { _, _ in al = nil; more = false }
    }

    private func pick(_ k: String?) {
        withAnimation(reduce ? nil : .easeOut(duration: 0.18)) { al = k == nil || al == k ? nil : k }
    }

    private func words(_ grp: SCReply.Group?, _ one: SCModel.Tile?) -> (String, String) {
        if let w = one {
            guard w.now > 0 else { return ("\(w.n.name) is bought calls only: no share of the money, \(SCF.n1(w.risk))% of the risk.", "It carries risk without any shares held.") }
            let q = w.risk / w.now
            return ("\(w.n.name): \(SCF.p1(w.buy)) at buy, \(SCF.p1(w.now)) now, \(SCF.n1(w.risk))% of the risk.",
                    q > 1.1 || q < 0.9 ? "Risk is \(String(format: "%.1f", q)) times its share of the money." : "Risk is about equal to its share of the money.")
        }
        if let g = grp {
            let ms = m.alloc.filter { g.names.contains($0.n.t) }
            let now = ms.reduce(0) { $0 + $1.now }, buy = ms.reduce(0) { $0 + $1.buy }, risk = ms.reduce(0) { $0 + $1.risk }
            let nm = SCF.andL(ms.map(\.n.name))
            return (now > 0 ? "\(nm): \(SCF.p1(buy)) at buy, \(SCF.p1(now)) now, \(SCF.n1(risk))% of the risk."
                            : "\(nm) \(ms.count > 1 ? "are" : "is") bought calls only: no share of the money, \(SCF.n1(risk))% of the risk.", g.sub ?? "")
        }
        return (m.r.read ?? "Where the money sits now.", "Tap a tile or a name to read it.")
    }

    /// One map, or two when there are more than eight names: the largest six, then the rest, each scaled to its own box,
    /// with a small grey caption over each. Picking works across both.
    @ViewBuilder private func treeMap(_ keys: [String]?) -> some View {
        let tiles = m.alloc.filter { $0.now > 0 }
        if m.boxes2.isEmpty {
            tmap(Array(tiles), m.boxes, SCModel.tmH, keys)
        } else {
            let a = Array(tiles.prefix(m.split)), b = Array(tiles.dropFirst(m.split))
            let shr: ([SCModel.Tile]) -> String = { SCF.p1($0.reduce(0) { $0 + $1.now }) }
            VStack(alignment: .leading, spacing: 10) {
                Text("The largest six · \(shr(a)) of the book").sc(13, 18, 600, SCC.mu)
                tmap(a, m.boxes, SCModel.tmH1, keys)
                Text("The other \(b.count) · \(shr(b))").sc(13, 18, 600, SCC.mu).padding(.top, 10)
                tmap(b, m.boxes2, SCModel.tmH2, keys)
            }
        }
    }

    /// Every tile carries a label (16 Dec evening): the name when it fits, else the ticker; small tiles the ticker and
    /// share at 9.5; thin ones the ticker (and share when wide enough) on one line; only the tiniest none.
    private func tmap(_ tiles: [SCModel.Tile], _ boxes: [CGRect], _ H: CGFloat, _ keys: [String]?) -> some View {
        GeometryReader { g in
            let sx = (g.size.width + 3) / SCModel.tmW, sy = (H + 3) / H
            ZStack(alignment: .topLeading) {
                ForEach(Array(tiles.enumerated()), id: \.element.id) { i, w in
                    let b = i < boxes.count ? boxes[i] : .zero
                    let r = CGRect(x: b.minX * sx - 1.5, y: b.minY * sy - 1.5, width: b.width * sx, height: b.height * sy)
                    let on = keys?.contains(w.n.t) ?? false
                    let big = r.width >= 62 && r.height >= 46, sm = !big && r.width >= 34 && r.height >= 30, xs = !big && !sm && r.width >= 50 && r.height >= 16
                    let fits = CGFloat(w.n.name.count) * 7.6 <= r.width - 22
                    let nm = big && fits ? w.n.name : xs && r.width >= 66 ? "\(w.n.t) \(SCF.p1(w.now))" : w.n.t
                    let fs: CGFloat = big ? 13 : 9.5, lh: CGFloat = big ? 16 : 13
                    let was = abs(w.now - w.buy) >= 0.4 && r.width >= 84 && r.height >= 64
                    let fg = w.hue >= 0 ? SCC.onHue : SCC.gfg
                    ZStack(alignment: .bottomLeading) {
                        RoundedRectangle(cornerRadius: min(r.width, r.height) < 26 ? 5 : 8, style: .continuous).fill(SCC.tile(w.hue))
                        if big || sm || xs {
                            VStack(alignment: .leading, spacing: 0) {
                                Text(nm).font(.inter(fs, 600)).lineLimit(1).truncationMode(.tail).frame(height: lh)
                                if !xs { Text(SCF.p1(w.now)).font(.inter(fs, 500, tabular: true)).opacity(0.8).lineLimit(1).frame(height: lh) }
                            }
                            .foregroundStyle(fg)
                            .padding(.horizontal, big ? 11 : 4).padding(.vertical, big ? 9 : sm ? 4 : 2)
                        }
                        if was {
                            Text("was \(SCF.p1(w.buy))").font(.inter(10, 500, tabular: true)).foregroundStyle(fg).opacity(0.62).lineLimit(1)
                                .padding(.trailing, 10).padding(.top, 9)
                                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                        }
                    }
                    .padding(1.5)
                    .frame(width: r.width, height: r.height)
                    .contentShape(Rectangle())
                    .onTapGesture { pick(w.n.t) }
                    .opacity(keys != nil && !on ? 0.18 : 1)
                    .offset(x: r.minX, y: r.minY)
                }
            }
        }
        .frame(height: H)
        .accessibilityHidden(true)
    }

    private func chip(_ l: String, on: Bool, go: @escaping () -> Void) -> some View {
        Button(action: go) {
            Text(l).sc(13, 18, 600, on ? SCC.card : SCC.ink)
                .padding(.horizontal, 14).padding(.vertical, 9)
                .background(Capsule().fill(on ? SCC.ink : .clear))
                .overlay(Capsule().strokeBorder(on ? .clear : SCC.hair2, lineWidth: 1))
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
    }

    private func listRow(_ w: SCModel.Tile, _ keys: [String]?) -> some View {
        let on = keys?.contains(w.n.t) ?? false, dd = w.now - w.buy
        return Button { pick(w.n.t) } label: {
            HStack(spacing: 10) {
                RoundedRectangle(cornerRadius: 3, style: .continuous).fill(SCC.tile(w.hue)).frame(width: 10, height: 10)
                Text(w.n.name).sc(15, 20, 500).lineLimit(1)
                Spacer(minLength: 8)
                if w.now > 0 {
                    HStack(spacing: 8) {
                        SCTri(d: dd, s: 4).opacity(abs(dd) >= 0.05 ? 1 : 0)
                        Text(SCF.p1(w.buy)).sc(15, 20, 400, SCC.mu).frame(minWidth: 46, alignment: .trailing)
                        Text("→").sc(15, 20, 400, SCC.mu)
                        Text(SCF.p1(w.now)).sc(15, 20, 600).frame(minWidth: 46, alignment: .trailing)
                    }
                    .fixedSize()
                } else {
                    Text("No shares").sc(15, 20, 500, SCC.mu)
                }
            }
            .padding(.horizontal, 8)
            .frame(minHeight: 40)
            .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(on ? SCC.trk : .clear))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.horizontal, -8)
        .opacity(keys != nil && !on ? 0.45 : 1)
        .accessibilityLabel("\(w.n.name), " + (w.now > 0 ? "\(SCF.p1(w.buy)) of the money at buy, \(SCF.p1(w.now)) now, " : "no share of the money, ") + "\(SCF.n1(w.risk))% of the risk")
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}
