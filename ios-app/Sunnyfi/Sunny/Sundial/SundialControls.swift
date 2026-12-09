//
//  SundialControls.swift
//  Sunny
//
//  Sundial Controls on the iPhone, Dec 7 (handoff 2026-12-07 §3, SunnyControls.dc.html v1207 narrow). Each ticker has
//  its own Size (Mood · 35% · 50% · 75% · 100% since 8 Dec 2026, one row) and Expiries (2 · 3 · 4), nothing else (Nik:
//  "That's it"). Nik, 8 Dec: "just the percentage shown ... with showing the mood text at the bottom": no 0.75 SD, and
//  under the chips Mood shows the mood now and why. A tap
//  saves at once on the server and the board moves with it: no Save, no Cancel, no History, no wait for the next run.
//    The way in: the sliders button on each name card opens that ticker; on the All card, the list of names.
//    The sheet: its top 60 pt from the top of the screen, up over 0.45 s on (.32,.72,0,1); a scrim over the board
//    (black 50% dark, 22% light) closes it, so does the grabber. It follows the app's theme.
//    The list: Nicolay's names, then Sunny's; a 64 pt row each (logo, name, "1/3 size · 3 expiries" in grey, ›).
//    A ticker: ‹ Controls, the logo (44), the name 22/28 with full name · account, Size (five segments), the mood
//    now, Expiries (three), then On the board now and when it last changed.
//  Everything it shows is the board2 reply's `controls` (SundialStore2); a save answers with the re-sized board. Only
//  Nik's logins save (C2: "Only me"); the cousin's login sees it view only, and the server checks every save too.
//  Motion: a pushed page slides 40 pt and fades (320 ms); a picked segment fills over 0.2 s; Reduce Motion keeps
//  only the content.
//

import SwiftUI
import Observation

// MARK: - Open and close (the name cards' sliders; the host sits over the tab bar in HomeView)

@MainActor
@Observable
final class SundialControlsUI {
    static let shared = SundialControlsUI()
    /// Up (the sheet in place) and mounted (kept for the close's 0.45 s).
    private(set) var open = false
    private(set) var mounted = false
    /// The ticker it opens on (nil: the list), the board's account, and a count that resets the sheet each time.
    private(set) var tk: String?
    private(set) var acct = "ab"
    private(set) var nonce = 0
    private var unmount: Task<Void, Never>?

    func show(_ t: String?, acct a: String) {
        unmount?.cancel()
        tk = t; acct = a; nonce += 1; mounted = true
        Task { @MainActor in
            await Task.yield()
            withAnimation(S.moving(Self.curve, UIAccessibility.isReduceMotionEnabled) ?? .easeOut(duration: 0.2)) { open = true }
        }
    }
    func close() {
        guard open else { return }
        withAnimation(S.moving(Self.curve, UIAccessibility.isReduceMotionEnabled) ?? .easeOut(duration: 0.2)) { open = false }
        unmount?.cancel()
        unmount = Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(460))
            guard !Task.isCancelled, !open else { return }
            mounted = false
        }
    }
    /// The sheet's curve (README §1.2): cubic-bezier(.32,.72,0,1) over 0.45 s.
    static let curve = Animation.timingCurve(0.32, 0.72, 0, 1, duration: 0.45)
}

// MARK: - Colours (SunnyControls T, dark and light)

enum CTC {
    static let sheet = S.dyn(0xFAFAFA, 0x121212)
    static let ink = S.ink
    static let ink2 = S.dyn(0x555555, 0xAAAAAA)
    static let mu = S.dyn(0x6E6E6E, 0x8C8C8C)
    /// Dividers: 8% on the black sheet (Nik, outlines on black), 8% ink in light.
    static let ln = S.dynA(0x212121, 0.08, 0xFFFFFF, 0.08)
    static let btn = S.dyn(0xE4E4E4, 0x2A2A2A)
    /// The picked segment: white in dark, ink in light, with the page's colour on it.
    static let wb = S.dyn(0x212121, 0xF2F2F2)
    static let wbt = S.dyn(0xFAFAFA, 0x000000)
    static let grab = S.dyn(0xD6D6D6, 0x424242)
    static let nbg = S.dyn(0xE4E4E4, 0x2A2A2A)
}

