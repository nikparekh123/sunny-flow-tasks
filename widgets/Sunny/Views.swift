// The four widgets: Right now, Coming up, Next step, and today in percent for the lock screen. They only show. A press opens the page in Sunny.
import SwiftUI
import WidgetKit

nonisolated struct Stand: TimelineEntry { let date: Date, d: Day?, out: Bool }
nonisolated func door(_ to: String) -> URL { var u = URLComponents(); u.scheme = "sunny"; u.host = "open"; u.queryItems = [URLQueryItem(name: "to", value: to)]; return u.url! }

/** Signed out, or no numbers yet. */
struct Empty: View {
    let out: Bool
    var body: some View { VStack(alignment: .leading, spacing: 4) { Spacer(minLength: 0); Text("Open Sunny").head().wraps(); Text(out ? "To sign in" : "No numbers yet").note().wraps() }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading).padding(16) }
}
struct NowView: View {
    let e: Stand, f: WidgetFamily, mono: Bool
    var body: some View {
        if let d = e.d { (f == .systemSmall ? AnyView(small(d)) : AnyView(wide(d))).widgetURL(door("/now")) } else { Empty(out: e.out).widgetURL(door("/now")) }
    }
    private func small(_ d: Day) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            if let p = d.pct { Text(Day.pc(p)).big().lineLimit(1) } else { Text("Opens at 9:30\u{00A0}AM").head().wraps() }
            Spacer(minLength: 4); DayLine(d: d, full: d.mode != .pre, dots: false, mono: mono, old: d.old(e.date)).frame(maxHeight: 56); Text(d.when).note().padding(.top, 12)
        }.padding(16).accessibilityElement(children: .ignore).accessibilityLabel(words(d))
    }
    private func wide(_ d: Day) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 16) { Text(d.say).head().wraps().frame(maxWidth: .infinity, alignment: .leading); if let p = d.pct { Text(Day.pc(p)).head().fixedSize() } }
            if f == .systemLarge { Spacer().frame(height: 22) } else { Spacer(minLength: 4) }
            DayLine(d: d, full: false, dots: true, mono: mono, old: d.old(e.date)).frame(maxHeight: f == .systemLarge ? 118 : 62)
            Axis(d: d).padding(.top, 8)
            if f == .systemLarge, d.top.isEmpty { Spacer(minLength: 8); VStack(spacing: 18) { ForEach(Array(d.ahead(e.date).prefix(3).enumerated()), id: \.offset) { i, x in NextView.Line(x: x, first: i == 0, now: e.date) } }.padding(.vertical, 9) }
            else if f == .systemLarge { Spacer(minLength: 8); VStack(spacing: 0) { ForEach(d.top, id: \.n) { t in
                HStack(spacing: 12) { Circle().fill(mono ? K.ink : t.p < 0 ? K.red : K.green).frame(width: 8, height: 8); Text(t.n).say(15, 20).wraps(); Spacer(minLength: 8); Text(Day.pc(t.p)).say(15, 20).fixedSize() }.padding(.vertical, 9)
            } } }
        }.padding(16).accessibilityElement(children: .ignore).accessibilityLabel(words(d))
    }
    private func words(_ d: Day) -> String { "\(d.say) \(d.pct.map(Day.pc) ?? ""), \(d.when)" }
}
struct NextView: View {
    let e: Stand, f: WidgetFamily
    var body: some View {
        let L = e.d?.ahead(e.date) ?? []
        if e.d == nil { Empty(out: e.out).widgetURL(door("/now")) }
        else if L.isEmpty { VStack(alignment: .leading, spacing: 4) { Text("Coming up").note(); Spacer(minLength: 0); Text("Nothing soon").head().wraps() }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading).padding(16).widgetURL(door("/now")) }
        else if f == .systemSmall {
            VStack(alignment: .leading, spacing: 0) { Text(Day.word(L[0], e.date)).note(K.yellow).wraps(); Text(L[0].t).say(17, 23, .medium, tr: -0.01).wraps().padding(.top, 6); Spacer(minLength: 4); Text(Day.until(L[0], e.date)).note().wraps() }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading).padding(16).widgetURL(door(L[0].to)).accessibilityElement(children: .combine)
        } else {
            VStack(spacing: 0) { ForEach(Array(L.prefix(3).enumerated()), id: \.offset) { i, x in
                if i > 0 { Spacer(minLength: 4) }
                Go(to: x.to) { Line(x: x, first: i == 0, now: e.date) }.accessibilityElement(children: .combine)
            } }.frame(maxHeight: .infinity, alignment: .top).padding(.horizontal, 16).padding(.vertical, 24)
        }
    }
    struct Line: View { let x: Day.Next, first: Bool, now: Date; var body: some View { HStack(alignment: .firstTextBaseline, spacing: 12) { When(t: Day.word(x, now), c: first ? K.yellow : K.mute); Text(x.t).say(15, 20).wraps().frame(maxWidth: .infinity, alignment: .leading) } } }
    /** One row opens its own page. */
    struct Go<V: View>: View {
        let to: String; @ViewBuilder let v: V
        var body: some View {
            #if DRAW
            v
            #else
            Link(destination: door(to)) { v }
            #endif
        }
    }
    struct When: View { @Environment(\.dynamicTypeSize) private var dyn; let t: String, c: Color; var body: some View { Text(t).say(15, 20, .regular, c).fixedSize().frame(width: 86 * Say.grow(dyn), alignment: .leading) } }
}
struct StepView: View {
    let e: Stand
    var body: some View {
        if let d = e.d {
            VStack(alignment: .leading, spacing: 0) {
                if d.step != nil { HStack(spacing: 8) { Circle().fill(K.yellow).frame(width: 8, height: 8).widgetAccentable(); Text("Step ready").note() } } else { Text("Next step").note() }
                Spacer(minLength: 4); Text(d.step?.n ?? "Nothing to do").head().wraps()
                Text(d.step.map { "Buy \(Int($0.q).formatted(.number.locale(Locale(identifier: "en_US")))) \($0.q == 1 ? "share" : "shares")" } ?? d.when).say(15, 20, .regular, d.step == nil ? K.mute : K.ink2).wraps().padding(.top, 4)
            }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading).padding(16).accessibilityElement(children: .combine).widgetURL(door(d.step == nil ? "/sundial" : "/sundial/coverage"))
        } else { Empty(out: e.out).widgetURL(door("/sundial")) }
    }
}
/** The lock screen, one color, set by the system. */
struct PctView: View {
    let e: Stand
    var body: some View {
        Group {
            if let d = e.d { VStack(alignment: .leading, spacing: 0) { Text(d.pct.map(Day.pc) ?? "Opens 9:30").say(17, 22, .semibold).lineLimit(1); DayLine(d: d, full: d.mode != .pre, dots: false, mono: true, old: false).opacity(d.old(e.date) ? 0.5 : 1).widgetAccentable() }.accessibilityElement(children: .ignore).accessibilityLabel("\(d.say) \(d.pct.map(Day.pc) ?? ""), \(d.when)") }
            else { Text("Open Sunny").say(17, 22, .semibold) }
        }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).widgetURL(door("/now"))
    }
}
