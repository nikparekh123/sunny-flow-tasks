// How a line is drawn on Sunny: Home's stories, Performance. It comes out of nothing at the left, carries a soft light under
// it when it is the main one, and only its last part turns green or red. One drawing, so a line looks the same everywhere.
import SwiftUI

nonisolated enum Ease {
    static func cl(_ x: Double) -> Double { x < 0 ? 0 : x > 1 ? 1 : x }
    static func mix(_ a: Double, _ z: Double, _ t: Double) -> Double { a + (z - a) * t }
    /** Slow, quick, slow. */
    static func io(_ x: Double) -> Double { let t = cl(x); return t * t * t * (t * (t * 6 - 15) + 10) }
}
nonisolated struct Frame2 { var x0: CGFloat, x1: CGFloat; /** the light goes from here down to there */ var top: CGFloat, bot: CGFloat }

nonisolated enum Ink {
    static func across(_ f: Frame2, _ s: [(Double, Color)]) -> GraphicsContext.Shading { .linearGradient(Gradient(stops: s.map { .init(color: $0.1, location: $0.0) }), startPoint: CGPoint(x: f.x0, y: 0), endPoint: CGPoint(x: f.x1, y: 0)) }
    /** The light under a line whose end is at `xe`: in from the left, out at the end, and down. */
    static func under(_ g: GraphicsContext, _ f: Frame2, _ p: Path, _ xe: CGFloat, _ c: Color, _ al: Double) {
        g.drawLayer { l in
            var q = p; q.addLine(to: CGPoint(x: xe, y: f.bot)); q.addLine(to: CGPoint(x: f.x0, y: f.bot)); q.closeSubpath()
            l.fill(q, with: .linearGradient(Gradient(colors: [c.opacity(al), c.opacity(0)]), startPoint: CGPoint(x: 0, y: f.top), endPoint: CGPoint(x: 0, y: f.bot)))
            l.blendMode = .destinationIn
            let r = Path(CGRect(x: f.x0 - 4, y: f.top - 200, width: f.x1 - f.x0 + 8, height: f.bot - f.top + 400))
            l.fill(r, with: .linearGradient(Gradient(colors: [.black.opacity(0), .black]), startPoint: CGPoint(x: f.x0, y: 0), endPoint: CGPoint(x: f.x0 + (f.x1 - f.x0) * 0.5, y: 0)))
            l.fill(r, with: .linearGradient(Gradient(colors: [.black, .black.opacity(0)]), startPoint: CGPoint(x: xe - 90, y: 0), endPoint: CGPoint(x: xe, y: 0)))
        }
    }
    /** 6% at the left, 45% after a third, full at the right. `tail` (0 to 1) lights its last 28%. Dots for something to compare with. */
    static func stroke(_ g: GraphicsContext, _ f: Frame2, _ p: Path, _ c: Color, al: Double, w: CGFloat, dots: Bool = false, neon: Color? = nil, tail: Double = 0) {
        let st = StrokeStyle(lineWidth: w, lineCap: .round, lineJoin: .round, dash: dots ? [0.1, 6] : [])
        g.stroke(p, with: dots ? .color(c.opacity(al)) : across(f, [(0, c.opacity(al * 0.06)), (0.35, c.opacity(al * 0.45)), (1, c.opacity(al))]), style: st)
        if let n = neon, tail > 0.01 { g.stroke(p, with: across(f, [(0.72, n.opacity(0)), (1, n.opacity(al * tail))]), style: st) }
    }
    static func disc(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path { Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)) }
    /** The dot at a line's end: a faint ring, or a glow in green or red when it is lit. */
    static func dot(_ g: GraphicsContext, _ x: CGFloat, _ y: CGFloat, _ c: Color, al: Double, r: CGFloat = 4.5, ring: CGFloat = 10, neon: Color? = nil, lit: Double = 0) {
        let l = neon == nil ? 0 : lit
        if l > 0.01, let n = neon { g.fill(disc(x, y, 22), with: .radialGradient(Gradient(colors: [n.opacity(0.38 * l * al), n.opacity(0)]), center: CGPoint(x: x, y: y), startRadius: 0, endRadius: 22)) } else { g.fill(disc(x, y, ring), with: .color(c.opacity(al * 0.14))) }
        g.fill(disc(x, y, r), with: .color(Color(0x141517).opacity(min(1, al * 3)))); g.fill(disc(x, y, r), with: .color(c.opacity(min(1, al))))
        if l > 0.01, let n = neon { g.fill(disc(x, y, r + 0.5), with: .color(n.opacity(l * al))) }
    }
    /** The same with one of the named sizes, for every chart but Home's. */
    @MainActor static func text(_ g: GraphicsContext, _ s: String, _ z: Size, _ w: Type.W, _ c: Color, x: CGFloat, y: CGFloat, align: CGFloat = 0) { text(g, s, z.s, w, c, x: x, y: y, align: align) }
    /** Words that stand on a line at `y`, as in the web's canvas. */
    static func text(_ g: GraphicsContext, _ s: String, _ size: CGFloat, _ w: Type.W, _ c: Color, x: CGFloat, y: CGFloat, align: CGFloat = 0) {
        let r = g.resolve(Text(s).font(Type.font(size, w)).foregroundStyle(c)), z = r.measure(in: CGSize(width: 4000, height: 100)), b = r.firstBaseline(in: z)
        g.draw(r, in: CGRect(x: x - z.width * align, y: y - b, width: z.width, height: z.height))
    }
}
