//
//  IncYieldTheta.swift
//  Sunny
//
//  Home's Yield and Theta cards (handoff 2026-12-07 §1; SunnyIncome part "yield" and "theta", narrow). They replace the
//  Sundial today card in "2 · Your book" on every moment: Yield first, then Theta, 20 apart like the cards under them.
//  Neither has a button. The numbers are sunny-home's `yt` (one build per book, Together its own): a week runs Saturday
//  to Friday and goes by its Monday; the five finished weeks, then this week dashed.
//    Yield = premium kept on the contracts closed that week (bought back, expired or assigned; Nik 9 Dec 2026, was by
//    expiry week) ÷ what the shares cost at the week's end (plus the cash behind sold IWM puts); this week's bar is what
//    it comes to if every leg expiring by Friday expires.
//    Theta = time decay earned on what was sold, burned on what was bought, from each close's theta; this week adds
//    today to Friday at today's price. Earned ÷ burned is the grey line over the bars.
//  Card: padding 16 16 4, radius 22, sections 14 apart, on SunnyGlass; title 17/22 700, one grey line 13/16, the hero
//  34/40 over a hairline, the chart (96 high), rows 15/20. Dollar figures follow the privacy switch (BriefMask).
//

import SwiftUI

// MARK: - The model (built once per build, never in a body)

nonisolated struct YTModel: Sendable, Equatable {
    struct YW: Sendable, Equatable { let mon: String; let fri: String; let kept: Double; let y: Double }
    struct TW: Sendable, Equatable { let mon: String; let fri: String; let e: Double; let b: Double }
    let curMon: String, curFri: String
    let yDone: [YW], yCur: Double, base: Double, iwm: Bool
    let tDone: [TW], tCur: TW, longs: String

    static func build(_ j: JSONValue?) -> YTModel? {
        guard let j, let mon = j["week"]["mon"].string, let fri = j["week"]["fri"].string else { return nil }
        let Y = j["yield"], H = j["theta"]
        let yd: [YW] = Y["weeks"].array.compactMap { w in
            guard let m = w["mon"].string, let f = w["fri"].string, let b = w["base"].double, b > 0 else { return nil }
            let k = w["kept"].double ?? 0
            return YW(mon: m, fri: f, kept: k, y: k / b * 100)
        }
        let cb = Y["cur"]["base"].double ?? 0
        let td: [TW] = H["weeks"].array.compactMap { w in
            guard let m = w["mon"].string, let f = w["fri"].string else { return nil }
            return TW(mon: m, fri: f, e: w["e"].double ?? 0, b: w["b"].double ?? 0)
        }
        return YTModel(curMon: mon, curFri: fri, yDone: yd, yCur: cb > 0 ? (Y["cur"]["pot"].double ?? 0) / cb * 100 : 0,
                       base: Y["base"].double ?? 0, iwm: Y["iwm"].bool,
                       tDone: td, tCur: TW(mon: mon, fri: fri, e: H["cur"]["e"].double ?? 0, b: H["cur"]["b"].double ?? 0),
                       longs: H["longs"].string ?? "none")
    }
}

/// The words both cards use: dates, signs, money, multiples.
nonisolated enum YTF {
    private static let MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    static func m(_ iso: String) -> Int { Int(iso.dropFirst(5).prefix(2)) ?? 1 }
    static func d(_ iso: String) -> Int { Int(iso.dropFirst(8).prefix(2)) ?? 1 }
    static func md(_ iso: String) -> String { "\(MO[max(0, min(11, m(iso) - 1))]) \(d(iso))" }
    /// "Nov 30 to Dec 4", "Nov 2 to 6".
    static func span(_ a: String, _ b: String) -> String { "\(md(a)) to \(m(a) == m(b) ? String(d(b)) : md(b))" }
    /// Under each bar: the month only when it changes.
    static func dateL(_ mons: [String], _ j: Int) -> String { j > 0 && m(mons[j - 1]) == m(mons[j]) ? String(d(mons[j])) : md(mons[j]) }
    static func sg(_ v: Double) -> String { v < 0 ? "\u{2212}" : "" }
    static func pc(_ v: Double) -> String { "\(sg(v))\(String(format: "%.2f", abs(v)))%" }
    static func usd(_ v: Double) -> String {
        let f = NumberFormatter(); f.numberStyle = .decimal; f.maximumFractionDigits = 0
        return "\(sg(v.rounded()))$\(f.string(from: NSNumber(value: abs(v.rounded()))) ?? "0")"
    }
    static func fx(_ r: Double) -> String { (r >= 9.95 ? String(Int(r.rounded())) : String(format: "%.1f", r)) + "\u{00D7}" }
}

// MARK: - Colours and type

