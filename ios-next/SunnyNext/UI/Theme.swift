// The look (design package of 27 Dec 2026, file 01): dark all day, charcoal and gray. Bright colors only on something small.
import SwiftUI
import CoreText

nonisolated extension Color {
    init(_ h: UInt32, _ a: Double = 1) { self.init(.sRGB, red: Double((h >> 16) & 255) / 255, green: Double((h >> 8) & 255) / 255, blue: Double(h & 255) / 255, opacity: a) }
}
nonisolated enum C {
    static let page = Color(0x101113), card = Color(0x1A1B1E), low = Color(0x222327), raised = Color(0x25262A)
    static let ink = Color(0xE4E5E8), ink2 = Color(0xAEB1B8), mute = Color(0x8B8E95), dim = Color(0x5E6167), icon = Color(0xC6C8CD)
    static let gain = Color(0x8CB29B), loss = Color(0xD0868A)
    static let green = Color(0x00ECA0), red = Color(0xFF3D52), yellow = Color(0xFFF000)
    static let hair = Color.white.opacity(0.08), ring = Color.white.opacity(0.07)
    /** Performance's parts. */
    static let shares = Color(0x4C8DF6), callsBought = Color(0x1FA39A), callsSold = Color(0xC98500), puts = Color(0xC94FB0), hedge = Color(0x9FA3AB)
    /** Bets and sectors, in order. */
    static let bets = [Color(0x4C8DF6), Color(0xC98500), Color(0xC94FB0), Color(0x1FA39A), Color(0x8E7BEF), Color(0x7FA7B8)]
    /** The soft color of a gain or a loss, in words and numbers. */
    static func tone(_ v: Double?) -> Color { guard let v, abs(v) >= 1e-9 else { return ink }; return v > 0 ? gain : loss }
    static func pop(_ v: Double) -> Color { v < 0 ? red : green }
}

/** Inter, with numbers that line up. Every size and weight is made once and kept. */
enum Type {
    enum W: CGFloat { case r = 400, m = 500, s = 600 }
    private struct K: Hashable { let s: CGFloat, w: W }
    private static var made: [K: Font] = [:], ui: [K: UIFont] = [:]
    static func uiFont(_ size: CGFloat, _ w: W) -> UIFont {
        let k = K(s: size, w: w); if let f = ui[k] { return f }
        let d = UIFontDescriptor(fontAttributes: [
            .name: "Inter",
            UIFontDescriptor.AttributeName(rawValue: kCTFontVariationAttribute as String): [2003265652: w.rawValue, 1869640570: 14],
            .featureSettings: [[UIFontDescriptor.FeatureKey.type: kNumberSpacingType, .selector: kMonospacedNumbersSelector]],
        ])
        let f = UIFont(descriptor: d, size: size); ui[k] = f; return f
    }
    static func font(_ size: CGFloat, _ w: W) -> Font {
        let k = K(s: size, w: w); if let f = made[k] { return f }
        let f = Font(uiFont(size, w)); made[k] = f; return f
    }
    static func width(_ t: String, _ size: CGFloat, _ w: W, track: CGFloat = 0) -> CGFloat { (t as NSString).size(withAttributes: [.font: uiFont(size, w), .kern: track * size]).width }
    /** His text size on the phone, in small steps, so a page grows a little and nothing breaks. */
    static func grow(_ d: DynamicTypeSize) -> CGFloat { switch d { case .xSmall, .small, .medium, .large: 1; case .xLarge: 1.06; case .xxLarge: 1.12; default: 1.18 } }
}
/** The six sizes of the phone, taken from Home (design file 18, E1). They stand here and nowhere else: a page asks for one by its name
    and never sets a number. Only Home's own headline, row titles and gray lines come through `home`. */
