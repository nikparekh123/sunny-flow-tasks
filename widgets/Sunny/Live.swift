// The day, live, as he sees it: on the lock screen, twice as big while the phone charges on its side, at the top of the phone, and on the Apple Watch.
#if os(iOS) || DRAW
import SwiftUI
import WidgetKit

/** The sentence. What is about to come counts its minutes by itself, between two new numbers too. */
struct LiveSay: View {
    let d: Day, what: String?, to: Date?
    var body: some View {
        if let what, let to { Text("\(what) in \(Text(.currentDate, format: .offset(to: to, allowedFields: [.minute], maxFieldCount: 1, sign: .never))).").head().wraps() } else { Text(d.say).head().wraps() }
    }
}
/** Never higher than Apple allows on the lock screen: the line gives way, the words do not. */
struct Low: Layout {
    var most: CGFloat = 160
    func sizeThatFits(proposal p: ProposedViewSize, subviews s: Subviews, cache: inout ()) -> CGSize { s.first?.sizeThatFits(ProposedViewSize(width: p.width, height: most)) ?? .zero }
    func placeSubviews(in b: CGRect, proposal p: ProposedViewSize, subviews s: Subviews, cache: inout ()) { s.first?.place(at: b.origin, proposal: ProposedViewSize(width: b.width, height: b.height)) }
}
struct LiveCard: View {
    let d: Day, what: String?, to: Date?, old: Bool
    /** Alone on the whole screen, twice as big. */
    var full = false
    var body: some View {
        // with a step there is less room: closer together when the sentence needs two rows, so the line stays a line
        if full || d.step == nil { card(0) } else { ViewThatFits(in: .vertical) { card(1); card(2); card(3) } }
    }
    private func card(_ tight: Int) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 10) { LiveSay(d: d, what: what, to: to).frame(maxWidth: .infinity, alignment: .leading); if let p = d.pct { Text(Day.pc(p)).head().fixedSize() } }
            DayLine(d: d, full: false, dots: true, mono: false, old: old).frame(minHeight: tight == 1 ? 36 : 18, idealHeight: [58, 36, 18, 18][tight], maxHeight: 58).padding(.top, [12, 8, 6, 4][tight])
            Axis(d: d).padding(.top, [8, 4, 3, 2][tight])
            if let s = d.step {
                Rectangle().fill(.white.opacity(0.08)).frame(height: 1).padding(.top, [16, 10, 8, 6][tight])
                HStack(spacing: 10) {
                    Circle().fill(K.yellow).frame(width: 8, height: 8); Text("\(s.n), step ready").say(15, 20).wraps(); Spacer(minLength: 8)
                    Text("\(Int(s.q).formatted(.number.locale(Locale(identifier: "en_US")))) \(s.q == 1 ? "share" : "shares")").say(15, 20, .regular, K.ink2).fixedSize()
                }.padding(.top, [14, 9, 8, 6][tight])
            }
        }.padding(.horizontal, 18).padding(.vertical, [18, 14, 12, 10][tight])
            .accessibilityElement(children: .combine)
    }
}
/** Held down at the top of the phone, under the logo and the percent. */
struct LiveMore: View {
    let d: Day, what: String?, to: Date?, old: Bool
    var body: some View { VStack(alignment: .leading, spacing: 12) { LiveSay(d: d, what: what, to: to); DayLine(d: d, full: false, dots: false, mono: false, old: old).frame(height: 52) }.accessibilityElement(children: .combine) }
}
/** The Apple Watch: the logo, the percent and the line. */
struct LiveWatch: View {
    let d: Day, old: Bool
    var body: some View {
        VStack(spacing: 8) { HStack { Sun(size: 20); Spacer(minLength: 8); if let p = d.pct { Text(Day.pc(p)).head() } }; DayLine(d: d, full: false, dots: false, mono: false, old: old).frame(minHeight: 24, maxHeight: 44) }
            .padding(.horizontal, 14).padding(.vertical, 12).accessibilityElement(children: .ignore).accessibilityLabel("\(d.say) \(d.pct.map(Day.pc) ?? "")")
    }
}
/** The logo standing still. The market is open by day, so it is the sun. */
struct Sun: View {
    let size: CGFloat
    @Environment(\.displayScale) private var px
    var body: some View { Canvas { g, z in Disc.draw(g, CGRect(origin: .zero, size: z), Disc.sun, 0, px) }.frame(width: size, height: size).accessibilityHidden(true) }
}
#endif

#if os(iOS)
import ActivityKit

struct LiveLock: View {
    @Environment(\.activityFamily) private var family
    @Environment(\.isActivityFullscreen) private var full
    let c: ActivityViewContext<LiveDay>
    var body: some View {
        let s = c.state, old = c.isStale && s.d.mode == .open
        if family == .small { LiveWatch(d: s.d, old: old) }
        else if full { GeometryReader { g in LiveCard(d: s.d, what: s.what, to: s.coming, old: old, full: true).frame(width: g.size.width / 2).fixedSize(horizontal: false, vertical: true).scaleEffect(2).frame(width: g.size.width, height: g.size.height) } }
        else { Low { LiveCard(d: s.d, what: s.what, to: s.coming, old: old) } }
    }
}
/** The card's own ground; on its side it is black, as big as the screen. */
struct Ground: ViewModifier {
    @Environment(\.isActivityFullscreen) private var full
    func body(content: Content) -> some View { content.activityBackgroundTint(full ? .black : K.page) }
}
struct DayLive: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: LiveDay.self) { c in
            LiveLock(c: c).modifier(Ground()).activitySystemActionForegroundColor(K.ink).widgetURL(door("/now"))
        } dynamicIsland: { c in
            let s = c.state, old = c.isStale && s.d.mode == .open
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Sun(size: 24).padding(.leading, 8).padding(.top, 4) }
                DynamicIslandExpandedRegion(.trailing) { if let p = s.d.pct { Text(Day.pc(p)).head().padding(.trailing, 8).padding(.top, 4) } }
                DynamicIslandExpandedRegion(.bottom) { LiveMore(d: s.d, what: s.what, to: s.coming, old: old).padding(.horizontal, 8).padding(.top, 8).padding(.bottom, 4) }
            } compactLeading: { Sun(size: 22) } compactTrailing: { if let p = s.d.pct { Text(Day.pc(p)).say(15, 20, .medium).fixedSize() } } minimal: { Sun(size: 22) }
                .widgetURL(door("/now"))
        }.supplementalActivityFamilies([.small])
    }
}
#endif