// MARK: - The host: the scrim and the sheet, over the tab bar

struct SundialControlsHost: View {
    @State private var ui = SundialControlsUI.shared
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var drag: CGFloat = 0

    var body: some View {
        GeometryReader { g in
            let full = g.size.height + g.safeAreaInsets.top + g.safeAreaInsets.bottom
            ZStack(alignment: .top) {
                Color.black.opacity(ui.open ? (scheme == .dark ? 0.5 : 0.22) : 0)
                    .contentShape(.rect)
                    .onTapGesture { ui.close() }
                    .accessibilityHidden(true)
                if ui.mounted {
                    SundialControlsSheet(start: ui.tk, acct: ui.acct, close: { ui.close() }, grabDrag: grab)
                        .id(ui.nonce)
                        .frame(height: full - 60)
                        .clipShape(UnevenRoundedRectangle(topLeadingRadius: 38, topTrailingRadius: 38))
                        .offset(y: reduce ? 60 : (ui.open ? 60 + max(0, drag) : full))
                        .opacity(reduce ? (ui.open ? 1 : 0) : 1)
                        .accessibilityAddTraits(.isModal)
                        .accessibilityLabel("Sundial controls")
                        .accessibilityAction(.escape) { ui.close() }
                }
            }
            .frame(width: g.size.width, height: full, alignment: .top)
            .ignoresSafeArea()
        }
        .ignoresSafeArea()
        .allowsHitTesting(ui.open)
        #if DEBUG && targetEnvironment(simulator)
        // Screens checked in the simulator: `-controls all` (or a ticker) opens the sheet 2 s after launch.
        .task {
            let a = ProcessInfo.processInfo.arguments
            guard let i = a.firstIndex(of: "-controls"), i + 1 < a.count else { return }
            try? await Task.sleep(for: .seconds(2))
            ui.show(a[i + 1] == "all" ? nil : a[i + 1], acct: "ab")
        }
        #endif
    }

    /// The grabber pulls the sheet down; past 120 pt (or a quick flick) it closes.
    private var grab: AnyGesture<Void> {
        AnyGesture(DragGesture(minimumDistance: 4)
            .onChanged { v in drag = max(0, v.translation.height) }
            .onEnded { v in
                if v.translation.height > 120 || v.predictedEndTranslation.height > 260 { ui.close() }
                withAnimation(S.moving(SundialControlsUI.curve, reduce)) { drag = 0 }
            }
            .map { _ in () })
    }
}

// MARK: - The sheet

struct SundialControlsSheet: View {
    let start: String?
    let acct: String
    let close: () -> Void
    let grabDrag: AnyGesture<Void>

    @State private var store = SundialStore2.shared
    @Environment(\.accessibilityReduceMotion) private var reduce
    /// nil: the list; a ticker: that ticker's page.
    @State private var tk: String?
    @State private var dir: CGFloat = 0
    /// The pick being saved (shown at once), and a count so only the last tap's answer lands.
    @State private var pend: (size: String, expiries: Int)?
    @State private var seq = 0
    @State private var failed = false

    init(start: String?, acct: String, close: @escaping () -> Void, grabDrag: AnyGesture<Void>) {
        self.start = start; self.acct = acct; self.close = close; self.grabDrag = grabDrag
        _tk = State(initialValue: start)
    }

    private var board: SD2? { store.board(acct) }
    private var editor: Bool { board?.editor == true }
    private func ctl(_ t: String) -> SD2.Ctl? { board?.controls?.first { $0.k == t } }

