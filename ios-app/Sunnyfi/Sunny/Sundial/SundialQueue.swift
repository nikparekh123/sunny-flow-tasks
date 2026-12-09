//
//  SundialQueue.swift
//  Sunny
//
//  Sundial as To do and the book, on the iPhone (handoff 2026-12-09, SunnyQueue.dc.html app). Replaces the Dec 7
//  board: the head and a freshness stamp (it scrolls with the page, Nik 9 Dec), To do (one row a name's action, in
//  order, each with Placed), Expiring today (only on a day something expires), The book (a block a name, the name opens
//  its facts and its settings sheet) and Banked this week (one line). 16 pt sides, the rows stacked (§8). Every number
//  and word is the server's (the board2 reply's `q`); the app lays it out, runs a row's life (to do, waiting, seen,
//  gone) and works out the moment from the clock. Nik's answers, 9 Dec 2026: one Friday, sell what fits with a red Buy
//  row first, each name's own Safe to line, puts on the call row, Expiring today built, in the money on its last day a
//  red buy-back row.
//

import SwiftUI
import UIKit

// MARK: - What the server sends (`q`)

nonisolated struct SDQ: Codable, Equatable, Sendable {
    let v: Int?
    let now: String?
    let lateMin: Int?
    let behindMin: Int?
    let sync: Sync?
    let market: Market?
    let rows: [Row]?
    let done: [Done]?
    let book: [Book]?
    let expiring: [Exp]?
    let banked: Banked?

    struct Sync: Codable, Equatable, Sendable { let checked: String?; let checkedLab: String?; let known: String?; let knownLab: String?; let offline: Bool? }
    struct Market: Codable, Equatable, Sendable { let open: Bool?; let openMins: Int?; let closeMins: Int?; let next: String?; let nextNames: [String]? }
    struct Basis: Codable, Equatable, Sendable { let text: String?; let did: String?; let seen: String?; let seenAt: String? }
    struct Rung: Codable, Equatable, Sendable { let m: Double; let v: Double }
    struct Mood: Codable, Equatable, Sendable { let key: String; let pct: Int? }
    struct Day: Codable, Equatable, Sendable { let ex: String; let wd: String; let dn: String; let n: Int?; let sold: Bool? }
    struct Leg: Codable, Equatable, Sendable { let q: String; let d: String; let p: String }
    struct SizeW: Codable, Equatable, Sendable { let v: String; let s: String? }
    struct Row: Codable, Equatable, Sendable {
        let key: String; let kind: String?; let t: String; let name: String?; let book: String?
        let title: String; let red: Bool?; let order: Double?
        let mood: Mood?; let word: String?; let reason: String?; let when: String?
        let circles: [Day]?
        let amt: Double?; let amtL: String?; let pctAmt: Bool?
        let legsL: String?; let legs: [Leg]?
        let safeL: String?; let safe: Double?; let safeCap: Bool?; let line: Double?; let ladder: [Rung]?
        let basis: Basis?; let newAt: String?; let made: Double?; let size: SizeW?
        var state: String?; var placedAt: String?; let placedIso: String?; var again: Bool?; let id: Int?
    }
    struct Done: Codable, Equatable, Sendable { let key: String; let seenAt: String?; let seenIso: String?; let placedAt: String? }
    struct Fact: Codable, Equatable, Sendable { let l: String; let v: String; let s: String? }
    struct WRow: Codable, Equatable, Sendable { let q: String; let d: String; let p: String; let itm: Bool? }
    struct Book: Codable, Equatable, Sendable {
        let k: String; let name: String; let book: String?
        let safe: Double; let capped: Bool?; let line: Double; let red: Bool?
        let text: String; let dot: String?; let seenRed: String?; let exp: String?; let expRed: Bool?
        let working: Int?; let seen: String?; let seenAt: String?
        let ladder: [Rung]?; let ladderSafe: Double?; let facts: [Fact]?; let workingRows: [WRow]?
    }
    struct Exp: Codable, Equatable, Sendable { let t: String; let name: String; let n: Int; let K: Double; let type: String; let itm: Bool?; let text: String; let how: String; let keep: Double }
    struct BankName: Codable, Equatable, Sendable { let t: String; let name: String; let total: Double; let n: Int }
    struct Banked: Codable, Equatable, Sendable { let total: Double?; let trades: Int?; let names: [BankName]? }
}

// MARK: - Colours (§8)

enum SQC {
    static let card = S.dyn(0xFFFFFF, 0x121212)
    static let ink = S.ink
    static let ink2 = S.dyn(0x555555, 0xAAAAAA)
    static let mu = S.dyn(0x6E6E6E, 0x8C8C8C)
    static let red = S.dyn(0xC41E24, 0xFF5A5F)
    static let ringR = Color(hex: 0xC41E24)
    static let grn = S.dyn(0x1C7840, 0x4CBB6C)
    static let amb = S.dyn(0x8A5A00, 0xE8A33D)
    static let ambDot = S.dyn(0xB87A00, 0xE8A33D)
    static let norm = S.dyn(0x555555, 0xC8C8C8)
    static let gry = Color(hex: 0x8C8C8C)
    /// the words on an ink button (the page colour)
    static let onInk = S.dyn(0xF2F2F2, 0x000000)
    static let hair = S.dynA(0x212121, 0.08, 0xFFFFFF, 0.08)
    static let hair2 = S.dynA(0x212121, 0.24, 0xFFFFFF, 0.20)
    static let ring = S.dynA(0x212121, 0.07, 0xFFFFFF, 0.06)
    static let ringW = S.dynA(0x212121, 0.16, 0xFFFFFF, 0.14)
    static let trk = S.dynA(0x212121, 0.10, 0xFFFFFF, 0.14)
    static let hi = S.dynA(0x212121, 0.05, 0xFFFFFF, 0.07)
    static let hold = S.dynA(0xC41E24, 0.10, 0xE82127, 0.16)
    static let bd2 = S.dynA(0x212121, 0.28, 0xFFFFFF, 0.24)
    static func mood(_ k: String) -> (dot: Color, word: Color) {
        switch k { case "Lean in": (grn, grn); case "Careful": (ambDot, amb); default: (gry, norm) }
    }
}

