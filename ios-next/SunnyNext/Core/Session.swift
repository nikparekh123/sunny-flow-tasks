// Who is signed in, and which books this sign-in may see. The database decides that, the app only asks.
import SwiftUI

@Observable final class Session {
    static let shared = Session()
    enum Step { case looking, out, on }
    private(set) var step = Step.looking
    func look() async {
        if Debug.fx != nil { AppState.shared.setBooks(Debug.books, uid: Debug.url == nil ? nil : "test"); step = Debug.login == nil ? .on : .out; return }
        guard let s = await API.shared.current() else { step = .out; return }
        if let b = UserDefaults.standard.stringArray(forKey: "books"), !b.isEmpty { AppState.shared.setBooks(b, uid: s.uid); step = .on }   // at once, from last time
        await books(s.uid)
    }
    /** Which books: asked again at every start, so a change there counts here too. */
    func books(_ uid: String) async {
        do {
            let j = J(data: try await API.shared.get("book_members?select=book_id&user_id=eq.\(uid)")) ?? J(nil), b = Array(Set(j.a.map { $0["book_id"].s })).filter { !$0.isEmpty }.sorted()
            if b != UserDefaults.standard.stringArray(forKey: "books") ?? [] { Session.clean(); UserDefaults.standard.set(b, forKey: "books") }
            AppState.shared.setBooks(b, uid: uid); step = b.isEmpty ? .out : .on
        } catch let e as API.Oops where e.status == 401 { step = .out } catch { if step == .looking { step = .out } }
    }
    func leave() { Task { await Push.shared.forget(); await LivePhone.shared.forget(); await Widgets.drop(); await API.shared.signOut(); Session.clean(); UserDefaults.standard.removeObject(forKey: "books"); Nav.shared.pile = []; AppState.shared.tab = .home; withAnimation(Move.go(Move.page)) { step = .out } } }
    /** Nothing of one sign-in stays for the next. */
    private static func clean() { Pages.shared.drop(); DaysRun.shared.drop(); MineStore.shared.drop(); PlanStore.shared.clear(); Lock.shared.drop(); Sheets.shared.close(); Picks.shared.reset(); Asks.shared.drop(); Push.shared.clear() }
}
