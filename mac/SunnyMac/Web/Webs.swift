// The web's own pages, inside the window. They are packed in the app, so only numbers are ever loaded. Each part of the window has its own
// page that stays alive, so going back to it is instant. The pages never see the sign-in: they ask the app, the app asks the server.
import SwiftUI
import WebKit

nonisolated enum WebPage: String, CaseIterable, Sendable { case home, sundial, performance, research, company
    var path: String { self == .sundial ? "/sundial/forecast" : self == .company ? "/research/_" : "/" + rawValue }
}
/** A page's own view. Home's is as tall as its content and hands the wheel to the page around it. */
final class Web: WKWebView {
    var through = false
    /** What was right clicked: the page says it, the menu shows it. */
    var under: String?
    override func scrollWheel(with e: NSEvent) {
        if through, abs(e.scrollingDeltaY) >= abs(e.scrollingDeltaX) || (e.phase.isEmpty && e.momentumPhase.isEmpty) { nextResponder?.scrollWheel(with: e) } else { super.scrollWheel(with: e) }
    }
    override var acceptsFirstResponder: Bool { true }
    override func acceptsFirstMouse(for e: NSEvent?) -> Bool { Debug.url != nil || super.acceptsFirstMouse(for: e) }   // tests run behind a locked screen, where no window can be in front
    override func willOpenMenu(_ menu: NSMenu, with event: NSEvent) {
        // no "Reload" and no "Inspect": the menu of a company, or none
        menu.removeAllItems(); guard let t = under else { return }
        CoMenu.fill(menu, t)
    }
}
@Observable final class Webs: NSObject {
    static let shared = Webs()
    /** How tall Home's web part is. */
    private(set) var tall: CGFloat = 0
    private(set) var ready: Set<WebPage> = []
    @ObservationIgnored private var made: [WebPage: Web] = [:]
    @ObservationIgnored private var asks: [String: Int] = [:]
    @ObservationIgnored private var co = ""
    @ObservationIgnored private var shown: Set<WebPage> = []
    @ObservationIgnored private var part: (CGFloat, CGFloat) = (0, 0)
    @ObservationIgnored private let files = Files()