private extension View {
    func q(_ s: CGFloat, _ l: CGFloat, _ w: CGFloat = 400, _ c: Color = SQC.ink, tr: CGFloat = 0) -> some View {
        sType(IncT.t(s, l, w, tr: tr)).foregroundStyle(c)
    }
}
/// A run inside a joined line.
private func run(_ s: String, _ size: CGFloat, _ w: CGFloat, _ c: Color) -> Text { Text(s).font(.inter(size, w, tabular: true)).foregroundStyle(c) }
/// A dot that flows with its words.
private func dotRun(_ c: Color, _ size: CGFloat = 15) -> Text {
    Text(Image(systemName: "circle.fill")).font(.system(size: 7)).baselineOffset(size > 14 ? 1.5 : 1).foregroundStyle(c) + Text("  ").font(.inter(size, 400))
}

private enum SQF {
    static func safe(_ x: Double, _ capped: Bool? = nil) -> String { (x < 0 ? "−" : "+") + SD2F.num(abs(x)) + "%" + (capped == true ? "+" : "") }
    static func signedK(_ x: Double) -> String { (x < -0.5 ? "−" : "+") + SDF.kC(x) }
    static func plural(_ n: Int, _ one: String, _ many: String) -> String { "\(n) \(n == 1 ? one : many)" }
    static func and(_ xs: [String]) -> String { xs.count < 2 ? xs.joined() : xs.dropLast().joined(separator: ", ") + " and " + xs.last! }
}

private let sqEase = Animation.timingCurve(0.2, 0.7, 0.2, 1, duration: 0.32)
private let sqGone = Animation.timingCurve(0.2, 0.7, 0.2, 1, duration: 0.5)

// MARK: - The moment (§7)

private enum QMoment { case open, behind, offline, pre, closed }
private func momentOf(_ q: SDQ, _ now: Date) -> (QMoment, Int) {
    let mins = SDF.nyMinutes(now)
    let ago = SDF.parse(q.sync?.checked).map { Int(now.timeIntervalSince($0) / 60) } ?? 999
    let m = q.market
    if m?.open != true || mins >= (m?.closeMins ?? 960) { return (.closed, ago) }
    if mins < (m?.openMins ?? 570) { return (.pre, ago) }
    if q.sync?.offline == true { return (.offline, ago) }
    if ago > (q.behindMin ?? 11) { return (.behind, ago) }
    return (.open, ago)
}

// MARK: - A row's life (§3.5)

/// A row on screen: the server's, or one leaving (the tick for about 1.7 s, then it folds away).
private struct QItem: Identifiable, Equatable {
    let id: String
    var row: SDQ.Row
    var seenLab: String?
}
private func idOf(_ r: SDQ.Row) -> String { "\(r.key)@\(r.basis?.seenAt ?? "")" }

// MARK: - The page

struct SundialQueueView: View {
    let board: SD2
    let q: SDQ
    let acct: String
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var items: [QItem] = []
    @State private var started = false
    @State private var open: String?
    @State private var lad: String?
    @State private var nm: String?
    @State private var bk = false
    /// a tap shows at once (waiting); the server's reply then carries it on every device
    @State private var over: [String: SDQ.Row] = [:]
    @State private var fresh: [String: Date] = [:]
    @State private var lastSeen: [String: String] = [:]

    private var rowsIn: [SDQ.Row] { (q.rows ?? []).map { over[$0.key] ?? $0 } }

    var body: some View {
        // one view per account (SundialTab gives it .id(acct)), so a switch starts clean
        TimelineView(.everyMinute) { tl in
            let mo = momentOf(q, tl.date)
            content(mo.0, mo.1, tl.date)
        }
        .onAppear { if !started { started = true; items = rowsIn.map { QItem(id: idOf($0), row: $0) }; noteSeen(first: true) } }
        .onChange(of: rowsIn) { _, rows in sync(rows) }
        .onChange(of: q.book) { _, _ in noteSeen(first: false) }
    }

    @ViewBuilder private func content(_ m: QMoment, _ ago: Int, _ now: Date) -> some View {
        let closed = m == .closed
        let live = closed ? [] : items.filter { $0.seenLab == nil }.map(\.row)
        let nTodo = live.filter { ($0.state ?? "todo") == "todo" }.count
        let nWait = live.filter { $0.state == "wait" }.count, nLate = live.filter { $0.state == "late" }.count
        let hold = m == .pre ? "At the open" : m == .offline ? "Reconnect first" : nil
        VStack(alignment: .leading, spacing: 32) {
            head(m, ago, now, live)
            VStack(alignment: .leading, spacing: 16) {
                HStack(spacing: 10) {
                    Text("To do").q(22, 28, 600, tr: -0.01).accessibilityAddTraits(.isHeader)
                    Text("\(closed ? 0 : nTodo)").q(15, 20, 600, SQC.onInk)
                        .padding(.horizontal, 8).frame(minWidth: 28, minHeight: 28).background(Capsule().fill(SQC.ink))
                    let extra = [nWait > 0 ? "+ \(nWait) on \(nWait == 1 ? "its" : "their") way" : "", nLate > 0 ? "+ \(nLate) not showing" : ""].filter { !$0.isEmpty }.joined(separator: " ")
                    if !extra.isEmpty { Text(extra).q(15, 20, 400, SQC.mu).lineLimit(1).minimumScaleFactor(0.8) }
                }
                note(m, ago)
                VStack(spacing: 12) {
                    if !closed {
                        ForEach(items) { it in
                            QRowCard(it: it, open: open == it.row.key && it.seenLab == nil, ladOpen: lad == it.row.key, hold: hold,
                                     tog: { k in withAnimation(reduce ? nil : sqEase) { open = open == k ? nil : k; lad = nil } },
                                     togLad: { k in withAnimation(reduce ? nil : sqEase) { lad = lad == k ? nil : k } },
                                     act: act)
                            .transition(.opacity)
                        }
                        if items.isEmpty { empty }
                    }
                }
            }
            expiring(m, now)
            bookSection
            banked
        }
    }

