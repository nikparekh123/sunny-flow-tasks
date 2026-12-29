// The bar at the bottom (design file 18, E9). It is one bar at every moment: it stretches from its middle, the icon he pressed glides
// to the first tab and turns into it, the light behind it goes along, the old icons fade where they are and the new ones come in one
// after another. Core Animation moves it, so it keeps going while the page behind it is made: the bar starts first, then the page.
import SwiftUI

/** Where he is: the bar, and which of its icons. Right now and Home are the first two of the short bar, which goes by the name of Home. */
struct Where: Equatable {
    let tab: Tab, i: Int
    init(tab: Tab, i: Int) { self.tab = tab; self.i = i }
    /** The short bar with this page picked. */
    init(main t: Tab) { tab = .home; i = t.rawValue }
}
struct BottomBar: View {
    @State private var app = AppState.shared
    @State private var nav = Nav.shared
    var body: some View {
        let shown = nav.pile.isEmpty && !app.sheet
        BarView(at: app.tab.main ? Where(main: app.tab) : Where(tab: app.tab, i: app.tab == .sundial ? app.sundial.rawValue : app.perf.rawValue))
            .frame(width: Bar.WIDE, height: 62).padding(.bottom, 28)
            .offset(y: shown ? 0 : 130).animation(Move.go(Move.page), value: shown).accessibilityHidden(!shown)
    }
}
private struct BarView: UIViewRepresentable {
    let at: Where
    func makeUIView(context: Context) -> Bar { Bar(at) }
    func updateUIView(_ v: Bar, context: Context) { v.follow(at) }
    func sizeThatFits(_ p: ProposedViewSize, uiView: Bar, context: Context) -> CGSize? { CGSize(width: Bar.WIDE, height: 62) }
}

final class Bar: UIView {
    static let WIDE: CGFloat = 362
    private static let LONG = 0.52, EASE = CAMediaTimingFunction(controlPoints: 0.32, 0.72, 0, 1), OUT = CAMediaTimingFunction(name: .easeOut), INOUT = CAMediaTimingFunction(name: .easeInEaseOut)
    /** How bright an icon is that is not picked: the gray of the design on this bar. */
    private static let REST: Float = 0.55
    private static func wide(_ t: Tab) -> CGFloat { t == .home ? 288 : t == .sundial ? 352 : 362 }

    /** One icon with its word. It stands in its own box, and `x`, `y` are its place in the bar. */
    private final class Item: UIControl {
        let icon: CALayer, word: UILabel?, x: CGFloat, y: CGFloat
        init(_ name: String, _ i: CALayer, word: Bool, x: CGFloat, y: CGFloat, w: CGFloat) {
            icon = i; self.x = x; self.y = y
            if word { let l = UILabel(frame: CGRect(x: 0, y: 32.5, width: w, height: 14)); l.text = name; l.font = Type.uiFont(Size.bar.s, .m); l.textColor = UIColor(C.ink); l.textAlignment = .center; l.isAccessibilityElement = false; self.word = l } else { self.word = nil }
            super.init(frame: CGRect(x: x - w / 2, y: 4, width: w, height: 54)); isAccessibilityElement = true; accessibilityLabel = name
            icon.position = spot; layer.addSublayer(icon); if let l = self.word { addSubview(l) }; for l in parts { l.opacity = 0 }
        }
        required init?(coder: NSCoder) { nil }
        var parts: [CALayer] { [icon, word?.layer].compactMap(\.self) }
        var spot: CGPoint { CGPoint(x: bounds.width / 2, y: y - 4) }
        /** The place of another icon, seen from this one. */
        func spot(of o: Item) -> CGPoint { CGPoint(x: spot.x + o.x - x, y: spot.y + o.y - y) }
        /** Nothing changes size when pressed. It gets a little fainter. */
        override var isHighlighted: Bool { didSet { if isHighlighted != oldValue { UIView.animate(withDuration: 0.16, delay: 0, options: [.beginFromCurrentState, .allowUserInteraction, .curveEaseOut]) { self.alpha = self.isHighlighted ? 0.6 : 1 } } } }
    }
    private var sets: [Tab: [Item]] = [:]
    private let shade = CALayer(), glass = UIVisualEffectView(effect: UIBlurEffect(style: .systemUltraThinMaterialDark)), hole = UIView(), shell = CALayer(), light = CALayer()
    private var at: Where, coming: Where?

