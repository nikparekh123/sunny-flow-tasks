// Face ID opens the app: at every start, and when he comes back after five minutes or more. The passcode of the phone is the
// way in when the face is not recognised, so he can never be locked out. The numbers wait behind it, already loading.
import SwiftUI
import LocalAuthentication

@Observable final class Lock {
    static let shared = Lock()
    private(set) var shut: Bool
    @ObservationIgnored private var on: Bool { didSet { UserDefaults.standard.set(on, forKey: "face") } }
    @ObservationIgnored private var away: Date?
    @ObservationIgnored private var asking = false
    private static let LONG: TimeInterval = 300
    init() { on = UserDefaults.standard.bool(forKey: "face"); shut = Debug.fx == nil && UserDefaults.standard.bool(forKey: "face") }

    /** What this phone has: "Face ID", "Touch ID", or nothing. */
    static func kind() -> String? { let c = LAContext(); guard c.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil) else { return nil }; return c.biometryType == .touchID ? "Touch ID" : "Face ID" }
    enum Said { case yes, no, never }
    /** Turns it on after he agreed and was recognised. `never` = he does not allow it, or the phone has none: then he goes in without. */
    func turnOn() async -> Said {
        let c = LAContext(); c.localizedFallbackTitle = ""
        do { if try await c.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: "Open Sunny") { on = true; return .yes }; return .no }
        catch let e as LAError { return [.biometryNotAvailable, .biometryNotEnrolled, .biometryLockout, .passcodeNotSet].contains(e.code) ? .never : .no } catch { return .no }
    }
    func ask() async {
        guard shut, !asking else { return }; asking = true; defer { asking = false }
        let c = LAContext(); var e: NSError?
        guard c.canEvaluatePolicy(.deviceOwnerAuthentication, error: &e) else { if e?.code == LAError.passcodeNotSet.rawValue { open() }; return }   // only a phone without a passcode has nothing to ask, on any other error it stays shut
        if (try? await c.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Open Sunny")) == true { open() }
    }
    private func open() { withAnimation(Move.go(Move.fade)) { shut = false } }
    func phase(_ p: ScenePhase) {
        if p == .background { away = Date() }
        else if let a = away { if on, !shut, Date().timeIntervalSince(a) >= Self.LONG { shut = true }; away = nil }   // already on the way back, before anything shows
    }
    /** Signed out: the next sign-in asks again. */
    func drop() { on = false; shut = false }
}
/** What stands over the app until he is recognised. */
struct LockPage: View {
    @Environment(\.scenePhase) private var phase
    private let kind = Lock.kind() ?? "Face ID"
    var body: some View {
        LoginFrame { VStack(alignment: .leading, spacing: 0) { if kind == "Face ID" { FaceMark().padding(.bottom, 28) }; LoginHead(t: "Open with \(kind)"); Spacer(minLength: 24); BigButton(t: "Open Sunny") { Task { await Lock.shared.ask() } } } }
            .task(id: phase == .active) { if phase == .active { await Lock.shared.ask() } }.accessibilityAddTraits(.isModal)
    }
}
