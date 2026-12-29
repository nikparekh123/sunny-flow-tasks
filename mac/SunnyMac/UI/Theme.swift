// The look (design of the Mac app, 28 Dec 2026): dark all day, charcoal and gray. Bright colors only on something small. Six text sizes, one curve.
import SwiftUI
import CoreText
import AppKit

nonisolated extension Color {
    init(_ h: UInt32, _ a: Double = 1) { self.init(.sRGB, red: Double((h >> 16) & 255) / 255, green: Double((h >> 8) & 255) / 255, blue: Double(h & 255) / 255, opacity: a) }
}
/** All the room of the app, in one place. No page has a number of its own; the web pages get these too (Webs.word). */
nonisolated enum Dist {
    /** The toolbar, its middle at 36. */
    static let bar: CGFloat = 72
    /** The first text of every page, from the top of the window. */
    static let first: CGFloat = 108
    /** Sundial: its name, under it whose numbers, and 70 below the name its tabs. In a window under 800 high all of it stands 20 higher. */
    static let low: CGFloat = 800, head: CGFloat = 70
    static func top(_ low: Bool) -> CGFloat { low ? 88 : first }
    /** On a scroll the tabs ride up to here and stay. */
    static let stays: CGFloat = 88
    /** Today starts this far below the name. The other three start here from the top of the window, and their first text this far into them. */
    static let today: CGFloat = 124, web: CGFloat = 136, under: CGFloat = 124, underLow: CGFloat = 104
    /** The mouse brings the top back from here up. */
    static let near: CGFloat = 228
    /** Between two parts, and under the last one. */
    static let part: CGFloat = 72
    /** A row in a list, and the room in it at the left and the right. */
    static let row: CGFloat = 60, inRow: CGFloat = 14
    /** The opened company beside Sundial's list. */
    static let beside: CGFloat = 48
    /** Left and right of a page. */
    static let wide: CGFloat = 56, small: CGFloat = 40, turn: CGFloat = 1300
    static func side(_ w: CGFloat) -> CGFloat { w < turn ? small : wide }
}
nonisolated enum C {
    static let page = Color(0x101113), card = Color(0x1A1B1E), low = Color(0x222327), raised = Color(0x25262A), picked = Color(0x2A2B30), press = Color(0x303136)
    /** The picked one of a few: soft gray, never white. In the toolbar and on Sundial's tabs, which have no ground of their own, a light on the window. */
    static let soft = Color(0x37383C), light = Color.white.opacity(0.085)
    static let ink = Color(0xE4E5E8), ink2 = Color(0xAEB1B8), mute = Color(0x8B8E95), dim = Color(0x5E6168), icon = Color(0xC6C8CD)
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

/** Inter, from the app's own file, with numbers that line up. Every size and weight is made once and kept. */
enum Type {
    enum W: CGFloat { case r = 400, m = 500, s = 600 }
    private struct K: Hashable { let s: CGFloat, w: W }
    private static var made: [K: Font] = [:], ui: [K: NSFont] = [:]
    private static let base: CTFontDescriptor? = Bundle.main.url(forResource: "Inter", withExtension: "ttf").flatMap { (CTFontManagerCreateFontDescriptorsFromURL($0 as CFURL) as? [CTFontDescriptor])?.first }
    static func nsFont(_ size: CGFloat, _ w: W) -> NSFont {
        let k = K(s: size, w: w); if let f = ui[k] { return f }
        let f: NSFont
        if let b = base {
            let a: [CFString: Any] = [kCTFontVariationAttribute: [2003265652: w.rawValue, 1869640570: 14], kCTFontFeatureSettingsAttribute: [[kCTFontFeatureTypeIdentifierKey: kNumberSpacingType, kCTFontFeatureSelectorIdentifierKey: kMonospacedNumbersSelector]]]
            f = CTFontCreateWithFontDescriptor(CTFontDescriptorCreateCopyWithAttributes(b, a as CFDictionary), size, nil) as NSFont
        } else { f = NSFont.monospacedDigitSystemFont(ofSize: size, weight: w == .r ? .regular : w == .m ? .medium : .semibold) }
        ui[k] = f; return f
    }
    static func font(_ size: CGFloat, _ w: W) -> Font {
        let k = K(s: size, w: w); if let f = made[k] { return f }
        let f = Font(nsFont(size, w) as CTFont); made[k] = f; return f
    }
    static func width(_ t: String, _ size: CGFloat, _ w: W, track: CGFloat = 0) -> CGFloat { (t as NSString).size(withAttributes: [.font: nsFont(size, w), .kern: track * size]).width }
}
/** The six sizes of the Mac app (design guide, 28 Dec 2026). They stand here and nowhere else: a view asks for one by its name and never sets
    a number. Nothing is heavier than semibold and nothing is smaller than 12. */
enum Size {
    /** 28: the one main sentence, or the one main number. */
    case big
    /** 20: the title of a part. `num` is a second number. */
    case title, num
    /** 17: the title of a card, a value. */
    case part
    /** 15: names and text. */
    case text
    /** 13: labels and notes. */
    case note
    /** 12: the smallest, charts and tags. */
    case tag
    /** Size, weight, height of a line, letter spacing. */
    var made: (s: CGFloat, w: Type.W, lh: CGFloat, tr: CGFloat) {
        switch self {
        case .big: (28, .m, 36, -0.02)
        case .title: (20, .s, 26, -0.015)
        case .num: (20, .m, 26, -0.015)
        case .part: (17, .s, 24, -0.01)
        case .text: (15, .r, 21, 0)
        case .note: (13, .r, 18, 0)
        case .tag: (12, .r, 16, 0)
        }
    }
    var s: CGFloat { made.s }
    func font(_ w: Type.W? = nil) -> Font { Type.font(made.s, w ?? made.w) }
    func width(_ t: String, _ w: Type.W? = nil) -> CGFloat { Type.width(t, made.s, w ?? made.w, track: made.tr) }
}
/** Size, weight, line height and letter spacing as the design writes them. `lh` is the height of a line, as in CSS. */
struct Txt: ViewModifier {
    let size: CGFloat, w: Type.W, lh: CGFloat, tr: CGFloat, color: Color?
    func body(content: Content) -> some View {
        // SwiftUI sets the words `size` under the top of a fixed line, the design sets them in the middle of it. The baseline moves with them, so texts of two sizes stand on one line
        let dy = ((lh / 2 - 0.63635 * size) * 2).rounded() / 2
        content.font(Type.font(size, w)).tracking(tr * size).foregroundStyle(color ?? C.ink).lineHeight(.exact(points: lh)).offset(y: dy)
            .alignmentGuide(.firstTextBaseline) { $0[.firstTextBaseline] + dy }.alignmentGuide(.lastTextBaseline) { $0[.lastTextBaseline] + dy }
    }
}
extension View {
    /** One of the six sizes. The weight only changes for one word in a line that has to stand out. */
    func f(_ z: Size, _ color: Color? = nil, _ w: Type.W? = nil) -> some View { let m = z.made; return modifier(Txt(size: m.s, w: w ?? m.w, lh: m.lh, tr: m.tr, color: color)) }
    /** A number, a name or a label: it stays in one line and is never cut, whatever stands next to it. */
    func oneLine() -> some View { lineLimit(1).fixedSize() }
    /** One line that may use the whole width: for rows with something at each end. */
    func oneRow() -> some View { lineLimit(1) }
    /** Goes on in the next line when it has to, and is as high as its lines. */
    func wraps() -> some View { fixedSize(horizontal: false, vertical: true) }
}

/** Nothing changes size when pressed (Nik, 28 Dec). It gets a little fainter. */
struct Press: ButtonStyle {
    var to: Double = 0.6
    func makeBody(configuration c: Configuration) -> some View { c.label.contentShape(Rectangle()).opacity(c.isPressed ? to : 1).animation(.easeOut(duration: 0.12), value: c.isPressed) }
}
struct Hair: View { var color = C.hair; var body: some View { Rectangle().fill(color).frame(height: 1).accessibilityHidden(true) } }
/** Lighter while the pointer is over it, as the design's table asks. Nothing moves and nothing grows. */
struct Over: ViewModifier {
    let radius: CGFloat, light: Color, on: Color?
    @State private var over = false
    func body(content: Content) -> some View { content.background(RoundedRectangle(cornerRadius: radius, style: .continuous).fill(on ?? (over ? light : .clear)).animation(.easeOut(duration: 0.12), value: over)).contentShape(Rectangle()).onHover { over = $0 } }
}
extension View { func over(_ radius: CGFloat = 12, _ light: Color = .white.opacity(0.045), on: Color? = nil) -> some View { modifier(Over(radius: radius, light: light, on: on)) } }

/** How things move: one curve everywhere, quick at first and soft at the end, never a bounce. With Reduce Motion things are simply there. */
nonisolated enum Move {
    static func ease(_ s: Double) -> Animation { .timingCurve(0.32, 0.72, 0, 1, duration: s) }
    /** Another page, a company, the Activity panel. */
    static let page = ease(0.34)
    /** The light on the four pages. */
    static let glide = ease(0.38)
    /** What was opened in Sundial. */
    static let open = ease(0.26)
    static let menu = ease(0.16)
    static let fade = Animation.easeOut(duration: 0.2)
    static let lock = Animation.easeOut(duration: 0.35)
    static var less: Bool { Debug.less || NSWorkspace.shared.accessibilityDisplayShouldReduceMotion }
    static func go(_ a: Animation) -> Animation? { less ? nil : a }
}
extension AnyTransition {
    /** One line of words takes the place of another: the old one leaves first, so the two never lie over each other. */
    static var words: AnyTransition { .asymmetric(insertion: .opacity.animation(.easeOut(duration: 0.24).delay(0.12)), removal: .opacity.animation(.easeIn(duration: 0.12))) }
}
extension View {
    /** Not read out: a page that waits behind another, or a picture whose words are said elsewhere. */
    func silent(_ on: Bool) -> some View { accessibilityElement(children: on ? .ignore : .contain).accessibilityHidden(on) }
}