    func view(_ p: WebPage) -> Web {
        if let w = made[p] { return w }
        let c = WKWebViewConfiguration(), u = WKUserContentController(); c.userContentController = u; c.setURLSchemeHandler(files, forURLScheme: "sunny-app")
        c.preferences.isElementFullscreenEnabled = false; c.suppressesIncrementalRendering = true; c.preferences.inactiveSchedulingPolicy = .none
        u.addUserScript(WKUserScript(source: "window.sunnyMac=\(word(p))", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        u.add(Ear(self), name: "sunny"); u.addScriptMessageHandler(Ear(self), contentWorld: .page, name: "ask")
        let w = Web(frame: NSRect(x: 0, y: 0, width: 1470, height: p == .home ? 4000 : 809), configuration: c)
        #if DEBUG
        if Debug.url != nil, w.responds(to: NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")) { w.setValue(false, forKey: "windowOcclusionDetectionEnabled") }   // tests run behind a locked screen
        #endif
        w.setValue(false, forKey: "drawsBackground"); w.underPageBackgroundColor = .clear; w.navigationDelegate = self; w.uiDelegate = self; w.allowsBackForwardNavigationGestures = false; w.allowsMagnification = false; w.through = p == .home
        #if DEBUG
        w.isInspectable = true
        #endif
        made[p] = w; w.load(URLRequest(url: URL(string: "sunny-app://app\(p.path)")!)); return w
    }
    /** All pages are drawn once behind the first one, so the first press on a tab finds its page there. */
    func warm() { Task { for p in [WebPage.sundial, .home, .performance, .research, .company] where made[p] == nil { try? await Task.sleep(for: .seconds(0.25)); _ = view(p) } } }

    /** What every page has to know: whose numbers, hidden or not, the size of the window, the time. */
    private func word(_ p: WebPage) -> String {
        let a = AppState.shared, d: [String: Any] = ["page": p.rawValue, "acct": (p == .home ? a.every : a.acct).rawValue, "accts": a.accts.map(\.rawValue), "hide": a.hidden, "uid": a.uid ?? "", "online": Pages.shared.online, "less": Debug.less, "room": ["wide": Dist.wide, "small": Dist.small, "first": Dist.first, "under": Dist.under, "underlow": Dist.underLow, "part": Dist.part], "now": Debug.url == nil ? 0 : Days.now().timeIntervalSince1970 * 1000]
        return String(decoding: (try? JSONSerialization.data(withJSONObject: d)) ?? Data("{}".utf8), as: UTF8.self)
    }
    private var step: (String, Int)?
    private func tell(_ p: WebPage, _ js: String) { if ready.contains(p) { made[p]?.evaluateJavaScript("window.__sunny&&(\(js))") } }
    func state() { for p in made.keys { tell(p, "__sunny.state(\(word(p)))") } }
    /** A newer package of a page came. */
    func came(_ k: String) { for p in made.keys { tell(p, "__sunny.came('\(k)')") } }
    func go(_ p: WebPage, _ path: String) { _ = view(p); tell(p, "__sunny.go('\(path)')") }
    /** Waits until a page has drawn what it was told, never longer than half a second. */
    func drawn(_ p: WebPage) async {
        guard ready.contains(p), let w = made[p] else { return }
        await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in
            var open = true; let end = { if open { open = false; c.resume() } }
            w.callAsyncJavaScript("await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,0))));", in: nil, in: .page) { _ in end() }
            Task { try? await Task.sleep(for: .seconds(0.5)); end() }
        }
    }
    func company(_ t: String) { guard t != co else { tell(.company, "__sunny.top()"); return }; co = t; go(.company, "/research/\(t.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? t)") }
    /** Another tab of Sundial opens at its top. */
    func top(_ p: WebPage) { tell(p, "__sunny.top()") }
    /** Home's page is taller than the window: this is the part he sees. */
    func seen(_ y: CGFloat, _ h: CGFloat) { part = (y, h); tell(.home, "__sunny.seen(\(Int(y)),\(Int(h)))") }
    /** Cmd C on a page of the web: it knows its own numbers. */
    func copy(_ p: WebPage) { tell(p, "__sunny.copy()") }
    /** Coverage scrolls to a company. */
    func cover(_ t: String) { _ = view(.sundial); tell(.sundial, "__sunny.cover('\(t)')") }
    /** At which step the hedge check is: Forecast's card follows the button. */
    func check(_ id: String, _ k: Int) { step = (id, k); if let q = try? JSONEncoder().encode(id) { tell(.sundial, "__sunny.check&&__sunny.check(\(String(decoding: q, as: UTF8.self)),\(k))") } }
    /** He is back in the app: Sundial's page looks whether he changed a view somewhere else. */
    func back() { if shown.contains(.sundial) { tell(.sundial, "window.dispatchEvent(new Event('mac-back'))") } }
    /** Is it the page on screen? What waits behind stands still. */
    func view(_ p: WebPage, on: Bool) { guard shown.contains(p) != on else { return }; if on { shown.insert(p) } else { shown.remove(p) }; tell(p, "__sunny.on(\(on))") }
    func drop() { made.values.forEach { $0.stopLoading(); $0.removeFromSuperview() }; made = [:]; ready = []; tall = 0; co = ""; WKWebsiteDataStore.default().removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) {} }
    /** Is this page the one on screen? (for the test pictures) */
    func shown(_ w: Web) -> Bool { let a = AppState.shared.at, p = made.first { $0.value === w }?.key; return a.co != nil ? p == .company : a.tab == .now ? false : a.tab == .home ? p == .home && !a.calls : a.tab == .sundial ? p == .sundial && a.view != .today : a.tab == .performance ? p == .performance : p == .research }
    func eval(_ p: String, _ js: String) async -> String { guard let w = WebPage(rawValue: p).flatMap({ made[$0] }) else { return "no page" }; do { return String(describing: try await w.evaluateJavaScript(js)) } catch { return "error: \(error)" } }

    fileprivate func heard(_ j: J, _ w: WKWebView?) {
        let p = made.first { $0.value === w }?.key
        switch j["do"].s {
        case "ready": if let p { ready.insert(p); state(); if p == .home { seen(part.0, part.1) }; if p == .company, !co.isEmpty { tell(p, "__sunny.go('/research/\(co)')") }; if p == .sundial { tell(p, "__sunny.go('/sundial/\(AppState.shared.at.view == .today ? "forecast" : AppState.shared.at.view.word)')") }; tell(p, "__sunny.on(\(shown.contains(p)))"); if p == .sundial, let s = step { check(s.0, s.1) } }
        case "tall": let h = CGFloat(j["h"].d); if h > 100, abs(h - tall) > 0.5 { tall = h }
        case "use": Pages.shared.use(j["a"].s, j["p"].s)
        case "done": Pages.shared.done(j["a"].s, j["p"].s)
        case "warm": Pages.shared.warm(j["a"].s, j["p"].s)
        case "company": AppState.shared.company(j["t"].s)
        case "under": (w as? Web)?.under = j["t"].str
        case "sundial": let a = AppState.shared; if let t = j["t"].str { a.pick = t }; a.go(.sundial, SundialTab.allCases.first { $0.word == j["v"].s } ?? .today)
        case "acct": if let a = Acct(rawValue: j["a"].s) { AppState.shared.acct = a }
        case "tick": Haptic.tick()
        case "mine": MineStore.shared.took(j)
        case "down": if let p { Edge.shared.scrolled(p.rawValue, j["y"].d == 1) }
        case "ride": if AppState.shared.at.view != .today { Ride.shared.to(j["y"].d) }
        case "copy": Copy.text(j["t"].s)
        case "log": #if DEBUG
            print("WEB", p?.rawValue ?? "", j["t"].s)
            #endif
        default: break
        }
    }
}
/** Long lists that hardly ever change, like the Planner's companies. The one kept on this Mac comes at once; an older one is fetched again behind it. */
enum Lists {
    static func get(_ path: String, _ head: [String: String]) async -> (Int, String) {
        let k = "list-" + path; if let j = await read(k) { if Date().timeIntervalSince1970 - j.1 > 86400 { Task { _ = await fetch(path, head, k) } }; return (200, j.0) }
        return await fetch(path, head, k)
    }
    private static func fetch(_ path: String, _ head: [String: String], _ k: String) async -> (Int, String) { let r = await API.shared.pass(path, "GET", head, nil); if r.0 == 200 || r.0 == 206, r.1.count > 2 { await write(k, r.1) }; return r }   // an empty answer is never kept
    @concurrent nonisolated private static func read(_ k: String) async -> (String, Double)? { guard let j = Kept.read(k).flatMap({ J(data: $0) }), let t = j["t"].str else { return nil }; return (t, j["at"].d) }
    @concurrent nonisolated private static func write(_ k: String, _ t: String) async { if let d = try? JSONSerialization.data(withJSONObject: ["t": t, "at": Date().timeIntervalSince1970]) { Kept.write(k, d) } }
}
/** The two doors from a page to the app: something happened, and a question that wants an answer. */
private final class Ear: NSObject, WKScriptMessageHandler, WKScriptMessageHandlerWithReply {
    weak var to: Webs?; init(_ t: Webs) { to = t }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { to?.heard(J(m.body), m.webView) }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) async -> (Any?, String?) {
        let j = J(m.body); var h: [String: String] = [:]; for (k, v) in j["head"].o { h[k.lowercased()] = v.s }
        let path = j["path"].s, m = j["method"].s.isEmpty ? "GET" : j["method"].s
        let r = m == "GET" && path.hasPrefix("rest/v1/companies?") ? await Lists.get(path, h) : await API.shared.pass(path, m, h, j["body"].str); return (["status": r.0, "body": r.1] as [String: Any], nil)
    }
}
extension Webs: WKNavigationDelegate, WKUIDelegate {
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let u = a.request.url else { return .cancel }; if u.scheme == "sunny-app" || u.scheme == "about" { return .allow }
        if a.navigationType == .linkActivated, u.scheme == "https" { NSWorkspace.shared.open(u) }; return .cancel   // a link to a report opens in his browser, never in here
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? { if let u = a.request.url, u.scheme == "https" { NSWorkspace.shared.open(u) }; return nil }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { if let p = made.first(where: { $0.value === w })?.key { ready.remove(p) }; w.reload() }
}
/** The packed pages, and the numbers they ask for. */
final class Files: NSObject, WKURLSchemeHandler {
    private var live: Set<ObjectIdentifier> = []
    private static let root = Bundle.main.resourceURL!.appending(path: "WebBuild")
    func webView(_ w: WKWebView, start t: any WKURLSchemeTask) {
        let id = ObjectIdentifier(t as AnyObject); live.insert(id); guard let u = t.request.url else { return }
        Task {
            let r: (Data, String, Int); let p = u.path.split(separator: "/").map(String.init)
            if p.first == "__pg", p.count == 3 { let d = await Pages.shared.bytes(p[1], p[2]); r = (d ?? Data(), "application/json", d == nil ? 404 : 200) } else { r = await Self.file(u.path) }
            guard live.remove(id) != nil else { return }
            let h = HTTPURLResponse(url: u, statusCode: r.2, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": r.1, "Content-Length": "\(r.0.count)", "Access-Control-Allow-Origin": "*", "Cache-Control": p.first == "__pg" ? "no-store" : "max-age=31536000"])!
            t.didReceive(h); t.didReceive(r.0); t.didFinish()
        }
    }
    func webView(_ w: WKWebView, stop t: any WKURLSchemeTask) { live.remove(ObjectIdentifier(t as AnyObject)) }
    @concurrent nonisolated private static func file(_ p: String) async -> (Data, String, Int) {
        let e = (p as NSString).pathExtension, f = await root.appending(path: e.isEmpty ? "mac.html" : String(p.dropFirst()))
        guard !p.contains(".."), let d = try? Data(contentsOf: f) else { return (Data(), "text/plain", 404) }
        let T = ["js": "text/javascript", "css": "text/css", "woff2": "font/woff2", "svg": "image/svg+xml", "png": "image/png", "json": "application/json"]
        return (d, T[e] ?? "text/html", 200)
    }
}
/** One page in the window. The view is made once and only handed over. */
struct WebBox: NSViewRepresentable {
    let p: WebPage
    func makeNSView(context: Context) -> NSView { let v = NSView(); put(v); Webs.shared.view(p, on: context.environment.showing); return v }
    func updateNSView(_ v: NSView, context: Context) { put(v); Webs.shared.view(p, on: context.environment.showing) }
    private func put(_ v: NSView) {
        let w = Webs.shared.view(p); guard w.superview !== v else { return }
        w.frame = v.bounds; w.autoresizingMask = [.width, .height]; v.addSubview(w)
    }
}
