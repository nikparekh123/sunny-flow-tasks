// The bar at the top of every page (design file 18, E4): solid, 112 high, and it never moves. The page is cut cleanly under it, and
// a thin line stands at its edge only while the page is scrolled. Next to the logo stands what the account is worth, small and gray, at the same
// place on every page (30 December). On Sundial and Performance it is the account he picked there, and a press on it opens the three.
import SwiftUI

/** How far a page is scrolled. Only the few small views that move with it read this, and the top bar reads only `line`. */
@Observable final class Scrolled {
    var y: CGFloat = 0 { didSet { let l = y > 2, m = y > 10; if l != line { line = l }; if m != moved { moved = m } } }
    private(set) var line = false
    /** Home: the bar is there. */
    private(set) var moved = false
    /** From here on the big chart is out of sight. */
    @ObservationIgnored var gone: CGFloat = 548
}
struct TopBack: View {
    static let HIGH: CGFloat = 112
    /** Where a page starts. */
    static let START: CGFloat = 120
    let line: Bool
    var body: some View { C.page.overlay(alignment: .bottom) { Rectangle().fill(.white.opacity(0.12)).frame(height: 1).opacity(line ? 1 : 0).animation(.linear(duration: 0.15), value: line) }.frame(height: Self.HIGH).contentShape(Rectangle()).onTapGesture {}.accessibilityHidden(true) }
}

/** What an account is worth now, and today in percent. Today is only there from the open until midnight. On Home both are Home's own, so the big
    number between the stories and this one are always the same. */
enum Worth {
    static func now(_ a: Acct, home: Bool = false) -> (v: Double?, p: Double?) {
        let e = AppState.shared.every, h = Pages.shared.slot(e, "home", HomeModel.self).m, n = Pages.shared.slot(a, "now", NowModel.self).m, day = [.open, .post].contains(AppState.shared.moment)
        let H = (h?.accts[a.rawValue], h?.of[a == e ? "" : a.rawValue]?.line["day"]?.p), N = (n?.value, n.flatMap { [.open, .post, .quiet].contains($0.when) ? $0.pct : nil }), r = home ? (H.0 == nil ? N : H) : (N.0 == nil ? H : N)
        return (r.0, day ? r.1 : nil)
    }
}
/** The logo and the value next to it with today's arrow and percent: "$1,192,648 ▼ 0.2%", and with one person picked "Sunny  $847,429 ▲ 0.2%". */
struct Brand: View {
    let a: Acct; var home = false, arrow = false
    @State private var app = AppState.shared
    var body: some View {
        let w = Worth.now(a, home: home), t = w.v.map { app.hide ? Fmt.dots : Fmt.full($0) } ?? "", p = w.p.map { ($0 * 10).rounded() / 10 }
        HStack(spacing: 0) {
            Logo(size: 26); ViewThatFits(in: .horizontal) { line(t, p); line(t, nil) }.padding(.leading, 10)
            if arrow { LineIcon(d: Ic.down, size: 14, w: 2.6, color: C.mute).padding(.leading, 8) }
        }.frame(height: 44).accessibilityElement(children: .ignore).accessibilityLabel("\(a.name), \(app.hide ? "amounts hidden" : t)\(p.map { $0 == 0 ? ", flat today" : ", \($0 > 0 ? "up" : "down") \(Fmt.fix(abs($0), 1))% today" } ?? "")\(arrow ? ", choose an account" : "")")
    }
    private func line(_ t: String, _ p: Double?) -> some View {
        HStack(spacing: 0) {
            Text((a == .T || app.accts.count < 2 ? "" : a.name + "\u{2002}") + t)
            if let p { if p != 0 { Triangle(up: p > 0).fill(p > 0 ? C.green : C.red).frame(width: 9, height: 8).padding(.leading, 9).padding(.trailing, 4) }; Text(Fmt.fix(abs(p), 1) + "%").padding(.leading, p == 0 ? 9 : 0) }
        }.f(.text, C.mute, .r).oneLine()
    }
}

struct PhoneTop: View {
    let line: Bool, on: Bool
    @State private var app = AppState.shared
    @State private var open = false
    var body: some View {
        ZStack(alignment: .top) {
            TopBack(line: line)
            if open { Color.black.opacity(0.001).contentShape(Rectangle()).onTapGesture { shut() }.accessibilityHidden(true) }
            HStack {
                if app.accts.count > 1 {
                    Button { withAnimation(Move.go(.timingCurve(0.22, 1, 0.36, 1, duration: 0.28))) { open.toggle() } } label: { Brand(a: app.acct, arrow: true) }.buttonStyle(Press())
                } else { Brand(a: app.acct) }
                Spacer(); Bell()
            }.padding(.leading, 20).padding(.trailing, 10).padding(.top, 60)
            if open { menu.padding(.leading, 16).padding(.top, 106).frame(maxWidth: .infinity, alignment: .leading).transition(.opacity.combined(with: .offset(y: 8))) }
        }.modifier(Worths(on: on))
    }
    private func shut() { withAnimation(Move.go(Move.fade)) { open = false } }
    private var menu: some View {
        VStack(spacing: 0) { ForEach(app.accts, id: \.self) { a in
            Button { app.acct = a; shut() } label: { HStack(alignment: .firstTextBaseline, spacing: 8) { Text(a.name).f(.name); Spacer(minLength: 0); Text(Worth.now(a).v.map { Fmt.full($0) } ?? "").f(.text, C.mute) }.lineLimit(1).fixedSize(horizontal: false, vertical: true).padding(.horizontal, 12).frame(minHeight: 46).background(a == app.acct ? .white.opacity(0.07) : .clear, in: RoundedRectangle(cornerRadius: 12)) }.buttonStyle(RowPress(radius: 12)).accessibilityAddTraits(a == app.acct ? .isSelected : [])
        } }.padding(6).frame(width: 236).background(C.raised, in: RoundedRectangle(cornerRadius: 18)).shadow(color: .black.opacity(0.5), radius: 20, y: 16)
    }
}
/** The values in the menu, kept as new as the page. */
private struct Worths: ViewModifier {
    let on: Bool
    func body(content: Content) -> some View { content.keeps(.T, AppState.shared.accts.contains(.T) ? "now" : nil, NowModel.self, on: on).keeps(.S, AppState.shared.accts.contains(.S) ? "now" : nil, NowModel.self, on: on).keeps(.N, AppState.shared.accts.contains(.N) ? "now" : nil, NowModel.self, on: on) }
}
