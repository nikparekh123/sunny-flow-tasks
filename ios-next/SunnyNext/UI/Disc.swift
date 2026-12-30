// Sunny's logo as one drawing: the disc, its shadow and its light. The apps move it (Logo.swift), the live line shows it standing still. This file is the same in
// the Mac app and the phone app, and nothing else draws the logo.
import SwiftUI

enum Disc {
    static let moon = 0.54, sun = 1.96
    private typealias V = (Double, Double, Double)
    private static let P = [0, 0.32, 0.6, 0.84, 1], turn = 1.14
    static let sx = 0.786, sy = -0.618
    private static func cl(_ x: Double) -> Double { min(1, max(0, x)) }
    static func ss(_ a: Double, _ b: Double, _ x: Double) -> Double { let t = cl((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10) }
    // colors are mixed in OKLab, so nothing turns gray on the way from blue to gold
    private static func lab(_ h: UInt32) -> V {
        func l(_ v: UInt32) -> Double { let c = Double(v & 255) / 255; return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4) }
        let r = l(h >> 16), g = l(h >> 8), b = l(h)
        let L = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
        return (0.2104542553 * L + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * L - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * L + 0.7827717662 * m - 0.808675766 * s)
    }
    private static func color(_ v: V) -> Color {
        let l = pow(v.0 + 0.3963377774 * v.1 + 0.2158037573 * v.2, 3), m = pow(v.0 - 0.1055613458 * v.1 - 0.0638541728 * v.2, 3), s = pow(v.0 - 0.0894841775 * v.1 - 1.291485548 * v.2, 3)
        func g(_ c: Double) -> Double { let x = cl(c); return x <= 0.0031308 ? x * 12.92 : 1.055 * pow(x, 1 / 2.4) - 0.055 }
        return Color(.sRGB, red: g(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), green: g(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), blue: g(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s))
    }
    private static func mix(_ a: V, _ b: V, _ t: Double) -> V { (a.0 + (b.0 - a.0) * t, a.1 + (b.1 - a.1) * t, a.2 + (b.2 - a.2) * t) }
    /** Night, dawn, day. */
    private static let pal: [[V]] = [[0xFFFFFF, 0xEEF2FF, 0xCCD7FF, 0xA9B9FF, 0x93A6FA], [0xFFF0D8, 0xFFC2A0, 0xF58BA0, 0xB773D8, 0x7C74E8], [0xFFF27A, 0xFFC421, 0xFF7A1A, 0xFF3A3F, 0xF2247A]].map { $0.map(lab) }
    private static func light(_ d: Double, _ only: Double? = nil) -> Gradient {
        let c = only ?? ss(0.62, 1.7, d) * 2, k = min(1, Int(c)), f = c >= 2 ? 1 : c.truncatingRemainder(dividingBy: 1)
        return Gradient(stops: (0...20).map { i in
            let t = Double(i) / 20; var j = 0; while j < 3, t > P[j + 1] { j += 1 }
            let q = (t - P[j]) / (P[j + 1] - P[j]), a = mix(pal[k][j], pal[k + 1][j], f), b = mix(pal[k][j + 1], pal[k + 1][j + 1], f)
            return Gradient.Stop(color: color(mix(a, b, q)), location: t)
        })
    }
    private static let still = [light(moon), light(sun)]
    /** `d` is how far the shadow has moved: 0 covers all, `moon`, `sun`. `rot` is how far the light has turned. `only` keeps one family of colors: 0 the night, 2 the day. */
    static func draw(_ g: GraphicsContext, _ box: CGRect, _ d: Double, _ rot: Double, _ px: CGFloat, _ only: Double? = nil) {
        var g = g; let R = box.width / 2 - 0.5 / px, m = CGPoint(x: box.midX, y: box.midY), u = CGPoint(x: cos(turn + rot) * R, y: sin(turn + rot) * R)
        func disc(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path { Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)) }
        if d < sun - 0.02 { g.clip(to: disc(m.x + d * sx * R, m.y + d * sy * R, (1.03 - 0.144 * cl(d / moon)) * R), options: .inverse) }
        g.fill(disc(m.x, m.y, R), with: .linearGradient(only != nil ? light(d, only) : d == moon ? still[0] : d == sun ? still[1] : light(d), startPoint: CGPoint(x: m.x - u.x, y: m.y - u.y), endPoint: CGPoint(x: m.x + u.x, y: m.y + u.y)))
    }
}
extension Disc {
    /** The sun or the moon as one shape, for a place that has only one color. */
    static func path(_ b: CGRect, _ night: Bool) -> CGPath {
        let R = b.width / 2, all = CGPath(ellipseIn: b, transform: nil); guard night else { return all }
        let q = (1.03 - 0.144) * R; return all.subtracting(CGPath(ellipseIn: CGRect(x: b.midX + moon * sx * R - q, y: b.midY + moon * sy * R - q, width: q * 2, height: q * 2), transform: nil))
    }
}
