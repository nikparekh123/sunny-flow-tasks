//
//  SundialControls.swift
//  Sunny
//
//  Sundial Controls on the iPhone (handoff 2026-12-01-controls-light §1, SunnyControls.dc.html narrow). Nik tunes
//  four values a name without a code change; Sundial reads them on its next run.
//    The way in: the sliders button pinned at the end of the Sundial chips (Nik picked 218a). With All picked it opens
//    the list of names, with a name picked that name's page.
//    The sheet: its top 60 pt from the top of the screen, up over 0.45 s on (.32,.72,0,1); a scrim over the board
//    (black 50% dark, 22% light) closes it; the board stays where it is. It follows the app's theme.
//    The list: Nicolay's names, then Sunny's; a 64 pt row each (logo, name, its four values in grey, ›).
//    A name: its four steppers (48 pt − and + circles, the value 24/28 bold, the words under it, the limits with
//    "Was X ·" once changed), If you save (the server's line for each change), Cancel | Save with the next sale under
//    them, then History (the last five changes).
//  The sheet does no maths: every step, word, limit, effect line and history line comes from the `sundial` function
//  (modes controls, controls_preview, controls_save). Only Nik's logins save (Nik, 1 Dec 2026, C2: "Only me"); the
//  cousin's login sees his names, view only.
//  Motion: a pushed page slides 40 pt and fades (320 ms), a stepped value rises or drops 8 pt (200 ms), a new effect
//  or history line fades up 6 pt (260 ms); Reduce Motion keeps only the content.
//

import SwiftUI
import Observation
import Supabase
import Auth

// MARK: - What the server sends

nonisolated struct CTRead: Decodable, Equatable, Sendable {
    let editor: Bool
    let note: String?
    let groups: [CTGroup]
}
nonisolated struct CTGroup: Decodable, Equatable, Sendable { let account: String; let book: String; let names: [CTName] }
nonisolated struct CTName: Decodable, Equatable, Sendable, Identifiable {
    let t: String; let name: String; let full: String; let book: String; let account: String
    let setUp: Bool; let line: String; let controls: [CTCtl]; let next: String?; let history: [CTHist]
    var id: String { t }
}
nonisolated struct CTCtl: Decodable, Equatable, Sendable {
    let k: String; let label: String; let why: String; let value: Double?; let opts: [CTOpt]; let limits: String
    /// The saved value's step.
    var savedIndex: Int { opts.firstIndex { $0.v == value } ?? 0 }
}
nonisolated struct CTOpt: Decodable, Equatable, Sendable { let v: Double?; let s: String; let sub: String? }
nonisolated struct CTHist: Decodable, Equatable, Sendable, Identifiable { let text: String; let at: String; var id: String { at + "|" + text } }
nonisolated struct CTLine: Decodable, Equatable, Sendable { let k: String; let text: String }
nonisolated struct CTPreview: Decodable, Sendable { let lines: [CTLine]?; let note: String? }
nonisolated struct CTSaved: Decodable, Sendable { let saved: Int?; let name: CTName?; let error: String? }

// MARK: - Open and close (the Sundial chips' button; the host sits over the tab bar in HomeView)

@MainActor
@Observable
final class SundialControlsUI {
    static let shared = SundialControlsUI()
    /// Up (the sheet in place) and mounted (kept for the close's 0.45 s).
    private(set) var open = false
    private(set) var mounted = false
    /// The name it opens on (nil: the list) and a count that resets the sheet each time it opens.
    private(set) var tk: String?
    private(set) var nonce = 0
    private var unmount: Task<Void, Never>?

