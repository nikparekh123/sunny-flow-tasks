// Snow and confetti, behind the numbers. Snow falls for twenty seconds each time Home opens while the market is closed, December
// to February. Confetti is for the day a goal is reached, once. Both stay away with the switch in the menu off and when the phone
// asks for less motion. Core Animation draws them, so the app itself does nothing meanwhile, and afterwards nothing is left.
import SwiftUI

struct Fun: View {
    let on: Bool
    @State private var app = AppState.shared
    @Environment(\.scenePhase) private var phase
    @Environment(\.accessibilityReduceMotion) private var less
    @State private var turn = 0
    @State private var falls = false
    @State private var party = Party.shared
    var body: some View {
        ZStack { if falls { Flakes().id(turn) }; if on, let p = party.at { Burst(at: p) } }.allowsHitTesting(false).accessibilityHidden(true)
            .task(id: "\(on && phase != .background)\(app.fun)\(less)\(app.moment.rawValue)") {
                falls = false; guard on, phase != .background, app.fun, !less, Days.snowy() else { return }
                turn += 1; falls = true; try? await Task.sleep(for: .seconds(Flakes.LONG + Flakes.LAST)); if !Task.isCancelled { falls = false }
            }
    }
}
private struct Flakes: UIViewRepresentable {
    static let LONG = 20.0, LAST = 16.0
    func makeUIView(context: Context) -> Sky { Sky() }
    func updateUIView(_ v: Sky, context: Context) {}
    static func dismantleUIView(_ v: Sky, coordinator: ()) { v.clear() }
    final class Sky: UIView {
        private let e = CAEmitterLayer(), fade = CAGradientLayer()
        private var stop: Task<Void, Never>?
        override init(frame: CGRect) {
            super.init(frame: frame); isUserInteractionEnabled = false
            // three depths: the far ones are small, slow and faint
            let dot = Fun.stamp(CGSize(width: 16, height: 16), 8)
            e.emitterShape = .line; e.renderMode = .unordered; e.emitterCells = [0.15, 0.5, 0.85].map { d in
                let c = CAEmitterCell(); c.contents = dot; c.birthRate = 1.8; c.lifetime = 34; c.velocity = CGFloat(22 + d * 34); c.velocityRange = 11; c.emissionLongitude = .pi; c.emissionRange = 0.32
                c.scale = CGFloat(0.9 + d * 1.7) / 8; c.scaleRange = 0.07; c.color = UIColor(red: 228 / 255, green: 229 / 255, blue: 232 / 255, alpha: 0.22 + d * 0.5).cgColor; c.xAcceleration = d > 0.4 ? 0.7 : -0.6; return c
            }
            fade.colors = [0.1, 1, 1, 0].map { UIColor(white: 0, alpha: $0).cgColor }; layer.mask = fade; layer.addSublayer(e)
            // it is already snowing when Home opens
            e.beginTime = CACurrentMediaTime(); e.timeOffset = 11
            let a = CABasicAnimation(keyPath: "opacity"); a.fromValue = 0; a.toValue = 1; a.duration = 1.5; e.add(a, forKey: "in")
            stop = Task { [weak self] in try? await Task.sleep(for: .seconds(Flakes.LONG)); if !Task.isCancelled { self?.end() } }
        }
        required init?(coder: NSCoder) { nil }
        override func layoutSubviews() {
            super.layoutSubviews(); CATransaction.begin(); CATransaction.setDisableActions(true); let h = max(1, bounds.height)
            e.frame = bounds; e.emitterPosition = CGPoint(x: bounds.midX, y: -6); e.emitterSize = CGSize(width: bounds.width + 60, height: 1)
            fade.frame = bounds; fade.locations = [0, NSNumber(value: Double(40 / h)), NSNumber(value: Double(1 - 90 / h)), 1]; CATransaction.commit()
        }
        /** No new flakes. The ones in the air fall on and the picture goes out softly. */
        private func end() { e.birthRate = 0; let a = CABasicAnimation(keyPath: "opacity"); a.fromValue = 1; a.toValue = 0; a.beginTime = CACurrentMediaTime() + 9; a.duration = 6; a.fillMode = .both; a.isRemovedOnCompletion = false; e.add(a, forKey: "out") }
        func clear() { stop?.cancel(); e.removeAllAnimations(); e.emitterCells = nil; e.removeFromSuperlayer() }
    }
}
/** The burst of the day a goal is reached: `Party.shared.go(at:)`, the end of the account's line in Home's chart. Once, about three seconds. */
@Observable final class Party {
    static let shared = Party()
    fileprivate(set) var at: CGPoint?
    func go(at p: CGPoint) { guard at == nil, AppState.shared.fun, !Move.less else { return }; at = p; Task { try? await Task.sleep(for: .seconds(3.6)); at = nil } }
}
private struct Burst: UIViewRepresentable {
    let at: CGPoint
    func makeUIView(context: Context) -> UIView {
        let v = UIView(), e = CAEmitterLayer(), chip = Fun.stamp(CGSize(width: 18, height: 24), 4); v.isUserInteractionEnabled = false
        e.emitterPosition = at; e.emitterShape = .point; e.beginTime = CACurrentMediaTime(); e.birthRate = 0
        e.emitterCells = [(0x00ECA0, 28), (0xE4E5E8, 28), (0x8CB29B, 14), (0xFFF000, 14)].map { h, n in
            let c = CAEmitterCell(); c.contents = chip; c.birthRate = Float(n) * 5; c.lifetime = 2.7; c.lifetimeRange = 0.45; c.velocity = 330; c.velocityRange = 150; c.emissionLongitude = -.pi * 0.64; c.emissionRange = .pi * 0.26; c.yAcceleration = 420
            c.scale = 1 / 3; c.scaleRange = 0.1; c.spinRange = 8; c.alphaSpeed = -0.34; c.color = UIColor(red: CGFloat((h >> 16) & 255) / 255, green: CGFloat((h >> 8) & 255) / 255, blue: CGFloat(h & 255) / 255, alpha: 1).cgColor; return c
        }
        let a = CABasicAnimation(keyPath: "birthRate"); a.fromValue = 1; a.toValue = 1; a.duration = 0.2; e.add(a, forKey: "burst"); v.layer.addSublayer(e); return v
    }
    func updateUIView(_ v: UIView, context: Context) {}
}
extension Fun {
    fileprivate static func stamp(_ z: CGSize, _ r: CGFloat) -> CGImage? { let f = UIGraphicsImageRendererFormat(); f.scale = 1; return UIGraphicsImageRenderer(size: z, format: f).image { _ in UIColor.white.setFill(); UIBezierPath(roundedRect: CGRect(origin: .zero, size: z), cornerRadius: r).fill() }.cgImage }
}
