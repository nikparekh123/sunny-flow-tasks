import SwiftUI

/** A part of the window with a layout of its own. The stories change up to 60 times a second: in here only they are worked out again, not the whole window. */
struct Apart<V: View>: NSViewRepresentable {
    let v: V
    func makeNSView(context: Context) -> NSHostingView<V> { let h = NSHostingView(rootView: v); h.sizingOptions = []; h.safeAreaRegions = []; return h }
    func updateNSView(_ h: NSHostingView<V>, context: Context) { h.rootView = v }
}
