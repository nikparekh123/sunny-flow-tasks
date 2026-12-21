//
//  SunnyTabBar.swift
//  Sunny
//
//  The tab bar, drawn by hand (Nik, 28 Oct 2026). Since the 27 Nov handoff one glass capsule holds
//  Home · Sundial · Positions · Search, icons only, 70 pt each, centred, 28 pt from the bottom of the
//  screen. The open tab sits on a lighter thumb that slides with a little overshoot. Tap Search to
//  open it; press and hold 0.45 s to open it listening. Sundial's icon is the moon mark (SundialMark).
//

import SwiftUI

struct SunnyTabBar: View {
    let tab: HomeRouter.Tab
    let pick: (HomeRouter.Tab) -> Void
    /// Opens Search; true when it should open listening (press and hold).
    let search: (_ listening: Bool) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduce

    var body: some View {
        // Handoff 2026-11-27 §3.1: one floating glass bar, Home · Sundial · Positions · Search, 288 pt (four 70 × 54
        // slots and 4 pt padding), centred, 62 tall, 28 pt from the bottom. Icons only; each keeps its name as the
        // accessible label. Search's round button is folded in: a tap opens Search, a press and hold asks by voice.
        GeometryReader { g in
            bar.position(x: g.size.width / 2, y: g.size.height - 28 - 31)
        }
        .ignoresSafeArea()
    }

    static let tabW: CGFloat = 70
    /// Unpicked icons: grey #8C8C8C (light #6E6E6E); the picked one #F2F2F2 (light #212121). One colour, no glow.
    static let off = S.dyn(0x6E6E6E, 0x8C8C8C)

    /// Sundial's slot only for Nik's login (SundialGate, 29 Nov 2026); the bar is as wide as its slots.
    /// Positions lives inside Sundial since 20 Dec 2026; a login without Sundial gets Positions in its slot.
    private var tabs: [HomeRouter.Tab] { SundialGate.shared.visible ? HomeRouter.Tab.bar : HomeRouter.Tab.bar.map { $0 == .income ? .positions : $0 } }

    private var index: Int { tabs.firstIndex(of: tab) ?? 0 }

    private var bar: some View {
        HStack(spacing: 0) {
            ForEach(tabs, id: \.self) { t in
                Button { pick(t) } label: {
                    Group {
                        if t == .income {
                            SundialMark(live: tab == .income, size: 30)
                        } else if t == .research {
                            SunnyTelescopeGlyph().frame(width: 26, height: 26)
                        } else {
                            SunnyTabIcon(tab: t).frame(width: 24, height: 24)
                        }
                    }
                    .foregroundStyle(t == tab ? S.ink : Self.off)
                    .frame(width: Self.tabW, height: 54)
                    .contentShape(.capsule)
                }
                .buttonStyle(SunnyTabPress())
                .accessibilityLabel(t.title)
                .accessibilityValue("tab \(tabs.firstIndex(of: t).map { $0 + 1 } ?? 1) of \(tabs.count + 1)")
                .accessibilityAddTraits(t == tab ? [.isSelected] : [])
            }
            searchSlot
        }
        .background(alignment: .leading) {
            // The design's thumb (Current App nav.thBg/thSh): white .6 with a white top edge, a .5 ring and a soft
            // shadow in light; white .14 with a .18 top edge in dark. It sits on the open tab (Search opens a page
            // over the tab, so it never takes the thumb).
            Capsule().fill(Self.thumb)
                .overlay(Capsule().strokeBorder(Self.thumbEdge, lineWidth: 0.5))
                .overlay(alignment: .top) {
                    Capsule().stroke(Self.thumbTop, lineWidth: 1).frame(height: 54).mask(alignment: .top) { Rectangle().frame(height: 2) }
                }
                .shadow(color: Self.thumbShadow, radius: 1.5, y: 1)
                .frame(width: Self.tabW, height: 54)
                .offset(x: CGFloat(index) * Self.tabW)
                .animation(S.moving(Self.thumbMove, reduce), value: index)
        }
        .animation(S.fade, value: tab)
        .sensoryFeedback(.selection, trigger: tab)
        .padding(4)
        .glassEffect(.regular, in: .capsule)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Tabs")
    }

    private var searchSlot: some View {
        // A hold opens Search listening at 0.45 s; the release that follows lands on a Search already open.
        Button { search(false) } label: {
            SunnySearchGlyph().frame(width: 24, height: 24).foregroundStyle(Self.off)
                .frame(width: Self.tabW, height: 54).contentShape(.capsule)
        }
        .buttonStyle(SunnyTabPress())
        .simultaneousGesture(LongPressGesture(minimumDuration: 0.45).onEnded { _ in
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            search(true)
        })
        .accessibilityLabel("Search. Press and hold to ask by voice")
        .accessibilityValue("tab \(tabs.count + 1) of \(tabs.count + 1)")
        .accessibilityAction(named: "Ask by voice") { search(true) }
    }

    /// The thumb slides 70 pt a tab: .45 s cubic-bezier(.3,1.5,.5,1) (handoff 2026-11-24 §5).
    private static let thumbMove: Animation = .timingCurve(0.3, 1.5, 0.5, 1, duration: 0.45)
    /// The open tab's thumb: white over the glass in light, a soft lift in dark.
    private static let thumb = S.dynA(0xFAFAFA, 0.6, 0xFAFAFA, 0.14)
    private static let thumbEdge = S.dynA(0x171717, 0.04, 0xFAFAFA, 0.10)
    private static let thumbTop = S.dynA(0xFAFAFA, 1, 0xFAFAFA, 0.18)
    private static let thumbShadow = S.dynA(0x171717, 0.10, 0x000000, 0)
}

