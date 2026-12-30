#if DEBUG
import ScreenCaptureKit
import SwiftUI
import WebKit

/** Reads commands from a file, one a line, and does them in the app's own window: what a hand would do, as real events. */
final class Driver {
    /** Prints every time the app was too busy to answer for more than a tenth of a second. */
    nonisolated private static func stalls() {
        Thread.detachNewThread {
            let t0 = ProcessInfo.processInfo.systemUptime
            while true {
                let a = ProcessInfo.processInfo.systemUptime, g = DispatchSemaphore(value: 0); DispatchQueue.main.async { g.signal() }; g.wait()
                let d = ProcessInfo.processInfo.systemUptime - a; if d > 0.1 { print("STALL", Int(d * 1000), "ms at", String(format: "%.1f", a - t0)); fflush(stdout) }
                Thread.sleep(forTimeInterval: 0.02)
            }
        }
    }
    static let shared = Driver()
    private var done = 0, tag = 0, under: NSView?
    private var file: String { Debug.drive ?? "" }
    var win: NSWindow? { NSApp.windows.first { $0.identifier?.rawValue.hasPrefix("main") ?? false } ?? NSApp.windows.first { $0.isVisible && $0.canBecomeMain } }
    func start() {
        guard Debug.drive != nil else { return }
        Self.stalls()
        Task { while true {
            let L = ((try? String(contentsOfFile: file, encoding: .utf8)) ?? "").split(separator: "\n", omittingEmptySubsequences: false).dropLast().map(String.init)
            while done < L.count { let l = L[done]; done += 1; let r = await run(l); say("\(done) \(l.prefix(90)) -> \(r)") }
            try? await Task.sleep(for: .milliseconds(60))
        } }
    }
    private func say(_ t: String) { let u = URL(fileURLWithPath: file + ".out"); if let h = try? FileHandle(forWritingTo: u) { h.seekToEndOfFile(); h.write(Data((t + "\n").utf8)); try? h.close() } else { try? Data((t + "\n").utf8).write(to: u) } }
    /** From the top left of the window, title bar included, as in the pictures. */
    private func pt(_ x: Double, _ y: Double) -> NSPoint { NSPoint(x: x, y: (win?.frame.height ?? 0) - y) }
    private func mouse(_ t: NSEvent.EventType, _ p: NSPoint, _ n: Int = 1) { guard let w = win, let e = NSEvent.mouseEvent(with: t, location: p, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: w.windowNumber, context: nil, eventNumber: tag, clickCount: n, pressure: t == .leftMouseUp ? 0 : 1) else { return }; tag += 1; NSApp.sendEvent(e) }
    private func rest(_ s: Double) async { try? await Task.sleep(for: .seconds(s)) }
    private func run(_ l: String) async -> String {
        let a = l.split(separator: " ").map(String.init), n = a.dropFirst().compactMap(Double.init); guard let c = a.first else { return "" }
        switch c {
        case "#": return ""
        case "wait": await rest(n.first ?? 1); return "ok"
        case "size": guard let w = win, n.count == 2 else { return "no window" }; if NSApp.activationPolicy() == .prohibited { NSApp.setActivationPolicy(.accessory); w.orderBack(nil) }   /* it starts as a program that can never come to the front; now it may have a window, behind everything */; w.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow)) - 1); w.ignoresMouseEvents = true; w.collectionBehavior = [.stationary, .ignoresCycle]; w.setFrame(NSRect(x: 0, y: 0, width: n[0], height: n[1]), display: true, animate: false); w.alphaValue = 1   /* under the desktop picture: nobody sees it, and it can still be photographed */; await rest(0.3); return "\(w.frame.size)"
        case "other": // other path: the sheet, the settings or another window of ours
            guard let o = win?.attachedSheet ?? NSApp.windows.filter({ $0 !== win && $0.contentView != nil && $0.frame.width > 200 && $0.frame.height > 100 && !$0.className.contains("StatusBar") && !$0.className.contains("TUINS") && !$0.className.contains("SPRounded") }).last, let v = o.contentView?.superview ?? o.contentView, let r = v.bitmapImageRepForCachingDisplay(in: v.bounds) else { return "no other window" }
            v.cacheDisplay(in: v.bounds, to: r); return r.cgImage.map { save($0, a[1], o.className) } ?? "no image"
        case "bar": let w = NSWindow(contentViewController: NSHostingController(rootView: BarPanel().background(Color(0x1E1F23)))); w.appearance = NSAppearance(named: .darkAqua); w.isReleasedWhenClosed = false; w.orderFront(nil); await rest(0.6); return "ok"
        case "settings": let w = NSWindow(contentViewController: NSHostingController(rootView: SettingsForm())); w.appearance = NSAppearance(named: .darkAqua); w.isReleasedWhenClosed = false; w.orderFront(nil); await rest(0.6); return "ok"
        case "close": NSApp.windows.filter { $0 !== win && !$0.className.contains("StatusBar") }.forEach { $0.orderOut(nil) }; return "ok"
        case "shot": return await shot(a[1], over: a.count > 2)
        case "film": // film path count ms: pictures one after the other, each with the time since the first
            let c = Int(a[2]) ?? 6, ms = Double(a[3]) ?? 50; let t0 = ProcessInfo.processInfo.systemUptime; var T: [String] = []
            for i in 0..<c { T.append("\(Int((ProcessInfo.processInfo.systemUptime - t0) * 1000))"); _ = await shot(a[1] + String(format: "%02d.png", i)); await rest(ms / 1000) }; return T.joined(separator: " ")
        case "click": guard n.count >= 2 else { return "?" }; let p = pt(n[0], n[1]); mouse(.mouseMoved, p); mouse(.leftMouseDown, p); await rest(0.04); mouse(.leftMouseUp, p); await rest(0.05); return "ok"
        case "right": let p = pt(n[0], n[1]); mouse(.rightMouseDown, p); mouse(.rightMouseUp, p); return "ok"
        case "move": let q = pt(n[0], n[1]); mouse(.mouseMoved, q); if let w = win, let v = w.contentView?.superview?.hitTest(q), let e = NSEvent.mouseEvent(with: .mouseMoved, location: q, modifierFlags: [], timestamp: 0, windowNumber: w.windowNumber, context: nil, eventNumber: 0, clickCount: 0, pressure: 0) { if let o = under, o !== v { o.mouseExited(with: e) }; under = v; v.mouseMoved(with: e); return "\(type(of: v))" }; return "ok"
        case "real": return await shot(a[1], real: true) + " \(NSApp.isActive)"
        case "down": mouse(.leftMouseDown, pt(n[0], n[1])); return "ok"
        case "drag": mouse(.leftMouseDragged, pt(n[0], n[1])); return "ok"
        case "up": mouse(.leftMouseUp, pt(n[0], n[1])); return "ok"
        case "sweep": // sweep x1 y1 x2 y2 seconds: hold and drag
            let k = Int((n.count > 4 ? n[4] : 0.6) * 60); mouse(.leftMouseDown, pt(n[0], n[1])); for i in 1...k { let f = Double(i) / Double(k); mouse(.leftMouseDragged, pt(n[0] + (n[2] - n[0]) * f, n[1] + (n[3] - n[1]) * f)); await rest(1.0 / 60) }; if a.last != "hold" { mouse(.leftMouseUp, pt(n[2], n[3])) }; return "ok"
        case "scroll": // scroll x y dx dy
            guard let w = win, let e = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 2, wheel1: Int32(-n[3]), wheel2: Int32(-n[2]), wheel3: 0) else { return "?" }
            let s = w.convertPoint(toScreen: pt(n[0], n[1])); e.location = CGPoint(x: s.x, y: (NSScreen.screens.first?.frame.height ?? 0) - s.y); if n[2] == 0, let q = sequence(first: w.contentView?.superview?.hitTest(pt(n[0], n[1])) as NSResponder?, next: { $0?.nextResponder.map { $0 } }).lazy.compactMap({ $0 }).prefix(30).first(where: { $0 is NSScrollView }) as? NSScrollView, let d = q.documentView { let c = q.contentView, m = max(0, d.frame.height - c.bounds.height); c.scroll(to: NSPoint(x: c.bounds.origin.x, y: min(m, max(0, c.bounds.origin.y + n[3])))); q.reflectScrolledClipView(c); return "to \(c.bounds.origin.y) of \(m)" }   // behind a locked screen AppKit's own scrolling waits for the screen
            if let x = NSEvent(cgEvent: e) { w.contentView?.superview?.hitTest(pt(n[0], n[1]))?.scrollWheel(with: x) }; return "ok"
        case "key": return key(a.dropFirst().joined(separator: " "))
        case "type": for ch in l.dropFirst(5) { stroke(String(ch), 0, []) ; await rest(0.02) }; return "ok"
        case "js": let p = a[1], code = l.dropFirst(4 + p.count); return await Webs.shared.eval(p, String(code))
        case "page": AppState.shared.go(Tab.allCases.first { $0.word == a[1] } ?? .home, a.count > 2 ? SundialTab.allCases.first { $0.word == a[2] } : nil); return "ok"
        case "co": AppState.shared.company(a[1]); return "ok"
        case "at": let q = AppState.shared; return "\(q.acct.rawValue) \(q.sheet.map { "\($0)" } ?? "-") \(q.tab) \(q.pick ?? "summary") \(q.at)"
        case "pick": AppState.shared.pick = a.count > 1 ? a[1] : nil; return "ok"
        case "menu": return menu(l.dropFirst(5).split(separator: ">").map { $0.trimmingCharacters(in: .whitespaces) })
        case "windows": return NSApp.windows.map { "\($0.identifier?.rawValue ?? "-") \($0.frame) \($0.isVisible) \($0.className)" }.joined(separator: " | ")
        case "mem": var i = task_vm_info_data_t(), k = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / 4); _ = withUnsafeMutablePointer(to: &i) { $0.withMemoryRebound(to: integer_t.self, capacity: Int(k)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &k) } }; return "\(i.phys_footprint / 1_048_576) MB"
        case "lock": Lock.shared.close(); return "ok"
        case "icons": // the icon on the Dock and the one in the menu bar, as they are now
            for (n, i, z) in [("dock", NSApp.applicationIconImage, 256.0), ("bar", BarLabel.logo(false, Sky.shared.night), 128.0), ("bardot", BarLabel.logo(true, Sky.shared.night), 128.0)] { guard let i else { continue }
                let k = i.size.width / i.size.height, r = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(z * k), pixelsHigh: Int(z), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
                NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: r); if n != "dock" { NSColor.gray.setFill(); NSRect(x: 0, y: 0, width: z * k, height: z).fill() }; i.draw(in: NSRect(x: 0, y: 0, width: z * k, height: z)); NSGraphicsContext.restoreGraphicsState()
                try? r.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: a[1] + n + ".png")) }
            return "ok"
        case "unlock": Lock.shared.test(); return "ok"
        case "quit": NSApp.terminate(nil); return ""
        default: return await Extra.run(c, a, l)
        }
    }
    private func menu(_ p: [String]) -> String {
        var m = NSApp.mainMenu, i: NSMenuItem?; for t in p { m?.update(); i = m?.items.first { $0.title == t }; m = i?.submenu }
        guard let x = i, !x.hasSubmenu, let act = x.action else { return "no such item: " + (NSApp.mainMenu?.items.map { $0.title + "[" + ($0.submenu?.items.map { $0.title + ($0.keyEquivalent.isEmpty ? "" : "(\($0.keyEquivalent))") + ($0.isEnabled ? "" : "×") }.joined(separator: ", ") ?? "") + "]" }.joined(separator: " ") ?? "") }
        return "\(NSApp.sendAction(act, to: x.target, from: x))"
    }
    private func key(_ k: String) -> String {
        let p = k.split(separator: "+").map(String.init), f: NSEvent.ModifierFlags = p.dropLast().reduce([]) { $0.union($1 == "cmd" ? .command : $1 == "shift" ? .shift : $1 == "alt" ? .option : .control) }
        let codes: [String: (UInt16, Int)] = ["left": (123, NSLeftArrowFunctionKey), "right": (124, NSRightArrowFunctionKey), "down": (125, NSDownArrowFunctionKey), "up": (126, NSUpArrowFunctionKey), "return": (36, 13), "esc": (53, 27), "space": (49, 32), "tab": (48, 9)]
        let t = p.last ?? ""; if let n = Int(t), (1...5).contains(n) { return stroke(t, UInt16([18, 19, 20, 21, 23][n - 1]), f) }; if let c = codes[t] { return stroke(String(UnicodeScalar(c.1)!), c.0, c.1 > 0xF000 ? f.union([.function, .numericPad]) : f) }
        return stroke(t, 0, f)
    }
    @discardableResult private func stroke(_ s: String, _ code: UInt16, _ f: NSEvent.ModifierFlags) -> String {
        guard let w = NSApp.keyWindow ?? win else { return "no window" }; var r = ""
        for t in [NSEvent.EventType.keyDown, .keyUp] { if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: w.windowNumber, context: nil, characters: f.contains(.shift) ? s.uppercased() : s, charactersIgnoringModifiers: s, isARepeat: false, keyCode: code) { if t == .keyDown, !f.isDisjoint(with: [.command, .option]), Shortcuts.take(e) { r = "taken"; continue }; if t == .keyDown, f.contains(.command), NSApp.mainMenu?.performKeyEquivalent(with: e) ?? false { r = "menu"; continue }; NSApp.sendEvent(e) } }
        return r.isEmpty ? "sent" : r
    }
    /** A picture of the app's own window. The window server's when it gives one, else the window draws itself and the web pages are laid into it. */
    private func shot(_ path: String, over: Bool = false, real: Bool = false) async -> String {
        guard let w = win else { return "no window" }
        typealias F = @convention(c) (CGRect, UInt32, UInt32, UInt32) -> Unmanaged<CGImage>?
        let locked = win?.level.rawValue ?? 0 < 0 || (CGSessionCopyCurrentDictionary() as? [String: Any])?["CGSSessionScreenIsLocked"] as? Bool ?? false   // behind a locked screen the server gives a white sheet
        if real || !locked, let h = dlopen(nil, RTLD_LAZY), let q = dlsym(h, "CGWindowListCreateImage") { let f = unsafeBitCast(q, to: F.self); if let i = f(.null, 8, UInt32(w.windowNumber), 1 | 8)?.takeRetainedValue(), i.width > 100 { return save(i, path, "server") } }
        guard let v = w.contentView?.superview, let r = v.bitmapImageRepForCachingDisplay(in: v.bounds) else { return "no view" }
        v.cacheDisplay(in: v.bounds, to: r); let k = CGFloat(r.pixelsWide) / v.bounds.width
        guard let c = CGContext(data: nil, width: r.pixelsWide, height: r.pixelsHigh, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue), let base = r.cgImage else { return "no context" }
        c.setFillColor(CGColor(srgbRed: 0.0627, green: 0.0667, blue: 0.0745, alpha: 1)); let all = CGRect(x: 0, y: 0, width: r.pixelsWide, height: r.pixelsHigh); c.fill(all); c.draw(base, in: all)
        func webs(_ v: NSView) -> [Web] { v.isHiddenOrHasHiddenAncestor || v.alphaValue == 0 ? [] : (v as? Web).map { [$0] } ?? v.subviews.flatMap(webs) }
        for x in webs(v) where over && Webs.shared.shown(x) {   // the window draws its web pages itself; laid over again, see-through colors would count twice
            let g = WKSnapshotConfiguration(); let vis = x.visibleRect; if vis.isEmpty { continue }; g.rect = vis; g.afterScreenUpdates = false
            if let i = try? await x.takeSnapshot(configuration: g), let ci = i.cgImage(forProposedRect: nil, context: nil, hints: nil) { let o = x.convert(vis, to: nil); c.draw(ci, in: CGRect(x: o.minX * k, y: o.minY * k, width: o.width * k, height: o.height * k)) }
        }
        return c.makeImage().map { save($0, path, "self") } ?? "no image"
    }
    private func save(_ i: CGImage, _ path: String, _ n: String) -> String { guard let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "public.png" as CFString, 1, nil) else { return "no file" }; CGImageDestinationAddImage(d, i, nil); return "\(CGImageDestinationFinalize(d)) \(n) \(i.width)x\(i.height)" }
}
/** What a test of one part needs. */
enum Extra {
    static func run(_ c: String, _ a: [String], _ l: String) async -> String {
        switch c {
        case "keys": // is this window the one that gets keys and presses. "keys on" makes it so inside this app only, nothing comes to the front
            guard let w = NSApp.windows.first(where: { $0.identifier?.rawValue.hasPrefix("main") ?? false }) else { return "?" }; if a.count > 1 { w.becomeKey(); w.becomeMain() }; return "app \(NSApp.isActive) key \(w.isKeyWindow) main \(w.isMainWindow) first \(w.firstResponder.map { "\(type(of: $0))".prefix(50) } ?? "none")"
        case "chain": // chain x y: who gets a scroll there
            guard let w = NSApp.windows.first(where: { $0.identifier?.rawValue.hasPrefix("main") ?? false }), let v = w.contentView?.superview, let x = Double(a[1]), let y = Double(a[2]) else { return "?" }
            var r: NSResponder? = v.hitTest(NSPoint(x: x, y: v.bounds.height - y)), o: [String] = []; while let q = r, o.count < 30 { o.append(q.className.prefix(60) + ((q as? NSScrollView).map { " doc \($0.documentView?.frame.size ?? .zero) at \($0.contentView.bounds.origin)" } ?? "")); r = q.nextResponder }; return o.joined(separator: " > ")
        case "menus": // which menus have a helper that fills them, and what it makes of them
            var o = ["on \(Session.shared.step) shut \(Lock.shared.shut) accts \(AppState.shared.accts) act \(NSApp.activationPolicy().rawValue) hidden \(NSApp.isHidden) active \(NSApp.isActive)"]
            for i in NSApp.mainMenu?.items ?? [] { guard let m = i.submenu else { continue }; let d = m.delegate; let b = m.items.filter(\.isEnabled).count; d?.menuNeedsUpdate?(m); d?.menuWillOpen?(m); m.update(); try? await Task.sleep(for: .milliseconds(80)); o.append("\(i.title): \(d.map { String(describing: type(of: $0)) } ?? "none") \(b)->\(m.items.filter(\.isEnabled).count)"); d?.menuDidClose?(m) }
            return o.joined(separator: " | ")
        case "time": // time sundial planner: from the press until the page itself shows that tab
            let t0 = CACurrentMediaTime(); AppState.shared.go(Tab.allCases.first { $0.word == a[1] } ?? .home, a.count > 2 ? SundialTab.allCases.first { $0.word == a[2] } : nil); if a.count < 3 { return "?" }
            while CACurrentMediaTime() - t0 < 3 { if await Webs.shared.eval("sundial", "document.querySelector('[data-tab]:not([hidden])')?.offsetHeight>200&&document.querySelector('[data-tab]:not([hidden])').dataset.tab") == "Optional(\(a[2]))" { break } }
            return "\(Int((CACurrentMediaTime() - t0) * 1000)) ms"
        case "top": // how high the toolbar is, and where the window's buttons stand
            guard let w = NSApp.windows.first(where: { $0.identifier?.rawValue.hasPrefix("main") ?? false }), let b = w.standardWindowButton(.closeButton), let z = w.standardWindowButton(.zoomButton) else { return "?" }
            let f = b.convert(b.bounds, to: nil), g = z.convert(z.bounds, to: nil); return "bar \(w.frame.height - w.contentLayoutRect.maxY) buttons middle \(w.frame.height - f.midY) from \(f.minX) to \(g.maxX)"
        case "cards": // what every card of Sundial's list says
            let app = AppState.shared; guard let d = Book.model(app.acct) else { return "no model" }; let on = app.moment == .open && Live.shared.now?.today ?? false, raw = a.count > 1, N = d.names.map { raw ? $0 : $0.live(on ? Live.shared.now : nil, app.acct) }, at = Shelf.places(N)
            return N.map { CardD($0, d, at[$0.t]!, today: on && !raw).said }.joined(separator: " ## ")
        case "tree": // what stands in the top strip of the window, and where
            guard let w = NSApp.windows.first(where: { $0.identifier?.rawValue.hasPrefix("main") ?? false }), let up = w.contentView?.superview else { return "?" }; var o: [String] = []
            func go(_ v: NSView, _ d: Int) { let f = v.convert(v.bounds, to: nil), y = w.frame.height - f.maxY; if d < 9, y < 80, v !== w.contentView { o.append(String(repeating: ".", count: d) + v.className.prefix(44) + " \(Int(f.minX)),\(Int(y)) \(Int(f.width))x\(Int(f.height))"); v.subviews.forEach { go($0, d + 1) } } }
            go(up, 0); return o.joined(separator: "\n")
        case "home": let h = HomeModel.shared; return "more \(h.more) shown \(h.shown) rest \(h.rest) cur \(h.cur) t \(h.t) lines \(h.tale.L.map(\.n)) also [\(h.also)]"
        case "big": HomeModel.shared.big(); return "ok"
        case "calls": AppState.shared.calls(); return "ok"
        case "sold": let v = SoldView.shared; if a.count > 1 { if a[1] == "end" { v.open(Int(a[2]) ?? 0) } else { v.turn(Int(a[1]) ?? 0) } }; return "view \(v.view) end \(v.end ?? -1)"
        case "tall": return "\(Webs.shared.tall)"
        default: return "unknown"
        }
    }
}
#endif