private enum YTC {
    static let ink = S.ink
    static let mu = SF.grey                                   // #8C8C8C dark, #6E6E6E light
    static let bar = S.dyn(0xCFCFCF, 0x4A4A4A)                 // the finished weeks before the last
    static let hole = S.dyn(0xFFFFFF, 0x000000)                // this week's hollow dot
    static func line(_ a: Double) -> Color { IncC.line(a) }
}

private extension View {
    /// tab false for words: Inter's tabular figures set the hyphen in "5-week" a digit wide.
    func yt(_ size: CGFloat, _ line: CGFloat, _ w: CGFloat = 400, tr: CGFloat = 0, _ c: Color = YTC.ink, tab: Bool = true) -> some View {
        sType(SType(size: size, weight: w, line: line, tracking: tr), tabular: tab).foregroundStyle(c)
    }
}

/// The 135° hatch of the burned bars: 2 pt grey stripes, 2 pt apart.
private struct Hatch: View {
    var body: some View {
        Canvas { ctx, size in
            var p = Path()
            let step = 4 * 2.squareRoot()
            var c = -size.height
            while c < size.width + size.height {
                p.move(to: CGPoint(x: c, y: size.height)); p.addLine(to: CGPoint(x: c + size.height, y: 0))
                c += step
            }
            ctx.stroke(p, with: .color(YTC.mu), lineWidth: 2)
        }
    }
}

private struct YTShell<Content: View>: View {
    let label: String
    @ViewBuilder let content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 14) { content }
            .padding(EdgeInsets(top: 16, leading: 16, bottom: 4, trailing: 16))
            .frame(maxWidth: .infinity, alignment: .leading)
            .sunnyGlass(radius: 22)
            .padding(.horizontal, S.margin)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)
    }
}

private struct YTHead: View {
    let title: String, line: String
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(title).yt(17, 22, 700, tr: -0.01).accessibilityAddTraits(.isHeader)
            Text(line).yt(13, 16, 400, YTC.mu).fixedSize(horizontal: false, vertical: true)
        }
    }
}

private struct YTHero: View {
    let big: String, sub: String
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(big).yt(34, 40, 700, tr: -0.02).lineLimit(1).minimumScaleFactor(0.6)
            Text(sub).yt(13, 16, 400, YTC.mu).fixedSize(horizontal: false, vertical: true)
        }
        .padding(.top, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(alignment: .top) { Rectangle().fill(YTC.line(0.08)).frame(height: 1) }
        .accessibilityElement(children: .combine)
    }
}

private struct YTRows: View {
    let rows: [(String, String)]
    var body: some View {
        VStack(spacing: 0) {
            ForEach(rows, id: \.0) { r in
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Text(r.0).yt(15, 20, 500, YTC.mu, tab: false).lineLimit(1)
                        Spacer(minLength: 0)
                        Text(r.1).yt(15, 20, 500).lineLimit(1)
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        Text(r.0).yt(15, 20, 500, YTC.mu, tab: false)
                        Text(r.1).yt(15, 20, 500)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(.vertical, 10)
                .overlay(alignment: .top) { Rectangle().fill(YTC.line(0.08)).frame(height: 1) }
                .accessibilityElement(children: .combine)
            }
        }
    }
}

private let chartH: CGFloat = 96

// MARK: - Yield

struct YieldCardView: View {
    let m: YTModel
    let privacy: Bool

    private struct Col: Identifiable { let id: String; let v: String; let l: String; let h: CGFloat; let now: Bool; let on: Bool }

