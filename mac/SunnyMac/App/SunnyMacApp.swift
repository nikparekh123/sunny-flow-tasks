// Sunny for Mac: one window, one item in the menu bar, the settings. Only for Nik. It shows, it never places, changes or cancels an order.
import SwiftUI

@main struct SunnyMacApp: App {
    @NSApplicationDelegateAdaptor(Delegate.self) private var del
    @State private var app = AppState.shared
    @State private var lock = Lock.shared
    @State private var ses = Session.shared
    var body: some Scene {
        Window("Sunny", id: "main") { Root() }
            .windowStyle(.hiddenTitleBar).windowResizability(.contentMinSize).defaultSize(width: 1470, height: 861)
            .commands { Menus(on: ses.step == .on && !lock.shut, signed: ses.step == .on, locks: Prefs.shared.lock, accts: app.accts, acct: app.acct, hide: app.hide, can: !app.past.isEmpty) }
        Settings { SettingsForm() }
        MenuBarExtra(isInserted: Binding { Prefs.shared.clock && Debug.drive == nil } set: { Prefs.shared.clock = $0 }) { BarPanel() } label: { BarLabel() }.menuBarExtraStyle(.window)
    }
}
final class Delegate: NSObject, NSApplicationDelegate {
    #if DEBUG
    /** A test runs out of sight: no icon, no menu bar item, its window under the desktop picture, and it never takes the keyboard. */
    func applicationWillFinishLaunching(_ n: Notification) { if Debug.drive != nil { NSApp.setActivationPolicy(.prohibited) } }
    #endif
    func applicationDidFinishLaunching(_ n: Notification) {
        NSApp.appearance = NSAppearance(named: .darkAqua)   // the design is dark all day
        NSWindow.allowsAutomaticWindowTabbing = false
        Heart.shared.start(); Banners.shared.start(); DockIcon.shared.start(); if Debug.drive == nil { HotKey.shared.start() }; Shortcuts.start(); Focus.look()
        #if DEBUG
        setvbuf(stdout, nil, _IOLBF, 0); Driver.shared.start()
        #endif
    }
    /** Closing the window leaves Sunny on the Dock and in the menu bar. */
    func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { false }
    func applicationSupportsSecureRestorableState(_ a: NSApplication) -> Bool { true }
    func applicationDidBecomeActive(_ n: Notification) { Lock.shared.back(); Pages.shared.again() }
    func applicationDidResignActive(_ n: Notification) { Lock.shared.away() }
    /** sunny://company/LULU from Spotlight, a banner or a shortcut. */
    func application(_ a: NSApplication, open urls: [URL]) { urls.first.map { Door.open($0) } }
    func application(_ a: NSApplication, continue u: NSUserActivity, restorationHandler: @escaping ([any NSUserActivityRestoring]) -> Void) -> Bool { Found.opened(u) }
    func applicationDockMenu(_ a: NSApplication) -> NSMenu? {
        let m = NSMenu(); for t in Tab.allCases { let i = NSMenuItem(title: t.name, action: #selector(dock(_:)), keyEquivalent: ""); i.tag = t.rawValue; i.target = self; m.addItem(i) }; return m
    }
    @objc private func dock(_ i: NSMenuItem) { Door.front(); AppState.shared.go(Tab(rawValue: i.tag) ?? .home) }
}
/** What runs all the time: the clock, the numbers behind the menu bar, waking up. */
final class Heart {
    static let shared = Heart()
    private var going = false
    func start() {
        Task { await Session.shared.look() }
        let c = NSWorkspace.shared.notificationCenter
        c.addObserver(forName: NSWorkspace.didWakeNotification, object: nil, queue: .main) { _ in MainActor.assumeIsolated { Lock.shared.back(); Pages.shared.again(); Live.shared.again(); Webs.shared.state() } }
        c.addObserver(forName: NSWorkspace.willSleepNotification, object: nil, queue: .main) { _ in MainActor.assumeIsolated { Lock.shared.away() } }
        NotificationCenter.default.addObserver(forName: NSApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in MainActor.assumeIsolated { if Heart.shared.going { MineStore.shared.again(); Webs.shared.back() } } }
        Task { while true { AppState.shared.tick(); Sky.shared.tick(); Lock.shared.tick(); DockIcon.shared.tick(); try? await Task.sleep(for: .seconds(1), tolerance: .milliseconds(200)) } }
    }
    /** After signing in: the pages every part of the app needs, asked for as long as it runs. */
    func on() {
        guard !going else { return }; going = true; let a = AppState.shared.every.rawValue
        for p in ["now", "home", "sundial", "activity"] { Pages.shared.use(a, p) }
        DayStore.shared.start(); Live.shared.start(); Pages.shared.ahead(); Task { while going { await Widgets.give(); try? await Task.sleep(for: .seconds(6 * 3600)) } }; Task { await MineStore.shared.pull(); await Notices.shared.pull() }
    }
    func off() { guard going else { return }; going = false; let a = AppState.shared.every.rawValue; for p in ["now", "home", "sundial", "activity"] { Pages.shared.done(a, p) } }
}
/** Bringing the window forward, and going to a place from outside. */
enum Door {
    static var opener: (() -> Void)?
    static func front() {
        NSApp.activate(); opener?()
        if let w = NSApp.windows.first(where: { $0.identifier?.rawValue.hasPrefix("main") ?? false }) { if w.isMiniaturized { w.deminiaturize(nil) }; w.makeKeyAndOrderFront(nil) }
    }
    static func open(_ u: URL) {
        // a widget: sunny://open?to=/sundial/coverage or /research/LULU
        if u.host() == "open" { guard Session.shared.step == .on else { front(); return }; Banners.page(URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "to" }?.value ?? "/now"); return }
        front(); let p = [u.host() ?? ""] + u.pathComponents.filter { $0 != "/" }
        if p[0] == "company", p.count > 1 { AppState.shared.company(p[1].uppercased()) } else if let t = Tab.allCases.first(where: { $0.word == p[0] }) { AppState.shared.go(t, p.count > 1 ? SundialTab.allCases.first { $0.word == p[1] } : nil) }
    }
    /** A company in Sundial, with its position open. */
    static func position(_ t: String) { front(); AppState.shared.pick = t; AppState.shared.go(.sundial, .today) }
}
