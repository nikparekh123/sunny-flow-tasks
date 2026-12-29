// Only for checking: every position card of an account in one picture. -gallery /path/out.png  -big 1 (larger text)
#if DEBUG
import SwiftUI

enum Gallery {
    static func run() async {
        let A = ProcessInfo.processInfo.arguments; guard let i = A.firstIndex(of: "-gallery"), i + 1 < A.count else { return }
        try? await Task.sleep(for: .seconds(2.2)); let app = AppState.shared, a = app.acct; guard let d = Pages.shared.slot(a, "sundial", SundialModel.self).m else { return }
        let mine0 = MineStore.shared
        if A.contains("-pages") {
            for n in d.names { Pages.shared.warm(a, "company:\(n.t)", CompanyModel.self) }; try? await Task.sleep(for: .seconds(2))
            let W: CGFloat = 335, big = A.contains("-big"), L = d.names.compactMap { n in Pages.shared.slot(a, "company:\(n.t)", CompanyModel.self).m.map { (n.nm, $0) } }; print("GALLERY", L.count)
            for k in 0..<4 {
                let part = L.enumerated().filter { $0.offset % 4 == k }.map(\.element)
                let r = ImageRenderer(content: HStack(alignment: .top, spacing: 16) { ForEach(part, id: \.0) { x in VStack(alignment: .leading, spacing: 20) { Text(x.0).f(.part); CompanyPage.parts(x.1) }.frame(width: W).fixedSize(horizontal: false, vertical: true) } }.padding(16).background(C.page).environment(\.dynamicTypeSize, big ? .xxxLarge : .large).environment(\.colorScheme, .dark).fixedSize())
                r.scale = 1; if let p = r.uiImage?.pngData() { try? p.write(to: URL(fileURLWithPath: A[i + 1].replacingOccurrences(of: ".png", with: "\(k).png"))) }
            }
            return
        }
        if A.contains("-steps") {
            let big = A.contains("-big"), L = d.names.flatMap { n in S1.of(d.steps[n.t], n.t, n.nm, mine0.set[n.t] ?? .none) }.filter { $0.o.state != "covered" && $0.o.state != "none" }
            for k in 0..<2 {
                let part = L.enumerated().filter { $0.offset % 2 == k }.map(\.element)
                let r = ImageRenderer(content: HStack(alignment: .top, spacing: 14) { ForEach(Array(part.enumerated()), id: \.offset) { _, s in VStack(alignment: .leading, spacing: 10) { Text(s.nm).f(.name); StepDetail(s: s, hide: false) }.padding(16).frame(width: 335).fixedSize(horizontal: false, vertical: true).background(C.card, in: RoundedRectangle(cornerRadius: 22)) } }.padding(16).background(C.page).environment(\.dynamicTypeSize, big ? .xxxLarge : .large).environment(\.colorScheme, .dark).fixedSize())
                r.scale = 1; if let p = r.uiImage?.pngData() { try? p.write(to: URL(fileURLWithPath: A[i + 1].replacingOccurrences(of: ".png", with: "\(k).png"))) }
            }
            return
        }
        let big = A.contains("-big"), N = d.names, mine = MineStore.shared, far = Cards.far(N, mine.set, mine.rg), when = "today"
        for (k, from) in stride(from: 0, to: N.count, by: 14).enumerated() {
            let part = Array(N[from..<min(N.count, from + 14)]), cols = Array(repeating: GridItem(.fixed(326), spacing: 14, alignment: .top), count: 7)
            let r = ImageRenderer(content: LazyVGrid(columns: cols, alignment: .leading, spacing: 14) { ForEach(part) { n in
                let st = S1.of(d.steps[n.t], n.t, n.nm, mine.set[n.t] ?? .none)
                VStack(spacing: 10) { PositionCard(i: CardIn(n: n, m: mine.set[n.t] ?? .none, rg: mine.rg, hz: d.hedge, lead: k % 2 == 0 ? .fair : .delta, iv: false, hot: far.contains(n.t), when: when, hide: app.hide)); if !st.isEmpty { StepUnder(A: st, acct: a.rawValue, can: true) {} } }
            } }.padding(14).background(C.page).environment(\.dynamicTypeSize, big ? .xxxLarge : .large).environment(\.colorScheme, .dark).fixedSize())
            r.scale = 1.4; if let p = r.uiImage?.pngData() { try? p.write(to: URL(fileURLWithPath: A[i + 1].replacingOccurrences(of: ".png", with: "\(k).png"))) }
        }
    }
}
#endif