    var body: some View {
        ZStack(alignment: .top) {
            CTC.sheet
            Group {
                if let t = tk, let n = ctl(t) {
                    tickerPage(n).id("t-" + t).transition(pageIn)
                } else if let b = board {
                    listPage(b).id("list").transition(pageIn)
                } else {
                    VStack(alignment: .leading, spacing: 18) {
                        listTitle
                        Text("Loading").sType(IncT.t(15, 20), tabular: false).foregroundStyle(CTC.mu)
                    }
                    .padding(EdgeInsets(top: 28, leading: 20, bottom: 40, trailing: 20))
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            // the grabber, 36 by 5 at 6 pt; it pulls the sheet down
            Capsule().fill(CTC.grab).frame(width: 36, height: 5).padding(.top, 6)
                .frame(maxWidth: .infinity).frame(height: 24, alignment: .top)
                .contentShape(.rect)
                .gesture(grabDrag)
                .accessibilityHidden(true)
        }
        .foregroundStyle(CTC.ink)
    }

    private var pageIn: AnyTransition {
        reduce ? .identity : .asymmetric(insertion: .modifier(active: Shift(x: dir * 40, o: 0), identity: Shift(x: 0, o: 1)), removal: .identity)
    }
    private func go(_ t: String?) {
        dir = t == nil ? -1 : 1
        pend = nil; failed = false; seq += 1
        withAnimation(reduce ? nil : .timingCurve(0.2, 0.7, 0.2, 1, duration: 0.32)) { tk = t }
    }

    // MARK: The list

    private var listTitle: some View {
        HStack(alignment: .center, spacing: 12) {
            Text("Controls").sType(IncT.t(22, 28, 700), tabular: false).accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
            closeButton
        }
    }

    private func listPage(_ b: SD2) -> some View {
        let all = b.controls ?? []
        let groups: [(String, [SD2.Ctl])] = ["Nicolay", "Sunny"].map { (a: String) in (a, all.filter { $0.account == a }) }.filter { !$0.1.isEmpty }
        return ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                VStack(alignment: .leading, spacing: 4) {
                    listTitle
                    if !editor { viewOnly }
                }
                ForEach(groups, id: \.0) { g in
                    VStack(alignment: .leading, spacing: 0) {
                        Text(g.0).sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(CTC.mu).padding(.bottom, 4)
                        ForEach(Array(g.1.enumerated()), id: \.element.k) { i, n in
                            row(n, last: i == g.1.count - 1)
                        }
                    }
                }
            }
            .padding(EdgeInsets(top: 28, leading: 20, bottom: 40, trailing: 20))
        }
        .scrollIndicators(.hidden)
        .mask(TopFade())
    }

