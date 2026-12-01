//
//  SunnyApp.swift
//  Sunny
//
//  The new Sunny app (handoff 18/19): one Home page for one options book.
//  Sign-in, Face ID, the app lock and push alerts work as they did in the
//  Sunnyfi app (Nik, 12 Oct 2026: "face id, lock, push alerts stay as is");
//  Settings is gone. While it is being built it installs beside the old app
//  as com.sunnyfi.app.next and takes over com.sunnyfi.app when it ships.
//

import SwiftUI

@main
struct SunnyApp: App {
    @State private var auth = AuthStore()
    @State private var lock = AppLock()
    @State private var store = HomeStore()
    @State private var theme = ThemeClock()
    @Environment(\.scenePhase) private var scenePhase
    @UIApplicationDelegateAdaptor(PushAppDelegate.self) private var appDelegate

    var body: some Scene {
        WindowGroup {
            RootView(auth: auth, lock: lock, store: store)
                // Light while the market is open, dark once it closes (Nik, 1 Dec 2026), whatever the phone is set to.
                .preferredColorScheme(theme.scheme)
                .task { auth.start() }
                .task { await theme.run { store.home?.calendar ?? [] } }
                .task { await AXDump.runIfAsked() }   // DEBUG simulator audits only
                .onChange(of: scenePhase) { _, p in
                    lock.onScenePhaseChange(p)
                    if p == .active { theme.refresh(calendar: store.home?.calendar ?? []) }
                }
        }
    }
}

/// Sign-in → first-run choices → the lock → Home.
struct RootView: View {
    let auth: AuthStore
    let lock: AppLock
    let store: HomeStore

    /// Screens are checked on the simulator without signing in: DEBUG only,
    /// simulator only, and only with the argument. Cannot reach a device build.
    private var devBypass: Bool {
        #if DEBUG && targetEnvironment(simulator)
        return ProcessInfo.processInfo.arguments.contains("-skipAuth")
        #else
        return false
        #endif
    }

    var body: some View {
        #if DEBUG && targetEnvironment(simulator)
        if let parts = YourBookCheck.file {
            YourBookCheck(path: parts)
        } else if let pay = PayoffCheck.file {
            PayoffCheck(path: pay)
        } else { main }
        #else
        main
        #endif
    }

    @ViewBuilder private var main: some View {
        if devBypass {
            HomeView(store: store)
        } else {
            switch auth.state {
            case .loading:
                SunriseLoading()
            case .signedOut:
                SignInScreen(auth: auth)
            case .signedIn:
                if !lock.onboardingDone {
                    FirstRunScreen(lock: lock) { lock.onboardingDone = true }
                } else {
                    // The lock covers Home instead of replacing it, so unlocking lands exactly where the app
                    // was left: the tab, the card and its face, the scroll (Nik, 23 Oct 2026). Swapping the
                    // views threw Home away and rebuilt it on the Home tab every time.
                    let locked = lock.biometricEnabled && lock.isLocked
                    ZStack {
                        HomeView(store: store)
                            .accessibilityHidden(locked)
                        if locked {
                            LockScreen(lock: lock)
                                .transition(.opacity)
                        }
                    }
                    .animation(.easeOut(duration: 0.2), value: locked)
                }
            }
        }
    }
}