    // MARK: Head and stamp (§2)

    private func head(_ m: QMoment, _ ago: Int, _ now: Date, _ live: [SDQ.Row]) -> some View {
        let late = live.filter { $0.state == "late" }, wait = live.filter { $0.state == "wait" }
        let sy = q.sync, mk = q.market
        let left = max(0, (mk?.openMins ?? 570) - SDF.nyMinutes(now))
        let st: (red: Bool, dot: Color, t: String, s: String) =
            !late.isEmpty ? (true, SQC.red, SQF.plural(late.count, "trade not showing", "trades not showing"), "Placed \(late[0].placedAt ?? "") · check IBKR")
            : !wait.isEmpty ? (true, SQC.red, wait.count == 1 ? "1 trade on its way in" : "\(wait.count) trades on their way in", "Placed \(wait.last?.placedAt ?? "") · IBKR in about 5 min")
            : m == .offline ? (true, SQC.red, "IBKR not connected", "Last checked \(sy?.checkedLab ?? "")")
            : m == .behind ? (true, SQC.red, "IBKR last checked \(sy?.checkedLab ?? "")", "\(ago) min ago")
            : m == .pre ? (false, SQC.gry, "Opens 9:30 AM", "In \(SD2F.left(Double(left))) · IBKR checked \(sy?.checkedLab ?? "")")
            : m == .closed ? (false, SQC.gry, "Market closed", "Opens \(mk?.next ?? "")")
            : (false, SQC.grn, "Knows your trades up to \(sy?.knownLab ?? "")", "IBKR checked \(sy?.checkedLab ?? "")")
        return VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 2) {
                SundialHead2.title
                Text("\(board.dayLab ?? "") · \(SDF.time(now)) · \(acct == "a" ? "Sunny" : acct == "b" ? "Nicolay" : "Together")").q(15, 20, 400, SQC.mu)
            }
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Circle().fill(st.dot).frame(width: 10, height: 10).alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] + 4 }
                (run(st.t, 15, 600, st.red ? SQC.red : SQC.ink) + run("  " + st.s, 15, 400, SQC.mu)).sType(IncT.t(15, 20))
                Spacer(minLength: 0)
            }
            .padding(.leading, 14).padding(.trailing, 18).padding(.vertical, 12)
            .frame(minHeight: 44)
            .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(st.red ? SQC.hold : SQC.card))
            .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(st.red ? SQC.red : SQC.ring, lineWidth: 1))
            .accessibilityElement(children: .combine)
        }
    }

    @ViewBuilder private func note(_ m: QMoment, _ ago: Int) -> some View {
        let sy = q.sync, mk = q.market
        let names = mk?.nextNames ?? []
        let n: (red: Bool, t: String, s: String)? =
            m == .behind ? (true, "IBKR is \(ago) minutes behind", "A trade you made since \(sy?.checkedLab ?? "") is not counted in these rows yet. Check before you sell more.")
            : m == .offline ? (true, "Sundial cannot see your trades", "IBKR is not connected. These rows are as of \(sy?.checkedLab ?? "") and may be wrong.")
            : m == .pre ? (false, "The plan for the open", "Nothing can be placed until 9:30 AM. Sizes can change with the opening prices.")
            : m == .closed ? (false, "Done for today", "Nothing to sell until the open." + (names.isEmpty ? "" : " \((mk?.next ?? "").split(separator: " ").first.map(String.init) ?? "") \(SQF.and(names)) sell again."))
            : nil
        if let n {
            VStack(alignment: .leading, spacing: 2) {
                Text(n.t).q(17, 22, 600, n.red ? SQC.red : SQC.ink)
                Text(n.s).q(15, 20, 400, SQC.mu).fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 20).padding(.vertical, 16)
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(SQC.card))
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(n.red ? SQC.ringR : SQC.ring, lineWidth: n.red ? 1.5 : 1))
            .accessibilityElement(children: .combine)
        }
    }

    private var empty: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Nothing to do").q(17, 22, 600)
            Text("Every name is sold or waiting. A new row shows here when Sundial has one.").q(15, 20, 400, SQC.mu).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 20).padding(.vertical, 24)
        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(SQC.hair2, lineWidth: 1))
    }

    // MARK: Expiring today (Nik 9 Dec, Q1)

    @ViewBuilder private func expiring(_ m: QMoment, _ now: Date) -> some View {
        let ex = q.expiring ?? []
        if !ex.isEmpty && m != .closed && m != .pre {
            let left = Double((q.market?.closeMins ?? 960) - SDF.nyMinutes(now))
            VStack(alignment: .leading, spacing: 16) {
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    Text("Expiring today").q(22, 28, 600, tr: -0.01).accessibilityAddTraits(.isHeader)
                    Spacer(minLength: 8)
                    Text("Keep \(SDF.kC(ex.reduce(0) { $0 + $1.keep }))").q(15, 20, 600)
                }
                Text("\(SD2F.left(left)) to the close").q(15, 20, 400, SQC.mu).padding(.top, -12)
                VStack(spacing: 0) {
                    ForEach(Array(ex.enumerated()), id: \.offset) { i, x in
                        HStack(alignment: .center, spacing: 10) {
                            IncLogo(t: x.t, size: 24, ratio: 0.62, ring: true)
                            (run(x.name, 15, 600, SQC.ink) + run(" · " + x.text, 15, 400, SQC.ink) + run(" · " + x.how, 15, 400, x.itm == true ? SQC.red : SQC.mu))
                                .sType(IncT.t(15, 20)).frame(maxWidth: .infinity, alignment: .leading)
                            Text("Keep \(SDF.kC(x.keep))").q(15, 20, 500).fixedSize()
                        }
                        .padding(.horizontal, 16).padding(.vertical, 12).frame(minHeight: 52)
                        .overlay(alignment: .top) { if i > 0 { Rectangle().fill(SQC.hair).frame(height: 1) } }
                    }
                }
                .padding(.vertical, 4)
                .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(SQC.card))
                .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(SQC.ring, lineWidth: 1))
            }
        }
    }

    // MARK: The book (§4)

    private var bookSection: some View {
        let book = q.book ?? []
        return VStack(alignment: .leading, spacing: 16) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text("The book").q(22, 28, 600, tr: -0.01).accessibilityAddTraits(.isHeader)
                Text("Every name, and why").q(15, 20, 400, SQC.mu)
            }
            VStack(spacing: 0) {
                ForEach(Array(book.enumerated()), id: \.element.k) { i, b in
                    QBookBlock(b: b, first: i == 0, open: nm == b.k, fresh: fresh[b.k] != nil, acct: acct) {
                        withAnimation(reduce ? nil : sqEase) { nm = nm == b.k ? nil : b.k }
                    }
                }
            }
            .padding(.vertical, 2)
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(SQC.card))
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(SQC.ring, lineWidth: 1))
        }
    }

    // MARK: Banked this week (§5)

    private var banked: some View {
        let bn = q.banked
        let total = bn?.total ?? 0, names = bn?.names ?? []
        return VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 0) {
                Button { withAnimation(reduce ? nil : sqEase) { bk.toggle() } } label: {
                    HStack(alignment: .center, spacing: 10) {
                        (run("Banked this week  ", 15, 600, SQC.ink) + run(SQF.signedK(total), 15, 600, total < 0 ? SQC.red : SQC.grn)
                         + run("  " + SQF.plural(bn?.trades ?? 0, "closed trade", "closed trades") + " on " + SQF.plural(names.count, "name", "names"), 15, 400, SQC.mu))
                            .sType(IncT.t(15, 20)).multilineTextAlignment(.leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        QChev(open: bk, size: 12).foregroundStyle(SQC.mu)
                    }
                    .padding(.horizontal, 16).padding(.vertical, 10).frame(minHeight: 56)
                    .contentShape(.rect)
                }
                .buttonStyle(QPress())
                .accessibilityHint(bk ? "Hides each name" : "Shows each name")
                if bk {
                    VStack(alignment: .leading, spacing: 8) {
                        ForEach(names, id: \.t) { x in
                            HStack(alignment: .firstTextBaseline, spacing: 8) {
                                Text(x.name).q(15, 20, 600)
                                Text(SQF.signedK(x.total)).q(15, 20, 500)
                                Text(SQF.plural(x.n, "trade", "trades")).q(13, 16, 400, SQC.mu)
                            }
                        }
                    }
                    .padding(.horizontal, 16).padding(.bottom, 16)
                    .transition(.opacity)
                }
            }
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(SQC.card))
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(SQC.ring, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            Text("Seen is the last trade IBKR has shown for that name. Working is calls sold and still open.")
                .q(13, 18, 400, SQC.mu).fixedSize(horizontal: false, vertical: true)
        }
    }

    // MARK: Life

    /// The server's rows came in: keep the ones leaving in their place (§3.5). A row whose name has a newer trade in
    /// IBKR (or that was placed) shows the tick, then folds away; one that left for another reason just folds away.
    private func sync(_ rows: [SDQ.Row]) {
        let next = rows.map { QItem(id: idOf($0), row: $0) }
        let ids = Set(next.map(\.id))
        var out = next
        for (i, p) in items.enumerated() where !ids.contains(p.id) {
            if p.seenLab != nil { out.insert(p, at: min(i, out.count)); continue }
            let d = (q.done ?? []).first { $0.key == p.row.key }
            let b = (q.book ?? []).first { $0.k == p.row.t }
            let newer: Bool = {
                guard let bs = SDF.parse(b?.seenAt) else { return false }
                guard let rs = SDF.parse(p.row.basis?.seenAt) else { return true }
                return bs > rs
            }()
            guard d != nil || newer || p.row.state == "wait" || p.row.state == "late" else { continue }
            var lv = p
            lv.seenLab = d?.seenAt ?? (newer ? b?.seen : nil) ?? SDF.time(.now)
            out.insert(lv, at: min(i, out.count))
            let id = p.id
            Task { @MainActor in
                try? await Task.sleep(for: .milliseconds(1700))
                withAnimation(reduce ? .easeOut(duration: 0.2) : sqGone) { items.removeAll { $0.id == id } }
            }
        }
        withAnimation(reduce ? nil : sqGone) { items = out }
        if let o = open, !out.contains(where: { $0.row.key == o && $0.seenLab == nil }) { open = nil }
    }

    /// The book row tinted with "just now" for 8 s after a trade on that name shows (§3.5).
    private func noteSeen(first: Bool) {
        var hit: [String] = []
        for b in q.book ?? [] {
            let s = b.seenAt ?? ""
            if !first, let old = lastSeen[b.k], old != s, !s.isEmpty { hit.append(b.k) }
            lastSeen[b.k] = s
        }
        guard !hit.isEmpty else { return }
        let at = Date.now
        for k in hit { fresh[k] = at }
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(8))
            withAnimation(.easeOut(duration: 0.6)) { for k in hit where fresh[k] == at { fresh[k] = nil } }
        }
    }

    private func act(_ r: SDQ.Row, _ a: String) {
        var o = r
        switch a {
        case "place": o.state = "wait"; o.placedAt = SDF.time(.now); o.again = false
        case "keep": o.state = "wait"; o.again = true
        default: o.state = "todo"
        }
        withAnimation(.easeOut(duration: 0.25)) { over[r.key] = o; if a == "place", open == r.key { open = nil } }
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        Task { @MainActor in
            _ = await SundialStore2.shared.placed(r.key, act: a, row: r, acct: acct)
            over[r.key] = nil
        }
    }
}

