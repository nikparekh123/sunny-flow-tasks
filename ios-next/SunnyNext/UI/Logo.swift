// Sunny's logo (Nik, 29 December 2026): one circle and one shadow. A little open is the moon, all open is the sun. The shapes, colors and
// times are the design's (sunny-logo.js), and the web's src/app/ui/logo-draw.ts has the same ones. The drawing is in Disc.swift. This file is the same in
// the Mac app and the phone app. It never moves by itself, only when the app starts, at sunset and at sunrise.
import SwiftUI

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
