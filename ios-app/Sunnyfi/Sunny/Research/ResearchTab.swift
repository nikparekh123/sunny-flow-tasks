//
//  ResearchTab.swift
//  Sunny
//
//  Research, the fifth tab (handoff 2026-11-29-research §2.5, Nik picked 214a; the consistency pass of 2026-11-30).
//  Light and dark like every tab (Nik: "everything on the app should be light mode and dark mode, period"), under the
//  account strip, which scrolls away; the strip changes only the holding line (Nicolay and Together show Nicolay's,
//  Sunny none; the eye hides it). SpaceX is the only idea for now (Nik, 30 Nov), but the tab keeps the whole design
//  (Nik: "I never thought you will remove the main page of research"). Top to bottom:
//    "Research" 34/40 and one grey line (1 idea · 1 watching), the same header as Positions and Sundial;
//    the chips (All ideas, then each idea with its logo and dot), in the page, not stuck;
//    All ideas: one card per idea, what needs Nik first; an idea: the tripped card (only when tripped) · the header ·
//    alerts · This week · Valuation · Details as rows; a section: ‹ SpaceX and a text tab for each section with one
//    line under the open one (the row centres it), a sideways swipe for the next or previous section.
//  Moving (§5): the title, the chips and the tabs stay put; the page eases out (140 ms), goes to the top while hidden,
//  and eases in over 320 ms from 32 pt (deeper from the right, back from the left; a new idea rises 12 pt); a fade
//  under Reduce Motion. The account switch dips the page as Home does. sunny://research (the push) opens SpaceX.
//  Nothing from Research goes on Home (Nik, 30 Nov).
//  Outlines at the strengths Nik picked on 30 Nov (C): card edges 10%, dividers 8%, ringed pills and chips 20%.
//

import SwiftUI

enum RC {
    // Light and dark (handoff 2026-11-30 §1, Nik: "everything on the app should be light mode and dark mode, period"):
    // the same tokens as every other screen. Dark: page #000000, cards #121212; light: #F2F2F2, #FAFAFA.
    static let page = S.dyn(0xF2F2F2, 0x000000)
    static let box = S.dyn(0xFAFAFA, 0x121212)
    static let ink = S.dyn(0x212121, 0xF2F2F2), ink2 = S.dyn(0x555555, 0xAAAAAA), grey = S.dyn(0x6E6E6E, 0x8C8C8C), dim = S.dyn(0xA9A9A9, 0x5A5A5A)
    static let red = S.dyn(0xCC0000, 0xE82127), amber = S.dyn(0xD08A2C, 0xE8A33D), green = S.dyn(0x1C7840, 0x4CBB6C)
    /// Outlines: card edges, dividers, ringed pills and chips (Nik's C on black; #212121 at the same strengths on light).
    static let ring = S.dynA(0x212121, 0.08, 0xFFFFFF, 0.10), line = S.dynA(0x212121, 0.08, 0xFFFFFF, 0.08), pill = S.dynA(0x212121, 0.16, 0xFFFFFF, 0.20)
    /// A tripped idea's brighter ring.
    static let strong = S.dynA(0x212121, 0.42, 0xFFFFFF, 0.42)
    static let chipOn = S.dyn(0xD6D6D6, 0x424242)
    /// A quarter that is not the latest; a track; a soft fill; text on an ink fill.
    static let bar = S.dyn(0xCDCDCD, 0x474747), track = S.dynA(0x212121, 0.10, 0xFFFFFF, 0.12), soft = S.dynA(0x212121, 0.06, 0xFFFFFF, 0.08)
    static let onInk = S.dyn(0xF2F2F2, 0x000000)
    /// A colour the server sends for the dark page ("#8C8C8C"), in both themes: greys follow the light map
    /// (sunny-light.js mapL), the bet's white turns ink.
    static func hex(_ s: String?) -> Color {
        let v = UInt32(String((s ?? "#8C8C8C").dropFirst()), radix: 16) ?? 0x8C8C8C
        let r = Double(v >> 16 & 0xFF), g = Double(v >> 8 & 0xFF), b = Double(v & 0xFF)
        guard max(r, g, b) - min(r, g, b) <= 8 else { return Color(hex: v) }
        let L = (r + g + b) / 3
        let l: Double = L <= 10 ? 242 : L <= 22 ? 250 : L <= 36 ? 240 : L < 70 ? 232 - (L - 37) * 0.75 : L < 100 ? 207 - (L - 70) * 1.9
            : L <= 215 ? 110 - (L - 140) * 0.83 : L <= 250 ? 33 : L
        let c = UInt32(max(0, min(255, l.rounded())))
        return S.dyn(c << 16 | c << 8 | c, v)
    }
    static func tone(_ t: String?) -> Color { t == "helps" ? green : t == "hurts" ? red : t == "watch" ? amber : grey }
    /// A state's dot: fill, and whether it is a ring.
    static func state(_ s: String?) -> (String, Color, Bool) {
        switch s {
        case "trip": ("Tripped", red, false)
        case "watch": ("Watching", amber, false)
        case "late": ("Late", amber, false)
        case "kept": ("Kept", green, false)
        case "part": ("In part", grey, false)
        case "dropped": ("Dropped", grey, true)
        case "ok": ("On track", grey, true)
        case "open": ("Open", grey, true)
        default: ("Clear", grey, true)
        }
    }
    static let sections: [(String, String)] = [("sc", "Scorecard"), ("ru", "Rules"), ("rv", "Rivals"), ("pr", "Promises"), ("qa", "Questions"), ("ow", "Owners"), ("lk", "Links and notes"), ("tm", "Size of the prize")]
}

struct ResearchTab: View, Equatable {
    static func == (_: Self, _: Self) -> Bool { true }
    let author: String
    @Environment(BriefState.self) private var brief
    @Environment(HomeRouter.self) private var router
    @Environment(\.accessibilityReduceMotion) private var reduce
    @AppStorage(BriefPrivacy.key) private var privacy = false
    @State private var store = ResearchStore.shared
    @State private var pos = ScrollPosition()
    /// The idea open, or nil on All ideas (where the tab opens); the section open, or nil on the idea's page.
    @State private var idea: String?
    @State private var pg: String?
    /// The tab under the line: it moves at once on a tap, the page follows once the old one has eased out.
    @State private var pgT: String?
    /// The page's ease out and in (the title, the chips and the tabs stay put).
    @State private var cOp: Double = 1
    @State private var cOff: CGSize = .zero
    @State private var moving: Task<Void, Never>?
    /// The account switch: Home's dip (opacity .15 → 1 over .4 s, 28 pt over .5 s).
    @State private var faded = false
    @State private var slid = false
    @State private var dipDir: CGFloat = 0
    @State private var settling: Task<Void, Never>?