// MARK: - One To do row (§3.2, stacked as §8)

private struct QRowCard: View {
    let it: QItem
    let open: Bool
    let ladOpen: Bool
    let hold: String?
    let tog: (String) -> Void
    let togLad: (String) -> Void
    let act: (SDQ.Row, String) -> Void

    var body: some View {
        let r = it.row
        let st = it.seenLab != nil ? "seen" : (r.state ?? "todo")
        let ring: (Color, CGFloat) = st == "wait" ? (SQC.ringW, 1) : (st == "late" || (r.red == true && st == "todo")) ? (SQC.ringR, 1.5) : (SQC.ring, 1)
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 12) {
                HStack(alignment: .top, spacing: 14) {
                    IncLogo(t: r.t, size: 36, ratio: 0.62, ring: true)
                    VStack(alignment: .leading, spacing: 7) {
                        HStack(alignment: .firstTextBaseline, spacing: 8) {
                            Text(r.title).q(19, 24, 600, tr: -0.015).fixedSize(horizontal: false, vertical: true)
                            if st == "todo", let n = r.newAt {
                                Text("New \(n)").q(13, 16, 600, SQC.onInk).lineLimit(1).fixedSize()
                                    .padding(.horizontal, 8).frame(height: 22).background(Capsule().fill(SQC.ink))
                            }
                        }
                        moodLine(r)
                        line3(r, st)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                if let cs = r.circles, !cs.isEmpty {
                    HStack(alignment: .top, spacing: 10) { ForEach(cs, id: \.ex) { QDay(c: $0) } }
                        .padding(.leading, 50)
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel("Dates: " + cs.map { "\($0.wd) \($0.dn), " + (($0.n ?? 0) > 0 ? "sell \($0.n!)" : $0.sold == true ? "sold" : "nothing") }.joined(separator: "; "))
                }
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 10) { amount(r); Spacer(minLength: 8); action(r, st); arrow(r) }
                    VStack(alignment: .leading, spacing: 10) {
                        HStack(spacing: 10) { amount(r); Spacer(minLength: 8); arrow(r) }
                        action(r, st)
                    }
                }
                .padding(.leading, 50)
            }
            .padding(.leading, 14).padding(.trailing, 6).padding(.top, 16).padding(.bottom, 12)
            .opacity(st == "wait" ? 0.72 : 1)
            if open {
                QDetail(r: r, ladOpen: ladOpen, togLad: { togLad(r.key) })
                    .transition(.opacity)
            }
        }
        .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(st == "wait" ? Color.clear : SQC.card))
        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(ring.0, lineWidth: ring.1))
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .animation(.easeOut(duration: 0.3), value: st)
    }

    @ViewBuilder private func moodLine(_ r: SDQ.Row) -> some View {
        if let t = moodText(r) { t.sType(IncT.t(15, 20)).fixedSize(horizontal: false, vertical: true) }
    }
    /// Line 2: the mood's dot and word, the red word of a buy, then the grey reason.
    private func moodText(_ r: SDQ.Row) -> Text? {
        guard r.mood != nil || r.word != nil || r.reason != nil else { return nil }
        var t = Text("")
        if let m = r.mood { let mc = SQC.mood(m.key); t = dotRun(mc.dot) + run(m.key + " ", 15, 600, mc.word) }
        if let w = r.word { t = t + run(w + " ", 15, 600, SQC.red) }
        if let s = r.reason { t = t + run(s, 15, 400, SQC.mu) }
        return t
    }

    private func line3(_ r: SDQ.Row, _ st: String) -> some View {
        let s: String, c: Color
        switch st {
        case "late": s = "Placed \(r.placedAt ?? ""). Not in IBKR after 10 min. Check the order."; c = SQC.red
        case "wait": s = "Placed \(r.placedAt ?? ""). " + (r.again == true ? "Still waiting for IBKR." : "Waiting for IBKR, about 5 min."); c = SQC.mu
        case "seen": s = "IBKR shows it, \(it.seenLab ?? ""). Done."; c = SQC.grn
        default: s = (r.basis?.text ?? "") + (r.basis?.seen.map { " · seen \($0)" } ?? ""); c = SQC.mu
        }
        return HStack(alignment: .firstTextBaseline, spacing: 6) {
            if st == "wait" { QSpinner(color: SQC.mu).frame(width: 12, height: 12).alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] + 4 } }
            (st == "todo" && r.when != nil ? run(r.when! + "  ", 13, 600, SQC.ink2) + run(s, 13, 400, c) : run(s, 13, 400, c))
                .sType(IncT.t(13, 18)).fixedSize(horizontal: false, vertical: true)
        }
    }

    private func amount(_ r: SDQ.Row) -> some View {
        let a = r.amt.map { r.pctAmt == true ? "\(Int($0))%" : SDF.kC($0) } ?? ""
        return (run(a, 17, 600, SQC.ink) + run(" " + (r.amtL ?? ""), 13, 400, SQC.mu)).sType(IncT.t(17, 22)).lineLimit(1).fixedSize()
    }

    @ViewBuilder private func action(_ r: SDQ.Row, _ st: String) -> some View {
        switch st {
        case "todo":
            if let hold { Text(hold).q(13, 16, 600, SQC.mu).lineLimit(1).fixedSize().frame(height: 40) }
            else { QInkButton(title: "Placed") { act(r, "place") } }
        case "wait": QLineButton(title: "Undo") { act(r, "undo") }
        case "late":
            HStack(spacing: 8) {
                QInkButton(title: "Keep waiting", pad: 16) { act(r, "keep") }
                QLineButton(title: "Not placed", pad: 16) { act(r, "notplaced") }
            }
        default:
            Circle().fill(SQC.grn).frame(width: 40, height: 40)
                .overlay { Image(systemName: "checkmark").font(.system(size: 15, weight: .bold)).foregroundStyle(SQC.onInk) }
                .accessibilityLabel("Done")
        }
    }

    private func arrow(_ r: SDQ.Row) -> some View {
        Button { tog(r.key) } label: {
            QChev(open: open, size: 14).foregroundStyle(SQC.mu).frame(width: 40, height: 40).contentShape(.rect)
        }
        .buttonStyle(QPress())
        .accessibilityLabel(open ? "Less on \(r.title)" : "More on \(r.title)")
        .disabled(it.seenLab != nil)
    }
}

