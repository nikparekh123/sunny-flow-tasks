// Closed with Touch ID. It asks at every start, after ten minutes away, when the Mac slept, and at Cmd L. The Mac's own password is the
// second way in, so he can never be locked out. The numbers wait behind it, already loading, and nothing of them can be read.
import SwiftUI
import LocalAuthentication

@Observable final class Lock {
    static let shared = Lock()
    private(set) var shut: Bool = Debug.lock || (Debug.url == nil && Prefs.shared.lock)
    @ObservationIgnored private var left: Date?
    @ObservationIgnored private var asking = false

    func close() { guard Prefs.shared.lock, !shut else { return }; let a = AppState.shared; a.shut(); a.sheet = nil; NSApp.windows.first { $0.identifier?.rawValue.hasPrefix("com_apple_SwiftUI_Settings") ?? false }?.close(); withAnimation(Move.go(Move.lock)) { shut = true } }
    func away() { if left == nil { left = Date() } }
    func back() { late(); left = nil; if shut { Task { await ask() } } }
    /** While he is away it locks by itself, so nothing stands open on the screen. */
    func tick() { if left != nil { late() } }
    private func late() { if let l = left, Prefs.shared.lock, Debug.url == nil, Date().timeIntervalSince(l) > Double(Prefs.shared.after) * 60 { close() } }
    func ask() async {
        guard shut, !asking, Session.shared.step == .on else { return }; if Debug.url != nil { open(); return }
        asking = true; defer { asking = false }
        let c = LAContext(); c.touchIDAuthenticationAllowableReuseDuration = 5; var e: NSError?
        // no password and no finger on this Mac: a lock that nobody can open would only shut him out
        guard c.canEvaluatePolicy(.deviceOwnerAuthentication, error: &e) else { open(); return }
        if (try? await c.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "show your numbers")) == true { open() }
    }
    private func open() { left = nil; withAnimation(Move.go(Move.lock)) { shut = false }; Pages.shared.again(); Live.shared.again() }
    static var touch: Bool { LAContext().canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil) }
}
/** One calm page: the sun, a title, a line, a button. The lock and the first sign-in share it. */
struct Calm<B: View>: View {
    let t: String, s: String; @ViewBuilder let below: () -> B
    var body: some View {
        ZStack { C.page; VStack(spacing: 0) { SunMark(size: 96, w: 4.2); Text(t).f(.title).padding(.top, 30).accessibilityAddTraits(.isHeader); Text(s).f(.text, C.mute).multilineTextAlignment(.center).frame(maxWidth: 380).wraps().padding(.top, 6); below() }.padding(40) }.accessibilityElement(children: .contain).accessibilityAddTraits(.isModal)
    }
}
/** The one light button: ink on a light pill. It gets a little fainter under the pointer and never grows. */
struct Light: View {
    let t: String; var w: CGFloat = 160, finger = false, busy = false; let go: () -> Void
    @State private var over = false
    var body: some View {
        Button(action: go) { HStack(spacing: 9) { if finger { Image(systemName: "touchid").font(.system(size: 17, weight: .medium)) }; if busy { ProgressView().controlSize(.small).tint(Color(0x161616)).colorScheme(.light) }; Text(t).f(.text, Color(0x161616), .s) }.oneLine().foregroundStyle(Color(0x161616)).frame(width: w, height: 44).background(C.ink.opacity(over ? 0.9 : 1), in: Capsule()).contentShape(Capsule()) }
            .buttonStyle(Press(to: 0.8)).onHover { over = $0 }.animation(.easeOut(duration: 0.12), value: over)
    }
}
struct LockView: View {
    private let finger = Lock.touch || Debug.lock
    var body: some View {
        Calm(t: "Sunny is locked", s: "Your numbers stay on this Mac.") {
            Light(t: finger ? "Touch ID" : "Unlock", finger: finger) { Task { await Lock.shared.ask() } }.keyboardShortcut(.defaultAction).padding(.top, 28)
            Text("Turn the lock off in Settings").f(.note, C.mute).padding(.top, 16)
        }.task { if NSApp.isActive { await Lock.shared.ask() } }
    }
}