    private var cards: [JSONValue] { store.ideas?["ideas"].array ?? [] }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                if brief.showsStrip {
                    AccountStrip(accounts: brief.accounts, selected: brief.account) { a in brief.pick(a) }
                }
                VStack(alignment: .leading, spacing: 0) {
                    head.padding(.bottom, 20)
                    nav.padding(.bottom, 28)
                    content
                        .opacity(cOp).offset(cOff)
                        // on a section, a sideways swipe moves to the next or the previous one
                        .simultaneousGesture(swipe, including: idea != nil && pg != nil ? .all : .subviews)
                }
                .padding(.horizontal, 16)
                .padding(.top, brief.showsStrip ? 4 - AccountStrip.lift : 14)
                .opacity(faded ? 0.15 : 1)
                .offset(x: slid ? 28 * dipDir : 0)
            }
            .overlay(alignment: .topTrailing) { ActivityBellSlot() }
            .padding(.bottom, 128)
            .containerRelativeFrame(.horizontal)
        }
        .scrollIndicators(.hidden)
        .scrollPosition($pos)
        .background(RC.page.ignoresSafeArea())
        .overlay(alignment: .top) { BriefTopEdge() }
        // Tap the open tab: smooth to the top.
        .onChange(of: router.topTick[.research]) { _, _ in withAnimation(S.moving(S.page, reduce)) { pos.scrollTo(edge: .top) } }
        // The breaker push (sunny://research) opens SpaceX.
        .onChange(of: router.researchOpen) { _, k in
            guard let k else { return }
            move(idea: "spacex", pg: k == "now" ? nil : k)
            router.researchOpen = nil
        }
        .onChange(of: brief.account) { _, _ in dip() }
        .task { await store.load() }
        #if DEBUG && targetEnvironment(simulator)
        .task {
            guard let k = Self.debugPage, k != "list" else { return }
            try? await Task.sleep(for: .milliseconds(900)); move(idea: "spacex", pg: k == "now" ? nil : k)
        }
        .task { if let y = BriefDebug.scroll { try? await Task.sleep(for: .milliseconds(1500)); pos.scrollTo(y: y) } }
        #endif
    }

    #if DEBUG && targetEnvironment(simulator)
    /// `-researchPage sc` opens SpaceX on that section (`now` on its page, `list` stays on All ideas).
    private static let debugPage: String? = {
        let a = ProcessInfo.processInfo.arguments
        guard let i = a.firstIndex(of: "-researchPage"), i + 1 < a.count else { return nil }
        return a[i + 1]
    }()
    #endif

    // MARK: Moving between pages (handoff 2026-11-30 §5)

    /// All ideas 0, an idea's page 1, a section 2 and its place: deeper comes in from the right.
    private func depth(_ i: String?, _ p: String?) -> Double {
        i == nil ? 0 : p == nil ? 1 : 2 + Double(RC.sections.firstIndex { $0.0 == p } ?? 0) / 100
    }
    /// The page eases out (140 ms, 20 pt the way it is going), jumps to the top while hidden, and the new one eases in
    /// over 320 ms from 32 pt on the side it comes from (a new idea rises 12 pt). Reduce Motion: a fade only.
    private func move(idea ni: String?, pg np: String?) {
        if ni == idea && np == pg { pgT = nil; withAnimation(S.moving(S.page, reduce)) { pos.scrollTo(edge: .top) }; return }
        let d0 = depth(idea, pg), d1 = depth(ni, np)
        let dx: CGFloat = d1 > d0 ? 1 : d1 < d0 ? -1 : 0
        if ni == idea, pg != nil, let np { pgT = np }
        moving?.cancel()
        let outAnim: Animation = reduce ? .easeIn(duration: 0.08) : .timingCurve(0.4, 0, 1, 1, duration: 0.14)
        withAnimation(outAnim) {
            cOp = 0
            if !reduce { cOff = dx != 0 ? CGSize(width: -20 * dx, height: 0) : CGSize(width: 0, height: -6) }
        }
        moving = Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(reduce ? 80 : 140))
            guard !Task.isCancelled else { return }
            var t = Transaction(animation: nil)
            t.disablesAnimations = true
            withTransaction(t) {
                idea = ni; pg = np; pgT = nil
                cOff = reduce ? .zero : dx != 0 ? CGSize(width: 32 * dx, height: 0) : CGSize(width: 0, height: 12)
            }
            pos.scrollTo(edge: .top)
            withAnimation(reduce ? .easeOut(duration: 0.16) : .timingCurve(0.2, 0.7, 0.2, 1, duration: 0.32)) { cOp = 1; cOff = .zero }
        }
    }

    private var swipe: some Gesture {
        DragGesture(minimumDistance: 24).onEnded { v in
            guard idea != nil, let k = pgT ?? pg else { return }
            let dx = v.translation.width, dy = v.translation.height
            guard abs(dx) > 60, abs(dx) > abs(dy) * 1.5 else { return }
            let keys = RC.sections.map(\.0)
            guard let i = keys.firstIndex(of: k) else { return }
            let n = dx < 0 ? i + 1 : i - 1
            if keys.indices.contains(n) { move(idea: idea, pg: keys[n]) }
        }
    }

    // MARK: The account switch (Home's dip, as on Sundial)

    private func dip() {
        guard brief.showsStrip else { return }
        var t = Transaction(animation: nil)
        t.disablesAnimations = true
        withTransaction(t) { dipDir = brief.switchDir; faded = true; slid = !reduce }
        settling?.cancel()
        settling = Task {
            try? await Task.sleep(for: .milliseconds(34))
            guard !Task.isCancelled else { return }
            withAnimation(S.switchFade) { faded = false }
            withAnimation(S.moving(S.switchMove, reduce)) { slid = false }
        }
    }

    private var hold: String? { holdLine(store.doc?["hold"] ?? .null) }
    /// The holding line follows the account picked: Nicolay and Together show Nicolay's, Sunny none; the eye hides it.
    private func holdLine(_ hold: JSONValue) -> String? {
        let b = brief.book ?? "N"
        let h = b == "S" ? JSONValue.null : !hold["N"].isNull ? hold["N"] : b == "T" ? hold["S"] : .null
        return h.isNull ? nil : (privacy ? h["priv"].string : h["d"].string)
    }

    // MARK: The header: the title and its line, then the chips (they stay put while the page moves)

    /// "1 idea · 1 watching": from the ideas list, or the idea's own state until the list arrives.
    private var sum: String {
        let st = cards.isEmpty ? [store.doc?["st"].string ?? "clear"] : cards.map { $0["st"].string ?? "clear" }
        let n = { (s: String) in st.filter { $0 == s }.count }
        return "\(st.count) \(st.count == 1 ? "idea" : "ideas")" + [("trip", "tripped"), ("watch", "watching"), ("clear", "all clear")]
            .filter { n($0.0) > 0 }.map { " · \(n($0.0)) \($0.1)" }.joined()
    }

    private var head: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("Research").sType(IncT.t(34, 40, 700, tr: -0.02), tabular: false).foregroundStyle(RC.ink).accessibilityAddTraits(.isHeader)
            Text(sum).sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.grey)
        }
    }

    @ViewBuilder private var nav: some View {
        if idea != nil, let k = pgT ?? pg {
            VStack(alignment: .leading, spacing: 2) {
                Button { move(idea: idea, pg: nil) } label: {
                    HStack(spacing: 2) {
                        Image(systemName: "chevron.left").font(.system(size: 19, weight: .semibold))
                        Text(store.doc?["name"].string ?? "SpaceX").sType(IncT.t(17, 22, 500), tabular: false)
                    }
                    .foregroundStyle(RC.ink).padding(.trailing, 12).frame(height: 44).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .padding(.leading, -6)
                .accessibilityLabel("Back to \(store.doc?["name"].string ?? "SpaceX")")
                RTabs(open: k, marks: marks) { move(idea: idea, pg: $0) }
            }
        } else if store.doc != nil || !cards.isEmpty {
            RIdeaChips(cards: cards, on: idea) { move(idea: $0, pg: nil) }
        }
    }

    /// A section that needs Nik carries its dot on its tab.
    private var marks: [String: Color] {
        var m: [String: Color] = [:]
        for x in store.doc?["det"].array ?? [] where !(x["mk"].string ?? "").isEmpty {
            m[x["k"].string ?? ""] = x["mdc"].string == "trip" ? RC.red : RC.amber
        }
        return m
    }

    // MARK: The page

    @ViewBuilder private var content: some View {
        if idea == nil, !cards.isEmpty {
            VStack(spacing: 12) {
                ForEach(Array(cards.enumerated()), id: \.offset) { _, c in
                    RIdeaCard(c: c, hold: holdLine(c["hold"]) ?? "Not held") { move(idea: c["k"].string ?? "spacex", pg: nil) }
                }
            }
        } else if let d = store.doc {
            VStack(alignment: .leading, spacing: 28) {
                if idea != nil, let k = pg { sectionPage(d, k) } else { mainPage(d) }
            }
        } else if store.failed {
            Text("Research could not load just now. It tries again shortly.").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.grey).padding(.top, 40)
        } else {
            ProgressView().frame(maxWidth: .infinity).padding(.top, 80)
        }
    }

    @ViewBuilder private func mainPage(_ d: JSONValue) -> some View {
        if !d["tripped"].isNull { RTripped(d: d) { move(idea: idea ?? "spacex", pg: "sc") } }
        RHeader(d: d, hold: hold)
        RAlerts(d: d)
        RWeek(d: d)
        RValuation(d: d)
        RDetails(d: d) { move(idea: idea ?? "spacex", pg: $0) }
    }

    @ViewBuilder private func sectionPage(_ d: JSONValue, _ k: String) -> some View {
        switch k {
        case "sc": RScorecard(d: d)
        case "ru": RRules(d: d)
        case "rv": RRivals(d: d)
        case "pr": RPromises(d: d)
        case "qa": RQuestions(d: d)
        case "ow": ROwners(d: d)
        case "lk": RLinks(d: d, author: author)
        case "tm": RPrize(d: d)
        default: EmptyView()
        }
    }
}

