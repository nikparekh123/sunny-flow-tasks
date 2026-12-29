// The once-a-second stream of prices. The price gate keeps the newest quote of every option he holds and sends what changed, once a second.
// The app knocks with his own sign-in, the key of the price feed never leaves the server. While there is no stream, or it stops, the app reads
// the two small tables instead (Live.swift), so nothing on the page depends on it.
import Foundation

final class LiveStream {
    struct Beat: Sendable { let at: Date, shares: [String: Double], options: [Contract: Double] }
    /** Where the stream is. Empty until it is switched on: then the app looks for it at every opening of the market. */
    static var address: URL? { (Debug.stream ?? UserDefaults.standard.string(forKey: "stream")).flatMap { $0.isEmpty ? nil : URL(string: $0) } }
    private let url: URL, want: [Contract], hear: (Beat) -> Void
    private var task: Task<Void, Never>?, last = Date.distantPast
    /** Something came in the last four seconds. */
    var good: Bool { Date().timeIntervalSince(last) < 4 }
    init(_ u: URL, _ w: [Contract], _ h: @escaping (Beat) -> Void) { url = u; want = w; hear = h }
    func go() {
        task = Task { [weak self] in
            var wait = 1.0
            while !Task.isCancelled, let s = self {
                do { try await s.read(); wait = 1 } catch { wait = min(60, wait * 2) }
                try? await Task.sleep(for: .seconds(wait))
            }
        }
    }
    func stop() { task?.cancel(); task = nil }
    /** Lines of the kind `data: {"at":…,"s":{"QQQ":676.3},"o":[["QQQ","P",690,"2027-03-19",12.4]]}`. Which options it wants goes with the knock. */
    private func read() async throws {
        guard let t = await API.shared.pass() else { throw URLError(.userAuthenticationRequired) }
        var r = URLRequest(url: url); r.httpMethod = "POST"; r.httpBody = try JSONSerialization.data(withJSONObject: ["o": want.map { [$0.t, $0.put ? "P" : "C", $0.k, $0.e] as [Any] }]); r.timeoutInterval = 20; r.setValue("Bearer \(t)", forHTTPHeaderField: "Authorization"); r.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        let (bytes, x) = try await URLSession.shared.bytes(for: r); guard (x as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        for try await l in bytes.lines where l.hasPrefix("data:") {
            if let b = await Self.turn(String(l.dropFirst(5))) { last = Date(); hear(b) }
        }
    }
    @concurrent nonisolated private static func turn(_ l: String) async -> Beat? {
        guard let j = J(data: Data(l.utf8)) else { return nil }
        var o: [Contract: Double] = [:]; for x in j["o"].a { o[Contract(t: x[0].s, put: x[1].s == "P", k: x[2].d, e: x[3].s)] = x[4].d }
        return Beat(at: Date(timeIntervalSince1970: j["at"].d / 1000), shares: j["s"].o.mapValues(\.d), options: o)
    }
}
