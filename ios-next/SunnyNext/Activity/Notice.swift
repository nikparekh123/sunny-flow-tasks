// The message while Sunny is open: it drops in from the top, stays 7 seconds (not while the finger is on it) and leaves. A swipe
// up puts it away, a tap opens what it is about. Three a day at most, once a day for each company, only in market hours, and
// never a kind he switched off. Shown only: nothing is sent from here. It also keeps the bell's red dot.
import SwiftUI

struct NoticeHost: View {
    @State private var app = AppState.shared
    @State private var seen = Seen.shared
    @State private var n: ActivityModel.Note?
    @State private var on = false
    /** How far the finger on it has moved, nothing when there is none. It lets go by itself, also when the phone takes the touch away. */
    @GestureState(resetTransaction: Transaction(animation: Move.fold)) private var pull: CGFloat?
    @State private var left = Date.distantPast
    @Environment(\.scenePhase) private var phase
    private static let FIRST = 1.5, APART = 60.0, STAY = 7.0
    var body: some View {
        let a = app.every, m = Pages.shared.slot(a, "activity", ActivityModel.self), notes = m.m?.notes ?? []
        VStack { if let n { card(n).offset(y: on ? min(0, pull ?? 0) : -200).opacity(on ? 1 : 0).allowsHitTesting(on).accessibilityHidden(!on) }; Spacer(minLength: 0) }
            .padding(.horizontal, 12).padding(.top, 54).ignoresSafeArea()
            .keeps(a, "activity", ActivityModel.self)
            .task(id: "\(app.uid ?? "")\(phase == .active)") { if phase == .active { await seen.pull() } }
            .onChange(of: "\(m.at?.timeIntervalSince1970 ?? 0)|\(seen.at?.timeIntervalSince1970 ?? 0)", initial: true) { let k = m.m?.days.flatMap(\.g).filter { seen.new($0.t) }.reduce(0) { $0 + $1.n } ?? 0; if News.shared.unread != k { News.shared.unread = k } }
            .task(id: "\(app.moment.rawValue)|\(on)|\(notes.map(\.about).joined())|\(seen.off.count)|\(Asks.shared.on)|\(phase == .active)") {
                guard app.moment == .open, phase == .active, !on, !Asks.shared.on, next(notes) != nil else { return }
                try? await Task.sleep(for: .seconds(max(Self.FIRST, Self.APART - Date().timeIntervalSince(left)))); guard !Task.isCancelled, !Asks.shared.on, let x = next(notes) else { return }
                Self.keep(x.about); n = x; try? await Task.sleep(for: .milliseconds(30)); withAnimation(Move.less ? .easeOut(duration: 0.2) : .timingCurve(0.2, 0.8, 0.2, 1, duration: 0.5)) { on = true }
                AccessibilityNotification.Announcement("\(x.t). \(x.b)").post()
            }
            .task(id: "\(on)|\(pull == nil)") { guard on, pull == nil else { return }; try? await Task.sleep(for: .seconds(Debug.stay ?? Self.STAY)); if !Task.isCancelled { shut() } }
    }
    private func next(_ L: [ActivityModel.Note]) -> ActivityModel.Note? { let was = Self.shown(), h = Days.mins(Days.now()) / 60; return was.count < 3 && h >= 7 && h < 21 ? L.first { seen.on($0.k) && !was.contains($0.about) } : nil }
    private func shut() { left = Date(); withAnimation(Move.less ? .easeOut(duration: 0.2) : .timingCurve(0.2, 0.8, 0.2, 1, duration: 0.5)) { on = false } }
    /** What was shown today on this phone. */
    private static func shown() -> [String] { guard let k = UserDefaults.standard.dictionary(forKey: "notes"), k["d"] as? String == Days.D(Days.now()).iso else { return [] }; return k["ids"] as? [String] ?? [] }
    private static func keep(_ id: String) { UserDefaults.standard.set(["d": Days.D(Days.now()).iso, "ids": shown() + [id]], forKey: "notes") }
    private func go(_ n: ActivityModel.Note) {
        shut(); if Sheets.shared.top != nil { Sheets.shared.close() }
        switch n.k {
        case "ibkr": Nav.shared.open(.activity)
        case "hedge": Nav.shared.home(); app.tab = .sundial; app.inside = true; app.sundial = .forecast
        case "calls": if let t = n.tk { calls(t) }
        default: if let t = n.tk { Nav.shared.open(.company(t)) }
        }
    }
    /** The position the notice is about. If the account on screen does not hold it, all his accounts do; if it was sold since, its company page. */
    private func calls(_ t: String) {
        let app = AppState.shared, holds = { (a: Acct) in Pages.shared.slot(a, "sundial", SundialModel.self).m?.names.contains { $0.t == t } }
        Nav.shared.home(); app.tab = .sundial; app.inside = true; app.sundial = .today
        Task {
            try? await Task.sleep(for: .milliseconds(450)); if holds(app.acct) == false, app.acct != app.every { app.acct = app.every; try? await Task.sleep(for: .milliseconds(250)) }
            let a = app.acct; if holds(a) == false { Nav.shared.open(.company(t)) } else { Sheets.shared.show(.part(0.75)) { PopUp(t: t, a: a) } }
        }
    }
    private func card(_ n: ActivityModel.Note) -> some View {
        let shape = RoundedRectangle(cornerRadius: 22)
        return HStack(spacing: 12) {
            SunTile(size: 40)
            VStack(alignment: .leading, spacing: 1) { Text(n.t).f(16, .s, 22); if !n.b.isEmpty { Text(n.b).f(16, .r, 22, C.icon) } }.fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, alignment: .leading)
        }.padding(.horizontal, 16).padding(.vertical, 14).background { shape.fill(.ultraThinMaterial).overlay(shape.fill(Color(0x38393E, 0.86))) }.contentShape(shape)
        .opacity(pull == nil ? 1 : 0.85).shadow(color: .black.opacity(0.5), radius: 24, y: 18)
        // one touch is either a tap or a swipe, never both
        .gesture(DragGesture(minimumDistance: 0).updating($pull) { v, p, _ in p = v.translation.height }.onEnded { v in
            if abs(v.translation.width) < 10, abs(v.translation.height) < 10 { go(n) } else if v.translation.height < -24 || v.predictedEndTranslation.height < -80 { shut() }
        })
        .accessibilityElement(children: .combine).accessibilityAddTraits(.isButton).accessibilityAction { go(n) }
        .accessibilityAction(named: "Close") { shut() }
    }
}
/** Sunny's app icon, small. */
struct SunTile: View {
    let size: CGFloat
    var body: some View { SunMark(w: size * 0.55).frame(width: size, height: size).background(C.page, in: RoundedRectangle(cornerRadius: size / 4)).accessibilityHidden(true) }
}
struct SunMark: View {
    let w: CGFloat; var stroke: CGFloat = 5
    private static let half = SVG.path("M28 62A22 22 0 0 1 72 62Z"), rays = SVG.path("M50 33V25M35.5 36.89L31.5 29.96M64.5 36.89L68.5 29.96M24.89 47.5L17.96 43.5M75.11 47.5L82.04 43.5")
    var body: some View { Canvas { g, z in let k = z.width / 72; g.scaleBy(x: k, y: k); g.translateBy(x: -14, y: -22); g.fill(Self.half, with: .color(C.ink)); g.stroke(Self.rays, with: .color(C.ink), style: StrokeStyle(lineWidth: stroke, lineCap: .round)) }.frame(width: w, height: w * 42 / 72).accessibilityHidden(true) }
}