// MARK: - Pieces

private extension View {
    func rCard() -> some View {
        background(RoundedRectangle(cornerRadius: 20).fill(RC.box)).overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(RC.ring, lineWidth: 1))
    }
    func rTop(_ on: Bool) -> some View { overlay(alignment: .top) { if on { Rectangle().fill(RC.line).frame(height: 1) } } }
}
private struct RDot: View {
    let c: Color; var ring = false; var size: CGFloat = 8
    var body: some View {
        Group { if ring { Circle().strokeBorder(c, lineWidth: 1.5) } else { Circle().fill(c) } }.frame(width: size, height: size).accessibilityHidden(true)
    }
}
private struct RPill: View {
    let t: String; var strong = false
    var body: some View {
        Text(t).sType(IncT.t(12, 12, 500), tabular: false).foregroundStyle(strong ? RC.ink : RC.ink2)
            .padding(.horizontal, 9).frame(height: 22).overlay(Capsule().strokeBorder(RC.pill, lineWidth: 1))
    }
}
private struct RTone: View {
    let tone: String?; let word: String?
    var body: some View {
        HStack(spacing: 8) { RDot(c: RC.tone(tone)); Text(word ?? "Neutral").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink2) }
    }
}
private struct RState: View {
    let s: String?
    var body: some View {
        let x = RC.state(s)
        HStack(spacing: 8) { RDot(c: x.1, ring: x.2); Text(x.0).sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink2) }
    }
}
private struct RLink: View {
    let url: String?; let label: String; var size: CGFloat = 13; var color = RC.ink2
    var body: some View {
        if let u = url, let link = URL(string: u) {
            Link(destination: link) { Text(label + " ↗").sType(IncT.t(size, size + 4, 500), tabular: false).foregroundStyle(color) }
        } else { Text(label).sType(IncT.t(size, size + 4, 500), tabular: false).foregroundStyle(color) }
    }
}
private struct RHead: View {
    let t: String; var sum: String?; var upd: String?
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(t).sType(IncT.t(22, 28, 700, tr: -0.01), tabular: false).foregroundStyle(RC.ink).accessibilityAddTraits(.isHeader)
            if let s = sum, !s.isEmpty { Text(s).sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2) }
            if let u = upd, !u.isEmpty { Text(u).sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey) }
        }
    }
}
private struct RSub: View { let t: String; var body: some View { Text(t).sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink).accessibilityAddTraits(.isHeader) } }

// MARK: - The header, the tripped card, alerts

private struct RHeader: View {
    let d: JSONValue; let hold: String?
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 10) {
                IncLogo(t: d["ticker"].string ?? "SPCX", size: 32)
                Text(d["name"].string ?? "").sType(IncT.t(22, 28, 700, tr: -0.01), tabular: false).foregroundStyle(RC.ink)
                Text(d["ticker"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.grey)
            }
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text(d["price"]["d"].string ?? "").sType(IncT.t(34, 40, 700, tr: -0.02)).foregroundStyle(RC.ink)
                Text(d["price"]["mv"].string ?? "").sType(IncT.t(17, 22, 500)).foregroundStyle(RC.ink)
            }
            Text(d["value"]["d"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2)
            if let h = hold { Text(h).sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink) }
            Text(d["updated"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
        }
        .accessibilityElement(children: .combine)
    }
}

private struct RTripped: View {
    let d: JSONValue; let toSc: () -> Void
    var body: some View {
        let t = d["tripped"]
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 8) { RDot(c: RC.red); Text("Tripped").foregroundStyle(RC.ink); Text("· " + (t["at"].string ?? "")).foregroundStyle(RC.grey) }
                .sType(IncT.t(13, 16, 500), tabular: false)
            Text(t["t"].string ?? "").sType(IncT.t(24, 28, 700), tabular: false).foregroundStyle(RC.ink)
            Text(t["s"].string ?? "").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink2)
            Button(action: toSc) { Text("Open the scorecard ›").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink2) }.buttonStyle(.plain)
        }
        .padding(.horizontal, 20).padding(.top, 20).padding(.bottom, 22).frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 20).fill(RC.box))
        .overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(RC.strong, lineWidth: 1.5))
    }
}

private struct RAlerts: View {
    let d: JSONValue
    @State private var open = false
    var body: some View {
        let a = d["alerts"], st = a["st"].string ?? "clear"
        VStack(alignment: .leading, spacing: 0) {
            Button { withAnimation(.easeOut(duration: 0.2)) { open.toggle() } } label: {
                HStack(spacing: 10) {
                    if st == "clear" { Image(systemName: "checkmark.circle").font(.system(size: 17)).foregroundStyle(RC.ink) } else { RDot(c: st == "trip" ? RC.red : RC.amber) }
                    Text(a["t"].string ?? "").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink)
                    Spacer(minLength: 8)
                    Text(open ? "Hide" : "See all \(a["n"].string ?? "")").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink2)
                }
                .padding(.horizontal, 20).padding(.vertical, 18).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint(open ? "Hides every breaker" : "Shows every breaker")
            if !open {
                ForEach(Array(a["ws"].array.enumerated()), id: \.offset) { _, w in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(w["text"].string ?? "").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink)
                        Text(w["check"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2)
                        Text(w["meta"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                    }
                    .padding(.horizontal, 20).padding(.bottom, 18).frame(maxWidth: .infinity, alignment: .leading)
                }
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(a["rows"].array.enumerated()), id: \.offset) { i, b in
                        VStack(alignment: .leading, spacing: 4) {
                            HStack { RState(s: b["st"].string); Spacer(); Text(b["meta"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey) }
                            Text(b["text"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
                            Text(b["check"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                        }
                        .padding(.vertical, 12).frame(maxWidth: .infinity, alignment: .leading).rTop(i > 0)
                    }
                }
                .padding(.horizontal, 20).padding(.bottom, 8).rTop(true)
            }
        }
        .rCard()
    }
}

// MARK: - This week and Valuation

private struct RWeek: View {
    let d: JSONValue
    var body: some View {
        let w = d["week"]
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text("This week").sType(IncT.t(22, 28, 700), tabular: false).foregroundStyle(RC.ink).accessibilityAddTraits(.isHeader)
                Text(w["sum"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
            }
            if w["quiet"].bool {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Quiet week").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink)
                    if let l = w["last"].string, !l.isEmpty { Text(l).sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2) }
                }
                .padding(20).frame(maxWidth: .infinity, alignment: .leading).rCard()
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(w["days"].array.enumerated()), id: \.offset) { _, day in
                        Text(day["d"].string ?? "").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey).padding(.top, 18).padding(.bottom, 6)
                        ForEach(Array(day["items"].array.enumerated()), id: \.offset) { _, it in
                            let big = it["big"].bool
                            VStack(alignment: .leading, spacing: 8) {
                                HStack(alignment: .firstTextBaseline) {
                                    RTone(tone: it["tone"].string, word: it["tw"].string)
                                    Spacer(minLength: 8)
                                    VStack(alignment: .trailing, spacing: 2) {
                                        RLink(url: it["url"].string, label: it["src"].string ?? "")
                                        Text(it["at"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                                    }
                                }
                                HStack(alignment: .top, spacing: 10) {
                                    Text(it["line"].string ?? "").sType(IncT.t(big ? 17 : 15, big ? 23 : 21, 500), tabular: false).foregroundStyle(RC.ink)
                                    if big { Text("Big").sType(IncT.t(12, 12, 500), tabular: false).foregroundStyle(RC.onInk).padding(.horizontal, 8).frame(height: 20).background(Capsule().fill(RC.ink)) }
                                }
                                HStack(spacing: 10) {
                                    RPill(t: it["tag"].string ?? "Fact")
                                    if let was = it["was"].string, !was.isEmpty { Text(was).sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey) }
                                }
                            }
                            .padding(.vertical, 14).frame(maxWidth: .infinity, alignment: .leading).rTop(true)
                            .accessibilityElement(children: .combine)
                        }
                    }
                }
                .padding(.horizontal, 20).padding(.bottom, 6).rCard()
            }
        }
    }
}

