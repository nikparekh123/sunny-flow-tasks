// The top of Sundial and Performance: whose book, and the bell at the same spot as on Home.
import SwiftUI

struct PhoneTop: View {
    /** How far the page under it is scrolled: the soft edge behind the names only shows then. */
    var y: CGFloat = 0
    @State private var app = AppState.shared
    @State private var open = false
    var body: some View {
        ZStack(alignment: .top) {
            LinearGradient(stops: [.init(color: C.page, location: 0), .init(color: C.page, location: 0.72), .init(color: C.page.opacity(0), location: 1)], startPoint: .top, endPoint: .bottom).frame(height: 132).opacity(min(1, max(0, y / 24))).allowsHitTesting(false)
            if open { Color.black.opacity(0.001).contentShape(Rectangle()).onTapGesture { shut() }.accessibilityHidden(true) }
            HStack {
                if app.accts.count > 1 {
                    Button { withAnimation(Move.go(.timingCurve(0.22, 1, 0.36, 1, duration: 0.28))) { open.toggle() } } label: { HStack(spacing: 8) { Text(app.acct.name).f(22, .s, 28, tr: -0.02); LineIcon(d: Ic.down, size: 14, w: 2.6, color: C.mute) }.frame(height: 44) }.buttonStyle(Press()).accessibilityLabel("\(app.acct.name), choose an account")
                } else { Text(app.acct.name).f(22, .s, 28, tr: -0.02).frame(height: 44) }
                Spacer(); Bell()
            }.padding(.leading, 20).padding(.trailing, 10).padding(.top, 60)
            if open { menu.padding(.leading, 16).padding(.top, 106).frame(maxWidth: .infinity, alignment: .leading).transition(.opacity.combined(with: .offset(y: 8))) }
        }
    }
    private func shut() { withAnimation(Move.go(Move.fade)) { open = false } }
    private var menu: some View {
        let home = Pages.shared.slot(app.every, "home", HomeModel.self).m
        return VStack(spacing: 0) { ForEach(app.accts, id: \.self) { a in
            Button { app.acct = a; shut() } label: { HStack { Text(a.name).f(16, .m, 22); Spacer(); Text(Fmt.usd(home?.accts[a.rawValue])).f(14, .r, 18, C.mute) }.padding(.horizontal, 12).frame(minHeight: 46).background(a == app.acct ? .white.opacity(0.07) : .clear, in: RoundedRectangle(cornerRadius: 12)) }.buttonStyle(RowPress(radius: 12)).accessibilityAddTraits(a == app.acct ? .isSelected : [])
        } }.padding(6).frame(width: 220).background(C.raised, in: RoundedRectangle(cornerRadius: 18)).shadow(color: .black.opacity(0.5), radius: 20, y: 16)
    }
}
