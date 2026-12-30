// The menus at the top of the screen, as the guide lists them. Every one with its keys.
import SwiftUI

struct Menus: Commands {
    /** Everything the menus depend on is handed in by the app itself: a menu that watches by itself is not always told. */
    let on: Bool, signed: Bool, locks: Bool, accts: [Acct], acct: Acct, hide: Bool, can: Bool
    private var app: AppState { .shared }
    private var off: Bool { !on }
    var body: some Commands {
        CommandGroup(replacing: .newItem) {}
        CommandGroup(replacing: .undoRedo) {}
        CommandGroup(after: .appSettings) { Button("Lock Sunny") { Lock.shared.close() }.keyboardShortcut("l").disabled(off || !locks); Button("Sign Out") { Session.shared.leave() }.disabled(!signed) }
        CommandGroup(replacing: .pasteboard) {
            Button("Cut") { NSApp.sendAction(#selector(NSText.cut(_:)), to: nil, from: nil) }.keyboardShortcut("x")
            Button("Copy the Numbers") { Copy.now() }.keyboardShortcut("c").disabled(off && !Copy.typing)
            Button("Paste") { NSApp.sendAction(#selector(NSText.paste(_:)), to: nil, from: nil) }.keyboardShortcut("v")
            Button("Select All") { NSApp.sendAction(#selector(NSText.selectAll(_:)), to: nil, from: nil) }.keyboardShortcut("a")
            Divider()
            Button("Find a Company") { app.search() }.keyboardShortcut("k").disabled(off)
        }
        CommandGroup(replacing: .toolbar) {
            ForEach(Array(accts.enumerated()), id: \.element) { i, a in Toggle(a.name, isOn: Binding { acct == a } set: { _ in app.acct = a }).keyboardShortcut(KeyEquivalent(Character("\(i + 1)")), modifiers: .option).disabled(off) }
            Divider()
            Toggle("Hide Amounts", isOn: Binding { hide } set: { app.hide = $0 }).keyboardShortcut("h", modifiers: [.command, .shift]).disabled(off)
            Button("Next Story on Home") { app.go(.home); HomeModel.shared.step(1) }.disabled(off)
            Divider()
        }
        CommandMenu("Go") {
            ForEach(Tab.allCases, id: \.self) { t in Button(t.name) { app.go(t) }.keyboardShortcut(KeyEquivalent(Character("\(t.rawValue + 1)"))).disabled(off) }
            Divider(); ForEach([SundialTab.forecast, .planner, .coverage, .views], id: \.self) { v in Button(v == .views ? "My Views" : v.name) { app.go(.sundial, v) }.disabled(off) }
            Divider(); Button("Back") { app.back() }.keyboardShortcut("[").disabled(!can || off)
        }
        CommandGroup(replacing: .help) {
            Button("What Changed") { app.sheet = .news }.disabled(off)
            Button("Keyboard Shortcuts") { app.sheet = .keys }.keyboardShortcut("/")
        }
    }
}
/** What the copy command takes: the page's own numbers, as plain lines with a tab between, so they paste into a table. */
enum Copy {
    /** Is he in a text field? Then Cmd C copies its words, as everywhere on the Mac. */
    static var typing: Bool { NSApp.keyWindow?.firstResponder is NSText }
    static func now() { if typing { NSApp.sendAction(#selector(NSText.copy(_:)), to: nil, from: nil) } else { page() } }
    static func put(_ L: [[String]]) { text(L.map { $0.joined(separator: "\t") }.joined(separator: "\n")) }
    /** The one place that writes to the clipboard. A test never touches it. */
    static func text(_ t: String) { if Debug.url != nil { return NSLog("%@", "COPY " + t.replacingOccurrences(of: "\t", with: " | ").replacingOccurrences(of: "\n", with: " // ")) }; NSPasteboard.general.clearContents(); NSPasteboard.general.setString(t, forType: .string) }
    static func page() {
        let a = AppState.shared
        if a.at.co == nil, a.at.calls { put(SoldModel.lines()) }
        else if a.at.co == nil, a.at.tab == .now { put(NowStore.lines()) }
        else if a.at.co == nil, a.at.tab == .home { put(HomeModel.shared.lines()) }
        else if a.at.co == nil, a.at.tab == .sundial, a.at.view == .today { if let t = a.pick, t != HedgeAt.key { company(t) } else { put(Book.lines()) } }
        else { let p: WebPage = a.at.co != nil ? .company : a.at.tab == .performance ? .performance : a.at.tab == .research ? .research : .sundial; Webs.shared.copy(p) }
    }
    static func company(_ t: String) { put(Book.lines(t)) }
}
/** The shortcuts of the menus, heard before the menus are asked: the system fills a menu only when it is opened, so before that its keys could do nothing. */
enum Shortcuts {
    private static var ear: Any?
    static func start() { ear = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { e in take(e) ? nil : e } }
    static func take(_ e: NSEvent) -> Bool {
        let f = e.modifierFlags.intersection([.command, .option, .shift, .control]), a = AppState.shared, k = e.charactersIgnoringModifiers?.lowercased() ?? ""
        // the left and right keys, when nothing else has the keyboard: Right now goes one day, Calls sold turns to So far or Ahead
        let calls = a.at.co == nil && a.at.calls
        if f.isEmpty, e.keyCode == 123 || e.keyCode == 124, calls || (a.at.top && a.at.tab == .now), !a.find, !a.activity, a.sheet == nil, !Copy.typing, Session.shared.step == .on, !Lock.shared.shut, let w = NSApp.keyWindow ?? (Debug.url != nil ? e.window : nil), w.identifier?.rawValue.hasPrefix("main") ?? false, w.attachedSheet == nil { if calls { SoldView.shared.turn(e.keyCode == 123 ? 0 : 1) } else { DaysRun.shared.key(e.keyCode == 123 ? -1 : 1) }; return true }
        guard f.contains(.command) || f == .option, let w = NSApp.keyWindow ?? NSApp.mainWindow ?? (Debug.url != nil ? e.window : nil), w.identifier?.rawValue.hasPrefix("main") ?? false, w.attachedSheet == nil, Session.shared.step == .on, !Lock.shared.shut else { return false }
        if f == .command {
            switch k {
            case "k": a.search()
            case "1", "2", "3", "4", "5": a.go(Tab.allCases[Int(k)! - 1])
            case "[": guard !a.past.isEmpty else { return false }; a.back()
            case "l": guard Prefs.shared.lock else { return false }; Lock.shared.close()
            case "/": a.sheet = .keys
            case "c": guard !Copy.typing, !a.find else { return false }; Copy.page()
            default: return false
            }
            return true
        }
        if f == [.command, .shift], k == "h" { a.hide.toggle(); return true }
        if f == .option, let i = [18, 19, 20].firstIndex(of: e.keyCode), a.accts.indices.contains(i) { a.acct = a.accts[i]; return true }   // by the key itself: with Option the letters are others
        return false
    }
}