private struct RValuation: View {
    let d: JSONValue
    var body: some View {
        let v = d["val"], rows = v["rows"].array
        let mx = max(1, rows.map { $0["hi"].double ?? 0 }.max() ?? 1)
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text("Valuation").sType(IncT.t(22, 28, 700), tabular: false).foregroundStyle(RC.ink).accessibilityAddTraits(.isHeader)
                Text("Price live · sales Q3").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
            }
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(v["mult"].string ?? "").sType(IncT.t(24, 28, 700, tr: -0.02), tabular: false).foregroundStyle(RC.ink)
                    Text(v["sub"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2)
                }
                VStack(alignment: .leading, spacing: 14) {
                    Text("The price against sales").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey)
                    ForEach(Array(rows.enumerated()), id: \.offset) { _, r in
                        let cur = r["cur"].bool, lo = (r["lo"].double ?? 0) / mx, hi = (r["hi"].double ?? 0) / mx
                        VStack(alignment: .leading, spacing: 6) {
                            HStack(alignment: .firstTextBaseline) {
                                Text(r["l"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(cur ? RC.ink : RC.ink2)
                                Spacer(minLength: 8)
                                Text(r["m"].string ?? "").sType(IncT.t(20, 24, 700), tabular: false).foregroundStyle(cur ? RC.ink : RC.ink2)
                            }
                            GeometryReader { g in
                                ZStack(alignment: .leading) {
                                    Capsule().fill(RC.soft)
                                    RoundedRectangle(cornerRadius: 4).fill(cur ? RC.ink : RC.grey).frame(width: g.size.width * lo)
                                    if hi > lo {
                                        RHatch().fill(cur ? RC.ink : RC.grey).frame(width: g.size.width * (hi - lo)).offset(x: g.size.width * lo)
                                    }
                                }
                                .clipShape(Capsule())
                            }
                            .frame(height: 8)
                            Text(r["d"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
                let qc = v["qs"]["cols"].array
                if qc.count >= 2 {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("The multiple, quarter by quarter").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey)
                        RBars(cols: qc.map { RBars.Col(x: $0["x"].string ?? "", v: $0["d"].string ?? "", n: $0["v"].double, hi: $0["cur"].bool) },
                              trend: v["qs"]["trend"], label: v["qs"]["a"].string.map { String($0.dropLast(v["qs"]["trend"]["a"].string?.count ?? 0)) })
                    }
                    .padding(.top, 18).frame(maxWidth: .infinity, alignment: .leading).rTop(true)
                }
                let pcs = v["pieces"].array
                if !pcs.isEmpty {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("What the price assumes").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey)
                        GeometryReader { g in
                            let tot = max(1, pcs.reduce(0) { $0 + max(1, $1["f"].double ?? 0) }), gaps = CGFloat(pcs.count - 1) * 2
                            HStack(spacing: 2) {
                                ForEach(Array(pcs.enumerated()), id: \.offset) { _, p in
                                    Rectangle().fill(RC.hex(p["bg"].string))
                                        .frame(width: max(4, (g.size.width - gaps) * CGFloat(max(1, p["f"].double ?? 0) / tot)))
                                }
                            }
                        }
                        .frame(height: 12).clipShape(RoundedRectangle(cornerRadius: 6))
                        .accessibilityElement().accessibilityLabel(pcs.map { "\($0["l"].string ?? "") \($0["d"].string ?? "")" }.joined(separator: ", "))
                        ForEach(Array(pcs.enumerated()), id: \.offset) { _, p in
                            HStack(alignment: .firstTextBaseline, spacing: 10) {
                                RoundedRectangle(cornerRadius: 3).fill(RC.hex(p["bg"].string)).frame(width: 10, height: 10)
                                VStack(alignment: .leading, spacing: 2) {
                                    HStack(alignment: .firstTextBaseline) {
                                        Text(p["l"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
                                        Spacer(minLength: 8)
                                        Text(p["d"].string ?? "").sType(IncT.t(15, 20, 500)).foregroundStyle(RC.ink)
                                    }
                                    Text(p["s"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                                }
                            }
                        }
                        if let u = v["piecesUpd"].string, !u.isEmpty { Text(u).sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey) }
                    }
                    .padding(.top, 18).rTop(true)
                }
                let wk = v["weeks"].array, exp = v["exp"]
                if !exp.isNull && !wk.isEmpty {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Expected weekly move").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey)
                        HStack(alignment: .firstTextBaseline, spacing: 10) {
                            Text(exp["d"].string ?? "").sType(IncT.t(24, 28, 700), tabular: false).foregroundStyle(RC.ink)
                            Text("from options, a week out").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                        }
                        let e = exp["v"].double ?? 0, vk = { (x: Double) in CGFloat(min(56, (x / 12 * 56).rounded())) }
                        ZStack(alignment: .bottomLeading) {
                            HStack(alignment: .bottom, spacing: 6) {
                                ForEach(Array(wk.enumerated()), id: \.offset) { _, w in
                                    let x = w["v"].double ?? 0
                                    UnevenRoundedRectangle(topLeadingRadius: 3, bottomLeadingRadius: 1, bottomTrailingRadius: 1, topTrailingRadius: 3)
                                        .fill(x > e ? RC.ink : RC.bar).frame(height: max(2, vk(x)))
                                }
                            }
                            .frame(height: 56, alignment: .bottom)
                            Line().stroke(RC.grey, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3])).frame(height: 1.5).offset(y: -vk(e))
                        }
                        .frame(height: 56)
                        .accessibilityElement().accessibilityLabel("Real weekly moves: " + wk.compactMap { $0["v"].string.map { $0 + "%" } }.joined(separator: ", ") + ". Options expect " + (exp["d"].string ?? ""))
                        HStack { Text(wk.first?["wk"].string ?? ""); Spacer(); Text("Real weekly moves"); Spacer(); Text(wk.last?["wk"].string ?? "") }
                            .sType(IncT.t(12, 16, 500), tabular: false).foregroundStyle(RC.grey)
                        if let r = v["read"].string, !r.isEmpty { Text(r).sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink) }
                    }
                    .padding(.top, 18).rTop(true)
                }
            }
            .padding(20).frame(maxWidth: .infinity, alignment: .leading).rCard()
        }
    }
    private struct Line: Shape { func path(in r: CGRect) -> Path { var p = Path(); p.move(to: CGPoint(x: 0, y: r.midY)); p.addLine(to: CGPoint(x: r.maxX, y: r.midY)); return p } }
}
/// A guidance range past its low end: diagonal stripes.
private struct RHatch: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path(); var x = r.minX - r.height
        while x < r.maxX { p.addRect(CGRect(x: x, y: r.minY, width: 2, height: r.height).applying(.identity)); x += 5 }
        return p.applying(CGAffineTransform(a: 1, b: 0, c: -0.9, d: 1, tx: r.height * 0.9, ty: 0))
    }
}

// MARK: - Details as rows

