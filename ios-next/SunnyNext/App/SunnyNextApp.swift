// The new Sunny on the phone: its own app, its own code, nothing shared with the app of 2026.
import SwiftUI

@main
struct SunnyNextApp: App {
    @UIApplicationDelegateAdaptor(Push.self) private var push
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            Root().preferredColorScheme(.dark).tint(C.ink)
                .onChange(of: phase) { _, p in Lock.shared.phase(p); if p == .active { AppState.shared.tick(); Sky.shared.tick(); Pages.shared.again(); Task { await Push.shared.look(); await Widgets.give(); await LivePhone.shared.tell() } } else if p == .background { Widgets.again() } }
        }
    }
}
/** The sign-in, or the app. */
struct Root: View {
    @State private var me = Session.shared
    @State private var lock = Lock.shared
    var body: some View {
        let home = Pages.shared.slot(AppState.shared.every, "home", HomeModel.self)
        ZStack {
            C.page.ignoresSafeArea()
            switch me.step {
            case .looking: Color.clear
            case .out: LoginPage()
            case .on: Shell()
            }
            if me.step == .on { ApproveHost() }
            if lock.shut, me.step == .on { LockPage().transition(.opacity) }
            Loading(size: 112, ready: me.step == .out || me.step == .on && (lock.shut || home.m != nil || home.missing))
        }
        .task { await me.look() }
        .onChange(of: me.step) { _, s in if s == .on { Task { await Push.shared.look(); await Widgets.give(); await LivePhone.shared.tell() } } }
        .onOpenURL { Push.shared.open($0) }
        #if DEBUG
        .task { if let f = Debug.live { try? await Task.sleep(for: .seconds(1)); LivePhone.shared.test(f) } }
        #endif
        .task { while !Task.isCancelled { try? await Task.sleep(for: .seconds(5), tolerance: .seconds(1)); AppState.shared.tick(); Sky.shared.tick() } }
    }
}
