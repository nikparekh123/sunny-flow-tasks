// The notification settings. The switches live with the account, so the web and the letters follow the same ones.
import SwiftUI

struct AlertsPage: View, Equatable {
    nonisolated static func == (a: Self, b: Self) -> Bool { true }
    @State private var seen = Seen.shared
    @State private var line = false
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("Notifications").f(.title).accessibilityAddTraits(.isHeader)
                part("On this phone") {
                    HStack(alignment: .firstTextBaseline) { Text("Web login requests").f(.name).wraps(); Spacer(minLength: 16); Text("Always on").f(.text, C.mute).oneLine() }.frame(minHeight: 60).accessibilityElement(children: .combine)
                    row("step", "A step is ready", ""); row("move", "Big moves", "One company 5%, or everything down 3%"); row("hedge", "The hedge", "When it needs a look"); row("calls", "Calls sold", "Close to a strike, or above it"); row("ibkr", "IBKR stops updating", "For 30 minutes")
                }
                part("Without a sound") { row("am", "Before the open", "8:00 AM", first: true); row("pm", "After the close", "4:05 PM"); row("wk", "The Weekend is ready", "Saturday, 9:00 AM") }
                part("The day, live") { pick(1, "When something happens", first: true); pick(2, "All day", "9:30 AM to the close"); pick(0, "Off") }
                part("By email") { row("morning", "The Morning", "8:00 AM, days the market is open", first: true); row("weekend", "The Weekend", "Saturday, 9:00 AM") }
            }.padding(.horizontal, 20).padding(.top, TopBack.START).padding(.bottom, 48).containerRelativeFrame(.horizontal, alignment: .leading)
        }.scrollIndicators(.hidden)
        .onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > 2 } action: { _, l in line = l }
        .overlay(alignment: .top) { TopBack(line: line) }
        .overlay(alignment: .topLeading) { Button { Nav.shared.back() } label: { LineIcon(d: Ic.back, size: 24, w: 2.2, color: C.ink).frame(width: 44, height: 44) }.buttonStyle(Press()).padding(.leading, 12).padding(.top, 60).accessibilityLabel("Back") }
        .background(C.page).ignoresSafeArea().task { await seen.pull() }
    }
    private func part<V: View>(_ t: String, @ViewBuilder _ v: () -> V) -> some View {
        VStack(alignment: .leading, spacing: 10) { Text(t).f(.text, C.mute).accessibilityAddTraits(.isHeader); VStack(spacing: 0) { v() }.padding(.horizontal, 18).background(C.card, in: RoundedRectangle(cornerRadius: 20)) }.padding(.top, 28)
    }
    /** One of three, with a check. */
    private func pick(_ v: Int, _ l: String, _ s: String = "", first: Bool = false) -> some View {
        let on = seen.live == v
        return VStack(spacing: 0) {
            if !first { Hair(color: C.ring) }
            Button { withAnimation(Move.go(Move.fade)) { seen.pick(v) }; if v == 0 { LivePhone.shared.end() } } label: {
                HStack(spacing: 16) {
                    VStack(alignment: .leading, spacing: 0) { Text(l).f(.name); if !s.isEmpty { Text(s).f(.text, C.mute) } }.wraps().frame(maxWidth: .infinity, alignment: .leading)
                    Path { p in p.move(to: CGPoint(x: 4, y: 10.5)); p.addLine(to: CGPoint(x: 8, y: 14.5)); p.addLine(to: CGPoint(x: 16, y: 5.5)) }.stroke(C.ink, style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round)).frame(width: 20, height: 20).opacity(on ? 1 : 0)
                }.padding(.vertical, 8).frame(minHeight: first ? 60 : 59).contentShape(Rectangle())
            }.buttonStyle(Press(to: 0.8)).accessibilityElement(children: .ignore).accessibilityLabel(s.isEmpty ? l : "\(l). \(s)").accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
        }
    }
    private func row(_ k: String, _ l: String, _ s: String, first: Bool = false) -> some View {
        let on = seen.on(k)
        return VStack(spacing: 0) {
            if !first { Hair(color: C.ring) }
            Button { withAnimation(Move.go(Move.fade)) { seen.flip(k) } } label: {
                HStack(spacing: 16) {
                    VStack(alignment: .leading, spacing: 0) { Text(l).f(.name); if !s.isEmpty { Text(s).f(.text, C.mute) } }.wraps().frame(maxWidth: .infinity, alignment: .leading)
                    Capsule().fill(on ? C.gain : Color(0x3A3C42)).frame(width: 46, height: 28).overlay(alignment: .leading) { Circle().fill(on ? C.page : C.ink2).frame(width: 20, height: 20).offset(x: on ? 22 : 4) }
                }.padding(.vertical, 8).frame(minHeight: first ? 60 : 59)
            }.buttonStyle(Press(to: 0.8)).accessibilityElement(children: .ignore).accessibilityLabel(s.isEmpty ? l : "\(l). \(s)").accessibilityValue(on ? "On" : "Off").accessibilityAddTraits(.isToggle)
        }
    }
}