    func show(_ t: String?) {
        unmount?.cancel()
        tk = t; nonce += 1; mounted = true
        Task { @MainActor in
            await Task.yield()
            withAnimation(S.moving(Self.curve, UIAccessibility.isReduceMotionEnabled) ?? .easeOut(duration: 0.2)) { open = true }
        }
        Task { await SundialControlsStore.shared.load() }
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

// MARK: - The data (one read per open; preview and save)

@MainActor
@Observable
final class SundialControlsStore {
    static let shared = SundialControlsStore()
    private(set) var data: CTRead?
    private(set) var failed = false

    func name(_ t: String) -> CTName? { data?.groups.flatMap(\.names).first { $0.t == t } }

    func load() async {
        do {
            let d = try await Self.post(["mode": "controls"])
            let r = try JSONDecoder().decode(CTRead.self, from: d)
            if r != data { data = r }
            failed = false
        } catch { if !(error is CancellationError) && data == nil { failed = true } }
    }

    /// The server's effect line for each value that differs from the saved one.
    func preview(_ t: String, _ values: [String: Double?]) async -> CTPreview? {
        guard let d = try? await Self.post(["mode": "controls_preview", "t": t, "values": Self.json(values)]) else { return nil }
        return try? JSONDecoder().decode(CTPreview.self, from: d)
    }

    /// Save: the new values and history come back; the list is read again behind it.
    func save(_ t: String, _ values: [String: Double?]) async -> CTName? {
        guard let d = try? await Self.post(["mode": "controls_save", "t": t, "values": Self.json(values)], saving: true),
              let r = try? JSONDecoder().decode(CTSaved.self, from: d), let n = r.name else { return nil }
        if let cur = data {
            data = CTRead(editor: cur.editor, note: cur.note, groups: cur.groups.map { g in
                CTGroup(account: g.account, book: g.book, names: g.names.map { $0.t == t ? n : $0 })
            })
        }
        Task { await load() }
        return n
    }

    private static func json(_ v: [String: Double?]) -> [String: Any] {
        v.mapValues { $0.map { $0 as Any } ?? NSNull() }
    }

    private static func post(_ body: [String: Any], saving: Bool = false) async throws -> Data {
        #if DEBUG && targetEnvironment(simulator)
        // Screens checked without signing in: `-sundialDir <dir>` reads controls.json and preview-<t>.json there; a save
        // waits 1.1 s and answers with the name as it was (the server's own save is checked against the server).
        let a = ProcessInfo.processInfo.arguments
        if let i = a.firstIndex(of: "-sundialDir"), i + 1 < a.count {
            let dir = URL(fileURLWithPath: a[i + 1]), mode = body["mode"] as? String ?? ""
            if mode == "controls" { return try Data(contentsOf: dir.appendingPathComponent("controls.json")) }
            let t = body["t"] as? String ?? ""
            if mode == "controls_preview" {
                try? await Task.sleep(for: .milliseconds(250))
                return (try? Data(contentsOf: dir.appendingPathComponent("preview-\(t).json"))) ?? Data(#"{"lines":[]}"#.utf8)
            }
            try? await Task.sleep(for: .milliseconds(1100))
            let all = try JSONDecoder().decode(CTRead.self, from: Data(contentsOf: dir.appendingPathComponent("controls.json")))
            guard let n = all.groups.flatMap(\.names).first(where: { $0.t == t }) else { throw URLError(.badServerResponse) }
            struct Out: Encodable { let saved: Int; let name: CTName }
            return try JSONEncoder().encode(Out(saved: 1, name: n))
        }
        #endif
        var r = URLRequest(url: URL(string: Secrets.supabaseURL + "/functions/v1/sundial")!, timeoutInterval: 30)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.setValue(Secrets.supabasePublishableKey, forHTTPHeaderField: "apikey")
        let token = try await SupabaseService.client.auth.session.accessToken
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        r.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (d, resp) = try await URLSession.shared.data(for: r)
        guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return d
    }
}

#if DEBUG && targetEnvironment(simulator)
extension CTName: Encodable {}
extension CTCtl: Encodable {}
extension CTOpt: Encodable {}
extension CTHist: Encodable {}
#endif

// MARK: - Colours (SunnyControls T, dark and light)

enum CTC {
    static let sheet = S.dyn(0xFAFAFA, 0x121212)
    static let ink = S.ink
    static let ink2 = S.dyn(0x555555, 0xAAAAAA)
    static let mu = S.dyn(0x6E6E6E, 0x8C8C8C)
    /// Dividers: 8% on the black sheet (Nik, outlines on black), 8% ink in light.
    static let ln = S.dynA(0x212121, 0.08, 0xFFFFFF, 0.08)
    static let btn = S.dyn(0xE4E4E4, 0x2A2A2A)
    static let ring = S.dynA(0x212121, 0.20, 0xFFFFFF, 0.10)
    /// Save, the one primary action: white in dark, ink in light.
    static let wb = S.dyn(0x212121, 0xF2F2F2)
    static let wbt = S.dyn(0xFAFAFA, 0x000000)
    static let off = S.dyn(0xE4E4E4, 0x2A2A2A)
    static let offt = S.dyn(0xA3A3A3, 0x5E5E5E)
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
                    SundialControlsSheet(start: ui.tk, close: { ui.close() }, grabDrag: grab)
                        .id(ui.nonce)
                        .frame(height: full - 60)
                        .clipShape(UnevenRoundedRectangle(topLeadingRadius: 38, topTrailingRadius: 38))
                        .offset(y: reduce ? 60 : (ui.open ? 60 + max(0, drag) : full))
                        .opacity(reduce ? (ui.open ? 1 : 0) : 1)
                        .accessibilityAddTraits(.isModal)
                        .accessibilityLabel("Sundial controls")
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
            ui.show(a[i + 1] == "all" ? nil : a[i + 1])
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
    let close: () -> Void
    let grabDrag: AnyGesture<Void>

    @State private var store = SundialControlsStore.shared
    @Environment(\.accessibilityReduceMotion) private var reduce
    /// nil: the list; a ticker: that name's page.
    @State private var tk: String?
    @State private var dir: CGFloat = 0
    /// The step picked for each changed control (by its key); the saved step otherwise.
    @State private var edits: [String: Int] = [:]
    @State private var lastDir: [String: CGFloat] = [:]
    enum Phase { case edit, saving, saved }
    @State private var phase: Phase = .edit
    @State private var lines: [CTLine] = []
    @State private var note: String?
    @State private var previewing: Task<Void, Never>?
    @State private var saveFailed = false
    @State private var resetting: Task<Void, Never>?

    init(start: String?, close: @escaping () -> Void, grabDrag: AnyGesture<Void>) {
        self.start = start; self.close = close; self.grabDrag = grabDrag
        _tk = State(initialValue: start)
    }

    private var editor: Bool { store.data?.editor == true }

    var body: some View {
        ZStack(alignment: .top) {
            CTC.sheet
            Group {
                if let t = tk, let n = store.name(t) {
                    namePage(n).id("name-" + t).transition(pageIn)
                } else if tk == nil, let d = store.data {
                    listPage(d).id("list").transition(pageIn)
                } else if store.failed {
                    VStack(alignment: .leading, spacing: 18) {
                        listTitle
                        Text("Controls could not load just now. Close and try again.").sType(IncT.t(15, 20), tabular: false).foregroundStyle(CTC.mu)
                    }
                    .padding(EdgeInsets(top: 28, leading: 20, bottom: 40, trailing: 20))
                    .frame(maxWidth: .infinity, alignment: .leading)
                } else {
                    VStack(alignment: .leading, spacing: 28) {
                        listTitle
                        ProgressView().controlSize(.regular).frame(maxWidth: .infinity).padding(.top, 40)
                    }
                    .padding(EdgeInsets(top: 28, leading: 20, bottom: 40, trailing: 20))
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
        guard phase != .saving else { return }
        dir = t == nil ? -1 : 1
        edits = [:]; lines = []; phase = .edit; saveFailed = false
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

    private func listPage(_ d: CTRead) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                VStack(alignment: .leading, spacing: 4) {
                    listTitle
                    if !d.editor { viewOnly }
                }
                ForEach(d.groups, id: \.book) { g in
                    VStack(alignment: .leading, spacing: 0) {
                        Text(g.account).sType(IncT.t(13, 16, 500), tabular: false).foregroundStyle(CTC.mu).padding(.bottom, 4)
                        ForEach(Array(g.names.enumerated()), id: \.element.t) { i, n in
                            row(n, last: i == g.names.count - 1)
                        }
                    }
                }
            }
            .padding(EdgeInsets(top: 28, leading: 20, bottom: 40, trailing: 20))
        }
        .scrollIndicators(.hidden)
        .mask(TopFade())
    }

    private func row(_ n: CTName, last: Bool) -> some View {
        Button { go(n.t) } label: {
            HStack(spacing: 12) {
                CTLogo(t: n.t, size: 36)
                HStack(spacing: 12) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(n.name).sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(CTC.ink)
                        Text(n.line).sType(IncT.t(13, 16)).foregroundStyle(CTC.mu).lineLimit(1).minimumScaleFactor(0.8)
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
        .accessibilityLabel("\(n.name), \(n.line)")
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

    // MARK: A name

    private func namePage(_ n: CTName) -> some View {
        let changed = changedKeys(n)
        return VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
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
                    .padding(.top, -10).padding(.bottom, 8)
                    HStack(alignment: .center, spacing: 12) {
                        CTLogo(t: n.t, size: 44)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(n.name).sType(IncT.t(22, 28, 700), tabular: false).accessibilityAddTraits(.isHeader)
                            Text(n.full != n.name ? "\(n.full) · \(n.account)" : n.account).sType(IncT.t(13, 16), tabular: false).foregroundStyle(CTC.mu)
                            if !editor { viewOnly }
                        }
                    }
                    .padding(.bottom, 20)
                    ForEach(n.controls, id: \.k) { c in control(c, n) }
                    if editor { effects(n, changed) }
                    history(n)
                }
                .padding(EdgeInsets(top: 28, leading: 20, bottom: 24, trailing: 20))
            }
            .scrollIndicators(.hidden)
            .mask(TopFade())
            if editor { footer(n, changed) }
        }
    }

    private func idx(_ c: CTCtl) -> Int { edits[c.k] ?? c.savedIndex }
    private func changedKeys(_ n: CTName) -> [String] { n.controls.filter { idx($0) != $0.savedIndex }.map(\.k) }

    private func control(_ c: CTCtl, _ n: CTName) -> some View {
        let i = idx(c), o = c.opts[min(i, c.opts.count - 1)], ch = i != c.savedIndex, busy = phase == .saving
        let lo = i <= 0 || busy, hi = i >= c.opts.count - 1 || busy
        return VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 4) {
                Text(c.label).sType(IncT.t(17, 22, 500), tabular: false)
                Text(c.why).sType(IncT.t(13, 16), tabular: false).foregroundStyle(CTC.mu).fixedSize(horizontal: false, vertical: true)
            }
            if editor {
                VStack(spacing: 8) {
                    HStack(spacing: 12) {
                        StepButton(plus: false, off: lo) { step(c, n, -1) }.accessibilityLabel("Lower \(c.label)")
                        VStack(spacing: 2) {
                            ZStack {
                                Text(o.s).sType(IncT.t(24, 28, 700, tr: -0.01))
                                    .id(o.s)
                                    .transition(reduce ? .identity : .asymmetric(insertion: .modifier(active: Lift(y: (lastDir[c.k] ?? 1) * 8, o: 0.25), identity: Lift(y: 0, o: 1)), removal: .identity))
                            }
                            .animation(reduce ? nil : .timingCurve(0.2, 0.7, 0.2, 1, duration: 0.2), value: o.s)
                            if let sub = o.sub { Text(sub).sType(IncT.t(13, 16)).foregroundStyle(CTC.ink2) }
                        }
                        .frame(maxWidth: .infinity)
                        .accessibilityElement(children: .combine)
                        .accessibilityAddTraits(.updatesFrequently)
                        .sensoryFeedback(.selection, trigger: o.s)
                        StepButton(plus: true, off: hi) { step(c, n, 1) }.accessibilityLabel("Raise \(c.label)")
                    }
                    Text((ch ? "Was \(c.opts[c.savedIndex].s) · " : "") + c.limits)
                        .sType(IncT.t(13, 16)).foregroundStyle(CTC.mu).multilineTextAlignment(.center).frame(maxWidth: .infinity)
                }
            } else {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(o.s).sType(IncT.t(24, 28, 700, tr: -0.01))
                    if let sub = o.sub { Text(sub).sType(IncT.t(13, 16)).foregroundStyle(CTC.ink2) }
                }
            }
        }
        .padding(.vertical, 20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(alignment: .top) { Rectangle().fill(CTC.ln).frame(height: 1) }
    }

    private func step(_ c: CTCtl, _ n: CTName, _ d: Int) {
        guard phase != .saving, editor else { return }
        let i = idx(c), ni = max(0, min(c.opts.count - 1, i + d))
        guard ni != i else { return }
        lastDir[c.k] = d > 0 ? -1 : 1   // up: the new value rises from below; down: it drops from above
        if ni == c.savedIndex { edits.removeValue(forKey: c.k) } else { edits[c.k] = ni }
        phase = .edit; saveFailed = false
        askPreview(n)
    }

    private func values(_ n: CTName) -> [String: Double?] {
        var v: [String: Double?] = [:]
        for c in n.controls { v[c.k] = c.opts[min(idx(c), c.opts.count - 1)].v }
        return v
    }

    /// The effect lines, asked for 300 ms after the last step.
    private func askPreview(_ n: CTName) {
        previewing?.cancel()
        let keys = Set(changedKeys(n))
        lines = lines.filter { keys.contains($0.k) }
        guard !keys.isEmpty, n.setUp else { return }
        let v = values(n), t = n.t
        previewing = Task {
            try? await Task.sleep(for: .milliseconds(300))
            guard !Task.isCancelled, let p = await store.preview(t, v), !Task.isCancelled else { return }
            withAnimation(reduce ? nil : .timingCurve(0.2, 0.7, 0.2, 1, duration: 0.26)) {
                lines = (p.lines ?? []).filter { keys.contains($0.k) }
                note = p.note
            }
        }
    }

    private func effects(_ n: CTName, _ changed: [String]) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("If you save").sType(IncT.t(17, 22, 500), tabular: false)
            if n.setUp, let nt = note ?? store.data?.note { Text(nt).sType(IncT.t(13, 16), tabular: false).foregroundStyle(CTC.mu) }
            if !n.setUp {
                Text("Not set up yet.").sType(IncT.t(15, 20), tabular: false)
                Text("Sundial works out what a change does once it has \(n.full)\u{2019}s book and prices.").sType(IncT.t(15, 20), tabular: false).foregroundStyle(CTC.mu)
            } else if changed.isEmpty {
                Text("No changes yet.").sType(IncT.t(15, 20), tabular: false).foregroundStyle(CTC.mu)
            } else if lines.isEmpty {
                Text("Working it out").sType(IncT.t(15, 20), tabular: false).foregroundStyle(CTC.mu)
            } else {
                ForEach(lines, id: \.text) { l in
                    Text(l.text).sType(IncT.t(15, 20)).fixedSize(horizontal: false, vertical: true)
                        .transition(reduce ? .identity : .modifier(active: Lift(y: 6, o: 0), identity: Lift(y: 0, o: 1)))
                }
            }
        }
        .padding(.vertical, 20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(alignment: .top) { Rectangle().fill(CTC.ln).frame(height: 1) }
    }

