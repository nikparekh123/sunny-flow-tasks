//
//  SundialBoard2.swift
//  Sunny
//
//  The Dec 7 board's data (handoff 2026-12-07 §2, the same reply as the web): one call to the `sundial` edge function
//  per account, {"mode":"board2","account": a | b | ab}, with the signed-in user's token. It carries the name cards, To
//  buy, To sell (every date of the window, sized at once), To close, Working, Banked and each ticker's controls. The
//  server works out every number, word and order; the app lays it out and only picks which date a card has open.
//  Updates (§2.8): every 10 s while the market is open, the Sundial tab is in front and the app is active; cards keep
//  the order they first came in for the session (no moving cards), new ones go to the end.
//  Controls (§3): settings_save {t, size, expiries, account} saves a ticker's Size and Expiries at once (Nik's logins
//  only, the server checks) and answers with this account's board, already re-sized.
//

import SwiftUI
import Observation
import Supabase
import Auth

// MARK: - What the server sends

nonisolated struct SD2: Decodable, Equatable, Sendable {
    let build: String?
    let asOf: String?
    let day: String?
    let dayLab: String?
    let open: Bool?
    let closeMins: Int?
    let finalMins: Int?
    let account: String?
    let who: String?
    let names: [Name]?
    let all: All?
    let toBuy: Buys?
    let toSell: Sells?
    let toClose: Closes?
    let working: Work?
    let banked: Bank?
    let controls: [Ctl]?
    let editor: Bool?
    /// To do and the book (handoff 2026-12-09, SundialQueue.swift): the page since 9 Dec. Older replies have none.
    let q: SDQ?

    struct Safe: Decodable, Equatable, Sendable { let pct: Double; let capped: Bool?; let price: Double?; let under: Bool? }
    struct Earn: Decodable, Equatable, Sendable { let k: String?; let d: String?; let when: String?; let label: String? }
    struct Name: Decodable, Equatable, Sendable {
        let k: String; let name: String?; let full: String?; let account: String?
        let price: Double?; let chg: Double?; let shares: Double?; let shareAvg: Double?; let collected: Double?; let weeksIn: Int?
        let safe: Safe?; let line: Double?; let under: Bool?; let earnings: Earn?
    }
    struct All: Decodable, Equatable, Sendable {
        let names: Int?; let shares: Double?; let collected: Double?; let weeksIn: Int?
        let safeLo: Double?; let safeHi: Double?; let under: Bool?; let earnings: Earn?
    }

    // To buy (§2.4)
    struct Shares: Decodable, Equatable, Sendable { let n: Int; let price: Double; let cost: Double }
    struct Calls: Decodable, Equatable, Sendable { let n: Int; let K: Double; let ex: String; let delta: Double?; let price: Double; let cost: Double }
    struct BuyCard: Decodable, Equatable, Sendable {
        let k: String; let name: String?; let kind: String; let since: String?; let delta: Double?
        let shares: Shares?; let calls: Calls?; let frees: Int?; let title: String?; let line: String?; let sub: String?; let done: Bool?
    }
    struct Buys: Decodable, Equatable, Sendable { let cards: [BuyCard] }

    // To sell (§2.5)
    struct Step: Decodable, Equatable, Sendable {
        let kind: String; let type: String; let n: Int; let K: Double
        let mid: Double?; let credit: Double?; let amount: Double?; let how: String?; let line: String?
        let wait: Bool?; let sold: Int?; let of: Int?; let sizeLine: String?; let keep: Int?
    }
    struct WorkLeg: Decodable, Equatable, Sendable { let type: String; let n: Int; let K: Double; let at: Double?; let now: Double?; let keptPct: Int?; let premium: Double? }
    struct SoldLeg: Decodable, Equatable, Sendable { let type: String; let n: Int; let K: Double; let px: Double; let at: String?; let credit: Double }
    struct CloseLeg: Decodable, Equatable, Sendable { let type: String; let n: Int; let K: Double; let at: Double; let now: Double; let keptPct: Int; let buyBack: Double; let premium: Double; let day: Int? }
    struct BankLeg: Decodable, Equatable, Sendable { let type: String; let n: Int; let K: Double; let kept: Double; let at: Double?; let day: String? }
    struct Note: Decodable, Equatable, Sendable { let tag: String; let text: String }
    struct After: Decodable, Equatable, Sendable { let made: Double; let buyBack: Double; let credit: Double }
    struct Plan: Decodable, Equatable, Sendable { let K: Double?; let mid: Double? }
    struct DateX: Decodable, Equatable, Sendable {
        let ex: String; let lab: String; let made: Double; let status: String; let need: Bool?; let waits: Bool?; let short: Int?
        let steps: [Step]; let working: [WorkLeg]; let soldToday: [SoldLeg]; let closing: [CloseLeg]; let banked: [BankLeg]
        let notes: [Note]; let rounds: Bool?; let after: After?; let plan: Plan?
    }
    struct Size: Decodable, Equatable, Sendable { let key: String; let label: String?; let acts: Bool? }
    struct Rung: Decodable, Equatable, Sendable { let m: Double; let v: Double }
    /// The mood (Nik, 8 Dec 2026): Careful, Normal or Lean in, the size in %, and the reason that set it
    struct Mood: Decodable, Equatable, Sendable { let key: String; let pct: Int; let why: String; let tide: String? }
    struct SellCard: Decodable, Equatable, Sendable {
        let k: String; let name: String?; let hero: Double; let dim: Bool?; let caption: String?; let made: Double
        let dates: [DateX]; let open: Int?; let size: Size?; let up: Double?; let safe: Safe?; let price: Double?
        let ladder: [Rung]?; let deltaSold: Double?; let saleAtUp: Double?; let earnings: Earn?; let mood: Mood?
    }
    struct Drop: Decodable, Equatable, Sendable { let k: String; let name: String?; let at: String?; let line: String?; let n: Int; let K: Double; let ex: String; let mid: Double; let credit: Double }
    struct Sells: Decodable, Equatable, Sendable { let total: Double?; let cards: [SellCard]; let drops: [Drop]? }

    // To close (§2.6)
    struct Resale: Decodable, Equatable, Sendable { let text: String }
    struct CloseCard: Decodable, Equatable, Sendable {
        let k: String; let name: String?; let n: Int; let K: Double; let type: String; let ex: String
        let at: Double?; let now: Double?; let keptPct: Int?; let buyBack: Double?; let kind: String; let due: Bool?
        let day: Int?; let of: Int?; let deadlineMins: Int?; let band: String?; let by: String?; let resale: Resale?
        let itm: Bool?; let price: Double?; let keep: Double?
    }
    struct Closes: Decodable, Equatable, Sendable { let total: Double?; let cards: [CloseCard] }

    // Working and Banked (§2.7)
    struct WorkRow: Decodable, Equatable, Sendable {
        let k: String; let name: String?; let n: Int; let K: Double; let type: String; let ex: String; let lab: String?
        let keptPct: Int; let sd: Double?; let low: Bool?; let itm: Bool?; let toGo: Double?
    }
    struct Work: Decodable, Equatable, Sendable { let total: Double?; let rows: [WorkRow] }
    struct BankL: Decodable, Equatable, Sendable { let qty: Int; let strike: Double; let type: String; let expiry: String; let how: String; let kept: Double }
    struct BankG: Decodable, Equatable, Sendable { let k: String; let name: String?; let total: Double; let legs: [BankL] }
    struct Bank: Decodable, Equatable, Sendable { let total: Double?; let groups: [BankG] }

    // Controls (§3)
    struct Now: Decodable, Equatable, Sendable { let text: String; let sub: String?; let red: Bool? }
    struct Ctl: Decodable, Equatable, Sendable {
        let k: String; let name: String?; let full: String?; let account: String?
        let size: String; let expiries: Int; let note: String?; let dates: [String]?; let line: String?; let at: String?; let now: Now?
        let mood: Mood?
        /// the words under the Size chips when a name's Mood is not the usual ladder (Nike, Alibaba, Lululemon: 50 or 75%)
        let moodWords: String?
    }
}

