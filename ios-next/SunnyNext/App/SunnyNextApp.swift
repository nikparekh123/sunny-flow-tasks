// The new Sunny on the phone: its own app, its own code, nothing shared with the app of 2026.
import SwiftUI

@main
struct SunnyNextApp: App {
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            Root().preferredColorScheme(.dark).tint(C.ink)
                .onChange(of: phase) { _, p in Lock.shared.phase(p); if p == .active { AppState.shared.tick(); Pages.shared.again() } }
        }
    }
}
/** The sign-in, or the app. */
struct Root: View {
    @State private var me = Session.shared
    @State private var lock = Lock.shared
    var body: some View {
        ZStack {
            C.page.ignoresSafeArea()
            switch me.step {
            case .looking: Color.clear
            case .out: LoginPage()
            case .on: Shell()
            }
            if me.step == .on { ApproveHost() }
            if lock.shut, me.step == .on { LockPage().transition(.opacity) }
        }
        .task { await me.look() }
        .task { while !Task.isCancelled { try? await Task.sleep(for: .seconds(5), tolerance: .seconds(1)); AppState.shared.tick() } }
    }
}
