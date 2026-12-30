// The bar at the top of every page (design file 18, E4): solid, 112 high, and it never moves. The page is cut cleanly under it, and
// a thin line stands at its edge only while the page is scrolled. On Sundial and Performance it holds whose book, and the bell.
import SwiftUI

/** How far a page is scrolled. Only the few small views that move with it read this, and the top bar reads only `line`. */
@Observable final class Scrolled {
    var y: CGFloat = 0 { didSet { let l = y > 2, m = y > 10, p = y > value; if l != line { line = l }; if m != moved { moved = m }; if p != past { past = p } } }
    private(set) var line = false
    /** Home: the bar is there, and a little later the value stands in it. */
    private(set) var moved = false
    private(set) var past = false
    /** From here on the account line has gone under the bar. */
    @ObservationIgnored var value: CGFloat = 155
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

struct PhoneTop: View {
    let line: Bool
    @State private var app = AppState.shared
    @State private var open = false
    var body: some View {
        ZStack(alignment: .top) {
            TopBack(line: line)
            if open { Color.black.opacity(0.001).contentShape(Rectangle()).onTapGesture { shut() }.accessibilityHidden(true) }
            HStack {
                if app.accts.count > 1 {
                    Button { withAnimation(Move.go(.timingCurve(0.22, 1, 0.36, 1, duration: 0.28))) { open.toggle() } } label: { HStack(spacing: 8) { Logo(size: 26).padding(.trailing, 2); Text(app.acct.name).f(.part); LineIcon(d: Ic.down, size: 14, w: 2.6, color: C.mute) }.frame(height: 44) }.buttonStyle(Press()).accessibilityLabel("\(app.acct.name), choose an account")
                } else { HStack(spacing: 10) { Logo(size: 26); Text(app.acct.name).f(.part) }.frame(height: 44) }
                Spacer(); Bell()
            }.padding(.leading, 20).padding(.trailing, 10).padding(.top, 60)
            if open { menu.padding(.leading, 16).padding(.top, 106).frame(maxWidth: .infinity, alignment: .leading).transition(.opacity.combined(with: .offset(y: 8))) }
        }
    }
    private func shut() { withAnimation(Move.go(Move.fade)) { open = false } }
    private var menu: some View {
        let home = Pages.shared.slot(app.every, "home", HomeModel.self).m
        return VStack(spacing: 0) { ForEach(app.accts, id: \.self) { a in
            Button { app.acct = a; shut() } label: { HStack(alignment: .firstTextBaseline, spacing: 8) { Text(a.name).f(.name); Spacer(minLength: 0); Text(Fmt.usd(home?.accts[a.rawValue])).f(.text, C.mute) }.lineLimit(1).fixedSize(horizontal: false, vertical: true).padding(.horizontal, 12).frame(minHeight: 46).background(a == app.acct ? .white.opacity(0.07) : .clear, in: RoundedRectangle(cornerRadius: 12)) }.buttonStyle(RowPress(radius: 12)).accessibilityAddTraits(a == app.acct ? .isSelected : [])
        } }.padding(6).frame(width: 236).background(C.raised, in: RoundedRectangle(cornerRadius: 18)).shadow(color: .black.opacity(0.5), radius: 20, y: 16)
    }
}
