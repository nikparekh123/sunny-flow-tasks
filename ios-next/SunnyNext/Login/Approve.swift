// He signs in on the web, and the phone lets him in: the web shows a two digit number, three stand here, and he taps the one the
// web shows (Nik, 28 Dec). The phone does not know which is right, the server says so after the tap. It comes up by itself when
// Sunny is open or opens while the web is waiting. A request lasts two minutes and works once.
import SwiftUI
import Security

@Observable final class Asks {
    static let shared = Asks()
    struct Ask: Equatable { let id: String, pick: [Int], from: String }
    enum Step { case q, yes, wrong, no }
    private(set) var ask: Ask?
    private(set) var step = Step.q
    private(set) var on = false
    private(set) var busy = false
    private(set) var bad = false
    @ObservationIgnored private var done: Set<String> = []

    /** Looks while Sunny is in front: every 4 seconds for the first minutes, then every 10. */
    func watch() async { let t = Date(); while !Task.isCancelled { await look(); try? await Task.sleep(for: .seconds(Date().timeIntervalSince(t) < 180 ? 4 : 10), tolerance: .seconds(1)) } }
    private func look() async {
        if let n = Debug.ask { if ask == nil, !done.contains("x") { show(Ask(id: "x", pick: [82, Int(n) ?? 47, 15], from: "Chrome on a Mac")) }; return }
        guard Debug.fx == nil, !busy, !on || step == .q, let j = await API.shared.call("sunny-login", ["do": "waiting"]), !Task.isCancelled, !busy, !on || step == .q else { return }
        let a = j["ask"]; let pick = a["pick"].a.compactMap(\.n).map { Int($0) }; guard let id = a["id"].str, pick.count == 3 else { if on { shut() }; return }   // it ended, or a newer one was answered
        if done.contains(id) { return }; let x = Ask(id: id, pick: pick, from: a["from"].s); if !on { show(x) } else if x != ask { withAnimation(Move.fade) { ask = x; bad = false } }
    }
    private func show(_ a: Ask) { ask = a; step = .q; bad = false; UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil); withAnimation(Move.go(Self.up)) { on = true }; AccessibilityNotification.ScreenChanged().post() }
    func shut() { withAnimation(Move.go(Self.up)) { on = false } completion: { if !self.on { self.ask = nil; self.step = .q } } }
    /** The number he tapped, or nothing for "No, this isn’t me". */
    func say(_ no: Int?) {
        guard let a = ask, step == .q, !busy else { return }; busy = true; bad = false
        Task {
            let n: any Sendable = no.map { $0 as any Sendable } ?? NSNull()
            let r: String?
            if let d = Debug.ask { r = no == nil ? "no" : String(no!) == d ? "yes" : "wrong" }
            else { r = await API.shared.call("sunny-login", ["do": "answer", "id": a.id, "no": n, "key": PhoneKey.mine(), "label": UIDevice.current.model])?["st"].str }
            busy = false; guard let r else { withAnimation(Move.fade) { bad = true }; return }
            done.insert(a.id); guard let s: Step = ["yes": .yes, "wrong": .wrong, "no": .no][r] else { shut(); return }   // too late: the two minutes went by
            withAnimation(Move.fade) { step = s }; AccessibilityNotification.Announcement(s == .yes ? "Approved. The web is opening your account." : s == .wrong ? "That’s not the number. Nobody got in." : "Blocked. Nobody got in.").post()
            if s == .yes { try? await Task.sleep(for: .seconds(1.6)); if step == .yes { shut() } }
        }
    }
    func drop() { on = false; ask = nil; step = .q; busy = false }
    static let up = Animation.timingCurve(0.2, 0.8, 0.2, 1, duration: 0.42)
}