private struct RDetails: View {
    let d: JSONValue; let go: (String) -> Void
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Details").sType(IncT.t(22, 28, 700), tabular: false).foregroundStyle(RC.ink).accessibilityAddTraits(.isHeader)
            VStack(spacing: 0) {
                ForEach(Array(d["det"].array.enumerated()), id: \.offset) { i, s in
                    Button { go(s["k"].string ?? "sc") } label: {
                        HStack(spacing: 12) {
                            VStack(alignment: .leading, spacing: 3) {
                                Text(s["t"].string ?? "").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey)
                                Text(s["big"].string ?? "").sType(IncT.t(20, 25, 700), tabular: false).foregroundStyle(RC.ink).multilineTextAlignment(.leading)
                                Text(s["line"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2).multilineTextAlignment(.leading)
                                if let mk = s["mk"].string, !mk.isEmpty {
                                    HStack(spacing: 8) { RDot(c: s["mdc"].string == "trip" ? RC.red : RC.amber); Text(mk).sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink) }.padding(.top, 2)
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            Image(systemName: "chevron.right").font(.system(size: 14, weight: .semibold)).foregroundStyle(RC.dim)
                        }
                        .padding(.horizontal, 20).padding(.vertical, 16).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .rTop(i > 0)
                }
            }
            .rCard()
        }
    }
}

/// A section's tabs (handoff 2026-11-30, Nik: "a line with text you swipe through"): text tabs, one line under the open
/// one that slides to a tapped tab at once (.32 s), the row centring it; a dot on a section that needs Nik.
private struct RTabs: View {
    let open: String; let marks: [String: Color]; let go: (String) -> Void
    @Namespace private var ns
    @Environment(\.accessibilityReduceMotion) private var reduce
    var body: some View {
        ScrollViewReader { sp in
            ScrollView(.horizontal) {
                HStack(spacing: 24) {
                    ForEach(RC.sections, id: \.0) { k, t in
                        let on = k == open
                        Button { go(k) } label: {
                            HStack(spacing: 6) {
                                Text(t).sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(on ? RC.ink : RC.grey)
                                    .overlay(alignment: .bottom) {
                                        if on { Capsule().fill(RC.ink).frame(height: 2).matchedGeometryEffect(id: "line", in: ns).offset(y: 12) }
                                    }
                                if let c = marks[k] { Circle().fill(c).frame(width: 6, height: 6) }
                            }
                            .frame(height: 44).contentShape(Rectangle())
                        }
                        .buttonStyle(.plain).id(k)
                        .accessibilityAddTraits(on ? [.isSelected] : [])
                        .accessibilityLabel(t + (marks[k] == nil ? "" : ", needs you"))
                    }
                }
                .animation(reduce ? nil : .timingCurve(0.2, 0.7, 0.2, 1, duration: 0.32), value: open)
            }
            .scrollIndicators(.hidden)
            .contentMargins(.horizontal, 16, for: .scrollContent)
            .overlay(alignment: .bottom) { Rectangle().fill(RC.line).frame(height: 1).allowsHitTesting(false) }
            .onAppear { sp.scrollTo(open, anchor: .center) }
            .onChange(of: open) { _, k in withAnimation(reduce ? nil : .easeOut(duration: 0.3)) { sp.scrollTo(k, anchor: .center) } }
        }
        .padding(.horizontal, -16)
    }
}

/// The ideas strip: All ideas, then each idea with its logo, and a dot while a breaker watches (amber) or trips (red).
private struct RIdeaChips: View {
    let cards: [JSONValue]; let on: String?; let go: (String?) -> Void
    var body: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 8) {
                chip(nil, "All ideas", nil, nil)
                ForEach(Array(cards.enumerated()), id: \.offset) { _, c in
                    let st = c["st"].string
                    chip(c["k"].string ?? "spacex", c["name"].string ?? "", c["ticker"].string, st == "trip" ? RC.red : st == "watch" ? RC.amber : nil)
                }
            }
        }
        .scrollIndicators(.hidden)
        .contentMargins(.horizontal, 16, for: .scrollContent)
        .padding(.horizontal, -16)
    }
    private func chip(_ k: String?, _ t: String, _ logo: String?, _ dot: Color?) -> some View {
        let picked = k == on
        return Button { go(k) } label: {
            HStack(spacing: 8) {
                if let l = logo { IncLogo(t: l, size: 24) }
                Text(t).sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
                if let c = dot { Circle().fill(c).frame(width: 6, height: 6) }
            }
            .padding(.leading, logo == nil ? 16 : 6).padding(.trailing, 16).frame(height: 36)
            .background(Capsule().fill(picked ? RC.chipOn : .clear))
            .overlay(Capsule().strokeBorder(picked ? .clear : RC.pill, lineWidth: 1))
            .animation(.easeOut(duration: 0.2), value: picked)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(t + (dot == RC.red ? ", Tripped" : dot == RC.amber ? ", Watching" : ""))
        .accessibilityAddTraits(picked ? [.isSelected] : [])
    }
}

/// An idea on All ideas: logo, name and ticker, the price and the day's move, the holding line, the breaker status
/// (dot, word, one line), then this week's count and its biggest change. A tripped idea has a brighter ring.
private struct RIdeaCard: View {
    let c: JSONValue; let hold: String; let go: () -> Void
    var body: some View {
        let st = c["st"].string ?? "clear"
        let word = st == "trip" ? "Tripped" : st == "watch" ? "Watching" : "All clear"
        Button(action: go) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 10) {
                    IncLogo(t: c["ticker"].string ?? "SPCX", size: 32)
                    Text(c["name"].string ?? "").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink)
                    Text(c["ticker"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.grey)
                    Spacer(minLength: 4)
                    Image(systemName: "chevron.right").font(.system(size: 15, weight: .semibold)).foregroundStyle(RC.dim)
                }
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Text(c["price"]["d"].string ?? "").sType(IncT.t(24, 28, 700, tr: -0.02)).foregroundStyle(RC.ink)
                    Text(c["price"]["mv"].string ?? "").sType(IncT.t(15, 20, 500)).foregroundStyle(RC.ink)
                }
                .padding(.top, 14)
                Text(hold).sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey).padding(.top, 4)
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 8) {
                        RDot(c: st == "trip" ? RC.red : st == "watch" ? RC.amber : RC.grey, ring: st == "clear")
                        Text(word).sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
                    }
                    Text(c["stLine"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 14).rTop(true).padding(.top, 16)
                VStack(alignment: .leading, spacing: 4) {
                    Text(c["wk"].string ?? "").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey)
                    Text(c["wkLine"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 14).rTop(true).padding(.top, 14)
            }
            .multilineTextAlignment(.leading)
            .padding(.top, 18).padding(.horizontal, 20).padding(.bottom, 20)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 20).fill(RC.box))
            .overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(st == "trip" ? RC.strong : RC.ring, lineWidth: st == "trip" ? 1.5 : 1))
            .contentShape(RoundedRectangle(cornerRadius: 20))
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
    }
}

// MARK: - The sections, stacked for the phone