/// settings_save's answer: this account's board, already re-sized.
nonisolated struct SD2Saved: Decodable, Sendable { let board: SD2? }

// MARK: - The store (one board per account, kept for the session)

@MainActor
@Observable
final class SundialStore2 {
    static let shared = SundialStore2()
    private(set) var boards: [String: SD2] = [:]
    private(set) var failed: Set<String> = []
    /// When each account's board last arrived (the To sell ring counts down from it).
    private(set) var loadedAt: [String: Date] = [:]
    /// The order each card first came in, per section, for the session (§2.8: no moving cards).
    @ObservationIgnored private var seen: [String: Int] = [:]

    func board(_ acct: String) -> SD2? { boards[acct] }
    /// A card's place: the order it first showed in; a new card goes to the end.
    func rank(_ key: String) -> Int { seen[key] ?? Int.max }
    static func every(_ b: SD2?) -> Duration { b?.open == true ? .seconds(10) : .seconds(60) }

    func load(_ acct: String) async {
        do {
            let b = try await Self.fetch(acct)
            put(acct, b)
            failed.remove(acct)
        } catch {
            if !(error is CancellationError) { failed.insert(acct) }
        }
    }

    /// Size and Expiries for one ticker (§3.3): saved at once; the reply is this account's board, re-sized.
    func save(_ t: String, size: String, expiries: Int, acct: String) async -> Bool {
        #if DEBUG && targetEnvironment(simulator)
        // saved replies: wait as the server does, then lay the pick into the saved board's controls
        if let dir = Self.fixtureDir {
            try? await Task.sleep(for: .milliseconds(600))
            let url = dir.appendingPathComponent("board2-\(acct).json")
            guard var o = (try? JSONSerialization.jsonObject(with: Data(contentsOf: url))) as? [String: Any],
                  var cs = o["controls"] as? [[String: Any]], let i = cs.firstIndex(where: { $0["k"] as? String == t }) else { return false }
            let words = ["mood": "Mood", "1/3": "35% size", "1/2": "50% size", "3/4": "75% size", "full": "100% size", "0.75sd": "0.75 SD size"]
            cs[i]["size"] = size; cs[i]["expiries"] = expiries; cs[i]["at"] = ISO8601DateFormatter().string(from: .now)
            cs[i]["line"] = "\(words[size] ?? size) · \(expiries) expiries"
            o["controls"] = cs
            guard let d = try? JSONSerialization.data(withJSONObject: o), let b = try? await Self.decode(d) else { return false }
            try? d.write(to: url)
            put(acct, b)
            return true
        }
        #endif
        do {
            let d = try await Self.post(["mode": "settings_save", "t": t, "size": size, "expiries": expiries, "account": acct])
            let r = try await Task.detached(priority: .userInitiated) { try JSONDecoder().decode(SD2Saved.self, from: d) }.value
            if let b = r.board { put(acct, b) }
            return true
        } catch { return false }
    }