    private func history(_ n: CTName) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("History").sType(IncT.t(17, 22, 500), tabular: false)
            if n.history.isEmpty {
                Text("No changes yet.").sType(IncT.t(15, 20), tabular: false).foregroundStyle(CTC.mu)
            } else {
                ForEach(n.history) { h in
                    Text(h.text).sType(IncT.t(15, 20)).foregroundStyle(CTC.mu).fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .padding(.top, 20).padding(.bottom, 8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(alignment: .top) { Rectangle().fill(CTC.ln).frame(height: 1) }
        .animation(reduce ? nil : .timingCurve(0.2, 0.7, 0.2, 1, duration: 0.26), value: n.history)
    }

    // MARK: Cancel and Save

    private func footer(_ n: CTName, _ changed: [String]) -> some View {
        let busy = phase == .saving, can = !changed.isEmpty && !busy, saved = phase == .saved && changed.isEmpty
        let next = n.next ?? "the next sale"
        let when = saveFailed ? "Could not save just now. Try again."
            : saved ? (n.setUp ? "Saved. The board updates on its next run, \(next)" : "Saved. Used from its first sale, once \(n.full) is set up")
            : (n.setUp ? "From the next sale, \(next)" : "From its first sale, once \(n.full) is set up")
        return VStack(spacing: 10) {
            HStack(spacing: 12) {
                Button { cancel() } label: {
                    Text(saved ? "Done" : "Cancel").sType(IncT.t(17, 22, 500), tabular: false).foregroundStyle(CTC.ink)
                        .frame(maxWidth: .infinity).frame(height: 50)
                        .overlay { Capsule().strokeBorder(CTC.ring, lineWidth: 1) }
                        .contentShape(.capsule)
                }
                .buttonStyle(Press(scale: 0.98))
                .opacity(busy ? 0.35 : 1).disabled(busy)
                Button { save(n) } label: {
                    HStack(spacing: 8) {
                        if busy { Spinner().frame(width: 18, height: 18) }
                        if saved { Image(systemName: "checkmark").font(.system(size: 14, weight: .bold)) }
                        Text(busy ? "Saving" : saved ? "Saved" : "Save").sType(IncT.t(17, 22, 600), tabular: false)
                    }
                    .foregroundStyle(can || busy ? CTC.wbt : saved ? CTC.ink2 : CTC.offt)
                    .frame(maxWidth: .infinity).frame(height: 50)
                    .background(Capsule().fill(can || busy ? CTC.wb : CTC.off))
                    .contentShape(.capsule)
                    .animation(.easeOut(duration: 0.2), value: can)
                }
                .buttonStyle(Press(scale: 0.98))
                .disabled(!can)
            }
            Text(when).sType(IncT.t(13, 16), tabular: false).foregroundStyle(CTC.mu).multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
        }
        .padding(EdgeInsets(top: 12, leading: 20, bottom: 34, trailing: 20))
        .background(CTC.sheet)
        .overlay(alignment: .top) { Rectangle().fill(CTC.ln).frame(height: 1) }
    }

    private func cancel() {
        guard phase != .saving else { return }
        close()
        resetting?.cancel()
        resetting = Task { try? await Task.sleep(for: .milliseconds(460)); edits = [:]; lines = []; phase = .edit }
    }

    private func save(_ n: CTName) {
        guard phase != .saving, !changedKeys(n).isEmpty, editor else { return }
        let v = values(n), t = n.t
        previewing?.cancel()
        phase = .saving; saveFailed = false
        Task {
            if await store.save(t, v) != nil {
                edits = [:]; lines = []; phase = .saved
            } else {
                phase = .edit; saveFailed = true
            }
        }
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

/// A 48 pt − or + circle: 35% and still at a limit, 0.92 while pressed.
private struct StepButton: View {
    let plus: Bool
    let off: Bool
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Circle().fill(CTC.btn).frame(width: 48, height: 48)
                .overlay {
                    ZStack {
                        Capsule().frame(width: 11, height: 2)
                        if plus { Capsule().frame(width: 2, height: 11) }
                    }
                    .foregroundStyle(CTC.ink)
                }
                .contentShape(.circle)
        }
        .buttonStyle(Press(scale: 0.92))
        .opacity(off ? 0.35 : 1)
        .disabled(off)
        .animation(.easeOut(duration: 0.2), value: off)
    }
}

/// The saving ring: a quarter arc turning once every 0.8 s over a 25% track.
private struct Spinner: View {
    @State private var turn = false
    var body: some View {
        ZStack {
            Circle().stroke(lineWidth: 2).opacity(0.25)
            Circle().trim(from: 0, to: 0.25).stroke(style: StrokeStyle(lineWidth: 2, lineCap: .round))
                .rotationEffect(.degrees(turn ? 360 : 0))
        }
        .onAppear { withAnimation(.linear(duration: 0.8).repeatForever(autoreverses: false)) { turn = true } }
    }
}

private struct Press: ButtonStyle {
    let scale: CGFloat
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? scale : 1).animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}
private struct Dim: ButtonStyle {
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
private struct Lift: ViewModifier {
    let y: CGFloat; let o: Double
    func body(content: Content) -> some View { content.offset(y: y).opacity(o) }
}

// MARK: - The Sundial chips' settings button (README §1.1)

/// The sliders mark in a 36 pt ring, in a 44 pt hit area.
struct SundialControlsButton: View {
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Circle().strokeBorder(SDC.chipOff, lineWidth: 1).frame(width: 36, height: 36)
                .overlay { SlidersMark().stroke(style: StrokeStyle(lineWidth: 1.8, lineCap: .round)).frame(width: 18, height: 18) }
                .foregroundStyle(SDC.ink)
                .frame(width: 44, height: 44).contentShape(.rect)
        }
        .buttonStyle(Dim())
        .accessibilityLabel("Controls")
    }
}

/// The reference's 18 pt sliders: two rails, a knob on each.
private struct SlidersMark: Shape {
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
