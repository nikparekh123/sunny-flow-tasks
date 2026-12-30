// What he can set, as one normal macOS form. Everything is on at first except opening at login.
import SwiftUI
import ServiceManagement

@Observable final class Prefs {
    static let shared = Prefs()
    private static let d = UserDefaults.standard
    private static func on(_ k: String) -> Bool { d.object(forKey: k) as? Bool ?? true }
    var lock = Prefs.on("p.lock") { didSet { Self.d.set(lock, forKey: "p.lock") } }
    /** Minutes away before it locks. */
    var after = d.object(forKey: "p.after") as? Int ?? 10 { didSet { Self.d.set(after, forKey: "p.after") } }
    var clock = Prefs.on("p.clock") { didSet { if clock != oldValue { Self.d.set(clock, forKey: "p.clock") } } }
    var badge = Prefs.on("p.badge") { didSet { Self.d.set(badge, forKey: "p.badge"); DockIcon.shared.tick() } }
    var work = Prefs.on("p.work") { didSet { Self.d.set(work, forKey: "p.work"); Focus.look() } }
    /** The Mac itself remembers this one. */
    var login: Bool = SMAppService.mainApp.status == .enabled { didSet { guard login != oldValue, Debug.url == nil else { return }; do { if login { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() } } catch { login = SMAppService.mainApp.status == .enabled } } }
}
struct SettingsForm: View {
    @Bindable private var p = Prefs.shared
    @State private var seen = Notices.shared
    var body: some View {
        Form {
            Section {
                Toggle("Lock with Touch ID", isOn: $p.lock)
                Picker("Lock after", selection: $p.after) { ForEach([1, 5, 10, 30, 60], id: \.self) { Text($0 == 60 ? "1 hour away" : $0 == 1 ? "1 minute away" : "\($0) minutes away").tag($0) } }.disabled(!p.lock)
            }
            Section {
                Toggle("Show today by the clock", isOn: $p.clock)
                Toggle(isOn: $p.badge) { Text("Red number on the Dock"); Text("Steps reached and not done yet, nothing else.") }
                Toggle(isOn: $p.work) { Text("Hide amounts in Work focus"); Text("Add Sunny under Focus Filters in macOS Settings once.") }
                Toggle("Open when the Mac starts", isOn: $p.login)
            }
            Section {
                rows(Notices.loud)
                LabeledContent("Notifications") { Button("Open macOS Settings") { NSWorkspace.shared.open(URL(string: "x-apple.systempreferences:com.apple.Notifications-Settings.extension?id=\(Bundle.main.bundleIdentifier ?? "")")!) } }
            } header: { Text("Messages") } footer: { Text("They come while Sunny is open. When you are away from this Mac they go to your phone.") }
            Section { rows(Notices.quiet) } header: { Text("Without a sound") }
            Section {
                Picker(selection: Binding { seen.live } set: { seen.pick($0) }) { Text("When something happens").tag(1); Text("All day, 9:30 AM to the close").tag(2); Text("Off").tag(0) } label: { Text("The day, live"); Text("On the lock screen of your iPhone.") }
            }
        }.formStyle(.grouped).frame(width: 480).frame(height: room).fixedSize(horizontal: false, vertical: room == nil).preferredColorScheme(.dark)
            .onAppear { p.login = SMAppService.mainApp.status == .enabled }
    }
    /** As high as it needs, or as this screen allows: then it scrolls. */
    private var room: CGFloat? { let h = (NSScreen.main?.visibleFrame.height ?? 900) - 60; return h < 1000 ? h : nil }
    private func rows(_ L: [(String, String, String)]) -> some View {
        ForEach(L, id: \.0) { k, n, s in Toggle(isOn: Binding { seen.on(k) } set: { _ in seen.flip(k) }) { Text(n); if !s.isEmpty { Text(s) } } }
    }
}