struct ApproveHost: View {
    @State private var a = Asks.shared
    @State private var lock = Lock.shared
    @Environment(\.scenePhase) private var phase
    var body: some View {
        ZStack(alignment: .bottom) {
            if a.on, let x = a.ask {
                Color.black.opacity(0.62).ignoresSafeArea().contentShape(Rectangle()).onTapGesture {}.transition(.opacity).accessibilityHidden(true)
                panel(x).transition(.move(edge: .bottom))
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom).ignoresSafeArea()
        .task(id: phase == .active && !lock.shut) { if phase == .active, !lock.shut { await a.watch() } }
    }
    private func panel(_ x: Asks.Ask) -> some View {
        VStack(spacing: 0) {
            Capsule().fill(.white.opacity(0.18)).frame(width: 36, height: 5).padding(.bottom, 28).accessibilityHidden(true)
            switch a.step {
            case .q:
                head("Logging in on the web?", "Tap the number the web shows.")
                HStack(spacing: 10) { ForEach(x.pick, id: \.self) { n in Button { a.say(n) } label: { Text(String(n)).f(44, .s, 52, tr: -0.02).frame(maxWidth: .infinity).frame(height: 120).background(C.raised, in: RoundedRectangle(cornerRadius: 18)) }.buttonStyle(Press()) } }.padding(.top, 24)
                Text(a.bad ? "We can’t reach Sunny. Try again." : "\(x.from) · just now").f(15, .r, 20, a.bad ? C.loss : C.mute).multilineTextAlignment(.center).padding(.top, 16)
                Button { a.say(nil) } label: { Text("No, this isn’t me").f(17, .s, 22, C.loss).frame(maxWidth: .infinity).frame(minHeight: 54) }.buttonStyle(Press()).padding(.top, 20)
            case .yes: head("Approved", "The web is opening your account.").padding(.top, 24).padding(.bottom, 36)
            case .wrong, .no:
                (a.step == .no ? head("Blocked", "Nobody got in. We let Sunny know someone tried.") : head("That’s not the number", "Nobody got in. If it was you, start again on the web.")).padding(.top, 24)
                Button { a.shut() } label: { Text("Done").f(17, .s, 22).frame(maxWidth: .infinity).frame(minHeight: 54).background(C.raised, in: RoundedRectangle(cornerRadius: 14)) }.buttonStyle(Press(to: 0.85)).padding(.top, 24).padding(.bottom, 12)
            }
        }
        .opacity(a.busy ? 0.6 : 1).allowsHitTesting(!a.busy).padding(.top, 12).padding(.horizontal, 24).padding(.bottom, 40).frame(maxWidth: .infinity)
        .background(C.card, in: UnevenRoundedRectangle(topLeadingRadius: 28, topTrailingRadius: 28, style: .continuous)).accessibilityElement(children: .contain).accessibilityAddTraits(.isModal)
    }
    private func head(_ t: String, _ s: String) -> some View { VStack(spacing: 8) { Text(t).f(22, .s, 28, tr: -0.02).accessibilityAddTraits(.isHeader); Even { Text(s).f(15, .r, 21, C.ink2).multilineTextAlignment(.center) } }.frame(maxWidth: .infinity) }
}

/** This phone's own secret, made here and kept in the Keychain. The server keeps only a hash of it. */
nonisolated enum PhoneKey {
    private static let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "com.sunnyfi.next.phone", kSecAttrAccount as String: "me"]
    static func mine() -> String {
        var a = q; a[kSecReturnData as String] = true; var o: AnyObject?
        if SecItemCopyMatching(a as CFDictionary, &o) == errSecSuccess, let d = o as? Data, let s = String(data: d, encoding: .utf8) { return s }
        var b = [UInt8](repeating: 0, count: 32); _ = SecRandomCopyBytes(kSecRandomDefault, 32, &b); let s = b.map { String(format: "%02x", $0) }.joined()
        a = q; a[kSecValueData as String] = Data(s.utf8); a[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly; SecItemAdd(a as CFDictionary, nil); return s
    }
}