enum Size {
    /** 32: the one big number of a page or a card. */
    case big
    /** 22: the title of a page. `num` is a second number. */
    case title, num
    /** 20: a sentence that says the main thing. */
    case say
    /** 18: the name in the top bar, the title of a part, the company on its card. `line` and `ask` are the sentences of Coverage and Forecast. */
    case part, line, ask
    /** 16: a name in a row, a value at the right. */
    case name
    /** 15: all other text. */
    case text
    /** 13: only inside a chart. 12: only the bar at the bottom. */
    case chart, bar
    /** Size, weight, height of a line, letter spacing. */
    var made: (s: CGFloat, w: Type.W, lh: CGFloat, tr: CGFloat) {
        switch self {
        case .big: (32, .m, 38, -0.03)
        case .title: (22, .s, 28, -0.02)
        case .num: (22, .m, 28, -0.02)
        case .say: (20, .m, 27, -0.015)
        case .part: (18, .s, 24, -0.01)
        case .line: (18, .m, 25, -0.01)
        case .ask: (18, .m, 30, -0.01)
        case .name: (16, .m, 22, 0)
        case .text: (15, .r, 21, 0)
        case .chart: (13, .r, 17, 0)
        case .bar: (12, .m, 14, 0)
        }
    }
    var s: CGFloat { made.s }
    /** For what the words' own view draws: a field he types in, a part of a sentence, a chart. It grows with his text size like the words around it.
        What stands at a measured place (in a chart, in the bar, on Home's top line) is `fixed`. */
    func font(_ w: Type.W? = nil, fixed: Bool = false) -> Font {
        let m = made, still = fixed || self == .chart || self == .bar || self == .big
        return Type.font(still ? m.s : (m.s * Type.grow(DynamicTypeSize(UIApplication.shared.preferredContentSizeCategory) ?? .large) * 2).rounded() / 2, w ?? m.w)
    }
    func width(_ t: String, _ w: Type.W? = nil) -> CGFloat { Type.width(t, made.s, w ?? made.w, track: made.tr) }
}
/** Size, weight, line height and letter spacing as the design writes them. `lh` is the height of a line, as in CSS. */
struct Txt: ViewModifier {
    let size: CGFloat, w: Type.W, lh: CGFloat?, tr: CGFloat, color: Color?
    @Environment(\.dynamicTypeSize) private var dyn
    func body(content: Content) -> some View {
        let g = size >= 28 ? 1 : Type.grow(dyn), s = (size * g * 2).rounded() / 2, h = lh.map { ($0 * g).rounded() }
        // SwiftUI sets the words `s` under the top of a fixed line, the design sets them in the middle of it. The baseline moves with them, so texts of two sizes stand on one line
        let dy = h.map { (($0 / 2 - 0.63635 * s) * 3).rounded() / 3 } ?? 0
        content.font(Type.font(s, w)).tracking(tr * s).foregroundStyle(color ?? C.ink).lineHeight(h.map { .exact(points: $0) }).offset(y: dy)
            .alignmentGuide(.firstTextBaseline) { $0[.firstTextBaseline] + dy }.alignmentGuide(.lastTextBaseline) { $0[.lastTextBaseline] + dy }
    }
}
extension View {
    /** One of the six sizes. The weight only changes for one word in a line that has to stand out. */
    func f(_ z: Size, _ color: Color? = nil, _ w: Type.W? = nil) -> some View { let m = z.made; return modifier(Txt(size: m.s, w: w ?? m.w, lh: m.lh, tr: m.tr, color: color)) }
    /** Home's own sizes. No other page uses this. */
    func home(_ size: CGFloat, _ w: Type.W = .r, _ lh: CGFloat? = nil, tr: CGFloat = 0, _ color: Color? = nil) -> some View { modifier(Txt(size: size, w: w, lh: lh, tr: tr, color: color)) }
    /** A number, a name or a label: it stays in one line and is never cut, whatever stands next to it. */
    func oneLine() -> some View { lineLimit(1).fixedSize() }
    /** Goes on in the next line when it has to, and is as high as its lines. */
    func wraps() -> some View { fixedSize(horizontal: false, vertical: true) }
}

/** Nothing changes size when pressed (Nik, 28 Dec). It gets a little fainter. */
struct Press: ButtonStyle {
    var to: Double = 0.6
    func makeBody(configuration c: Configuration) -> some View { c.label.contentShape(Rectangle()).opacity(c.isPressed ? to : 1).animation(.easeOut(duration: 0.16), value: c.isPressed) }
}
/** A row: a faint light while the finger is on it. */
struct RowPress: ButtonStyle {
    var radius: CGFloat = 16
    func makeBody(configuration c: Configuration) -> some View { c.label.contentShape(Rectangle()).background(RoundedRectangle(cornerRadius: radius).fill(.white.opacity(c.isPressed ? 0.05 : 0))).animation(.easeOut(duration: 0.18), value: c.isPressed) }
}
struct Hair: View { var color = C.hair; var body: some View { Rectangle().fill(color).frame(height: 1).accessibilityHidden(true) } }

nonisolated enum Move {
    /** A phone page and a sheet: 0.44 s, quick at first and soft at the end. */
    static let page = Animation.timingCurve(0.32, 0.72, 0, 1, duration: 0.44)
    static let fold = Animation.timingCurve(0.32, 0.72, 0, 1, duration: 0.32)
    static let fade = Animation.easeOut(duration: 0.2)
    /** A page that comes, and one that goes. */
    static let come = Animation.timingCurve(0.2, 0.7, 0.2, 1, duration: 0.3).delay(0.08)
    static let leave = Animation.easeOut(duration: 0.11)
    /** The page that left goes back to its waiting place only once it cannot be seen. */
    static let after = Animation.linear(duration: 0.01).delay(0.12)
    /** The light behind the picked one of a few: it slides there and stops, without a bounce. */
    static let slide = Animation.timingCurve(0.32, 0.72, 0, 1, duration: 0.36)
    static var less: Bool { UIAccessibility.isReduceMotionEnabled }
    static func go(_ a: Animation) -> Animation? { less ? nil : a }
}

/** One page takes the place of another (Nik, 28 Dec: smooth, very simple): the old one goes first, where it is, then the new one comes
    in softly and up a few points, so the words of two pages never lie over each other. `up` is only for what moves; the names and the bell at the top stay where they are. */
struct Swap: ViewModifier {
    let on: Bool, up: Bool
    /** A page that waits is drawn once, beside the screen where nobody sees it, so the first press on it does not have to. */
    @State private var drawn = false
    func body(content: Content) -> some View { content.offset(y: up ? 0 : 10).animation(Move.go(up ? Move.come : Move.after), value: up).opacity(on ? 1 : drawn ? 0 : 0.01).animation(Move.go(on ? Move.come : Move.leave), value: on).offset(x: on || drawn ? 0 : 3000).allowsHitTesting(on).silent(!on).task(id: on) { if !on { try? await Task.sleep(for: .seconds(2)) }; if !Task.isCancelled { drawn = true } } }
}
extension View { func swap(_ on: Bool, up: Bool? = nil) -> some View { modifier(Swap(on: on, up: up ?? on)) } }

extension AnyTransition {
    /** One line of words takes the place of another: the old one leaves first, so the two never lie over each other. */
    static var words: AnyTransition { .asymmetric(insertion: .opacity.animation(.easeOut(duration: 0.24).delay(0.16)), removal: .opacity.animation(.easeIn(duration: 0.14))) }
}

extension View {
    /** Not read out: a page that waits behind another, or a picture whose words are said elsewhere. Hiding alone left the parts inside readable. */
    func silent(_ on: Bool) -> some View { accessibilityElement(children: on ? .ignore : .contain).accessibilityHidden(on) }
}