    private func row(_ n: SD2.Ctl, last: Bool) -> some View {
        let name = n.name ?? n.k, line = n.line ?? ""
        return Button { go(n.k) } label: {
            HStack(spacing: 12) {
                CTLogo(t: n.k, size: 36)
                HStack(spacing: 12) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(name).sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(CTC.ink)
                        Text(line).sType(IncT.t(13, 16)).foregroundStyle(CTC.mu).lineLimit(1).minimumScaleFactor(0.8)
                    }
                    .padding(.vertical, 12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    Image(systemName: "chevron.right").font(.system(size: 13, weight: .semibold)).foregroundStyle(CTC.mu)
                }
                .frame(maxHeight: .infinity)
                .overlay(alignment: .bottom) { if !last { Rectangle().fill(CTC.ln).frame(height: 1) } }
            }
            .frame(minHeight: 64)
            .contentShape(.rect)
        }
        .buttonStyle(Dim())
        .accessibilityLabel("\(name), \(line)")
    }

    private var viewOnly: some View {
        Text("View only. Owners change controls.").sType(IncT.t(13, 16), tabular: false).foregroundStyle(CTC.mu)
    }

    private var closeButton: some View {
        Button(action: close) {
            Circle().fill(CTC.btn).frame(width: 32, height: 32)
                .overlay { Image(systemName: "xmark").font(.system(size: 12, weight: .bold)).foregroundStyle(CTC.ink2) }
                .frame(width: 44, height: 44).contentShape(.rect)
        }
        .buttonStyle(Dim())
        .padding(.vertical, -8).padding(.trailing, -8)
        .accessibilityLabel("Close")
    }

    // MARK: A ticker

    // Mood and percent since 8 Dec 2026 (Nik: "33 seems odd", and the moods); the stored keys stay ("1/3" is 35%)
    static let sizes: [(String, String)] = [("mood", "Mood"), ("1/3", "35%"), ("1/2", "50%"), ("3/4", "75%"), ("full", "100%")]
    static func sizeWords(_ v: String, _ k: String) -> String {
        switch v {
        case "mood": return "At the money. Each date follows the market: Careful 10 or 25%, Normal 35%, Lean in 50 to \(k == "SPY" ? "75" : "100")%."
        case "1/3": return "At the money. 35% of what the book can carry on each date, whatever the market."
        case "1/2": return "At the money. 50% of what the book can carry on each date, whatever the market."
        case "3/4": return "At the money. 75% of what the book can carry on each date, whatever the market."
        case "full": return "At the money. All the book can carry on each date."
        case "0.75sd": return "0.75 SD out of the money. 35% of what the book can carry on each date."
        default: return ""
        }
    }
    static func andList(_ xs: [String]) -> String {
        xs.count < 2 ? xs.joined() : xs.dropLast().joined(separator: ", ") + " and " + xs[xs.count - 1]
    }

    private func tickerPage(_ n: SD2.Ctl) -> some View {
        let size = pend?.size ?? n.size, exp = pend?.expiries ?? n.expiries
        let name = n.name ?? n.k, full = n.full ?? name
        return ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                VStack(alignment: .leading, spacing: 8) {
                    HStack(alignment: .center, spacing: 12) {
                        Button { go(nil) } label: {
                            HStack(spacing: 6) {
                                Image(systemName: "chevron.left").font(.system(size: 14, weight: .semibold))
                                Text("Controls").sType(IncT.t(15, 20, 500), tabular: false)
                            }
                            .foregroundStyle(CTC.ink2).frame(minHeight: 44).contentShape(.rect)
                        }
                        .buttonStyle(Dim())
                        .padding(.leading, -2)
                        Spacer(minLength: 0)
                        if !editor { closeButton }
                    }
                    .padding(.top, -10)
                    HStack(alignment: .center, spacing: 12) {
                        CTLogo(t: n.k, size: 44)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(name).sType(IncT.t(22, 28, 700), tabular: false).accessibilityAddTraits(.isHeader)
                            Text((full != name ? full + " · " : "") + (n.account ?? "")).sType(IncT.t(13, 16), tabular: false).foregroundStyle(CTC.mu)
                            if !editor { viewOnly }
                        }
                    }
                }
                VStack(alignment: .leading, spacing: 10) {
                    Text("Size").sType(IncT.t(17, 22, 500), tabular: false)
                    Segs(label: "Size", opts: Self.sizes, value: size, wide: nil, off: !editor) { save(n, $0, exp) }
                    if size == "mood", let m = n.mood {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("\(m.key) · \(m.pct)%").sType(IncT.t(15, 20, 500), tabular: false)
                            Text(m.why + (m.tide.map { " " + $0 } ?? "")).sType(IncT.t(15, 20), tabular: false).foregroundStyle(CTC.ink2)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        .accessibilityElement(children: .combine)
                    }
                    Text(size == "mood" ? (n.moodWords ?? Self.sizeWords(size, n.k)) : Self.sizeWords(size, n.k)).sType(IncT.t(13, 16), tabular: false).foregroundStyle(CTC.mu)
                        .fixedSize(horizontal: false, vertical: true)
                }
                VStack(alignment: .leading, spacing: 10) {
                    Text("Expiries").sType(IncT.t(17, 22, 500), tabular: false)
                    Segs(label: "Expiries", opts: [2, 3, 4].map { (String($0), String($0)) }, value: String(exp), wide: nil, off: !editor) { save(n, size, Int($0) ?? 3) }
                    Text(Self.andList(Array((n.dates ?? []).prefix(exp)))).sType(IncT.t(13, 16), tabular: false).foregroundStyle(CTC.mu)
                        .fixedSize(horizontal: false, vertical: true)
                }
                VStack(alignment: .leading, spacing: 12) {
                    Text("On the board now").sType(IncT.t(17, 22, 500), tabular: false)
                    if let note = n.note {
                        Text(note).sType(IncT.t(15, 20), tabular: false).foregroundStyle(CTC.ink2).fixedSize(horizontal: false, vertical: true)
                    }
                    if let now = n.now {
                        VStack(alignment: .leading, spacing: 4) {
                            HStack(alignment: .firstTextBaseline, spacing: 8) {
                                if now.red == true { Circle().fill(SDC.red).frame(width: 8, height: 8).alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] + 4 } }
                                Text(now.text).sType(IncT.t(15, 20, 600), tabular: false).fixedSize(horizontal: false, vertical: true)
                            }
                            if let sub = now.sub {
                                Text(sub).sType(IncT.t(13, 16)).foregroundStyle(CTC.mu).fixedSize(horizontal: false, vertical: true)
                            }
                        }
                        .opacity(pend != nil ? 0.5 : 1)
                        .animation(.easeOut(duration: 0.2), value: pend != nil)
                        .accessibilityElement(children: .combine)
                    }
                    Text(failed ? "That change did not save. Try again." : pend != nil ? "Saving" : changedLine(n.at))
                        .sType(IncT.t(13, 16), tabular: false).foregroundStyle(CTC.mu)
                }
                .padding(.top, 20)
                .frame(maxWidth: .infinity, alignment: .leading)
                .overlay(alignment: .top) { Rectangle().fill(CTC.ln).frame(height: 1) }
            }
            .padding(EdgeInsets(top: 28, leading: 20, bottom: 40, trailing: 20))
        }
        .scrollIndicators(.hidden)
        .mask(TopFade())
    }

    /// "Changed at 12:47 PM. The board has moved with it." on the day it changed.
    private func changedLine(_ at: String?) -> String {
        guard let d = SDF.parse(at) else { return "A change acts on the board at once." }
        var cal = Calendar(identifier: .gregorian); cal.timeZone = SDF.ny
        let c = cal.dateComponents([.year, .month, .day], from: d)
        let day = String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
        return day == board?.day ? "Changed at \(SDF.time(d)). The board has moved with it." : "A change acts on the board at once."
    }

    private func save(_ n: SD2.Ctl, _ size: String, _ exp: Int) {
        guard editor, size != (pend?.size ?? n.size) || exp != (pend?.expiries ?? n.expiries) else { return }
        seq += 1
        let my = seq, t = n.k, a = acct
        pend = (size, exp); failed = false
        Task {
            let ok = await store.save(t, size: size, expiries: exp, acct: a)
            guard my == seq else { return }
            pend = nil; failed = !ok
        }
    }
}