/// Pressed: the tab or the button grows 8%; under Reduce Motion it dims instead.
struct SunnyTabPress: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduce
    func makeBody(configuration c: Configuration) -> some View {
        c.label.scaleEffect(c.isPressed && !reduce ? 1.08 : 1).opacity(c.isPressed && reduce ? 0.6 : 1)
            .animation(S.fade, value: c.isPressed)
    }
}

// MARK: - The design's icons (24 pt)

struct SunnyTabIcon: View {
    let tab: HomeRouter.Tab
    var body: some View {
        ZStack(alignment: .topLeading) {
            switch tab {
            case .home: SunnyHouseGlyph()
            case .income:
                // Sundial: the moon mark, still (the bar draws it live while the tab is open).
                SundialMark(live: false, size: 24)
            case .positions:
                part(8, 2.6, 8, 1.8, 0.9).opacity(0.35)
                part(5.5, 5.6, 13, 2, 1).opacity(0.6)
                part(3, 9, 18, 12, 2.6)
            case .gamma:
                part(4, 2.5, 2.2, 19, 1.1).opacity(0.45)
                part(8, 4, 12.5, 4, 2)
                part(8, 10, 7.5, 4, 2)
                part(8, 16, 10.5, 4, 2)
            case .insights:
                Circle().frame(width: 13.2, height: 13.2).position(x: 12, y: 9)
                part(8.98, 12, 6.04, 5.55, 1)
                part(9, 18.2, 6, 1.8, 0.9)
                part(10, 20.8, 4, 1.6, 0.8)
            case .search: SunnySearchGlyph()
            case .research: SunnyTelescopeGlyph()
            }
        }
        .frame(width: 24, height: 24, alignment: .topLeading)
        .accessibilityHidden(true)
    }

    /// A rounded bar at x, y (from the top left of the 24 pt box), w by h.
    private func part(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ r: CGFloat) -> some View {
        RoundedRectangle(cornerRadius: r).frame(width: w, height: h).position(x: x + w / 2, y: y + h / 2)
    }
}

struct SunnyHouseGlyph: Shape {
    func path(in r: CGRect) -> Path {
        let s = r.width / 24
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: r.minX + x * s, y: r.minY + y * s) }
        var h = Path()
        h.move(to: p(12, 3.2)); h.addLine(to: p(3, 10.4)); h.addLine(to: p(3, 20))
        h.addQuadCurve(to: p(4.3, 21.3), control: p(3, 21.3))
        h.addLine(to: p(9.5, 21.3)); h.addLine(to: p(9.5, 15.1)); h.addLine(to: p(14.5, 15.1)); h.addLine(to: p(14.5, 21.3))
        h.addLine(to: p(19.7, 21.3)); h.addQuadCurve(to: p(21, 20), control: p(21, 21.3))
        h.addLine(to: p(21, 10.4)); h.closeSubpath()
        return h
    }
}

/// The magnifier: a 6.5 pt ring and its handle, 2.2 pt strokes.
struct SunnySearchGlyph: View {
    var body: some View {
        GeometryReader { g in
            let s = g.size.width / 24
            Path { p in
                p.addEllipse(in: CGRect(x: 4 * s, y: 4 * s, width: 13 * s, height: 13 * s))
                p.move(to: CGPoint(x: 15.5 * s, y: 15.5 * s)); p.addLine(to: CGPoint(x: 20 * s, y: 20 * s))
            }
            .stroke(style: StrokeStyle(lineWidth: 2.2 * s, lineCap: .round))
        }
        .accessibilityHidden(true)
    }
}

/// Research's telescope (handoff 2026-11-29-research §2.5): a filled line icon, 26 pt, still. The tube, its eyepiece
/// and lens cap turned 28° up, on three legs (SunnyResearch's tab-bar SVG, 26 pt box).
struct SunnyTelescopeGlyph: View {
    var body: some View {
        Canvas { ctx, size in
            let s = size.width / 26
            var tube = ctx
            tube.translateBy(x: 13 * s, y: 10 * s); tube.rotate(by: .degrees(-28)); tube.translateBy(x: -13 * s, y: -10 * s)
            let rr = { (x: CGFloat, y: CGFloat, w: CGFloat, h: CGFloat, r: CGFloat) in Path(roundedRect: CGRect(x: x * s, y: y * s, width: w * s, height: h * s), cornerRadius: r * s) }
            tube.fill(rr(6.5, 7, 12, 6, 2.2), with: .foreground)
            tube.fill(rr(19.2, 5.8, 3.6, 8.4, 1.5), with: .foreground)
            tube.opacity = 0.6
            tube.fill(rr(3, 8.4, 2.8, 3.2, 1), with: .foreground)
            var legs = Path()
            legs.move(to: CGPoint(x: 13 * s, y: 14.6 * s)); legs.addLine(to: CGPoint(x: 9 * s, y: 23 * s))
            legs.move(to: CGPoint(x: 13 * s, y: 14.6 * s)); legs.addLine(to: CGPoint(x: 17 * s, y: 23 * s))
            legs.move(to: CGPoint(x: 13 * s, y: 14.6 * s)); legs.addLine(to: CGPoint(x: 13 * s, y: 22 * s))
            ctx.stroke(legs, with: .foreground, style: StrokeStyle(lineWidth: 1.9 * s, lineCap: .round))
        }
        .accessibilityHidden(true)
    }
}
