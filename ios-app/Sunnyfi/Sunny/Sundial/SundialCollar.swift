//
//  SundialCollar.swift
//  Sunny
//
//  The collar page's data (handoff 2026-12-16, the same reply as the web's Collar.tsx): one call to the `sundial` edge
//  function per account, {"mode":"collar","account": a | b | ab}, with the signed-in user's token. The server works out
//  every number (the book, Max loss, Put cost, Calls kept, Real bets and their yesterday, each name's move, cells, facts,
//  ten days and why, Allocation's shares, groups and read, and the book metrics); the app words it and lays it out.
//  Info only: nothing here sizes or places a trade.
//  Updates: on appear and on an account change, then every 15 s while the market is open (60 s when it is shut), only
//  while the Sundial tab is in front and the app is active. The model (sorted lists, the tree map) is built once per
//  reply, off the main thread, never in a body.
//

import SwiftUI
import Observation
import Supabase
import Auth

// MARK: - What the server sends

nonisolated struct SCReply: Decodable, Equatable, Sendable {
    let build: String?
    let at: String?
    let day: String?
    let acct: String?
    let label: String?
    /// open, closed, premarket, holiday, weekend
    let state: String?
    let sess: String?
    let prev: String?
    let syncAt: String?
    let book: Book?
    let kpi: Kpi?
    let metrics: Metrics?
    let names: [Name]?
    let groups: [Group]?
    let read: String?

    struct Book: Decodable, Equatable, Sendable { let value: Double?; let change: Double?; let pct: Double? }
    struct Kpi: Decodable, Equatable, Sendable {
        struct ML: Decodable, Equatable, Sendable { let v: Double?; let was: Double?; let gone: Double?; let gonePct: Double? }
        struct PC: Decodable, Equatable, Sendable { let v: Double?; let was: Double?; let worth: Double? }
        struct CK: Decodable, Equatable, Sendable { let v: Double?; let was: Double?; let worth: Double?; let worthWas: Double? }
        struct RB: Decodable, Equatable, Sendable { let v: Double?; let was: Double?; let corr: Double?; let corrWas: Double? }
        let maxLoss: ML?; let putCost: PC?; let callsKept: CK?; let bets: RB?
    }
    struct Metrics: Decodable, Equatable, Sendable {
        struct Cov: Decodable, Equatable, Sendable { let putCost: Double?; let maxLoss: Double? }
        struct End: Decodable, Equatable, Sendable { let t: String; let name: String; let ex: String }
        struct Corr: Decodable, Equatable, Sendable { let avg: Double?; let equal: Double?; let size: Double? }
        struct Ratio: Decodable, Equatable, Sendable { let shares: Double?; let calls: Double? }
        struct Cover: Decodable, Equatable, Sendable { let puts: Double?; let shares: Double? }
        let maxLoss: Double?; let noFloor: Double?; let putCost: Double?; let callsKept: Double?
        let covered: Cov?; let drop10: Double?; let floorEnds: [End]?; let corr: Corr?; let callsRatio: Ratio?; let putCover: Cover?
    }
    struct Soon: Decodable, Equatable, Sendable { let n: Double; let ex: String }
    struct Why: Decodable, Equatable, Sendable { let head: String?; let sub: String? }
    struct Day: Decodable, Equatable, Sendable { let d: String; let r: Double }
    struct Name: Decodable, Equatable, Sendable {
        let t: String; let name: String
        let price: Double?; let move: Double?
        let shares: Double?; let callsSold: Double?; let callsBought: Double?; let puts: Double?; let putsNeed: Double?; let putsSoon: Soon?
        let up5: Double?; let offHigh: Double?
        let fair: Double?; let buyBelow: Double?; let noFair: String?; let pe: Double?; let noPe: String?
        let sector: String?; let iv1y: Double?
        let cost: Double?; let avgCost: Double?; let since: Double?; let sinceUsd: Double?
        let callsCost: Double?; let callsSince: Double?
        let putCost: Double?; let putWorth: Double?; let soldIn: Double?; let covered: Double?
        let why: Why?; let days: [Day]?
        let money: Double?; let moneyBuy: Double?; let risk: Double?; let sectorShare: Double?; let sectorPeers: [String]?

        var mv: Double { move ?? 0 }
        var sh: Double { shares ?? 0 }
        var sold: Int { Int(callsSold ?? 0) }
        var bought: Int { Int(callsBought ?? 0) }
        /// Bought calls only: no shares held (Uber).
        var callsOnly: Bool { sh == 0 && bought > 0 }
    }
    struct Group: Decodable, Equatable, Sendable { let id: String; let label: String; let names: [String]; let sub: String? }
}

// MARK: - The model (built once per reply)