    var body: some View {
        if let last = m.yDone.last {
            let ys = m.yDone.map(\.y) + [m.yCur], mons = m.yDone.map(\.mon) + [m.curMon]
            let mx = max(ys.max() ?? 0, 1e-9), n = ys.count
            let cols = ys.indices.map { j in
                Col(id: mons[j], v: "\(YTF.sg(ys[j]))\(String(format: "%.2f", abs(ys[j])))", l: YTF.dateL(mons, j),
                    h: max(2, ys[j] / mx * chartH), now: j == n - 1, on: j == n - 2)
            }
            let av = m.yDone.map(\.y).reduce(0, +) / Double(m.yDone.count), yr = (av * 52).rounded()
            let mask: (String) -> String = { privacy ? BriefMask.mask($0) : $0 }
            YTShell(label: "Yield") {
                YTHead(title: "Yield", line: mask("Premium kept on $\(Int((m.base / 1000).rounded()))K of shares" + (m.iwm ? " and IWM cash" : "")))
                YTHero(big: YTF.pc(last.y), sub: "Last week, \(YTF.span(last.mon, last.fri)) · " + mask(YTF.usd(last.kept)) + (last.kept < 0 ? " given back" : " kept"))
                VStack(spacing: 0) {
                    HStack(alignment: .bottom, spacing: 4) {
                        ForEach(cols) { c in
                            UnevenRoundedRectangle(topLeadingRadius: 6, bottomLeadingRadius: 2, bottomTrailingRadius: 2, topTrailingRadius: 6)
                                .fill(c.now ? Color.clear : c.on ? YTC.ink : YTC.bar)
                                .overlay {
                                    if c.now {
                                        UnevenRoundedRectangle(topLeadingRadius: 6, bottomLeadingRadius: 2, bottomTrailingRadius: 2, topTrailingRadius: 6)
                                            .strokeBorder(YTC.mu, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3]))
                                    }
                                }
                                .frame(maxWidth: 32).frame(height: c.h)
                                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                        }
                    }
                    .frame(height: chartH)
                    .overlay(alignment: .bottom) { Rectangle().fill(YTC.line(0.08)).frame(height: 1) }
                    HStack(alignment: .top, spacing: 4) {
                        ForEach(cols) { c in
                            VStack(spacing: 2) {
                                Text(c.v).yt(13, 16, c.on ? 500 : 400, c.on ? YTC.ink : YTC.mu)
                                Text(c.l).yt(12, 16, 500, YTC.mu)
                            }
                            .lineLimit(1).minimumScaleFactor(0.7)
                            .frame(maxWidth: .infinity)
                        }
                    }
                    .padding(.top, 8)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Yield by week: " + ys.indices.map { "\(YTF.md(mons[$0])) \(cols[$0].v) percent" }.joined(separator: ", ")
                                    + ". The last, dashed, is this week if Friday expires.")
                YTRows(rows: [("\(m.yDone.count)-week average", "\(YTF.pc(av)) · \(YTF.sg(yr))\(Int(abs(yr)))% a year"),
                              ("This week", "up to \(YTF.pc(m.yCur)) by Friday")])
            }
        }
    }
}

// MARK: - Theta

struct ThetaCardView: View {
    let m: YTModel
    let privacy: Bool

    private struct Col: Identifiable { let id: String; let x: String; let l: String; let r: Double; let he: CGFloat; let hb: CGFloat; let now: Bool; let on: Bool }

