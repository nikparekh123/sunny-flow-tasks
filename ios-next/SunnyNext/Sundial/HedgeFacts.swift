// The hedge as a card, for the Mac and the phone (this file is the same in both; the web's is HedgeCard.tsx). The numbers come from the server, the words are
// made here. It is no company: it is never counted with them, and it stays out of the bets and the score.
import Foundation

nonisolated struct HedgeC: Sendable, Equatable {
    struct Opt: Sendable, Equatable { let n: Double, k: String, lo: Double, hi: Double, ex: String, p: Double?, d: Double? }
    let tk: String; var px: Double, mv: Double; let sh: Double, avg: Double; var up: Double?, upD: Double?; let o: Opt?; /** what it made on the last session */ var day: Double, d: Double
    /** What it makes when the fund falls 10%, 20% and rises 10%. */ let f10: Double, f20: Double, r10: Double
    /** How much of `loss`, what the companies lose at a fall of 10%, it gives back. */ let cov: Double?, loss: Double?
    /** The day it went on, and all of it since then, closed parts included. */ let since: String?, sum: Double?
    /** `j` is the hedge of Sundial's package. Nothing while nothing is held, or while an older server does not say it yet. */
    init?(_ j: J) {
        let c = j["card"], x = c["o"]; guard c.some, let t = j["tk"].str, c["sh"].d > 0 else { return nil }
        tk = t; px = c["px"].d; mv = c["mv"].d; sh = c["sh"].d; avg = c["avg"].d; up = c["up"].n; upD = c["upD"].n; day = c["day"].d; d = c["d"].d; f10 = c["f10"].d; f20 = c["f20"].d; r10 = c["r10"].d; cov = c["cov"].n; loss = c["loss"].n; since = c["since"].str; sum = c["sum"].n
        o = x.some ? Opt(n: x["n"].d, k: x["k"].s, lo: x["lo"].d, hi: x["hi"].d, ex: x["ex"].s, p: x["g"].some ? x["g"][0].d : nil, d: x["g"].some ? x["g"][1].d : nil) : nil
    }
    /** Does the search mean the hedge? */
    func found(_ q: String) -> Bool { q.isEmpty || tk.lowercased().hasPrefix(q) || "hedge".hasPrefix(q) }
}
/** Every word of the card. `when` is "today", or the weekday of the last session. */
struct HedgeSays: Equatable {
    struct Col: Equatable { let l: String, v: String, s: String, g: String, up: Bool }
    struct Line: Equatable { let l: String, v: String, s: String }
    let name: String, px: String, mv: String, up: Bool, since: String, sinceD: String, gain: Double?, cols: [Col], fall: Line, delta: Line, rows: [Line], /** short, for a list */ held: String, made: Line, rise: Line, cover: Line, all: Line, say: String
    init(_ c: HedgeC, when: String) {
        func k(_ v: Double?) -> String { Fmt.usd(v, plus: true) }
        let o = c.o, what = o == nil || o!.k == "c" ? "calls" : o!.k == "p" ? "puts" : "options", K = o.map { $0.lo == $0.hi ? Fmt.strike($0.lo) : Fmt.range($0.lo, $0.hi) } ?? "", many = o.map { Fmt.num($0.n) } ?? "None"
        name = c.tk; px = Fmt.price(c.px); mv = Fmt.pct1(abs(c.mv), plus: false); up = c.mv >= 0; since = c.up == nil ? "Not in yet" : Fmt.pct1(c.up); sinceD = c.upD == nil ? "" : "(\(k(c.upD)))"; gain = c.up
        made = Line(l: "Made \(when)", v: k(c.day), s: o == nil ? "the short alone" : "both together")
        let first = Col(l: "Short", v: Fmt.num(c.sh), s: "at \(Fmt.price(c.avg))", g: "", up: true), third = Col(l: made.l, v: made.v, s: made.s, g: "", up: true)
        let gain2 = o?.p.map { "\(Fmt.num($0, plus: true))% (\(k(o?.d)))" } ?? ""
        cols = [first, Col(l: what.prefix(1).uppercased() + what.dropFirst() + " bought", v: many, s: o.map { "\(K), \(Days.md($0.ex))" } ?? "", g: gain2, up: (o?.d ?? 0) >= 0), third]
        fall = Line(l: "If \(c.tk) falls 10%", v: k(c.f10), s: "what the hedge gives back"); delta = Line(l: "Delta", v: Fmt.num(c.d), s: o == nil ? "from the short" : "the short and the \(what)")
        let none = c.cov == nil || c.loss == nil; cover = Line(l: "Covers your loss", v: none ? "No loss to cover" : "\(Fmt.num(c.cov))%", s: none ? "" : "of \(Fmt.usd(c.loss))")
        rise = Line(l: "If \(c.tk) rises 10%", v: k(c.r10), s: ""); all = Line(l: c.since.map { "On since \(Days.md($0))" } ?? "All of it so far", v: c.sum == nil ? "Not in yet" : k(c.sum), s: "")
        rows = [cover, Line(l: "If \(c.tk) falls 20%", v: k(c.f20), s: ""), rise, all]
        held = "Short \(Fmt.num(c.sh))" + (o == nil ? "" : ", \(many) \(o!.n == 1 ? String(what.dropLast()) : what) at \(K)")
        say = "Your hedge, \(c.tk). \(up ? "Up" : "Down") \(mv) \(when == "today" ? when : "on \(when)"). \(held). \(since) since sold short. \(made.l) \(made.v). \(fall.l), \(fall.v). \(cover.l) \(cover.v) \(cover.s). \(rise.l), \(rise.v). \(all.l), \(all.v)."
    }
}
