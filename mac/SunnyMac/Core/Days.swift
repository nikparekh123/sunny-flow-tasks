// The exchange's calendar, worked out from its own rules, and which part of the day it is. All New York time.
import Foundation

nonisolated enum Moment: String, Sendable { case pre, open, post, weekend }
nonisolated enum Phase: String, Sendable { case pre, first, open, day, mid, late, soon, close, rest }

nonisolated enum Days {
    static let cal: Calendar = { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "America/New_York")!; c.locale = Locale(identifier: "en_US_POSIX"); return c }()
    static let wdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], wlong = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    static let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], mlong = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

    /** A day in New York, as numbers. */
    struct D: Hashable, Sendable {
        var y: Int, m: Int, d: Int
        init(_ y: Int, _ m: Int, _ d: Int) { self.y = y; self.m = m; self.d = d }
        init(_ t: Date) { let c = Days.cal.dateComponents([.year, .month, .day], from: t); self.init(c.year!, c.month!, c.day!) }
        init?(iso: String) { let p = iso.prefix(10).split(separator: "-").compactMap { Int($0) }; guard p.count == 3 else { return nil }; self.init(p[0], p[1], p[2]) }
        /** Days since 1 January 1970, by the civil calendar: no formatter, no time zone. */
        var n: Int { let yy = m <= 2 ? y - 1 : y, e = (yy >= 0 ? yy : yy - 399) / 400, o = yy - e * 400, dy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1; return e * 146097 + o * 365 + o / 4 - o / 100 + dy - 719468 }
        init(n: Int) { let z = n + 719468, e = (z >= 0 ? z : z - 146096) / 146097, o = z - e * 146097, yo = (o - o / 1460 + o / 36524 - o / 146096) / 365, dy = o - (365 * yo + yo / 4 - yo / 100), mp = (5 * dy + 2) / 153, mm = mp < 10 ? mp + 3 : mp - 9; self.init(yo + e * 400 + (mm <= 2 ? 1 : 0), mm, dy - (153 * mp + 2) / 5 + 1) }
        /** 0 is Sunday. */
        var w: Int { ((n + 4) % 7 + 7) % 7 }
        func plus(_ k: Int) -> D { D(n: n + k) }
        var iso: String { String(format: "%04d-%02d-%02d", y, m, d) }
        var md: String { "\(Days.months[m - 1]) \(d)" }
        var wmd: String { "\(Days.wdays[w]), \(md)" }
        var mdy: String { "\(md) \u{2019}\(String(format: "%02d", y % 100))" }
        var my: String { "\(Days.months[m - 1]) \(y)" }
    }
    static func md(_ iso: String) -> String { D(iso: iso)?.md ?? "" }
    static func wmd(_ iso: String) -> String { D(iso: iso)?.wmd ?? "" }
    static func mdy(_ iso: String) -> String { D(iso: iso)?.mdy ?? "" }

    private static func nth(_ y: Int, _ m: Int, _ wd: Int, _ k: Int) -> D { let a = D(y, m, 1); return D(y, m, 1 + (wd - a.w + 7) % 7 + (k - 1) * 7) }
    private static func easter(_ y: Int) -> D { let a = y % 19, b = y / 100, c = y % 100, d = b / 4, e = b % 4, f = (b + 8) / 25, g = (b - f + 1) / 3, h = (19 * a + b - d - g + 15) % 30, i = c / 4, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = (a + 11 * h + 22 * l) / 451, n = h + l - 7 * m + 114; return D(y, n / 31, n % 31 + 1) }
    /** The holiday on a day, long and short name. */
    static func holiday(_ q: D) -> (String, String)? {
        func obs(_ m: Int, _ d: Int) -> D? { let x = D(q.y, m, d); if x.w == 6 { return m == 1 ? nil : x.plus(-1) }; return x.w == 0 ? x.plus(1) : x }
        if q == obs(1, 1) { return ("New Year\u{2019}s Day", "New Year\u{2019}s") }
        if q == nth(q.y, 1, 1, 3) { return ("Martin Luther King Day", "MLK Day") }
        if q == nth(q.y, 2, 1, 3) { return ("Presidents\u{2019} Day", "Presidents\u{2019} Day") }
        if q == easter(q.y).plus(-2) { return ("Good Friday", "Good Friday") }
        let last = D(q.y, 5, 31); if q == last.plus(-((last.w + 6) % 7)) { return ("Memorial Day", "Memorial Day") }
        if q == obs(6, 19) { return ("Juneteenth", "Juneteenth") }
        if q == obs(7, 4) { return ("the Fourth of July", "July 4th") }
        if q == nth(q.y, 9, 1, 1) { return ("Labor Day", "Labor Day") }
        if q == nth(q.y, 11, 4, 4) { return ("Thanksgiving", "Thanksgiving") }
        if q == obs(12, 25) { return ("Christmas", "Christmas") }
        return nil
    }
    static func early(_ q: D) -> Bool { if q == nth(q.y, 11, 4, 4).plus(1) { return true }; return ((q.m == 7 && q.d == 3) || (q.m == 12 && q.d == 24)) && q.w > 0 && q.w < 6 && holiday(q) == nil }
    static func shut(_ q: D) -> Bool { q.w == 0 || q.w == 6 || holiday(q) != nil }
    static func next(_ q: D) -> D { var d = q.plus(1); while shut(d) { d = d.plus(1) }; return d }
    /** The first day of his accounts here. */
    static let start = D(2026, 9, 1)
    /** "Sep 1": the last time it was that day. */
    static func back(_ t: String) -> D? { let p = t.split(separator: " "); guard p.count == 2, let m = months.firstIndex(of: String(p[0])), let d = Int(p[1]) else { return nil }; let q = D(Days.now()), x = D(q.y, m + 1, d); return x.n > q.n ? D(q.y - 1, m + 1, d) : x }
    static func prev(_ q: D) -> D { var d = q.plus(-1); while shut(d) { d = d.plus(-1) }; return d }
    static func mins(_ t: Date) -> Int { let c = cal.dateComponents([.hour, .minute], from: t); return c.hour! * 60 + c.minute! }

    /** Before the open, market hours, after the close (until 4:00 AM the next trading day), or the weekend and holidays. */
    static func moment(_ t: Date = now()) -> Moment {
        let q = D(t), m = mins(t)
        if m < 240 { if shut(q) { return .weekend }; return shut(q.plus(-1)) ? .weekend : .post }
        if shut(q) { return .weekend }
        return m < 570 ? .pre : m < (early(q) ? 780 : 960) ? .open : .post
    }
    /** What Home's big chart is about at this minute (Nik, 29 December 2026), the same rule as the web (src/app/lib/days.ts `phase`): before the
     *  open · the first five minutes, only his account · until 10:00, only this morning · today's stories · half the day, 12:30 to 12:45
     *  (11:00 to 11:15 on a short day) · twenty minutes after the bell, how the day went · the evening, the night, weekends and holidays. */
    static func phase(_ t: Date = now()) -> Phase {
        let m = moment(t), n = mins(t), end = early(D(t)) ? 780 : 960, half = (570 + end) / 2
        switch m { case .pre: return .pre; case .weekend: return .rest; case .post: return n >= end && n < end + 20 ? .close : .rest
        case .open: return n < 575 ? .first : n < 600 ? .open : n >= half - 15 && n < half ? .mid : n >= end - 15 ? .soon : n >= end - 30 ? .late : .day }
    }
    /** "closes in 9:42" in the last ten minutes, else nothing. */
    static func left(_ t: Date = now()) -> String {
        let q = D(t), c = cal.dateComponents([.hour, .minute, .second], from: t), s = (early(q) ? 13 : 16) * 3600 - c.hour! * 3600 - c.minute! * 60 - c.second!
        return !shut(q) && s > 0 && s <= 600 ? "closes in \(s / 60):\(String(format: "%02d", s % 60))" : ""
    }
    static func today() -> String { D(now()).iso }
    static func weekday(_ iso: String) -> String { D(iso: iso).map { wlong[$0.w] } ?? "" }
    static func clock(_ t: Date) -> String { let c = cal.dateComponents([.hour, .minute], from: t); return "\((c.hour! + 11) % 12 + 1):\(String(format: "%02d", c.minute!)) \(c.hour! < 12 ? "AM" : "PM")" }
    /** Snow: December to February, while the market is closed. */
    static func snowy(_ t: Date = now()) -> Bool { let m = D(t).m; return (m == 12 || m <= 2) && moment(t) == .weekend }

    enum Odd: Sendable { case holiday(n: String, s: String, op: String, last: String), early, tomorrow(n: String, s: String, w: String, op: String) }
    /** An unusual day: a holiday, an early close, or closed tomorrow. */
    static func odd(_ m: Moment, _ t: Date = now()) -> Odd? {
        let q = D(t)
        if let h = holiday(q) { return .holiday(n: h.0, s: h.1, op: "\(wdays[next(q).w]) 9:30", last: wlong[prev(q).w]) }
        if q.w == 0 || q.w == 6 { return nil }
        if early(q), m != .post, mins(t) < 780 { return .early }
        var d = q.plus(1); while d.w == 0 || d.w == 6 { d = d.plus(1) }
        if let h = holiday(d), m != .pre, m != .weekend { return .tomorrow(n: h.0, s: h.1, w: q.w == 5 ? wlong[d.w] : "tomorrow", op: "\(wdays[next(d).w]) 9:30") }
        return nil
    }
    private static let isoA: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f }()
    private static let isoB = ISO8601DateFormatter()
    static func date(_ iso: String) -> Date? {
        if let d = isoB.date(from: iso) { return d }
        // the database writes six decimals, the formatter reads three
        if let dot = iso.firstIndex(of: "."), let end = iso[dot...].firstIndex(where: { "+-Z".contains($0) }) { return isoB.date(from: String(iso[..<dot]) + String(iso[end...])) }
        return isoA.date(from: iso)
    }
    /** Now, or the fixed time given when the app is started for a test. */
    static func now() -> Date { Debug.now() }
}
