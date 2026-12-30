// The four pages and the bar at the bottom. The pages stay alive once opened, so going back is at once and in the same place.
import SwiftUI

struct Shell: View {
    @State private var app = AppState.shared
    @State private var seen: Set<Tab> = [AppState.shared.tab]
    var body: some View {
        ZStack(alignment: .bottom) {
            PageHost {
                ZStack {
                    Room()
                    screen(.now) { NowScreen(on: app.tab == .now).equatable() }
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
        .onAppear { Push.shared.ready() }
        .task { if Debug.open != nil { try? await Task.sleep(for: .seconds(0.4)); Debug.go() } }
        .task { await Debug.tour() }
        .task { try? await Task.sleep(for: .seconds(1.6)); seen.formUnion(Tab.allCases) }   // the others are made while he reads the first
    }
    @ViewBuilder private func screen<V: View>(_ t: Tab, @ViewBuilder _ v: () -> V) -> some View {
        if seen.contains(t) { v().swap(app.tab == t, up: t.main ? nil : true) }   // Sundial and Performance move only what is under their top line
    }
}
