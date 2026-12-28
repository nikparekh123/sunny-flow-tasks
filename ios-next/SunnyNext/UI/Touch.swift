// A finger that slides sideways, and nothing else: up and down still scrolls the page.
import SwiftUI

struct Scrub: UIGestureRecognizerRepresentable {
    /** Where the finger is, and whether it is still down. */
    let move: (CGPoint, Bool) -> Void
    func makeCoordinator(converter: CoordinateSpaceConverter) -> Co { Co() }
    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer { let g = UIPanGestureRecognizer(); g.maximumNumberOfTouches = 1; g.delegate = context.coordinator; return g }
    func handleUIGestureRecognizerAction(_ g: UIPanGestureRecognizer, context: Context) { move(context.converter.localLocation, g.state == .began || g.state == .changed) }
    final class Co: NSObject, UIGestureRecognizerDelegate {
        func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool { guard let p = g as? UIPanGestureRecognizer else { return true }; let v = p.velocity(in: p.view); return abs(v.x) > abs(v.y) }
        func gestureRecognizer(_ g: UIGestureRecognizer, shouldBeRequiredToFailBy o: UIGestureRecognizer) -> Bool { o is UIPanGestureRecognizer }
    }
}
/** The slider of the design: a thin line and a wide thumb. It can be dragged from anywhere on it, or tapped. */
struct Slider1: View {
    @Binding var v: Int
    let r: ClosedRange<Int>; var step = 1
    let label: String, say: String
    /** The round thumb of What if, on a thicker line. */
    var round = false
    var body: some View {
        GeometryReader { g in
            let tw: CGFloat = round ? 30 : 32, th: CGFloat = round ? 30 : 20, lh: CGFloat = round ? 6 : 4, w = max(1, g.size.width - tw), k = r.upperBound > r.lowerBound ? CGFloat(v - r.lowerBound) / CGFloat(r.upperBound - r.lowerBound) : 0
            ZStack(alignment: .leading) {
                Capsule().fill(round ? .white.opacity(0.14) : Color(0x2C2C2E)).frame(height: lh)
                Capsule().fill(round ? C.ink2 : C.ink).frame(width: tw / 2 + k * w, height: lh)
                Capsule().fill(round ? C.ink : Color(0xF1F2F4)).frame(width: tw, height: th).offset(x: k * w)
            }.frame(maxHeight: .infinity).contentShape(Rectangle())
                .onTapGesture { p in put(p.x - tw / 2, w) }.gesture(Scrub { p, _ in put(p.x - tw / 2, w) })
        }.frame(height: 44).padding(.vertical, -5)
            .accessibilityElement().accessibilityLabel(label).accessibilityValue(say).accessibilityAdjustableAction { d in let s = max(step, (r.upperBound - r.lowerBound) / 20); v = min(r.upperBound, max(r.lowerBound, v + (d == .increment ? s : -s))) }
    }
    private func put(_ x: CGFloat, _ w: CGFloat) { let q = Double(min(1, max(0, x / w))) * Double(r.upperBound - r.lowerBound) / Double(step), n = min(r.upperBound, r.lowerBound + Int(q.rounded()) * step); if n != v { v = n } }
}
