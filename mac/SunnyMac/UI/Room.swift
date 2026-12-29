// The soft glow at the top of every page, worked out point by point (with a little grain) so dark tones never show steps.
// Made once, off the main thread, and shown as one still picture.
import SwiftUI

struct Room: View {
    @State private var img: CGImage? = Room.kept
    private static var kept: CGImage?
    var body: some View {
        ZStack(alignment: .top) {
            C.page
            if let i = img { Image(decorative: i, scale: 1).resizable().frame(height: 560) }
        }
        .ignoresSafeArea().accessibilityHidden(true)
        .task { if img == nil { let i = await Room.draw(735, 560); Room.kept = i; img = i } }
    }
    @concurrent nonisolated static func draw(_ W: Int, _ H: Int) async -> CGImage? {
        var px = [UInt8](repeating: 255, count: W * H * 4), k = 0, sd: UInt64 = 7
        let fl = Double(H) * 0.72, cx = Double(W) / 2, ST: [(Double, Double, Double, Double)] = [(0, 16, 17, 19), (0.36, 20, 21, 23), (0.7, 25, 26, 29), (0.86, 18, 19, 21), (1, 16, 17, 19)], L = [116.0, 118, 125]
        for y in 0..<H {
            let t = Double(y) / Double(H - 1); var a = 0; while a < 3, t > ST[a + 1].0 { a += 1 }
            let A = ST[a], Z = ST[a + 1]; var f = min(1, max(0, (t - A.0) / (Z.0 - A.0))); f = f * f * (3 - 2 * f)
            let fade = min(1, max(0, Double(H - y) / 90)), base = [A.1 + (Z.1 - A.1) * f, A.2 + (Z.2 - A.2) * f, A.3 + (Z.3 - A.3) * f]
            for x in 0..<W {
                let dx = Double(x) - cx, dy = Double(y) - fl, d1 = hypot(dx / 640, (dy + 80) / 190), d2 = hypot(dx / 460, (dy - 4) / 40)
                let c1 = d1 < 1 ? cos(d1 * .pi / 2) : 0, c2 = d2 < 1 ? cos(d2 * .pi / 2) : 0, lt = (0.075 * c1 * c1 + 0.07 * c2 * c2) * fade
                for c in 0..<3 { sd = (sd * 16807) % 2147483647; let v = base[c] + (L[c] - base[c]) * lt + Double(sd) / 2147483647 - 0.5; px[k] = UInt8(min(255, max(0, v.rounded()))); k += 1 }
                k += 1
            }
        }
        guard let p = CGDataProvider(data: Data(px) as CFData) else { return nil }
        return CGImage(width: W, height: H, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: W * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue), provider: p, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
    }
}