private struct RScorecard: View {
    let d: JSONValue
    var body: some View {
        let s = d["sc"]
        VStack(alignment: .leading, spacing: 24) {
            RHead(t: "Scorecard", sum: s["sum"].string, upd: s["upd"].string)
            ForEach(Array(s["groups"].array.enumerated()), id: \.offset) { _, g in
                VStack(alignment: .leading, spacing: 12) {
                    RSub(t: g["g"].string ?? "")
                    ForEach(Array(g["core"].array.enumerated()), id: \.offset) { _, c in c["kind"].string == "stage" ? AnyView(RStage(c: c)) : AnyView(RNum(c: c)) }
                    if !g["ctx"].array.isEmpty || !g["fx"].array.isEmpty {
                        Text("Context").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey).padding(.top, 4)
                        ForEach(Array(g["ctx"].array.enumerated()), id: \.offset) { _, c in RNum(c: c) }
                        ForEach(Array(g["fx"].array.enumerated()), id: \.offset) { _, f in RFact(f: f, upd: s["upd"].string ?? "") }
                    }
                }
            }
        }
    }
}
private struct RNum: View {
    let c: JSONValue
    var body: some View {
        let cols = c["cols"].array, lv = c["ln"]["v"].double
        VStack(alignment: .leading, spacing: 0) {
            HStack { Text(c["t"].string ?? "").foregroundStyle(RC.grey); Spacer(); Text(c["per"].string ?? "").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey) }
                .sType(IncT.t(15, 20, 500), tabular: false)
            Text(c["d"].string ?? "").sType(IncT.t(24, 28, 700, tr: -0.02), tabular: false).foregroundStyle(RC.ink).padding(.top, 10)
            Text(c["tr"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink).padding(.top, 4)
            RBars(cols: cols.map { RBars.Col(x: $0["x"].string ?? "", v: $0["v"].string ?? "", n: $0["n"].double) }, line: lv, trend: c["trend"])
                .padding(.top, 12)
            if let m = c["miss"].string, !m.isEmpty { Text(m).sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey).padding(.top, 8) }
            if !c["ln"].isNull {
                VStack(alignment: .leading, spacing: 6) {
                    RTone(tone: c["tone"].string, word: c["tw"].string)
                    if let r = c["read"].string, !r.isEmpty { Text(r).sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink) }
                    Text(c["ln"]["t"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                }
                .padding(.top, 14).frame(maxWidth: .infinity, alignment: .leading).rTop(true).padding(.top, 16)
            }
            Text(c["upd"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey).padding(.top, 12)
        }
        .padding(.horizontal, 20).padding(.vertical, 18).frame(maxWidth: .infinity, alignment: .leading).rCard()
        .accessibilityElement(children: .combine)
    }
}
/// A quarter bar chart (a scorecard number, the multiple quarter by quarter): the figure over each bar, the latest in
/// ink and the rest grey, a missing quarter a dashed outline marked No data, Nik's line as a dashed rule. Sunny's trend
/// (handoff 2026-11-30 §8, the server fits it): a dashed best-fit line from the first quarter it fits to a ghost bar for
/// the next quarter (dashed grey outline, a 6% fill), its figure in the secondary grey. The scale includes the trend.
private struct RBars: View {
    struct Col { let x: String; let v: String; let n: Double?; var hi = false }
    let cols: [Col]; var line: Double? = nil; var trend: JSONValue = .null; var label: String? = nil
    var body: some View {
        let tv = trend["v"].double
        let latest = cols.lastIndex { $0.hi } ?? cols.lastIndex { $0.n != nil } ?? -1
        let all = cols + (tv.map { [Col(x: trend["x"].string ?? "Trend", v: trend["d"].string ?? "", n: $0)] } ?? [])
        let ghost = tv == nil ? -1 : all.count - 1
        let pos = cols.compactMap(\.n).filter { $0 > 0 } + (line.map { [$0] } ?? []) + (tv.map { $0 > 0 ? [$0] : [] } ?? [])
        let lo = pos.min() ?? 0, hi = pos.max() ?? 1, bb = max(0, lo - (hi - lo) * 0.6)
        let kk = { (v: Double) -> CGFloat in v <= 0 ? 3 : CGFloat((10 + (v - bb) / ((hi - bb) == 0 ? 1 : hi - bb) * 50).rounded()) }
        VStack(spacing: 0) {
            ZStack(alignment: .bottom) {
                if let line { Rectangle().stroke(RC.grey, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3])).frame(height: 0.5).frame(maxHeight: .infinity, alignment: .bottom).padding(.bottom, kk(line)) }
                // the trend line runs under the bars and their figures (the figures sit on a patch of the card)
                if let tv, let i0 = trend["i0"].double, let a0 = trend["a0"].double {
                    GeometryReader { g in
                        let w = g.size.width / CGFloat(all.count), H = g.size.height
                        Path { p in
                            p.move(to: CGPoint(x: (CGFloat(i0) + 0.5) * w, y: H - kk(a0)))
                            p.addLine(to: CGPoint(x: (CGFloat(ghost) + 0.5) * w, y: H - kk(tv)))
                        }
                        .stroke(RC.ink, style: StrokeStyle(lineWidth: 1.5, lineCap: .round, dash: [6, 4]))
                    }
                    .allowsHitTesting(false)
                }
                HStack(alignment: .bottom, spacing: 0) {
                    ForEach(all.indices, id: \.self) { i in
                        let b = all[i], ms = b.n == nil, g = i == ghost, top = i == latest
                        VStack(spacing: 4) {
                            Text(ms ? "No data" : b.v).sType(IncT.t(12, 15, top && !ms ? 500 : 400), tabular: false)
                                .foregroundStyle(top && !ms ? RC.ink : g ? RC.ink2 : RC.grey).lineLimit(1).minimumScaleFactor(0.7).padding(.horizontal, 2).background(RC.box)
                            Group {
                                if ms { RoundedRectangle(cornerRadius: 4).strokeBorder(RC.dim, style: StrokeStyle(lineWidth: 1.5, dash: [3, 3])) }
                                else if g {
                                    UnevenRoundedRectangle(topLeadingRadius: 4, bottomLeadingRadius: 1, bottomTrailingRadius: 1, topTrailingRadius: 4).fill(RC.soft)
                                        .overlay(UnevenRoundedRectangle(topLeadingRadius: 4, bottomLeadingRadius: 1, bottomTrailingRadius: 1, topTrailingRadius: 4)
                                            .strokeBorder(RC.grey, style: StrokeStyle(lineWidth: 1.5, dash: [3, 3])))
                                } else { UnevenRoundedRectangle(topLeadingRadius: 4, bottomLeadingRadius: 1, bottomTrailingRadius: 1, topTrailingRadius: 4).fill(top ? RC.ink : RC.bar) }
                            }
                            .frame(height: ms ? 26 : kk(b.n ?? 0)).padding(.horizontal, 6)
                        }
                        .frame(maxWidth: .infinity)
                    }
                }
            }
            .frame(height: 104, alignment: .bottom)
            HStack(spacing: 0) {
                ForEach(all.indices, id: \.self) { i in Text(all[i].x).sType(IncT.t(11, 15, 500), tabular: false).foregroundStyle(i == ghost ? RC.ink2 : RC.grey).frame(maxWidth: .infinity) }
            }
            .padding(.top, 6)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel((label ?? cols.map { "\($0.x) \($0.n == nil ? "not reported" : $0.v)" }.joined(separator: ", ")) + (trend["a"].string ?? ""))
    }
}

private struct RStage: View {
    let c: JSONValue
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(c["t"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.grey)
            Text("Next").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey).padding(.top, 12)
            Text(c["next"].string ?? "").sType(IncT.t(22, 28, 700), tabular: false).foregroundStyle(RC.ink).padding(.top, 2)
            Text(c["nextD"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(c["stages"].array.enumerated()), id: \.offset) { _, s in
                    let st = s["s"].string
                    HStack(spacing: 12) {
                        Group {
                            if st == "done" { Circle().fill(RC.ink) }
                            else { Circle().strokeBorder(st == "next" ? RC.ink : RC.dim, lineWidth: st == "next" ? 2 : 1.5) }
                        }
                        .frame(width: 10, height: 10)
                        Text(s["l"].string ?? "").sType(IncT.t(15, 20, st == "next" ? 500 : 400), tabular: false).foregroundStyle(st == "later" ? RC.grey : RC.ink)
                        Spacer(minLength: 8)
                        Text(s["d"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                    }
                    .padding(.vertical, 6)
                }
            }
            .padding(.top, 12)
            VStack(alignment: .leading, spacing: 6) {
                RTone(tone: c["tone"].string, word: c["tw"].string)
                Text(c["read"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink)
            }
            .padding(.top, 14).frame(maxWidth: .infinity, alignment: .leading).rTop(true).padding(.top, 12)
            Text(c["upd"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey).padding(.top, 12)
        }
        .padding(.horizontal, 20).padding(.vertical, 18).frame(maxWidth: .infinity, alignment: .leading).rCard()
    }
}
private struct RFact: View {
    let f: JSONValue; let upd: String
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack { Text(f["t"].string ?? "").foregroundStyle(RC.grey); Spacer(); Text(f["per"].string ?? "").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey) }
                .sType(IncT.t(15, 20, 500), tabular: false).padding(.bottom, 6)
            ForEach(Array(f["rows"].array.enumerated()), id: \.offset) { i, r in
                VStack(alignment: .leading, spacing: 2) {
                    HStack(alignment: .firstTextBaseline) {
                        Text(r["l"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2)
                        Spacer(minLength: 8)
                        Text(r["v"].string ?? "").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink)
                    }
                    if let s = r["s"].string, !s.isEmpty { Text(s).sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey) }
                }
                .padding(.vertical, 11).rTop(i > 0)
            }
            Text(upd).sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey).padding(.top, 8)
        }
        .padding(.horizontal, 20).padding(.vertical, 18).frame(maxWidth: .infinity, alignment: .leading).rCard()
    }
}