    /// Placed, Undo, Keep waiting or Not placed on a To do row (handoff 2026-12-09 §3.5): saved on the server so the
    /// phone and the web agree; the reply is this account's board, already rebuilt. `snap` is the row as it showed.
    func placed(_ key: String, act: String, row: SDQ.Row, acct: String) async -> Bool {
        let snap = (try? JSONSerialization.jsonObject(with: JSONEncoder().encode(row))) ?? [:]
        #if DEBUG && targetEnvironment(simulator)
        // saved replies: wait as the server does, then set the row's state in the saved board
        if let dir = Self.fixtureDir {
            try? await Task.sleep(for: .milliseconds(500))
            let url = dir.appendingPathComponent("board2-\(acct).json")
            guard var o = (try? JSONSerialization.jsonObject(with: Data(contentsOf: url))) as? [String: Any],
                  var q = o["q"] as? [String: Any], var rows = q["rows"] as? [[String: Any]],
                  let i = rows.firstIndex(where: { $0["key"] as? String == key }) else { return false }
            switch act {
            case "place": rows[i]["state"] = "wait"; rows[i]["placedAt"] = SDF.time(.now); rows[i]["placedIso"] = ISO8601DateFormatter().string(from: .now); rows[i]["again"] = false
            case "keep": rows[i]["state"] = "wait"; rows[i]["again"] = true
            default: rows[i]["state"] = "todo"; rows[i]["placedAt"] = nil
            }
            q["rows"] = rows; o["q"] = q
            guard let d = try? JSONSerialization.data(withJSONObject: o), let b = try? await Self.decode(d) else { return false }
            try? d.write(to: url)
            put(acct, b)
            return true
        }
        #endif
        do {
            let d = try await Self.post(["mode": "placed", "key": key, "act": act, "snap": snap, "account": acct])
            let r = try await Task.detached(priority: .userInitiated) { try JSONDecoder().decode(SD2Saved.self, from: d) }.value
            if let b = r.board { put(acct, b) }
            return true
        } catch { return false }
    }

    private func put(_ acct: String, _ b: SD2) {
        loadedAt[acct] = .now
        for c in b.toBuy?.cards ?? [] { note("buy|\(c.k)|\(c.kind)") }
        for c in b.toSell?.cards ?? [] { note("sell|\(c.k)") }
        for c in b.toClose?.cards ?? [] { note("close|\(Self.closeKey(c))") }
        if boards[acct] != b { boards[acct] = b }
    }
    private func note(_ k: String) { if seen[k] == nil { seen[k] = seen.count } }
    static func closeKey(_ c: SD2.CloseCard) -> String { "\(c.k)|\(c.kind)|\(c.K)|\(c.type)|\(c.ex)" }

    #if DEBUG && targetEnvironment(simulator)
    /// Screens checked without signing in: `-sundialDir <dir>` reads <dir>/board2-<acct>.json, saved replies.
    static let fixtureDir: URL? = {
        let a = ProcessInfo.processInfo.arguments
        guard let i = a.firstIndex(of: "-sundialDir"), i + 1 < a.count else { return nil }
        return URL(fileURLWithPath: a[i + 1])
    }()
    #endif

    private static func fetch(_ acct: String) async throws -> SD2 {
        #if DEBUG && targetEnvironment(simulator)
        if let dir = fixtureDir { return try await decode(try Data(contentsOf: dir.appendingPathComponent("board2-\(acct).json"))) }
        #endif
        return try await decode(try await post(["mode": "board2", "account": acct]))
    }
    private static func post(_ body: [String: Any]) async throws -> Data {
        var r = URLRequest(url: URL(string: Secrets.supabaseURL + "/functions/v1/sundial")!, timeoutInterval: 30)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.setValue(Secrets.supabasePublishableKey, forHTTPHeaderField: "apikey")
        let token = try await SupabaseService.client.auth.session.accessToken
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        r.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (d, resp) = try await URLSession.shared.data(for: r)
        guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return d
    }
    nonisolated private static func decode(_ data: Data) async throws -> SD2 {
        try await Task.detached(priority: .userInitiated) { try JSONDecoder().decode(SD2.self, from: data) }.value
    }
}