/// A date circle (§3.3): the weekday, the day of the month (filled ink: to sell; outlined: sold), the count or a dot.
private struct QDay: View {
    let c: SDQ.Day
    /// grows with larger text, so "Mon" and the day number never wrap (9 Dec 2026, checked at XXL)
    @ScaledMetric(relativeTo: .footnote) private var d: CGFloat = 30
    var body: some View {
        let on = (c.n ?? 0) > 0
        VStack(spacing: 3) {
            Text(c.wd).q(12, 14, 500, SQC.mu).lineLimit(1).fixedSize()
            Text(c.dn).q(13, 16, 600, on ? SQC.onInk : SQC.mu).lineLimit(1).fixedSize()
                .frame(width: d, height: d)
                .background(Circle().fill(on ? SQC.ink : .clear))
                .overlay { if !on { Circle().strokeBorder(SQC.hair2, lineWidth: 1) } }
            Group {
                if on { Text("\(c.n!)").q(13, 16, 700) }
                else if c.sold == true { Circle().fill(SQC.gry).frame(width: 5, height: 5) }
                else { Color.clear }
            }
            .frame(height: 16)
        }
        .frame(minWidth: d + 2)
        .fixedSize(horizontal: true, vertical: false)
    }
}

// MARK: - The detail (§3.4)