private struct RRules: View {
    let d: JSONValue
    var body: some View {
        let r = d["ru"]
        VStack(alignment: .leading, spacing: 20) {
            RHead(t: "Rules and regulators", sum: r["sum"].string, upd: r["upd"].string)
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(r["items"].array.enumerated()), id: \.offset) { i, x in
                    let steps = x["steps"].array.compactMap(\.string), at = Int(x["at"].double ?? 0)
                    VStack(alignment: .leading, spacing: 10) {
                        HStack { Text(x["who"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink); Text(x["where"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey) }
                        Text(x["t"].string ?? "").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink)
                        Text(x["read"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2)
                        RTone(tone: x["tone"].string, word: x["tw"].string)
                        VStack(alignment: .leading, spacing: 6) {
                            Text(x["stage"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
                            HStack(spacing: 3) { ForEach(Array(steps.enumerated()), id: \.offset) { j, _ in Capsule().fill(j <= at ? RC.ink : RC.track).frame(height: 4) } }
                            HStack { ForEach(Array(steps.enumerated()), id: \.offset) { j, l in Text(l).frame(maxWidth: .infinity, alignment: j == 0 ? .leading : j == steps.count - 1 ? .trailing : .center) } }
                                .sType(IncT.t(11, 15), tabular: false).foregroundStyle(RC.grey)
                        }
                        HStack(alignment: .firstTextBaseline) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Next · " + (x["nd"].string ?? "")).sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
                                Text(x["nw"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                            }
                            Spacer(minLength: 8)
                            RLink(url: x["url"].string, label: x["src"].string ?? "")
                        }
                    }
                    .padding(.vertical, 18).rTop(i > 0)
                }
            }
            .padding(.horizontal, 20).rCard()
        }
    }
}

private struct RRivals: View {
    let d: JSONValue
    var body: some View {
        let r = d["rv"]
        VStack(alignment: .leading, spacing: 20) {
            RHead(t: "Rivals and partners", sum: r["sum"].string, upd: r["upd"].string)
            ForEach(Array(r["pairs"].array.enumerated()), id: \.offset) { _, p in
                let rows = p["rows"].array, mx = max(1, rows.map { $0["v"].double ?? 0 }.max() ?? 1)
                VStack(alignment: .leading, spacing: 16) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(p["t"].string ?? "").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink)
                        Text(p["m"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                    }
                    ForEach(Array(rows.enumerated()), id: \.offset) { _, x in
                        let ours = x["ours"].bool
                        VStack(alignment: .leading, spacing: 6) {
                            HStack { Text(x["n"].string ?? "").sType(IncT.t(15, 20, ours ? 500 : 400), tabular: false).foregroundStyle(ours ? RC.ink : RC.ink2); Spacer(); Text(x["d"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink) }
                            GeometryReader { g in
                                ZStack(alignment: .leading) {
                                    Capsule().fill(RC.soft)
                                    Capsule().fill(ours ? RC.ink : RC.dim).frame(width: max(3, g.size.width * CGFloat((x["v"].double ?? 0) / mx)))
                                }
                            }
                            .frame(height: 6)
                        }
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        Text(p["read"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink)
                        RLink(url: p["url"].string, label: "Updated \(p["upd"].string ?? "") · \(p["src"].string ?? "")", color: RC.grey)
                    }
                    .padding(.top, 14).frame(maxWidth: .infinity, alignment: .leading).rTop(true)
                }
                .padding(20).frame(maxWidth: .infinity, alignment: .leading).rCard()
            }
            RSub(t: "Carriers")
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(r["partners"].array.enumerated()), id: \.offset) { i, c in
                    VStack(alignment: .leading, spacing: 4) {
                        HStack(alignment: .firstTextBaseline) { Text(c["c"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink); Spacer(minLength: 8); Text(c["w"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.ink2) }
                        Text(c["what"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2)
                    }
                    .padding(.vertical, 15).rTop(i > 0)
                }
            }
            .padding(.horizontal, 20).rCard()
        }
    }
}

private struct RPromises: View {
    let d: JSONValue
    var body: some View {
        let p = d["pr"], dots = p["dots"].array.compactMap(\.string)
        let n = { (s: String) in dots.filter { $0 == s }.count }
        VStack(alignment: .leading, spacing: 20) {
            RHead(t: "Musk promise ledger", sum: "SpaceX promises only", upd: p["upd"].string)
            VStack(alignment: .leading, spacing: 12) {
                Text(p["score"].string ?? "").sType(IncT.t(24, 28, 700, tr: -0.02), tabular: false).foregroundStyle(RC.ink)
                Text(p["sub"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2)
                FlowDots(dots: dots)
                Text("On time \(n("kept")) · Late \(n("late")) · Dropped \(n("dropped"))").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
            }
            .padding(20).frame(maxWidth: .infinity, alignment: .leading).rCard()
            RSub(t: "From the Q3 call · soonest due first")
            rows(p["open"].array, past: false)
            RSub(t: "Past · latest first")
            rows(p["past"].array, past: true)
        }
    }
    private func rows(_ xs: [JSONValue], past: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(xs.enumerated()), id: \.offset) { i, o in
                VStack(alignment: .leading, spacing: 6) {
                    HStack(alignment: .firstTextBaseline) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text((past ? o["done"] : o["due"]).string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
                            Text((past ? o["dl"] : o["dueS"]).string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                        }
                        Spacer(minLength: 8)
                        VStack(alignment: .trailing, spacing: 4) { RState(s: o["st"].string); RLink(url: o["url"].string, label: past ? "Source" : (o["src"].string ?? "")) }
                    }
                    Text(o["what"].string ?? "").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink)
                    Text((o["said"].string ?? "") + ((o["note"].string ?? "").isEmpty ? "" : " · " + (o["note"].string ?? ""))).sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                }
                .padding(.vertical, 16).rTop(i > 0)
            }
        }
        .padding(.horizontal, 20).rCard()
    }
    private struct FlowDots: View {
        let dots: [String]
        var body: some View {
            let cols = Array(repeating: GridItem(.fixed(14), spacing: 6), count: 16)
            LazyVGrid(columns: cols, alignment: .leading, spacing: 6) {
                ForEach(Array(dots.enumerated()), id: \.offset) { _, s in
                    Group { if s == "dropped" { Circle().strokeBorder(RC.grey, lineWidth: 1.5) } else { Circle().fill(s == "kept" ? RC.ink : RC.dim) } }.frame(width: 14, height: 14)
                }
            }
            .accessibilityHidden(true)
        }
    }
}

private struct RQuestions: View {
    let d: JSONValue
    var body: some View {
        let q = d["qa"]
        VStack(alignment: .leading, spacing: 20) {
            if q.isNull { RHead(t: "What shareholders are asking", sum: "The question portal did not answer; it is asked again every 15 minutes.") }
            else {
                RHead(t: "What shareholders are asking", sum: q["sum"].string, upd: q["upd"].string)
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(q["items"].array.enumerated()), id: \.offset) { i, x in
                        HStack(alignment: .firstTextBaseline, spacing: 14) {
                            Text(x["n"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.grey).frame(width: 20, alignment: .leading)
                            VStack(alignment: .leading, spacing: 8) {
                                Text(x["t"].string ?? "").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink)
                                HStack(spacing: 10) {
                                    RPill(t: "Question")
                                    Text(x["v"].string ?? "").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.ink2)
                                    if x["took"].bool { Text("Taken on the webcast").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.ink2) }
                                }
                            }
                        }
                        .padding(.vertical, 16).frame(maxWidth: .infinity, alignment: .leading).rTop(i > 0)
                    }
                }
                .padding(.horizontal, 20).rCard()
            }
        }
    }
}