nonisolated struct SCModel: Equatable, Sendable {
    let r: SCReply
    /// Up (largest move first) and Down (largest fall first); every name is in one of the two.
    let ups: [SCReply.Name]
    let dns: [SCReply.Name]
    /// Allocation's names: shares held, largest now first, then calls only by risk; colour follows the name.
    let alloc: [Tile]
    /// The tree map, laid out at the design's phone width (318) and scaled to the card's width when drawn. More than eight
    /// names cannot all be labelled in one map, so it splits in two (16 Dec evening handoff): the largest six in 318 × 210,
    /// then the rest in 318 × 300, each filling its own box. `split` is how many tiles go in the first map.
    let boxes: [CGRect]
    let boxes2: [CGRect]
    let split: Int

    struct Tile: Equatable, Sendable, Identifiable {
        let n: SCReply.Name
        let now: Double, buy: Double, risk: Double
        /// 0-7: one of the eight hues; else the greys alternate (-1, -2)
        let hue: Int
        var id: String { n.t }
    }

    static let tmW: CGFloat = 318, tmH: CGFloat = 250, tmH1: CGFloat = 210, tmH2: CGFloat = 300

    init(_ r: SCReply) {
        self.r = r
        let ns = r.names ?? []
        ups = ns.filter { $0.mv >= 0 }.sorted { $0.mv > $1.mv }
        dns = ns.filter { $0.mv < 0 }.sorted { $0.mv < $1.mv }
        let held = ns.filter { ($0.money ?? 0) > 0 }.sorted { ($0.money ?? 0) != ($1.money ?? 0) ? ($0.money ?? 0) > ($1.money ?? 0) : ($0.risk ?? 0) > ($1.risk ?? 0) }
        let rest = ns.filter { !(($0.money ?? 0) > 0) }.sorted { ($0.risk ?? 0) > ($1.risk ?? 0) }
        alloc = (held + rest).enumerated().map { i, n in
            Tile(n: n, now: n.money ?? 0, buy: n.moneyBuy ?? 0, risk: n.risk ?? 0,
                 hue: i < held.count && i < 8 ? i : (i % 2 == 1 ? -2 : -1))
        }
        let sh = alloc.filter { $0.now > 0 }.map(\.now)
        if sh.count > 8 {
            split = 6
            boxes = Self.squarify(Array(sh.prefix(6)), Self.tmW, Self.tmH1)
            boxes2 = Self.squarify(Array(sh.dropFirst(6)), Self.tmW, Self.tmH2)
        } else {
            split = sh.count
            boxes = Self.squarify(sh, Self.tmW, Self.tmH)
            boxes2 = []
        }
    }

    /// Squarified, largest first (§5.1), the web's squarify.
    static func squarify(_ vals: [Double], _ W: CGFloat, _ H: CGFloat) -> [CGRect] {
        let tot = max(vals.reduce(0, +), 1e-9)
        let ar = vals.map { CGFloat($0 / tot) * W * H }
        var out = [CGRect](repeating: .zero, count: ar.count)
        var x: CGFloat = 0, y: CGFloat = 0, w = W, h = H, i = 0
        func worst(_ row: [CGFloat], _ side: CGFloat) -> CGFloat {
            let s = row.reduce(0, +), mx = row.max() ?? 0, mn = row.min() ?? 1
            return max(side * side * mx / (s * s), s * s / (side * side * mn))
        }
        while i < ar.count {
            let side = min(w, h)
            var row = [ar[i]], j = i + 1
            while j < ar.count && worst(row + [ar[j]], side) <= worst(row, side) { row.append(ar[j]); j += 1 }
            let s = row.reduce(0, +), th = s / side
            var off: CGFloat = 0
            for (k, a) in row.enumerated() {
                let len = a / th
                out[i + k] = w >= h ? CGRect(x: x, y: y + off, width: th, height: len) : CGRect(x: x + off, y: y, width: len, height: th)
                off += len
            }
            if w >= h { x += th; w -= th } else { y += th; h -= th }
            i = j
        }
        return out
    }
}

// MARK: - The store (one reply per account, kept for the session)

@MainActor
@Observable
final class SundialCollarStore {
    static let shared = SundialCollarStore()
    private(set) var models: [String: SCModel] = [:]
    private(set) var failed: Set<String> = []

    func model(_ acct: String) -> SCModel? { models[acct] }
    static func every(_ m: SCModel?) -> Duration { m?.r.state == "open" ? .seconds(15) : .seconds(60) }

    func load(_ acct: String) async {
        do {
            let m = try await Self.fetch(acct)
            if models[acct] != m { models[acct] = m }
            failed.remove(acct)
        } catch {
            if !(error is CancellationError) { failed.insert(acct) }
        }
    }

    #if DEBUG && targetEnvironment(simulator)
    /// Screens checked without signing in: `-sundialDir <dir>` reads <dir>/collar-<acct>.json, saved replies.
    static let fixtureDir: URL? = {
        let a = ProcessInfo.processInfo.arguments
        guard let i = a.firstIndex(of: "-sundialDir"), i + 1 < a.count else { return nil }
        return URL(fileURLWithPath: a[i + 1])
    }()
    #endif

    private static func fetch(_ acct: String) async throws -> SCModel {
        #if DEBUG && targetEnvironment(simulator)
        if let dir = fixtureDir { return try await decode(try Data(contentsOf: dir.appendingPathComponent("collar-\(acct).json"))) }
        #endif
        var r = URLRequest(url: URL(string: Secrets.supabaseURL + "/functions/v1/sundial")!, timeoutInterval: 40)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.setValue(Secrets.supabasePublishableKey, forHTTPHeaderField: "apikey")
        let token = try await SupabaseService.client.auth.session.accessToken
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        r.httpBody = try JSONSerialization.data(withJSONObject: ["mode": "collar", "account": acct])
        let (d, resp) = try await URLSession.shared.data(for: r)
        guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try await decode(d)
    }
    nonisolated private static func decode(_ data: Data) async throws -> SCModel {
        try await Task.detached(priority: .userInitiated) { SCModel(try JSONDecoder().decode(SCReply.self, from: data)) }.value
    }
}