private struct QDetail: View {
    let r: SDQ.Row
    let ladOpen: Bool
    let togLad: () -> Void
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            VStack(alignment: .leading, spacing: 6) {
                Text(r.legsL ?? "The dates").q(13, 16, 500, SQC.mu)
                Grid(alignment: .leading, horizontalSpacing: 12, verticalSpacing: 6) {
                    ForEach(Array((r.legs ?? []).enumerated()), id: \.offset) { _, g in
                        GridRow {
                            Text(g.q).q(15, 20, 500)
                            Text(g.d).q(15, 20, 500, SQC.ink2)
                            Text(g.p).q(15, 20, 500, SQC.mu)
                        }
                    }
                }
            }
            if let safe = r.safe, let line = r.line {
                VStack(alignment: .leading, spacing: 8) {
                    Text(r.safeL ?? "Safe to").q(13, 16, 500, SQC.mu)
                    Text(SQF.safe(safe, r.safeCap)).q(22, 28, 600, safe < line ? SQC.red : SQC.ink, tr: -0.01)
                    GeometryReader { g in
                        ZStack(alignment: .leading) {
                            Capsule().fill(SQC.trk).frame(height: 6)
                            Capsule().fill(SQC.ink).frame(width: g.size.width * max(0, min(1, safe / 30)), height: 6)
                            RoundedRectangle(cornerRadius: 1).fill(SQC.ringR).frame(width: 2, height: 16)
                                .offset(x: g.size.width * min(1, line / 30) - 1)
                        }
                        .frame(width: g.size.width, height: g.size.height, alignment: .leading)
                    }
                    .frame(height: 16)
                    .accessibilityHidden(true)
                    Text("The line is +\(SD2F.num(line))%").q(13, 16, 400, SQC.mu)
                    Button(action: togLad) {
                        HStack(spacing: 6) { Text("Every level").q(13, 16, 600); QChev(open: ladOpen, size: 12).foregroundStyle(SQC.ink) }
                            .frame(height: 32).contentShape(.rect)
                    }
                    .buttonStyle(QPress())
                    if ladOpen { QLadder(ladder: r.ladder ?? [], safe: safe, capped: r.safeCap, line: line).transition(.opacity) }
                }
            }
            HStack(alignment: .top, spacing: 24) {
                block("Based on", r.basis?.did ?? "", r.basis?.seen.map { "Seen \($0)" } ?? "")
                block("Made so far this week", SDF.kC(r.made ?? 0), r.name ?? r.t)
            }
            if let s = r.size { block("Size", s.v, s.s ?? "") }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, 14).padding(.bottom, 18)
        .overlay(alignment: .top) { Rectangle().fill(SQC.hair).frame(height: 1) }
        .padding(.horizontal, 18)
    }
    private func block(_ l: String, _ v: String, _ s: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(l).q(13, 16, 500, SQC.mu)
            Text(v).q(15, 20, 600).fixedSize(horizontal: false, vertical: true)
            if !s.isEmpty { Text(s).q(13, 18, 400, SQC.mu) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// The whole book a week out at +5% to +30%, a dashed Safe to line where it falls (§4.3).
private struct QLadder: View {
    let ladder: [SDQ.Rung]
    let safe: Double
    var capped: Bool? = nil
    let line: Double
    /// the level and value columns grow with larger text, so "+15%" never truncates (9 Dec 2026, checked at XXL)
    @ScaledMetric(relativeTo: .footnote) private var lw: CGFloat = 44
    @ScaledMetric(relativeTo: .footnote) private var vw: CGFloat = 64
    var body: some View {
        let big = max(1, ladder.map { abs($0.v) }.max() ?? 1)
        let at = ladder.firstIndex { $0.m * 100 > safe + 0.001 } ?? ladder.count
        let lc = safe < line ? SQC.red : SQC.ink2
        VStack(alignment: .leading, spacing: 6) {
            ForEach(0...ladder.count, id: \.self) { i in
                if i == at {
                    HStack(spacing: 8) {
                        QDash().stroke(lc, style: StrokeStyle(lineWidth: 1.5, dash: [3, 3])).frame(height: 1.5)
                        Text("Safe to \(SQF.safe(safe, capped))").q(13, 16, 600, lc).fixedSize()
                        QDash().stroke(lc, style: StrokeStyle(lineWidth: 1.5, dash: [3, 3])).frame(height: 1.5)
                    }
                }
                if i < ladder.count {
                    let x = ladder[i], c = x.v < -0.5 ? SQC.red : SQC.ink
                    HStack(spacing: 10) {
                        Text("+\(Int((x.m * 100).rounded()))%").q(13, 18, 500, SQC.ink2).lineLimit(1).fixedSize().frame(width: lw, alignment: .leading)
                        GeometryReader { g in
                            ZStack(alignment: .leading) {
                                Capsule().fill(SQC.trk)
                                Capsule().fill(c).frame(width: g.size.width * max(0.04, abs(x.v) / big))
                            }
                        }
                        .frame(height: 6)
                        Text(SQF.signedK(x.v)).q(13, 18, 500, c).lineLimit(1).fixedSize().frame(minWidth: vw, alignment: .trailing)
                    }
                }
            }
        }
        .frame(maxWidth: 320, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}
private struct QDash: Shape {
    func path(in r: CGRect) -> Path { Path { p in p.move(to: CGPoint(x: 0, y: r.midY)); p.addLine(to: CGPoint(x: r.maxX, y: r.midY)) } }
}

// MARK: - A name in the book (§4, the app's block: §8)

private struct QBookBlock: View {
    let b: SDQ.Book
    let first: Bool
    let open: Bool
    let fresh: Bool
    let acct: String
    let tog: () -> Void
    @State private var lad = false

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 8) {
                Button(action: tog) {
                    HStack(spacing: 8) {
                        IncLogo(t: b.k, size: 24, ratio: 0.62, ring: true)
                        Text(b.name).q(15, 20, 600).lineLimit(1)
                        QChev(open: open, size: 12).foregroundStyle(SQC.mu)
                    }
                    .frame(height: 40).contentShape(.rect)
                }
                .buttonStyle(QPress())
                .accessibilityHint(open ? "Hides its facts" : "Shows its facts")
                Spacer(minLength: 8)
                (run("Safe to  ", 13, 400, SQC.mu) + run(SQF.safe(b.safe, b.capped), 15, 600, b.red == true ? SQC.red : SQC.ink)).sType(IncT.t(15, 20)).fixedSize()
                Button { lad = true } label: {
                    Image(systemName: "info.circle").font(.system(size: 14)).foregroundStyle(SQC.mu).frame(width: 32, height: 32).contentShape(.rect)
                }
                .buttonStyle(QPress())
                .accessibilityLabel("What happens if \(b.name) rises")
                .popover(isPresented: $lad, arrowEdge: .top) {
                    VStack(alignment: .leading, spacing: 10) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("If \(b.name) rises").q(15, 20, 600)
                            Text("The whole book, a week from now").q(13, 18, 400, SQC.mu)
                        }
                        QLadder(ladder: b.ladder ?? [], safe: b.ladderSafe ?? b.safe, capped: b.capped, line: b.line)
                    }
                    .padding(.horizontal, 18).padding(.vertical, 16)
                    .frame(width: 300)
                    .presentationCompactAdaptation(.popover)
                }
            }
            VStack(alignment: .leading, spacing: 0) {
                let dot: Color? = b.dot == "red" ? SQC.red : b.dot == "green" ? SQC.grn : nil
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    ((dot.map { dotRun($0) } ?? Text("")) + run(b.text, 15, dot != nil ? 500 : 400, dot != nil ? SQC.ink : SQC.mu))
                        .sType(IncT.t(15, 20)).fixedSize(horizontal: false, vertical: true)
                    if fresh {
                        Text("just now").q(12, 16, 600, SQC.onInk).padding(.horizontal, 7).frame(height: 20).background(Capsule().fill(SQC.ink)).fixedSize()
                    }
                }
                if let e = b.exp { Text(e).q(13, 18, 500, b.expRed == true ? SQC.red : SQC.ink2) }
            }
            HStack(alignment: .firstTextBaseline) {
                (run("Working  ", 13, 400, SQC.mu) + run("\(b.working ?? 0)", 15, 500, SQC.ink)).sType(IncT.t(15, 20))
                Spacer(minLength: 8)
                (run("Seen  ", 13, 400, SQC.mu) + run(b.seenRed ?? b.seen ?? "", 13, b.seenRed != nil || fresh ? 600 : 400, b.seenRed != nil ? SQC.red : fresh ? SQC.ink : SQC.mu))
                    .sType(IncT.t(13, 18))
            }
            if open { opened.transition(.opacity) }
        }
        .padding(.horizontal, 16).padding(.top, 6).padding(.bottom, 12)
        .background(fresh ? SQC.hi : .clear)
        .overlay(alignment: .top) { if !first { Rectangle().fill(SQC.hair).frame(height: 1) } }
    }

    private var opened: some View {
        VStack(alignment: .leading, spacing: 18) {
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 16, alignment: .topLeading), GridItem(.flexible(), alignment: .topLeading)], alignment: .leading, spacing: 16) {
                ForEach(b.facts ?? [], id: \.l) { f in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(f.l).q(13, 16, 500, SQC.mu)
                        Text(f.v).q(15, 20, 600)
                        if let s = f.s { Text(s).q(13, 16, 400, SQC.mu) }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            VStack(alignment: .leading, spacing: 6) {
                let ws = b.workingRows ?? []
                Text(ws.isEmpty ? "Nothing working" : "Working").q(13, 16, 500, SQC.mu)
                ForEach(Array(ws.enumerated()), id: \.offset) { _, w in
                    (run(w.q, 15, 500, SQC.ink) + run(" · " + w.d, 15, 500, SQC.ink2) + run(" · " + w.p, 15, 500, w.itm == true ? SQC.red : SQC.mu))
                        .sType(IncT.t(15, 20)).fixedSize(horizontal: false, vertical: true)
                }
            }
            Button { SundialControlsUI.shared.show(b.k, acct: acct) } label: {
                HStack(spacing: 8) {
                    SlidersMark().stroke(SQC.ink, style: StrokeStyle(lineWidth: 1.6, lineCap: .round)).frame(width: 16, height: 16)
                    Text("\(b.name) settings").q(15, 20, 600)
                }
                .padding(.leading, 14).padding(.trailing, 18).frame(height: 40)
                .overlay(Capsule().strokeBorder(SQC.bd2, lineWidth: 1))
                .contentShape(Capsule())
            }
            .buttonStyle(QPress())
        }
        .padding(.top, 10)
    }
}