/// A row of segments (§3.2): 44 tall, radius 12, 6 apart; the picked one filled, the wide one 1.5×.
private struct Segs: View {
    let label: String
    let opts: [(String, String)]
    let value: String
    let wide: String?
    let off: Bool
    let pick: (String) -> Void

    var body: some View {
        GeometryReader { g in
            let units = opts.reduce(0.0) { $0 + ($1.0 == wide ? 1.5 : 1) }
            let unit = (g.size.width - 6 * CGFloat(opts.count - 1)) / units
            HStack(spacing: 6) {
                ForEach(opts, id: \.0) { o in
                    let on = o.0 == value
                    Button { if !off { pick(o.0) } } label: {
                        Text(o.1).sType(IncT.t(15, 20, on ? 600 : 500), tabular: false).lineLimit(1).minimumScaleFactor(0.7)
                            .foregroundStyle(on ? CTC.wbt : CTC.ink)
                            .frame(width: unit * (o.0 == wide ? 1.5 : 1), height: 44)
                            .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(on ? CTC.wb : CTC.btn))
                            .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                            .animation(.easeOut(duration: 0.2), value: on)
                    }
                    .buttonStyle(Press(scale: off ? 1 : 0.96))
                    .opacity(off && !on ? 0.7 : 1)
                    .accessibilityLabel("\(label) \(o.1)")
                    .accessibilityAddTraits(on ? [.isSelected] : [])
                    .accessibilityRemoveTraits(off ? .isButton : [])
                }
            }
        }
        .frame(height: 44)
        .sensoryFeedback(.selection, trigger: value)
    }
}

