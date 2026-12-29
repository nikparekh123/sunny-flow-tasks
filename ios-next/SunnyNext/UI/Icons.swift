// The design's icons, as the paths it gives (a 24 by 24 box). Parsed once each.
import SwiftUI

/** Reads the path letters the design uses: M L H V C S Q T A Z, large and small. */
nonisolated enum SVG {
    static func path(_ d: String) -> Path {
        var p = Path(), i = d.startIndex, cmd: Character = "M", at = CGPoint.zero, first = CGPoint.zero, c2 = CGPoint.zero, was: Character = " "
        func skip() { while i < d.endIndex, d[i] == " " || d[i] == "," || d[i] == "\n" { i = d.index(after: i) } }
        func num() -> CGFloat {
            skip(); let a = i; var dot = false, e = false
            if i < d.endIndex, d[i] == "-" || d[i] == "+" { i = d.index(after: i) }
            while i < d.endIndex { let c = d[i]; if c.isNumber { } else if c == ".", !dot, !e { dot = true } else if c == "e", !e { e = true; let n = d.index(after: i); if n < d.endIndex, d[n] == "-" { i = n } } else { break }; i = d.index(after: i) }
            return CGFloat(Double(d[a..<i]) ?? 0)
        }
        func flag() -> Bool { skip(); guard i < d.endIndex else { return false }; let c = d[i]; i = d.index(after: i); return c == "1" }
        while true {
            skip(); guard i < d.endIndex else { break }
            if d[i].isLetter { cmd = d[i]; i = d.index(after: i) } else if cmd == "M" { cmd = "L" } else if cmd == "m" { cmd = "l" }
            let rel = cmd.isLowercase, o = rel ? at : .zero
            func pt() -> CGPoint { let x = num(), y = num(); return CGPoint(x: o.x + x, y: o.y + y) }
            switch Character(cmd.uppercased()) {
            case "M": at = pt(); first = at; p.move(to: at)
            case "L": at = pt(); p.addLine(to: at)
            case "H": at.x = o.x + num(); p.addLine(to: at)
            case "V": at.y = o.y + num(); p.addLine(to: at)
            case "C": let a = pt(), b = pt(), z = pt(); p.addCurve(to: z, control1: a, control2: b); c2 = b; at = z
            case "S": let a = "CcSs".contains(was) ? CGPoint(x: 2 * at.x - c2.x, y: 2 * at.y - c2.y) : at, b = pt(), z = pt(); p.addCurve(to: z, control1: a, control2: b); c2 = b; at = z
            case "Q": let a = pt(), z = pt(); p.addQuadCurve(to: z, control: a); c2 = a; at = z
            case "T": let a = "QqTt".contains(was) ? CGPoint(x: 2 * at.x - c2.x, y: 2 * at.y - c2.y) : at, z = pt(); p.addQuadCurve(to: z, control: a); c2 = a; at = z
            case "A": let rx = num(), ry = num(), _ = num(), big = flag(), sweep = flag(), z = pt(); arc(&p, at, z, rx, ry, big, sweep); at = z
            case "Z": p.closeSubpath(); at = first
            default: i = d.endIndex
            }
            was = cmd
        }
        return p
    }
    private static func arc(_ p: inout Path, _ a: CGPoint, _ z: CGPoint, _ rx0: CGFloat, _ ry0: CGFloat, _ big: Bool, _ sweep: Bool) {
        guard a != z, rx0 > 0, ry0 > 0 else { p.addLine(to: z); return }
        var rx = rx0, ry = ry0; let x1 = (a.x - z.x) / 2, y1 = (a.y - z.y) / 2, l = x1 * x1 / (rx * rx) + y1 * y1 / (ry * ry)
        if l > 1 { rx *= l.squareRoot(); ry *= l.squareRoot() }
        let n = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1, m = rx * rx * y1 * y1 + ry * ry * x1 * x1, k = (big == sweep ? -1 : 1) * max(0, n / m).squareRoot()
        let cx1 = k * rx * y1 / ry, cy1 = -k * ry * x1 / rx, cx = cx1 + (a.x + z.x) / 2, cy = cy1 + (a.y + z.y) / 2
        let t1 = atan2((y1 - cy1) / ry, (x1 - cx1) / rx); var dt = atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - t1
        if sweep, dt < 0 { dt += 2 * .pi } else if !sweep, dt > 0 { dt -= 2 * .pi }
        let steps = max(1, Int((abs(dt) / (.pi / 2)).rounded(.up))), d = dt / CGFloat(steps), t = 4 / 3 * tan(d / 4)
        var u = t1
        for _ in 0..<steps {
            let v = u + d, q = { (th: CGFloat, dx: CGFloat, dy: CGFloat) in CGPoint(x: cx + rx * (cos(th) + dx), y: cy + ry * (sin(th) + dy)) }
            p.addCurve(to: q(v, 0, 0), control1: q(u, -t * sin(u), t * cos(u)), control2: q(v, t * sin(v), -t * cos(v))); u = v
        }
    }
}
struct Glyph: Shape {
    nonisolated(unsafe) private static var made: [String: Path] = [:]
    private static let lock = NSLock()
    let d: String; var box: CGFloat = 24
    nonisolated func path(in r: CGRect) -> Path {
        Self.lock.lock(); let p: Path; if let q = Self.made[d] { p = q } else { p = SVG.path(d); Self.made[d] = p }; Self.lock.unlock()
        return p.applying(CGAffineTransform(scaleX: r.width / box, y: r.height / box))
    }
}
/** An icon drawn with a line. */
struct LineIcon: View {
    let d: String; var size: CGFloat = 20, w: CGFloat = 1.8, color: Color = C.icon, box: CGFloat = 24
    var body: some View { Glyph(d: d, box: box).stroke(color, style: StrokeStyle(lineWidth: w * size / box, lineCap: .round, lineJoin: .round)).frame(width: size, height: size).accessibilityHidden(true) }
}
/** A filled icon. */
struct FillIcon: View {
    let d: String; var size: CGFloat = 22, color: Color = C.mute
    var body: some View { Glyph(d: d).fill(color, style: FillStyle(eoFill: false)).frame(width: size, height: size).accessibilityHidden(true) }
}
/** An icon of the bar: a filled part, a part drawn with a line, or both. */
struct FillOrLine: View {
    let d: String; var size: CGFloat = 24, color: Color = C.mute
    var body: some View {
        let p = d.split(separator: "|", omittingEmptySubsequences: false).map(String.init)
        ZStack { if !p[0].isEmpty { Glyph(d: p[0]).fill(color) }; if p.count > 1 { Glyph(d: p[1]).stroke(color, style: StrokeStyle(lineWidth: 2.2 * size / 24, lineCap: .round, lineJoin: .round)) } }.frame(width: size, height: size).accessibilityHidden(true)
    }
}
extension SundialTab {
    var name: String { ["Today", "Forecast", "Planner", "Coverage"][rawValue] }
    var icon: String { [Ic.sun, Ic.hill, Ic.sliders, Ic.steps][rawValue] }
}
extension PerfTab {
    var name: String { ["Book", "Shares", "Calls", "Puts", "Hedge"][rawValue] }
    var icon: String { [Ic.bars, Ic.layers, Ic.up, Ic.shield, Ic.umbrella][rawValue] }
}
nonisolated enum Ic {
    static let right = "M9 5l7 7-7 7", down = "M5 9l7 7 7-7", back = "M14.5 5.5 8 12l6.5 6.5", cross = "M2 2l10 10M12 2L2 12"
    static let dots = "M3.2 12a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0zM10.2 12a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0zM17.2 12a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z"
    static let bell = "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"
    static let eye = "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM14.8 12a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 1 1 5.6 0", slash = "M4 4l16 16"
    static let sold = "M6 2.5h12v2.2h-1.2v2.1c0 2-1 3.6-3 5.2 2 1.6 3 3.2 3 5.2v2.1H18v2.2H6v-2.2h1.2v-2.1c0-2 1-3.6 3-5.2-2-1.6-3-3.2-3-5.2V4.7H6zM9.4 4.7v2.1c0 .7.2 1.4.6 2h4c.4-.6.6-1.3.6-2V4.7z"
    static let now = "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm1.2 4.5v4.5l3.3 2-1.1 1.9-4.5-2.7V7z"
    static let book = "M12 2.5 21.5 7.3 12 12.1 2.5 7.3zM4.6 10.6 12 14.3l7.4-3.7 2.1 1.1L12 16.5l-9.5-4.8zM4.6 15 12 18.7l7.4-3.7 2.1 1.1L12 20.9l-9.5-4.8z"
    static let movers = "M7 3 12 9H9v12H5V9H2zM17 21l-5-6h3V3h4v12h3z"
    static let markets = "M3 4.5h2.4v14.1H21V21H3zM7.5 14.2l4-4.7 3.2 2.9 4.3-5.6 1.9 1.5-5.9 7.6-3.2-2.9-2.5 2.9z"
    static let economy = "M12 2 22 7.5V9.5H2V7.5zM4.5 11h3v7h-3zM10.5 11h3v7h-3zM16.5 11h3v7h-3zM2 19.5h20V22H2z"
    static let next = "M7 2h2.4v2.5h5.2V2H17v2.5h4V21.5H3V4.5h4zM5.4 10v9.1h13.2V10z"
    static let money = "M3 5.5h18v13H3zm2.4 4.8v3.4a3 3 0 0 1 2.4 2.4h8.4a3 3 0 0 1 2.4-2.4v-3.4a3 3 0 0 1-2.4-2.4H7.8a3 3 0 0 1-2.4 2.4zM12 9.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z"
    // the bottom bar: what is filled, then after a | what is drawn with a line
    static let bars = "M4.4 11h1.8a1.4 1.4 0 0 1 1.4 1.4v7.2a1.4 1.4 0 0 1 -1.4 1.4h-1.8a1.4 1.4 0 0 1 -1.4 -1.4v-7.2a1.4 1.4 0 0 1 1.4 -1.4zM11.1 3.5h1.8a1.4 1.4 0 0 1 1.4 1.4v14.7a1.4 1.4 0 0 1 -1.4 1.4h-1.8a1.4 1.4 0 0 1 -1.4 -1.4v-14.7a1.4 1.4 0 0 1 1.4 -1.4zM17.799999999999997 7.5h1.8a1.4 1.4 0 0 1 1.4 1.4v10.7a1.4 1.4 0 0 1 -1.4 1.4h-1.8a1.4 1.4 0 0 1 -1.4 -1.4v-10.7a1.4 1.4 0 0 1 1.4 -1.4z"
    static let sunrise = "M5 16.2a7 7 0 0 1 14 0zM3.1 18h17.8a1.1 1.1 0 0 1 1.1 1.1v0.0a1.1 1.1 0 0 1 -1.1 1.1h-17.8a1.1 1.1 0 0 1 -1.1 -1.1v-0.0a1.1 1.1 0 0 1 1.1 -1.1z|M12 3v3M4.6 6.8l2.1 2.1M19.4 6.8l-2.1 2.1"
    static let sun = "M7.4 12a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0 -9.2 0z|M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5"
    static let hill = "M3 20.5v-6l5.2-5.2 4 3.2L18 5.6l3 2.2v12.7z"
    static let sliders = "M4.1 5h15.8a1.1 1.1 0 0 1 1.1 1.1v0.0a1.1 1.1 0 0 1 -1.1 1.1h-15.8a1.1 1.1 0 0 1 -1.1 -1.1v-0.0a1.1 1.1 0 0 1 1.1 -1.1zM6.1 6.1a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0 -5.8 0zM4.1 10.9h15.8a1.1 1.1 0 0 1 1.1 1.1v0.0a1.1 1.1 0 0 1 -1.1 1.1h-15.8a1.1 1.1 0 0 1 -1.1 -1.1v-0.0a1.1 1.1 0 0 1 1.1 -1.1zM12.6 12a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0 -5.8 0zM4.1 16.8h15.8a1.1 1.1 0 0 1 1.1 1.1v0.0a1.1 1.1 0 0 1 -1.1 1.1h-15.8a1.1 1.1 0 0 1 -1.1 -1.1v-0.0a1.1 1.1 0 0 1 1.1 -1.1zM5.1 17.9a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0 -5.8 0z"
    static let steps = "|M3.5 19.5h4.6v-4.7h4.6v-4.7h4.6V5.4h3.2"
    static let layers = "M12 3 21 7.6 12 12.2 3 7.6z|M3.6 12.4 12 16.6l8.4-4.2M3.6 16.6 12 20.8l8.4-4.2"
    static let up = "M12 4.2 20.6 19H3.4z|M12 4.2 20.6 19H3.4z"
    static let umbrella = "M12 3.2a9.2 9.2 0 0 1 9.2 9.2H2.8A9.2 9.2 0 0 1 12 3.2z|M12 12.4v6.3a2.1 2.1 0 0 0 4.2 0"
    static let shield = "M12 2.6 20 5.6v6.1c0 4.8-3.3 8.3-8 9.8-4.7-1.5-8-5-8-9.8V5.6z"
    static let pulse = "|M2.5 13h3.7l3-7.5 5 13 3-5.5h4.3"
    static let home = "M12 3.2 3 10.4V20a1.3 1.3 0 0 0 1.3 1.3h5.2v-6.2h5v6.2h5.2A1.3 1.3 0 0 0 21 20v-9.6z"
}