    var body: some View {
        if let last = m.tDone.last {
            let all = m.tDone + [m.tCur], n = all.count
            let xr: (YTModel.TW) -> Double = { $0.e / max(1, $0.b) }, net: (YTModel.TW) -> Double = { $0.e - $0.b }
            let mx = max(all.flatMap { [$0.e, $0.b] }.max() ?? 1, 1)
            let rs = all.map(xr), lo = rs.min() ?? 0, hi = rs.max() ?? 0
            let mons = all.map(\.mon)
            let cols = all.indices.map { j in
                Col(id: mons[j], x: YTF.fx(rs[j]), l: YTF.dateL(mons, j), r: rs[j], he: max(2, all[j].e / mx * chartH),
                    hb: max(2, all[j].b / mx * chartH), now: j == n - 1, on: j == n - 2)
            }
            let burns = all.contains { $0.b > 0 }
            let sE = m.tDone.map(\.e).reduce(0, +), sB = m.tDone.map(\.b).reduce(0, +)
            let aN = (sE - sB) / Double(m.tDone.count)
            let mask: (String) -> String = { privacy ? BriefMask.mask($0) : $0 }
            let what = m.longs == "leaps" ? "LEAPS and hedges" : m.longs == "hedges" ? "hedges" : "what you hold"
            let rows: [(String, String)] = [("\(m.tDone.count)-week average", mask("\(YTF.usd(aN)) net a week"))]
                + (burns ? [("Earned over burned", "\(YTF.fx(sE / max(1, sB))) on average")] : [])
                + [("This week", mask("about \(YTF.usd(net(m.tCur))) net") + (burns ? ", \(YTF.fx(xr(m.tCur)))" : "") + " by Friday")]
            YTShell(label: "Theta") {
                YTHead(title: "Theta", line: "Time decay earned on what you sold, burned on \(what)")
                YTHero(big: mask(YTF.usd(net(last))),
                       sub: "Last week net, \(YTF.span(last.mon, last.fri)) · " + mask("\(YTF.usd(last.e)) earned, \(YTF.usd(last.b)) burned") + (burns ? ", \(YTF.fx(xr(last)))" : ""))
                VStack(alignment: .leading, spacing: 0) {
                    legend(burns).padding(.bottom, 10)
                    if burns { band(cols, lo: lo, hi: hi) }
                    HStack(alignment: .bottom, spacing: 0) {
                        ForEach(cols) { c in
                            HStack(alignment: .bottom, spacing: 3) {
                                UnevenRoundedRectangle(topLeadingRadius: 4, bottomLeadingRadius: 1, bottomTrailingRadius: 1, topTrailingRadius: 4)
                                    .fill(c.now ? Color.clear : c.on ? YTC.ink : YTC.bar)
                                    .overlay {
                                        if c.now {
                                            UnevenRoundedRectangle(topLeadingRadius: 4, bottomLeadingRadius: 1, bottomTrailingRadius: 1, topTrailingRadius: 4)
                                                .strokeBorder(YTC.mu, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3]))
                                        }
                                    }
                                    .frame(maxWidth: 16).frame(height: c.he)
                                Hatch()
                                    .clipShape(UnevenRoundedRectangle(topLeadingRadius: 4, bottomLeadingRadius: 1, bottomTrailingRadius: 1, topTrailingRadius: 4))
                                    .opacity(c.now ? 0.5 : 1)
                                    .frame(maxWidth: 16).frame(height: c.hb)
                            }
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                        }
                    }
                    .frame(height: chartH)
                    .overlay(alignment: .bottom) { Rectangle().fill(YTC.line(0.16)).frame(height: 1) }
                    .padding(.top, 8)
                    HStack(spacing: 0) {
                        ForEach(cols) { c in
                            Text(c.l).yt(12, 16, 500, YTC.mu).lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: .infinity)
                        }
                    }
                    .padding(.top, 6)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Theta by week, earned over burned: " + cols.map { "\(YTF.md($0.id)) \($0.x)" }.joined(separator: ", ")
                                    + ". Earned and burned bars side by side. The last, dashed, is this week at today’s price.")
                YTRows(rows: rows)
            }
        }
    }

    private func legend(_ burns: Bool) -> some View {
        HStack(spacing: 14) {
            HStack(spacing: 6) { RoundedRectangle(cornerRadius: 2).fill(YTC.ink).frame(width: 8, height: 8); Text("Earned") }
            HStack(spacing: 6) { Hatch().clipShape(RoundedRectangle(cornerRadius: 2)).frame(width: 8, height: 8); Text("Burned") }
            if burns { HStack(spacing: 6) { RoundedRectangle(cornerRadius: 1).fill(YTC.mu).frame(width: 12, height: 2); Text("Earned \u{00F7} burned") } }
        }
        .yt(12, 16, 500, YTC.mu)
        .lineLimit(1).minimumScaleFactor(0.7)
    }

    /// The multiple as a grey line in a 52 pt band: a dot at the centre of each week's pair, its value over it; the
    /// last finished week ink at 500, this week's segment dashed and its dot hollow.
    private func band(_ cols: [Col], lo: Double, hi: Double) -> some View {
        let yOf: (Double) -> CGFloat = { r in 22 + CGFloat(hi - lo > 0.05 ? 1 - (r - lo) / (hi - lo) : 0.5) * 24 }
        return GeometryReader { g in
            let n = CGFloat(cols.count), xOf: (Int) -> CGFloat = { (CGFloat($0) + 0.5) / n * g.size.width }
            ZStack(alignment: .topLeading) {
                Path { p in
                    for j in 0..<(cols.count - 1) {
                        let pt = CGPoint(x: xOf(j), y: yOf(cols[j].r))
                        if j == 0 { p.move(to: pt) } else { p.addLine(to: pt) }
                    }
                }
                .stroke(YTC.mu, style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round))
                if cols.count >= 2 {
                    Path { p in
                        p.move(to: CGPoint(x: xOf(cols.count - 2), y: yOf(cols[cols.count - 2].r)))
                        p.addLine(to: CGPoint(x: xOf(cols.count - 1), y: yOf(cols[cols.count - 1].r)))
                    }
                    .stroke(YTC.mu, style: StrokeStyle(lineWidth: 1.5, dash: [3, 3]))
                }
                ForEach(Array(cols.enumerated()), id: \.offset) { j, c in
                    Text(c.x).yt(13, 16, c.on ? 500 : 400, c.on ? YTC.ink : YTC.mu).lineLimit(1).fixedSize()
                        .position(x: xOf(j), y: yOf(c.r) - 15)
                    Circle()
                        .fill(c.now ? YTC.hole : c.on ? YTC.ink : YTC.mu)
                        .overlay { if c.now { Circle().strokeBorder(YTC.mu, lineWidth: 1.5) } }
                        .frame(width: 7, height: 7)
                        .position(x: xOf(j), y: yOf(c.r))
                }
            }
        }
        .frame(height: 52)
    }
}

/// Yield then Theta, in Home's "2 · Your book" where the Sundial today card was.
struct YieldThetaCards: View {
    @Environment(BriefState.self) private var brief
    let privacy: Bool
    var body: some View {
        if let m = brief.ytModel {
            YieldCardView(m: m, privacy: privacy)
            ThetaCardView(m: m, privacy: privacy)
        }
    }
}