    init(_ s: Where) {
        at = s; super.init(frame: CGRect(x: 0, y: 0, width: Self.WIDE, height: 62)); overrideUserInterfaceStyle = .dark
        shade.frame = bounds; shade.shadowColor = UIColor.black.cgColor; shade.shadowOpacity = 0.35; shade.shadowRadius = 14; shade.shadowOffset = CGSize(width: 0, height: 6); layer.addSublayer(shade)
        glass.frame = bounds; glass.isUserInteractionEnabled = false; hole.backgroundColor = .black; hole.layer.cornerRadius = 31; hole.frame = bounds; glass.mask = hole; addSubview(glass)
        // solid enough that what passes under it cannot be read (Nik, 28 Dec), with a thin light edge
        for (l, h, c, e) in [(shell, 62, UIColor(red: 0x22 / 255, green: 0x23 / 255, blue: 0x27 / 255, alpha: 0.9), 0.16), (light, 54, UIColor(white: 1, alpha: 0.14), 0.1)] as [(CALayer, CGFloat, UIColor, CGFloat)] {
            l.frame = CGRect(x: 0, y: 31 - h / 2, width: Self.WIDE, height: h); l.cornerRadius = h / 2; l.backgroundColor = c.cgColor; l.borderWidth = 1; l.borderColor = UIColor(white: 1, alpha: e).cgColor; layer.addSublayer(l)
        }
        make(.home, [("Right now", Ic.pulse), ("Home", Ic.home), ("Sundial", Ic.sunrise), ("Performance", Ic.bars)])
        make(.sundial, SundialTab.allCases.map { ($0.name, $0.icon) }); make(.performance, PerfTab.allCases.map { ($0.name, $0.icon) })
        accessibilityTraits = .tabBar; stand(); keys(); if Debug.open != nil || Debug.fx != nil { Self.live = self }
    }
    required init?(coder: NSCoder) { nil }
    private func make(_ t: Tab, _ L: [(String, String)]) {
        let w = Self.wide(t), left = (Self.WIDE - w) / 2 + 4, main = t == .home, one = main ? 70 : (w - 8 - 40) / CGFloat(L.count); var S: [Item] = []
        for (i, a) in L.enumerated() {
            let z = Item(a.0, Self.draw(a.1, 24), word: !main, x: left + (main ? 0 : 40) + one * (CGFloat(i) + 0.5), y: main ? 31 : 23.5, w: one)
            z.addAction(UIAction { [weak self] _ in let app = AppState.shared
                if main { let g = Tab(rawValue: i) ?? .home; self?.press(g.main ? Where(main: g) : Where(tab: g, i: 0)) { app.go(g) } } else { self?.press(Where(tab: t, i: i)) { if t == .sundial { app.sundial = SundialTab(rawValue: i) ?? .today } else { app.perf = PerfTab(rawValue: i) ?? .book } } }
            }, for: .touchUpInside); S.append(z)
        }
        if !main { let z = Item("Back to Home", Self.draw("|" + Ic.back, 20), word: false, x: left + 20, y: 31, w: 40); z.addAction(UIAction { [weak self] _ in self?.press(Where(main: .home)) { AppState.shared.leave() } }, for: .touchUpInside); S.append(z) }
        S.forEach(addSubview); sets[t] = S
    }
    /** The design's path: what is filled, then after a | what is drawn with a line. */
    private static func draw(_ d: String, _ size: CGFloat) -> CALayer {
        let o = CALayer(), k = CGAffineTransform(scaleX: size / 24, y: size / 24), c = UIColor(C.ink).cgColor; o.bounds = CGRect(x: 0, y: 0, width: size, height: size)
        for (i, s) in d.split(separator: "|", omittingEmptySubsequences: false).enumerated() where !s.isEmpty { let l = CAShapeLayer(); l.frame = o.bounds; l.path = SVG.path(String(s)).applying(k).cgPath; l.fillColor = i == 0 ? c : nil; if i == 1 { l.strokeColor = c; l.lineWidth = 2.2 * size / 24; l.lineCap = .round; l.lineJoin = .round }; o.addSublayer(l) }
        return o
    }

    // ---- where he goes
    /** He pressed: the bar starts at once, and only then the page is asked for. */
    private func press(_ s: Where, _ page: @escaping () -> Void) { if s != at { coming = s; go(s); CATransaction.flush() }; DispatchQueue.main.async { page(); self.coming = nil } }
    /** The page changed without the bar: a notice, a row on Home. */
    func follow(_ s: Where) { if coming == nil { go(s) } }
    private func go(_ s: Where) { guard s != at else { return }; let was = at; at = s; if Move.less || window == nil { stand() } else if was.tab == s.tab { slide(was, s) } else { morph(was, s) }; keys() }
    private func keys() { for (t, S) in sets { for (i, z) in S.enumerated() { let on = t == at.tab; z.isUserInteractionEnabled = on; z.isAccessibilityElement = on; z.accessibilityTraits = on && i == at.i ? [.button, .selected] : .button } } }
    private func one(_ s: Where) -> Item { sets[s.tab]![s.i] }
    private func path(_ w: CGFloat) -> CGPath { UIBezierPath(roundedRect: CGRect(x: (Self.WIDE - w) / 2, y: 0, width: w, height: 62), cornerRadius: 31).cgPath }