// MARK: - Parts

private struct QChev: View {
    let open: Bool; var size: CGFloat = 14
    var body: some View {
        Image(systemName: "chevron.down").font(.system(size: size * 0.86, weight: .semibold))
            .rotationEffect(.degrees(open ? 180 : 0))
            .animation(.easeOut(duration: 0.2), value: open)
            .accessibilityHidden(true)
    }
}
private struct QPress: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View { configuration.label.opacity(configuration.isPressed ? 0.7 : 1) }
}
private struct QInkButton: View {
    let title: String; var pad: CGFloat = 20; let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(title).q(15, 20, 600, SQC.onInk).lineLimit(1).fixedSize()
                .padding(.horizontal, pad).frame(height: 40).background(Capsule().fill(SQC.ink)).contentShape(Capsule())
        }
        .buttonStyle(QPress())
    }
}
private struct QLineButton: View {
    let title: String; var pad: CGFloat = 20; let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(title).q(15, 20, 600).lineLimit(1).fixedSize()
                .padding(.horizontal, pad).frame(height: 40).overlay(Capsule().strokeBorder(SQC.bd2, lineWidth: 1)).contentShape(Capsule())
        }
        .buttonStyle(QPress())
    }
}

/// The waiting spinner (§9): a 12 pt arc, one turn a second, on Core Animation (no SwiftUI redraws); still under Reduce
/// Motion.
private struct QSpinner: UIViewRepresentable {
    let color: Color
    @Environment(\.accessibilityReduceMotion) private var reduce
    @Environment(\.colorScheme) private var scheme
    func makeUIView(context: Context) -> SpinView { SpinView() }
    func updateUIView(_ v: SpinView, context: Context) {
        v.arc.strokeColor = UIColor(color).resolvedColor(with: UITraitCollection(userInterfaceStyle: scheme == .dark ? .dark : .light)).cgColor
        if v.still != reduce { v.still = reduce; v.restart() }
    }
    final class SpinView: UIView {
        let arc = CAShapeLayer()
        var still = false
        override init(frame: CGRect) {
            super.init(frame: frame)
            isUserInteractionEnabled = false
            arc.fillColor = nil; arc.lineWidth = 1.6; arc.lineCap = .round
            layer.addSublayer(arc)
            NotificationCenter.default.addObserver(self, selector: #selector(restart), name: UIApplication.willEnterForegroundNotification, object: nil)
        }
        required init?(coder: NSCoder) { fatalError() }
        override func layoutSubviews() {
            super.layoutSubviews()
            arc.frame = bounds
            let r = min(bounds.width, bounds.height) / 2 - 1.5
            arc.path = UIBezierPath(arcCenter: CGPoint(x: bounds.midX, y: bounds.midY), radius: max(1, r), startAngle: 0, endAngle: .pi * 1.3, clockwise: true).cgPath
        }
        override func didMoveToWindow() { super.didMoveToWindow(); restart() }
        @objc func restart() {
            arc.removeAnimation(forKey: "spin")
            guard window != nil, !still else { return }
            let a = CABasicAnimation(keyPath: "transform.rotation.z")
            a.fromValue = 0; a.toValue = Double.pi * 2; a.duration = 1; a.repeatCount = .infinity; a.isRemovedOnCompletion = false
            arc.add(a, forKey: "spin")
        }
    }
}
