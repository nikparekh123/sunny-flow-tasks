// Sunny's logo (Nik, 29 December 2026): one circle and one shadow. A little open is the moon, all open is the sun. The shapes, colors and
// times are the design's (sunny-logo.js), and the web's src/app/ui/logo-draw.ts has the same ones. This file is the same in the Mac app and the
// phone app, and nothing else draws the logo. It never moves by itself, only when the app starts, at sunset and at sunrise.
import SwiftUI

enum Disc {
    static let moon = 0.54, sun = 1.96
    private typealias V = (Double, Double, Double)
    private static let P = [0, 0.32, 0.6, 0.84, 1], turn = 1.14
    fileprivate static let sx = 0.786, sy = -0.618
    private static func cl(_ x: Double) -> Double { min(1, max(0, x)) }
    fileprivate static func ss(_ a: Double, _ b: Double, _ x: Double) -> Double { let t = cl((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10) }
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
/** The four moves: where the shadow and the light are after `t` seconds. */
enum SkyMove {
    case day, night, sunset, sunrise
    var long: Double { switch self { case .day: 2.9; case .night: 1.9; case .sunset, .sunrise: 2.6 } }
    func at(_ t: Double) -> (Double, Double) {
        let s = Disc.moon, e = Disc.sun, q = Disc.ss(0, 2.5, t)
        return switch self {
        case .day: (s * Disc.ss(0, 1.2, t) + (e - s) * Disc.ss(0.85, 2.45, t), -2.3 * (1 - Disc.ss(0.4, 2.8, t)))
        case .night: (s * Disc.ss(0, 1.5, t), -1.2 * (1 - Disc.ss(0, 1.8, t)))
        case .sunset: (e - (e - s) * q, -0.9 * sin(.pi * q))
        case .sunrise: (s + (e - s) * q, -0.9 * sin(.pi * q))
        }
    }
}

/** Day and night where he is, from sunset to sunrise. The app's clock looks at it all the time; the minute it turns, every logo on screen turns. */
@Observable final class Sky {
    static let shared = Sky()
    private(set) var night = Sky.dark(Days.now())
    /** When the move began. Nothing most of the time: a turn that happened while the app was away is simply there. */
    private(set) var turn: Date?
    @ObservationIgnored private var last = Date()
    func tick() {
        let now = Date(), n = Self.dark(Days.now()), here = now.timeIntervalSince(last) < 30; last = now
        guard n != night else { return }
        turn = here && !Move.less ? now : nil; night = n
        if turn != nil { Task { try? await Task.sleep(for: .seconds(SkyMove.sunset.long)); if turn == now { turn = nil } } }
    }
    /** Where he is, as far as the time zone tells it, so nothing has to be asked. Any other place: New York. */
    private static let ny = (40.71, -74.01)
    private static let places: [String: (Double, Double)] = [
        "America/New_York": ny, "America/Detroit": (42.33, -83.05), "America/Toronto": (43.65, -79.38), "America/Chicago": (41.88, -87.63), "America/Denver": (39.74, -104.99), "America/Phoenix": (33.45, -112.07), "America/Los_Angeles": (34.05, -118.24), "America/Vancouver": (49.28, -123.12), "America/Anchorage": (61.22, -149.9), "Pacific/Honolulu": (21.31, -157.86), "America/Puerto_Rico": (18.47, -66.11), "America/Mexico_City": (19.43, -99.13), "America/Cancun": (21.16, -86.85), "America/Bogota": (4.71, -74.07), "America/Lima": (-12.05, -77.04), "America/Sao_Paulo": (-23.55, -46.63), "America/Argentina/Buenos_Aires": (-34.6, -58.38),
        "Europe/London": (51.51, -0.13), "Europe/Dublin": (53.35, -6.26), "Europe/Lisbon": (38.72, -9.14), "Europe/Madrid": (40.42, -3.7), "Europe/Paris": (48.86, 2.35), "Europe/Brussels": (50.85, 4.35), "Europe/Amsterdam": (52.37, 4.9), "Europe/Zurich": (47.38, 8.54), "Europe/Berlin": (52.52, 13.4), "Europe/Rome": (41.9, 12.5), "Europe/Vienna": (48.21, 16.37), "Europe/Copenhagen": (55.68, 12.57), "Europe/Stockholm": (59.33, 18.07), "Europe/Athens": (37.98, 23.73), "Europe/Istanbul": (41.01, 28.98),
        "Asia/Dubai": (25.2, 55.27), "Asia/Karachi": (24.86, 67.01), "Asia/Kolkata": (19.08, 72.88), "Asia/Calcutta": (19.08, 72.88), "Asia/Bangkok": (13.76, 100.5), "Asia/Singapore": (1.35, 103.82), "Asia/Hong_Kong": (22.32, 114.17), "Asia/Shanghai": (31.23, 121.47), "Asia/Taipei": (25.03, 121.57), "Asia/Seoul": (37.57, 126.98), "Asia/Tokyo": (35.68, 139.69), "Australia/Sydney": (-33.87, 151.21), "Australia/Melbourne": (-37.81, 144.96), "Pacific/Auckland": (-36.85, 174.76), "Africa/Johannesburg": (-26.2, 28.05), "Africa/Nairobi": (-1.29, 36.82), "Africa/Cairo": (30.04, 31.24),
    ]
    /** Good to about a minute (the sunrise equation, with the light bending at the edge of the sky). */
    static func dark(_ at: Date) -> Bool {
        let (lat, lon) = places[TimeZone.autoupdatingCurrent.identifier] ?? ny, D = Double.pi / 180, J = at.timeIntervalSince1970 / 86400 + 2440587.5 - 2451545, w = 0.0009 - lon / 360, j = (J - w).rounded() + w, M = (357.5291 + 0.98560028 * j) * D
        let L = M + (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M) + 282.9372) * D, noon = j + 0.0053 * sin(M) - 0.0069 * sin(2 * L), dec = asin(sin(L) * sin(23.4397 * D))
        let c = (sin(-0.833 * D) - sin(lat * D) * sin(dec)) / (cos(lat * D) * cos(dec)); return abs(J - noon) * 2 * .pi > acos(max(-1, min(1, c)))
    }
}

struct Logo: View {
    let size: CGFloat
    @State private var sky = Sky.shared
    @Environment(\.displayScale) private var px
    var body: some View {
        Group {
            if let t = sky.turn { TimelineView(.animation) { c in let v = (sky.night ? SkyMove.sunset : .sunrise).at(c.date.timeIntervalSince(t)); Canvas { g, z in Disc.draw(g, CGRect(origin: .zero, size: z), v.0, v.1, px) } } }
            else { Canvas { g, z in Disc.draw(g, CGRect(origin: .zero, size: z), sky.night ? Disc.moon : Disc.sun, 0, px) } }
        }.frame(width: size, height: size).accessibilityHidden(true)
    }
}
/** The app icon with its square, small: beside a message. */
struct LogoTile: View {
    let size: CGFloat
    @State private var sky = Sky.shared
    @Environment(\.displayScale) private var px
    var body: some View {
        let shape = RoundedRectangle(cornerRadius: size * 231 / 1024, style: .circular), k = size / 1024, R = 326 * k
        Canvas { g, z in Disc.draw(g, CGRect(x: z.width / 2 - R + (sky.night ? 18 * k : 0), y: z.height / 2 - R, width: R * 2, height: R * 2), sky.night ? Disc.moon : Disc.sun, 0, px) }
            .background(LinearGradient(colors: [Color(0x26272C), Color(0x0C0D0F)], startPoint: .top, endPoint: .bottom), in: shape).overlay(shape.strokeBorder(.white.opacity(0.1), lineWidth: 8 * k)).frame(width: size, height: size).accessibilityHidden(true)
    }
}

/** Only when the app starts from nothing: a dark page and the logo in the middle, opening. The page loads behind it at the same time. It goes
    when the logo is open and the page has its numbers; if they take longer, the open logo waits. It never stays longer than eight seconds. */
@Observable final class Start {
    static let shared = Start()
    /** It covers the page. `false` from the moment it gives way. */
    private(set) var on = true
    #if DEBUG
    private let t0 = ProcessInfo.processInfo.systemUptime
    #endif
    fileprivate func go() {
        #if DEBUG
        print("LOADING gave way after \(Int((ProcessInfo.processInfo.systemUptime - t0) * 1000)) ms")
        #endif
        withAnimation(Move.less ? .easeOut(duration: 0.2) : .timingCurve(0.25, 0.1, 0.25, 1, duration: 0.4)) { on = false }
    }
}
struct Loading: View {
    let size: CGFloat, ready: Bool
    /** The time of the move. While the phone or the Mac is busy starting it waits, it never jumps. */
    private final class Run { var t = 0.0, was: Date?; func step(_ d: Date) -> Double { if let w = was { t += min(0.05, max(0, d.timeIntervalSince(w))) }; was = d; return t } }
    @State private var start = Start.shared
    @State private var run = Run()
    @State private var open = Move.less
    @State private var late = false
    private let night = Sky.shared.night
    @Environment(\.displayScale) private var px
    var body: some View {
        ZStack {
            if start.on {
                ZStack {
                    C.page
                    if open { Canvas { g, z in Disc.draw(g, CGRect(origin: .zero, size: z), night ? Disc.moon : Disc.sun, 0, px) }.frame(width: size, height: size) }
                    else { TimelineView(.animation) { c in frame(run.step(c.date)) } }
                }.contentShape(Rectangle()).onTapGesture {}.accessibilityElement(children: .ignore).accessibilityLabel("Sunny is opening").accessibilityAddTraits(.isModal).transition(.opacity)
            }
        }.ignoresSafeArea()
        .task { try? await Task.sleep(for: .seconds(8)); late = true }
        .onChange(of: open && (ready || late), initial: true) { _, go in if go, start.on { start.go() } }
    }
    private func frame(_ t: Double) -> some View {
        let m = night ? SkyMove.night : .day, v = m.at(t), done = t >= (night ? 2.1 : 2.85)
        return Canvas { g, z in Disc.draw(g, CGRect(origin: .zero, size: z), v.0, v.1, px) }.frame(width: size, height: size).onChange(of: done) { _, d in if d { open = true } }
    }
}

// ---- the logins ----
/** The logo's colors on what matters at the login, and nowhere else: the button, the number he compares, the edge of the field he is in. Gold by day, white and soft blue at night. */
enum Shine {
    static func line(_ night: Bool) -> Color { night ? Color(0xA9B9FF) : Color(0xFFC421) }
    fileprivate static let day = Gradient(stops: [.init(color: Color(0xFFDC4E), location: 0), .init(color: Color(0xFFB226), location: 0.45), .init(color: Color(0xFF7A3A), location: 1)])
    fileprivate static let dark = Gradient(stops: [.init(color: Color(0xFFFFFF), location: 0), .init(color: Color(0xDFE6FF), location: 0.5), .init(color: Color(0xAAB9FF), location: 1)])
}
/** From left to right and ten degrees down, over whatever it is put behind. */
struct Gleam: View {
    @State private var sky = Sky.shared
    var body: some View {
        Canvas { g, z in
            let a = 100 * Double.pi / 180, u = CGPoint(x: sin(a), y: -cos(a)), h = (z.width * abs(u.x) + z.height * abs(u.y)) / 2, m = CGPoint(x: z.width / 2, y: z.height / 2)
            g.fill(Path(CGRect(origin: .zero, size: z)), with: .linearGradient(sky.night ? Shine.dark : Shine.day, startPoint: CGPoint(x: m.x - u.x * h, y: m.y - u.y * h), endPoint: CGPoint(x: m.x + u.x * h, y: m.y + u.y * h)))
        }.accessibilityHidden(true)
    }
}
extension View { /** Words in the logo's colors. */ func glowing() -> some View { opacity(0).overlay { Gleam().mask { self } } } }
/** It opens with every step of the login: `open` from 0, closed, to 1, all open. It glides there, the larger the step the longer, and never jumps. Only here it keeps one family of colors. */
struct OpenLogo: View {
    let size: CGFloat, open: Double
    @State private var sky = Sky.shared
    @State private var from = 0.0
    @State private var to: Double?
    @State private var t0: Date?
    @Environment(\.displayScale) private var px
    var body: some View {
        TimelineView(.animation(paused: t0 == nil)) { c in let d = at(c.date), n = sky.night; Canvas { g, z in Disc.draw(g, CGRect(origin: .zero, size: z), d, 0, px, n ? 0 : 2) } }
            .frame(width: size, height: size).accessibilityHidden(true)
            .onAppear { if to == nil { to = open * Disc.sun } }
            .onChange(of: open) { was, now in let d = Move.less ? now * Disc.sun : at(Date(), was * Disc.sun); from = d; to = now * Disc.sun; t0 = Move.less ? nil : Date() }
            .task(id: t0) { guard t0 != nil else { return }; try? await Task.sleep(for: .seconds(1.5)); if !Task.isCancelled { t0 = nil } }
    }
    private func at(_ now: Date, _ end: Double? = nil) -> Double {
        let e = to ?? open * Disc.sun; guard let t0 else { return end ?? e }
        let t = min(1, max(0, now.timeIntervalSince(t0) / (0.5 + 0.9 * min(1, abs(e - from) / 1.2)))); return from + (e - from) * (1 - pow(1 - t, 3))
    }
}