private struct ROwners: View {
    let d: JSONValue
    var body: some View {
        let o = d["ow"]
        VStack(alignment: .leading, spacing: 20) {
            RHead(t: "Owners and insiders", upd: o["upd"].string)
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Insider filings").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey)
                    Text(o["line"].string ?? "").sType(IncT.t(22, 28, 700), tabular: false).foregroundStyle(RC.ink)
                }
                .padding(.vertical, 18)
                ForEach(Array(o["ins"].array.enumerated()), id: \.offset) { _, r in
                    HStack(alignment: .firstTextBaseline) {
                        Text(r["d"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey).frame(width: 56, alignment: .leading)
                        Text(r["w"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
                        Spacer(minLength: 8)
                        RLink(url: r["url"].string, label: "Filing")
                    }
                    .padding(.vertical, 13).rTop(true)
                }
                Text("Names and amounts come once the SEC filings can be read in full").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey).padding(.vertical, 14).rTop(true)
            }
            .padding(.horizontal, 20).rCard()
            VStack(alignment: .leading, spacing: 0) {
                Text("Large holders · 13G filings").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey).padding(.vertical, 14)
                ForEach(Array(o["holders"].array.enumerated()), id: \.offset) { _, r in
                    HStack(alignment: .firstTextBaseline) {
                        Text(r["n"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
                        Spacer(minLength: 8)
                        RLink(url: r["url"].string, label: "\(r["c"].string ?? "") · \(r["d"].string ?? "")", color: RC.grey)
                    }
                    .padding(.vertical, 11).rTop(true)
                }
            }
            .padding(.horizontal, 20).padding(.bottom, 6).rCard()
            VStack(alignment: .leading, spacing: 0) {
                Text("Board · \(o["bn"].string ?? "")").sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(RC.grey).padding(.vertical, 14)
                ForEach(Array(o["board"].array.enumerated()), id: \.offset) { _, r in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(r["n"].string ?? "").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink)
                        Text(r["r"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.ink2)
                    }
                    .padding(.vertical, 11).frame(maxWidth: .infinity, alignment: .leading).rTop(true)
                }
            }
            .padding(.horizontal, 20).padding(.bottom, 6).rCard()
        }
    }
}

private struct RLinks: View {
    let d: JSONValue; let author: String
    @State private var url = ""
    @State private var note = ""
    @State private var noteOpen = false
    @State private var err: String?
    @State private var busy = false
    var body: some View {
        let l = d["lk"], links = l["links"].array, notes = l["notes"].array
        VStack(alignment: .leading, spacing: 20) {
            RHead(t: "Links and notes", sum: "\(links.count) \(links.count == 1 ? "link" : "links") · \(notes.count) \(notes.count == 1 ? "note" : "notes")")
            VStack(alignment: .leading, spacing: 10) {
                TextField("", text: $url, prompt: Text("Paste a YouTube, X or article link").foregroundStyle(RC.grey))
                    .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    .sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink)
                    .padding(.horizontal, 14).frame(height: 44)
                    .background(RoundedRectangle(cornerRadius: 12).fill(RC.page)).overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(RC.pill, lineWidth: 1))
                    .onChange(of: url) { _, _ in err = nil }
                HStack(spacing: 10) {
                    Button { Task { busy = true; err = await ResearchStore.shared.addLink(url); if err == nil { url = "" }; busy = false } } label: {
                        Text("Add").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.onInk).padding(.horizontal, 18).frame(height: 40).background(Capsule().fill(RC.ink))
                    }
                    .buttonStyle(.plain).disabled(busy)
                    Button { withAnimation(.easeOut(duration: 0.2)) { noteOpen.toggle() } } label: {
                        Text("Add a note").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink).padding(.horizontal, 18).frame(height: 40).overlay(Capsule().strokeBorder(RC.pill, lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                }
                if noteOpen {
                    TextEditor(text: $note).scrollContentBackground(.hidden).sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink)
                        .frame(minHeight: 90).padding(10)
                        .background(RoundedRectangle(cornerRadius: 12).fill(RC.page)).overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(RC.pill, lineWidth: 1))
                        .accessibilityLabel("Note")
                    HStack {
                        Spacer()
                        Button("Cancel") { noteOpen = false }.buttonStyle(.plain).sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.ink2)
                        Button { Task { busy = true; err = await ResearchStore.shared.addNote(note, author: author); if err == nil { note = ""; noteOpen = false }; busy = false } } label: {
                            Text("Save note").sType(IncT.t(15, 20, 500), tabular: false).foregroundStyle(RC.onInk).padding(.horizontal, 16).frame(height: 36).background(Capsule().fill(RC.ink))
                        }
                        .buttonStyle(.plain).disabled(busy)
                    }
                }
                if let e = err { Text(e).sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.red) }
            }
            .padding(14).rCard()
            ForEach(Array(links.enumerated()), id: \.offset) { _, x in
                VStack(alignment: .leading, spacing: 10) {
                    HStack { Text(x["site"].string ?? "").foregroundStyle(RC.ink2); Text(x["meta"].string ?? "").foregroundStyle(RC.grey); Spacer(); Text("Saved").foregroundStyle(RC.ink2) }
                        .sType(IncT.t(13, 16, 500), tabular: false)
                    RLink(url: x["url"].string, label: x["title"].string ?? "", size: 17, color: RC.ink)
                }
                .padding(20).frame(maxWidth: .infinity, alignment: .leading).rCard()
            }
            RSub(t: "Notes")
            if notes.isEmpty {
                Text("No notes yet. Add one above.").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink2).padding(20).frame(maxWidth: .infinity, alignment: .leading).rCard()
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(notes.enumerated()), id: \.offset) { i, n in
                        VStack(alignment: .leading, spacing: 6) {
                            HStack { Text(n["by"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey); Spacer(); if let s = n["sec"].string, !s.isEmpty { RPill(t: s) } }
                            Text(n["t"].string ?? "").sType(IncT.t(15, 20), tabular: false).foregroundStyle(RC.ink)
                        }
                        .padding(.vertical, 15).frame(maxWidth: .infinity, alignment: .leading).rTop(i > 0)
                    }
                }
                .padding(.horizontal, 20).rCard()
            }
        }
    }
}

private struct RPrize: View {
    let d: JSONValue
    var body: some View {
        let t = d["tm"]
        VStack(alignment: .leading, spacing: 20) {
            RHead(t: "Size of the prize", sum: "Each market, whose estimate it is, and an independent one where it exists", upd: "Updated Nov 30 · by hand")
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(t["rows"].array.enumerated()), id: \.offset) { i, r in
                    let size = r["size"].string ?? "", long = size.count > 30
                    VStack(alignment: .leading, spacing: 8) {
                        Text(r["m"].string ?? "").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(RC.ink)
                        Text(size).sType(IncT.t(long ? 17 : 24, long ? 23 : 30, long ? 500 : 700), tabular: false).foregroundStyle(RC.ink)
                        RPill(t: r["whose"].string ?? "", strong: true)
                        RLink(url: r["iurl"].string, label: r["ind"].string ?? "", size: 15)
                        Text(r["priced"].string ?? "").sType(IncT.t(13, 16), tabular: false).foregroundStyle(RC.grey)
                    }
                    .padding(.vertical, 18).frame(maxWidth: .infinity, alignment: .leading).rTop(i > 0)
                }
            }
            .padding(.horizontal, 20).rCard()
        }
    }
}
