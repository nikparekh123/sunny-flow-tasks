// Every company by name: for Find, for Spotlight, for Shortcuts. And the Work focus, which hides the amounts.
import SwiftUI
import CoreSpotlight
import AppIntents

enum Found {
    /** Ticker and name of everything on the Research page, with the price of this moment. */
    static func all() -> [(t: String, n: String, px: Double)] {
        let a = AppState.shared.every, r = Pages.shared.slot(a, "research", Raw.self).m?.j, s = Live.shared.now?.px; var L: [(t: String, n: String, px: Double)] = [], has = Set<String>()
        for x in Book.model(a)?.names ?? [] where has.insert(x.t).inserted { L.append((x.t, x.nm, s?[x.t]?.px ?? x.px)) }
        for x in (r?["tiles"].a ?? []) + (r?["more"].a ?? []) where has.insert(x["t"].s).inserted { L.append((x["t"].s, x["n"].s, s?[x["t"].s]?.px ?? x["price"].d)) }
        return L
    }
    private static var made: [String: String] = [:], from = -1
    static func names() -> [String: String] { let L = all(); if L.count != from { from = L.count; made = Dictionary(L.map { ($0.t, $0.n) }, uniquingKeysWith: { a, _ in a }); index(L) }; return made }
    static func held(_ t: String) -> Bool { Book.model(AppState.shared.every)?.names.contains { $0.t == t } ?? false }

    // ---- Spotlight: he types a company and opens it in Sunny. Only the name goes in, never a number of his ----
    private static func index(_ L: [(t: String, n: String, px: Double)]) {
        guard Debug.url == nil, !L.isEmpty, CSSearchableIndex.isIndexingAvailable() else { return }
        let I = L.map { x in let s = CSSearchableItemAttributeSet(contentType: .item); s.title = x.n; s.contentDescription = "Open in Sunny"; s.keywords = [x.t]; let i = CSSearchableItem(uniqueIdentifier: "company/\(x.t)", domainIdentifier: "company", attributeSet: s); i.expirationDate = .distantFuture; return i }
        CSSearchableIndex.default().indexSearchableItems(I)
    }
    static func opened(_ u: NSUserActivity) -> Bool {
        guard u.activityType == CSSearchableItemActionType, let i = u.userInfo?[CSSearchableItemActivityIdentifier] as? String, let x = URL(string: "sunny://\(i)") else { return false }; Door.open(x); return true
    }
    static func drop() { made = [:]; from = -1; if Debug.url == nil { CSSearchableIndex.default().deleteAllSearchableItems() }; Notices.shared.drop() }
}
/** One place for Work focus: what the filter says. Without it nothing is hidden. */
enum Focus {
    static func look() { Task { let f = try? await WorkFilter.current; set(f?.hide ?? false) } }
    static func set(_ on: Bool) { AppState.shared.quiet = on && Prefs.shared.work }
}
struct WorkFilter: SetFocusFilterIntent {
    static let title: LocalizedStringResource = "Hide amounts in Sunny"
    static let description: IntentDescription? = "While this Focus is on, Sunny shows no amounts, and only the logo stands by the clock."
    @Parameter(title: "Hide amounts", default: false) var hide: Bool
    var displayRepresentation: DisplayRepresentation { hide ? "Amounts are hidden" : "Amounts are shown" }
    func perform() async throws -> some IntentResult { let h = hide; await MainActor.run { Focus.set(h) }; return .result() }
}
struct CompanyEntity: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Company"
    static let defaultQuery = CompanyQuery()
    let id: String
    let name: String
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)", subtitle: "\(id)") }
}
struct CompanyQuery: EntityStringQuery {
    @MainActor private func L() -> [CompanyEntity] { Found.all().map { CompanyEntity(id: $0.t, name: $0.n) } }
    func entities(for ids: [String]) async throws -> [CompanyEntity] { await L().filter { ids.contains($0.id) } }
    func entities(matching s: String) async throws -> [CompanyEntity] { await L().filter { $0.name.localizedCaseInsensitiveContains(s) || $0.id.caseInsensitiveCompare(s) == .orderedSame } }
    func suggestedEntities() async throws -> [CompanyEntity] { await L() }
}
struct OpenCompany: AppIntent {
    static let title: LocalizedStringResource = "Open a company"
    static let description: IntentDescription? = "Opens a company\u{2019}s page in Sunny."
    static let supportedModes: IntentModes = .foreground
    @Parameter(title: "Company") var company: CompanyEntity
    func perform() async throws -> some IntentResult { let t = company.id; await MainActor.run { Door.front(); AppState.shared.company(t) }; return .result() }
}
struct SunnyShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] { AppShortcut(intent: OpenCompany(), phrases: ["Open \(\.$company) in \(.applicationName)"], shortTitle: "Open a company", systemImageName: "circle.fill") }
}
