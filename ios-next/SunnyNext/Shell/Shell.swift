// The three pages and the bar at the bottom. The pages stay alive once opened, so going back is at once and in the same place.
import SwiftUI

struct Shell: View {
    @State private var app = AppState.shared
    @State private var seen: Set<Tab> = [AppState.shared.tab]
    var body: some View {
        ZStack(alignment: .bottom) {
            PageHost {
                ZStack {
                    Room()
                    screen(.home) { HomeScreen(on: app.tab == .home).equatable() }
                    screen(.sundial) { SundialScreen(on: app.tab == .sundial).equatable() }
                    screen(.performance) { PerfScreen(on: app.tab == .performance).equatable() }
                }
            }
            BottomBar()
            SheetHost()
            NoticeHost()
        }
        .ignoresSafeArea()
        .onChange(of: app.tab) { _, t in seen.insert(t) }
        .task { if Debug.open != nil { try? await Task.sleep(for: .seconds(0.4)); Debug.go() } }
        .task { await Debug.tour() }
        .task { try? await Task.sleep(for: .seconds(1.6)); seen.formUnion([.sundial, .performance]) }   // the other two are made while he reads the first
    }
    @ViewBuilder private func screen<V: View>(_ t: Tab, @ViewBuilder _ v: () -> V) -> some View {
        if seen.contains(t) { v().swap(app.tab == t, up: t == .home ? nil : true) }   // Sundial and Performance move only what is under their top line
    }
}

/** The bar: icons for the three pages. Inside Sundial and Performance it becomes that page's own tabs, with an arrow back. */
struct BottomBar: View {
    @State private var app = AppState.shared
    @State private var nav = Nav.shared
    var body: some View {
        let sub = app.tab != .home && app.inside, w: CGFloat = !sub ? 218 : app.tab == .sundial ? 352 : 362
        ZStack {
            main.swap(!sub, up: true)
            SubBar(all: SundialTab.allCases, at: $app.sundial, w: 352, name: \.name, icon: \.icon).swap(sub && app.tab == .sundial, up: true)
            SubBar(all: PerfTab.allCases, at: $app.perf, w: 362, name: \.name, icon: \.icon).swap(sub && app.tab == .performance, up: true)
        }
        .frame(width: w, height: 62).clipShape(Capsule()).glassBar()   // one bar that grows and shrinks, only what is in it changes
        .animation(Move.go(Move.bar), value: w)
        .padding(.bottom, 28)
        .offset(y: nav.pile.isEmpty && !app.sheet ? 0 : 130)
        .animation(Move.go(Move.page), value: nav.pile.isEmpty && !app.sheet)
    }
    private var main: some View {
        HStack(spacing: 0) {
            tab(.home, "Home") { FillOrLine(d: Ic.home, color: $0) }
            tab(.sundial, "Sundial") { FillOrLine(d: Ic.sunrise, color: $0) }
            tab(.performance, "Performance") { FillOrLine(d: Ic.bars, color: $0) }
        }
        .background(alignment: .leading) { Thumb(w: 70).offset(x: CGFloat(app.tab.rawValue) * 70).animation(Move.go(Move.thumb), value: app.tab) }
        .padding(4)
    }
    private func tab<V: View>(_ t: Tab, _ name: String, @ViewBuilder _ icon: (Color) -> V) -> some View {
        Button { app.go(t) } label: { icon(app.tab == t ? C.ink : C.mute).frame(width: 70, height: 54) }.buttonStyle(Press()).accessibilityLabel(name).accessibilityAddTraits(app.tab == t ? .isSelected : [])
    }
}
struct Thumb: View { let w: CGFloat; var body: some View { Capsule().fill(.white.opacity(0.14)).overlay(Capsule().strokeBorder(.white.opacity(0.1))).frame(width: w, height: 54) } }
/** Solid enough that what passes under it cannot be read (Nik, 28 Dec), with a thin light edge. */
extension View { func glassBar() -> some View { background { Capsule().fill(.ultraThinMaterial); Capsule().fill(Color(0x222327).opacity(0.9)); Capsule().strokeBorder(.white.opacity(0.16)) }.shadow(color: .black.opacity(0.35), radius: 14, y: 6).environment(\.colorScheme, .dark) } }

struct SubBar<T: Hashable>: View {
    let all: [T]; @Binding var at: T; let w: CGFloat; let name: KeyPath<T, String>, icon: KeyPath<T, String>
    var body: some View {
        let one = (w - 8 - 40) / CGFloat(all.count), i = CGFloat(all.firstIndex(of: at) ?? 0)
        HStack(spacing: 0) {
            Button { AppState.shared.leave() } label: { LineIcon(d: Ic.back, size: 20, w: 2.2, color: C.icon).frame(width: 40, height: 54) }.buttonStyle(Press()).accessibilityLabel("Back to Home, Sundial and Performance")
            ForEach(all, id: \.self) { t in
                Button { at = t } label: {
                    VStack(spacing: 1) { FillOrLine(d: t[keyPath: icon], color: at == t ? C.ink : C.mute); Text(t[keyPath: name]).font(Type.font(12, .m)).foregroundStyle(at == t ? C.ink : C.mute).frame(height: 14) }.frame(width: one, height: 54)
                }.buttonStyle(Press()).accessibilityAddTraits(at == t ? .isSelected : [])
            }
        }
        .background(alignment: .leading) { Thumb(w: one).offset(x: 40 + i * one).animation(Move.go(Move.thumb), value: at) }
        .padding(4).frame(width: w, height: 62)
    }
}