// MARK: - Parts

/// The name's logo on a white disc (the app's logo set); a name with none has its ticker on a grey disc.
struct CTLogo: View {
    let t: String
    let size: CGFloat
    var body: some View {
        if UIImage(named: "logo-\(t)") != nil {
            IncLogo(t: t, size: size, ratio: 0.62, ring: true)
        } else {
            Circle().fill(CTC.nbg).frame(width: size, height: size)
                .overlay { Text(t).font(.inter(size >= 44 ? 11 : 9, 600)).foregroundStyle(CTC.ink).lineLimit(1).minimumScaleFactor(0.6) }
                .accessibilityHidden(true)
        }
    }
}

private struct Press: ButtonStyle {
    let scale: CGFloat
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? scale : 1).animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}
struct Dim: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.opacity(configuration.isPressed ? 0.55 : 1).animation(.easeOut(duration: 0.2), value: configuration.isPressed)
    }
}
private struct Shift: ViewModifier {
    let x: CGFloat; let o: Double
    func body(content: Content) -> some View { content.offset(x: x).opacity(o) }
}
/// The sheet's scroll fades over its top 20 pt, so text scrolled up does not run under the grabber.
private struct TopFade: View {
    var body: some View {
        VStack(spacing: 0) {
            LinearGradient(colors: [.clear, .black], startPoint: .top, endPoint: .bottom).frame(height: 20)
            Rectangle()
        }
    }
}

/// The reference's 18 pt sliders: two rails, a knob on each.
struct SlidersMark: Shape {
    func path(in r: CGRect) -> Path {
        let k = r.width / 18
        var p = Path()
        p.move(to: CGPoint(x: 2.5 * k, y: 5.5 * k)); p.addLine(to: CGPoint(x: 4.2 * k, y: 5.5 * k))
        p.move(to: CGPoint(x: 8.8 * k, y: 5.5 * k)); p.addLine(to: CGPoint(x: 15.5 * k, y: 5.5 * k))
        p.move(to: CGPoint(x: 2.5 * k, y: 12.5 * k)); p.addLine(to: CGPoint(x: 9.2 * k, y: 12.5 * k))
        p.move(to: CGPoint(x: 13.8 * k, y: 12.5 * k)); p.addLine(to: CGPoint(x: 15.5 * k, y: 12.5 * k))
        p.addEllipse(in: CGRect(x: (6.5 - 2.3) * k, y: (5.5 - 2.3) * k, width: 4.6 * k, height: 4.6 * k))
        p.addEllipse(in: CGRect(x: (11.5 - 2.3) * k, y: (12.5 - 2.3) * k, width: 4.6 * k, height: 4.6 * k))
        return p
    }
}

/// The chip's arrow (10 pt): a stem and a head, up; turned for a fall.
struct SundialChipArrow: Shape {
    func path(in r: CGRect) -> Path {
        let k = r.width / 10
        var p = Path()
        p.move(to: CGPoint(x: 5 * k, y: 8.6 * k)); p.addLine(to: CGPoint(x: 5 * k, y: 1.8 * k))
        p.move(to: CGPoint(x: 1.9 * k, y: 4.8 * k)); p.addLine(to: CGPoint(x: 5 * k, y: 1.8 * k)); p.addLine(to: CGPoint(x: 8.1 * k, y: 4.8 * k))
        return p
    }
}