    /** It just stands there: at the start, and always with less motion. */
    private func stand() {
        CATransaction.begin(); CATransaction.setDisableActions(true); let w = Self.wide(at.tab), z = one(at)
        for l in [shell, light, shade, hole.layer] { l.removeAllAnimations() }
        shell.bounds.size.width = w; hole.layer.bounds.size.width = w; shade.shadowPath = path(w); light.bounds.size.width = z.bounds.width; light.position.x = z.x
        for (t, S) in sets { for (i, z) in S.enumerated() { for l in z.parts { l.removeAllAnimations(); l.opacity = t != at.tab ? 0 : i == at.i ? 1 : Self.REST }; z.icon.position = z.spot } }
        CATransaction.commit()
    }
    private func now(_ l: CALayer) -> CALayer { l.presentation() ?? l }
    /** From where it is this moment, unless it cannot be seen yet: then from the place it is given. */
    private func run(_ l: CALayer, _ key: String, _ to: Any, from: Any? = nil, _ d: Double, wait: Double = 0, _ f: CAMediaTimingFunction) {
        let a = CABasicAnimation(keyPath: key); a.fromValue = from ?? now(l).value(forKeyPath: key); a.toValue = to; a.duration = d; a.timingFunction = f; if wait > 0 { a.beginTime = l.convertTime(CACurrentMediaTime(), from: nil) + wait; a.fillMode = .backwards }
        a.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 120, preferred: 120); l.setValue(to, forKeyPath: key); l.add(a, forKey: key)
    }
    private func lit(_ to: Item, _ d: Double) { run(light, "position.x", to.x, d, Self.EASE); run(light, "bounds.size.width", to.bounds.width, d, Self.EASE) }
    /** Inside a bar only the light slides. */
    private func slide(_ a: Where, _ b: Where) {
        CATransaction.begin(); CATransaction.setDisableActions(true); lit(one(b), 0.36)
        for l in one(a).parts { run(l, "opacity", Self.REST, 0.25, Self.OUT) }; for l in one(b).parts { run(l, "opacity", Float(1), 0.25, Self.OUT) }; CATransaction.commit()
    }
    /** One bar becomes another. */
    private func morph(_ a: Where, _ b: Where) {
        CATransaction.begin(); CATransaction.setDisableActions(true); let w = Self.wide(b.tab), L = Self.LONG, E = Self.EASE
        run(shell, "bounds.size.width", w, L, E); run(hole.layer, "bounds.size.width", w, L, E); run(shade, "shadowPath", path(w), L, E)
        let to = one(b), from = a.tab == .home ? sets[.home]![b.tab.rawValue] : one(a); lit(to, L)
        // the old ones go, quickly and without moving
        for z in sets[a.tab]! { for l in z.parts where l !== from.icon { run(l, "opacity", Float(0), 0.15, Self.OUT) } }
        // the picked one glides to the first tab and turns into it
        let hid = now(to.icon).opacity < 0.02
        run(to.icon, "position", to.spot, from: hid ? to.spot(of: from) : nil, L, E); run(to.icon, "opacity", Float(1), 0.24, wait: 0.12, Self.INOUT); if let l = to.word?.layer { run(l, "opacity", Float(1), 0.3, wait: 0.17, E) }
        run(from.icon, "position", from.spot(of: to), L, E); run(from.icon, "opacity", Float(0), from: a.tab == .home ? Float(1) : nil, 0.24, wait: 0.12, Self.INOUT)
        // the new ones, one after another, from where the light is going
        for z in sets[b.tab]! where z !== to {
            let wait = 0.09 + min(4, (abs(z.x - to.x) / 75).rounded()) * 0.038, side: CGFloat = z.x < to.x ? 14 : -14
            for l in z.parts { let home = l === z.icon ? z.spot : CGPoint(x: z.bounds.width / 2, y: 39.5), off = now(l).opacity < 0.02; run(l, "position", home, from: off ? CGPoint(x: home.x + side, y: home.y) : nil, 0.3, wait: wait, E); run(l, "opacity", Self.REST, 0.3, wait: wait, E) }
        }
        CATransaction.commit()
    }
    /** For the tests: the bar on screen, pressed as a finger does. */
    static weak var live: Bar?
    func tap(_ s: Where, back: Bool = false) { (back ? sets[at.tab]?.last : at.tab == .home ? sets[.home]?[s.tab.rawValue] : sets[s.tab]?[s.i])?.sendActions(for: .touchUpInside) }
}
