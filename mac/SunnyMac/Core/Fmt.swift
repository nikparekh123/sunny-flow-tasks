// How numbers are written, everywhere: a real minus sign, a plus on gains, one decimal from 1% up and two under 1%.
// His own amounts turn into $••• while amounts are hidden. Percentages, share prices and strikes stay.
import Foundation

enum Fmt {
    nonisolated static let minus = "\u{2212}"
    nonisolated static let dots = "$\u{2022}\u{2022}\u{2022}"
    static var hidden: Bool { AppState.shared.hidden }

    nonisolated private static let whole: NumberFormatter = { let f = NumberFormatter(); f.locale = Locale(identifier: "en_US"); f.numberStyle = .decimal; f.maximumFractionDigits = 0; f.roundingMode = .halfUp; return f }()
    nonisolated static func com(_ v: Double) -> String { whole.string(from: NSNumber(value: v.rounded())) ?? "0" }
    nonisolated static func fix(_ v: Double, _ d: Int) -> String { String(format: "%.\(d)f", v) }   // no locale: with one, the system puts a comma in 1,037.69 and it no longer reads as a number
    /** Halves go up, also under zero, as on the web. */
    nonisolated static func half(_ v: Double) -> Double { (v + 0.5).rounded(.down) }
    nonisolated private static func grouped(_ v: Double, _ d: Int) -> String {
        let t = fix(abs(v), d), p = t.split(separator: ".", maxSplits: 1).map(String.init)
        return com(Double(p[0]) ?? 0) + (p.count > 1 ? "." + p[1] : "")
    }
    nonisolated static func sign(_ v: Double, _ plus: Bool) -> String { v < 0 ? minus : plus && v > 0 ? "+" : "" }
    nonisolated static func short(_ a: Double) -> String {
        if a < 999.5 { return "$" + com(a) }
        if a < 99_950 { return "$" + fix(a / 1000, 1) + "K" }
        if a < 999_500 { return "$" + com(a / 1000) + "K" }
        return "$" + fix(a / 1e6, 2) + "M"
    }
    /** His money, short: $711, $40.9K, $1.32M. */
    static func usd(_ v: Double?, plus: Bool = false) -> String {
        guard let v else { return "" }
        return hidden ? sign(v, plus) + dots : sign(v.rounded(), plus) + short(abs(v))
    }
    /** His money in full: $1,234,567. */
    static func full(_ v: Double?, plus: Bool = false) -> String {
        guard let v else { return "" }
        return hidden ? sign(v, plus) + dots : sign(v.rounded(), plus) + "$" + com(abs(v))
    }
    /** A market amount (never hidden): $412B. */
    nonisolated static func market(_ v: Double) -> String { v >= 1e12 ? "$\(fix(v / 1e12, 1))T" : v >= 1e9 ? "$\(com(v / 1e9))B" : "$\(com(v / 1e6))M" }
    /** A share price: $88.40. */
    nonisolated static func price(_ v: Double?) -> String { v.map { sign($0, false) + "$" + grouped($0, 2) } ?? "" }
    nonisolated static func strike(_ v: Double) -> String { "$" + grouped(v, v.truncatingRemainder(dividingBy: 1) == 0 ? 0 : 2) }
    /** Two prices, the dollar sign once: "$120 to 130". */
    nonisolated static func range(_ a: Double, _ b: Double) -> String { a == b ? strike(a) : strike(a) + " to " + strike(b).dropFirst() }
    /** A percent in percent points (2.1 is 2.1%). */
    nonisolated static func pct(_ v: Double?, plus: Bool = true) -> String {
        guard let v else { return "" }
        let a = abs(v), t = a >= 0.995 ? fix(a, 1) : a < 0.005 ? "0.0" : fix(a, 2)
        return (t == "0.0" ? "" : sign(v, plus)) + t + "%"
    }
    nonisolated static func pct1(_ v: Double?, plus: Bool = true) -> String { v.map { (abs($0) < 0.05 ? "" : sign($0, plus)) + fix(abs($0), 1) + "%" } ?? "" }
    nonisolated static func num(_ v: Double?, plus: Bool = false) -> String { v.map { sign($0.rounded(), plus) + com(abs($0)) } ?? "" }
    /** Words from the server: his own amounts come as {$14.8K}. Hidden, they become $•••. */
    static func words(_ s: String) -> String { glue(say(s, hidden)) }
    /** A sign stays with its amount when a sentence breaks into lines. */
    nonisolated static func glue(_ s: String) -> String { s.replacingOccurrences(of: "+$", with: "+\u{2060}$").replacingOccurrences(of: "\u{2212}$", with: "\u{2212}\u{2060}$") }
    nonisolated static func say(_ s: String, _ hide: Bool) -> String {
        guard s.contains("{") else { return s }
        var out = "", inside = "", on = false
        for c in s {
            if c == "{" { on = true; inside = "" } else if c == "}" && on { on = false; out += hide ? cover(inside) : inside } else if on { inside.append(c) } else { out.append(c) }
        }
        return out + (on ? inside : "")
    }
    nonisolated private static func cover(_ t: String) -> String {
        var out = "", i = t.startIndex
        while i < t.endIndex {
            guard t[i] == "$" else { out.append(t[i]); i = t.index(after: i); continue }
            var j = t.index(after: i)
            while j < t.endIndex, t[j].isNumber || t[j] == "." || t[j] == "," { j = t.index(after: j) }
            if j < t.endIndex, "KMB".contains(t[j]) { j = t.index(after: j) }
            out += dots; i = j
        }
        return out
    }
    nonisolated static func many(_ n: Int, _ one: String, _ more: String) -> String { "\(n) \(n == 1 ? one : more)" }
}

/** A number as a whole one. Something that cannot be worked out (nothing to divide by) is 0, never a crash. */
nonisolated func whole(_ x: Double) -> Int { x.isFinite && abs(x) < 9e15 ? Int(x) : 0 }
nonisolated func whole(_ x: CGFloat) -> Int { whole(Double(x)) }
nonisolated extension String {
    /** "$8.2K · 3.8% this month" without its percent: "$8.2K this month". */
    var noShare: String { guard let a = range(of: " · "), let b = self[a.upperBound...].firstIndex(of: " ") else { return self }; return String(self[..<a.lowerBound] + self[b...]) }
}
