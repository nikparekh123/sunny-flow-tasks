# Sundial 1.0

The selling engine. Agreed with Nik on 25 Nov 2026, one rule at a time. Names: **NVDA and SpaceX (SPCX), both in
book N**, same rules for both (Nik, 25 Nov). **SPY joined book N on 8 Dec 2026** (Nik: "SPY in book N"): the NVDA
rules at the money, a +10% test, no puts, no big drop, no earnings. The rest of the names come after.

**How it works, for Nik:** `public/sundial/how.html` (sunnyfi.co/sundial/how.html), opened by the i next to "Sundial"
on the Sundial tab and the Home card, app and web. **Change it in the same commit as any rule here.**

**No rolls anywhere** (Nik, 27 Nov 2026: "I thought we agreed not to roll"): Home's Sundial card shows only legs in the
money (flagged) and the delta lines; sunny-home never sends a 'roll' status.

**Nik decides what to buy** (shares, calls, puts) and how much. **Sundial decides what to sell**: how many calls and
puts, on which expiry, at which strike. On the buy side it only says when (rally or dip) and shows the Floor's worst
case (rules 14 to 19).

**The page (handoff 2026-12-09, web and app).** Sundial is one list, top to bottom: a stamp that says how far IBKR
has caught up ("Knows your trades up to 10:55 AM, IBKR checked 12:20 PM"), **To do** (one row per name per action,
each with a Placed button), **Expiring today** (on an expiry day, legs out of the money and what they keep), **The
book** (one row per name: Safe to, why it is or is not in To do, Working, Seen; the name opens its facts and its
settings) and **Banked this week**. A row's life: to do, then Placed (waiting, saved in `sundial_placed`), then a
green tick when IBKR shows the trade, then it folds away. Placed and not seen after 10 minutes turns red ("Keep
waiting" or "Not placed"); IBKR not checked for 11 minutes shows "IBKR behind". Nik's answers (9 Dec 2026): the
Friday names sell one Friday at a time; under the Safe to line, sell what fits now with a red Buy row first; each
name has its own Safe to line; puts get their own row after the calls, with their own dates and Placed (first on the
same row; Nik changed it the same day on seeing TLT's "Sell 12 calls + 10 puts": "Keep puts separate"); SPY keeps 3 expiries; the phone's stamp
scrolls. Every ladder shows the same book as the Safe to beside it: the book as it stands in The book and on a
buy-back, after the sale on a sale row, after the buy on a buy row. A "+" after Safe to (+22%+) means the check
ran out of room before any loss.

---

## Calls

1. **When and which expiry: the slots** (Nik, 1 Dec 2026: "You have to time the expiry, not the notification").
   Each name keeps up to Expiries open expiries with sales on them: 3 for NVDA, SpaceX and TLT, 1 for the Friday names.
   An expiry holds its slot while any sold leg on it is open; one expiring today lets go at 3:45 PM if out of the
   money (in the money it is in Close from 3:30 PM and lets go once bought back). A buy-back, early or not, frees
   the slot at once. With a slot free, any day and hour, To sell shows the sale, sized by the +20% test against the
   book as it stands and worked out again every minute. **The Friday names: this Friday unless too close** (Nik,
   7 Dec 2026, after BABA showed Dec 18 on a Monday: "This Friday unless too close"): the nearest Friday at least 2
   trading days away with no calls sold on it. Mon, Tue and Wed sell this Friday; Thu and Fri sell next Friday. (Until
   7 Dec 2026: the first Friday a week out or more, so a Monday with nothing open sold 11 days out.) **NVDA, SpaceX and TLT: the next three** (Nik, 7 Dec 2026: "think about it as the next
   three expiries always"; "If it's on Monday, then it should be Wednesday. If it's on Tuesday, it should be Friday.
   And then if it's on Wednesday, it should still be Friday. And if it's on Thursday, it should be Monday"; "yes to
   TLT, SPCX and NVDA"): calls sit on the next 3 listed expiries at least 2 trading days away. An expiry tomorrow (or
   today) is skipped.

   | Today | The three |
   |---|---|
   | Monday | Wed, Fri, Mon |
   | Tuesday | Fri, Mon, Wed |
   | Wednesday | Fri, Mon, Wed |
   | Thursday | Mon, Wed, Fri |
   | Friday and the weekend | Wed, Fri, Mon |

   The first of the three with no calls on it gets a new sale, whatever else is open: calls on an expiry that has
   dropped out of the three are held to expiry, so for a day calls can sit on 4 expiries. Bought back early, an
   expiry is sold again while it is still one of the three. Only calls hold a place (puts are held to expiry).
   Lowest gap first; a sale part sold today keeps its expiry.
   **Every date sized at once** (handoff 2026-12-07 §4; Nik 7 Dec 2026, "Sell what fits, offer buy"): NVDA, SpaceX
   and TLT size each date in the row on its own, the nearest first. M = the most calls at that date's strike the book
   carries with no calls sold; the cap is half of M; NVDA, SpaceX and SPY sell Size x the cap (the mood by
   default, rule 2a, rounded), TLT the full cap; less the calls already on the date (the Close list counts as bought back). A top-up
   on a date first sold before today needs 2 or more. What still fits the whole book, with the earlier dates' sales
   on it, is sold now; the rest waits on a buy: To buy shows the shares (rounded up to 100) or about 6-month at the
   money calls that would free it, both checked by the same test. **Size** (Mood, 35%, 50%, 75%, 100%; Nik, 8 Dec 2026:
   "just the percentage shown ... with showing the mood text at the bottom", so the 0.75 SD chip is gone and Mood
   shows the mood now and why under the chips; 1/3 saved before 8 Dec reads as 35%) and **Expiries** (2, 3, 4) are set per ticker and act at once
   for NVDA, SpaceX and SPY (Expiries also for TLT); the other names save them.
   **Shares free: NVDA and SpaceX** (Nik, 14 Dec 2026: "I only want to sell calls on calls bought and not on shares...
   I want my shares to be free and able to run"; "For SPCX and NVDA"; of strict or one-for-one he picked strict):
   M, the fit now and the self-check's room count the shares as none and set the puts bought aside with them (they
   protect the shares) (`free: true`, `sellSh` and `sz` in the engine, `shC` and `szI` in the inspector), so calls are
   sold only as far as the calls bought carry them at +20%. Build 2026-12-14.1 left the puts in: a rise cuts them, so
   NVDA's M was 0. Nik then asked to "sell one call ATM or OTM for NVDA trying to recover some of the call cost", and
   build 2026-12-14.2 set them aside: NVDA M = 7-8 at $126 (its $175 March and June 2027 calls), 1 an expiry at
   Normal; SpaceX M = 20-21.
   Safe to, the Fix and the buy still read the whole book with shares. Calls already sold run to expiry (no rolls). Safe to is the biggest rise the whole book takes after the sale with no
   loss, in the test's own steps; it turns red, with a Buy now card, only when it is under the name's line by more
   than $100.
   (5 to 7 Dec 2026: 3 in a row counted from the nearest one still carrying calls, an empty nearest one rolling to
   the end, so 9 Dec stayed empty after an early buy-back and 16 Dec was offered on 7 Dec. 1 to 5 Dec 2026: the first
   empty expiry a week out, which pushed early re-sales a week further each time.)
   **TLT joined the next three on 6 Dec 2026** (Nik: "It should follow the same cadence as SpaceX and Nvidia"; "selling
   calls like NVDA structure"): every trading day, on its Mon, Wed and Fri expiries, the expiry cap (half the empty
   room) included, its own +6.5% test, and still no 50% early close ("keep TLT without the early buy-back").
   All three taken: NVDA, SpaceX and TLT are offered more on the last of the three when the test has room for 2 or
   more ("ask to add to the third day vs adding a 4th day"); the Friday names wait. No plan
   stage and no push for the sale; the 3:45 PM run is kept as a record and still pushes the early buy-backs.
   (Until 1 Dec 2026: 3:45 PM on Mon, Wed and Fri, on the expiry a week out, three expiries open.)
2. **Strike.** The 11 Nov tables: the week's move in weekly SD (against the close 5 sessions back), the trend
   (50-day and 200-day), then IV rich (0.25 SD closer) or cheap (0.25 SD wider). **Cheap wins whenever NVDA's
   20-day real moves are bigger than its IV.** Calls stay between 0.25 and 1.25 SD; at the money only on a
   20% up day.
   **NVDA and SpaceX: at the money, a third, since 7 Dec 2026** (Nik: "We can do third on both"; "yes to both"; then
   "At the money, next 3 expiries, 1/3 size lets go with that ... keep 20% upside"). (TLT was moved to the
   same rule that morning and back the same day: "keep tlt how it was before not SPCX and NVDA style".)
   Calls at 0 SD on every sale, and each expiry takes a third of its cap (rule 3: half the empty room, so a sixth of
   the room), rounded. **At the money is never in the money** (Nik, 7 Dec 2026: "if the strike price for Nvidia is
   129.12, it should suggest 130, or if it's 129.85, then it should suggest 131. We don't want to be going just in the
   money because that's dangerous"): the first listed strike at least $0.50 above the price (`atmCall`,
   `RULES.atmGap`). The tables above no longer move their strike; the card leads with "At the money, a third",
   then the reads. Never across earnings (rule 7). Close and re-sale rules unchanged (Nik 7 Dec: keep them). The
   evidence, 6 Dec 2026 (research/sizing-ideas, nvda-sd-levels, spcx-sd-levels): real NVDA 2 Feb to 4 Dec 2026, sold
   calls on 1,600 shares: full ATM -$10.8K, a third ATM -$14.5K, 0.75 SD full -$43.5K (and every size-changing rule
   tried, -$24K to -$38K). 3-month forward paths, whole book, average of falling, flat and rising: NVDA moving as
   priced full +$42.3K, a third +$40.0K, 0.75 SD +$38.0K; NVDA moving more a third +$42.6K, full +$27.3K, 0.75 SD
   +$14.3K; SpaceX a third +$16.6K, full +$4.8K, 0.75 SD -$9.9K. With calls at the money about 4 in 10 finish in the
   money (71 of 180 in the NVDA replay, 35 of 207 at 0.75 SD), so more buy-backs on expiry days, each a third the size.
2a. **The mood (NVDA, SpaceX, SPY; since 8 Dec 2026, `_shared/mood.ts`).** Nik: a fixed third is "cookie cutter";
   "The idea isn't to sell more calls ... if the stock is running, let it run", and collect when it is quiet. Each
   date's share of its cap is a step of 10, 25, 35, 50, 75, 100% ("33 seems odd"), with a mood and the reason on the
   card ("write that when part also"). Careful 10%: up 2+ days crossing the 100- or 200-day. Careful 25%: earnings
   inside the expiry (at the money, "25% at the money for earnings"), a Fed decision, inflation or jobs report
   (macro_events, US, importance 3) at or before the expiry, for NVDA an AMD, AVGO, MU or TSM report before it, up 2+
   days crossing the 20- or 50-day, down the week line, the next expiries can take under 75% of their usual calls,
   IV rank 20 or under. Normal 35%: nothing unusual, or a slow slide under the 50-day. Lean in 50%: the first up line,
   or IV rich with nothing coming; 75% the second; 100% the third. Week lines (the price now against the close 5
   sessions back; Nik: "Yes to SpaceX lines"): NVDA down 10%, up 10/20/30%; SpaceX down 15%, up 15/30/45%; SPY down
   3%, up 3/6%, 75% at most ("I would not go 100%"). Which wins: earnings first, then a big up week, else the smallest.
   **Tide** (Nik: "The tide is one step nudge. Yes"): the name up this week and its sector up too (NVDA: AMD, AVGO, MU
   averaging +3%; SpaceX: QQQ +1.5%; SPY none) = one step smaller; never on earnings. No shadow mode ("too much").
   The +20% test still caps every size. sundial-inspect works the mood out on its own and flags a different size.
   **The Friday names (NKE, UBER, NFLX, BABA, LULU; since 8 Dec 2026, sundial v55).** Nik: "apply the same logic of
   selling 1/3, 25%, 35% to all the other stocks", FIS still sells nothing; "One Friday, as now"; "At the money";
   earnings "50%". One Friday at a time (the slot rules unchanged), calls at the money, the size the mood's share of
   what the book carries with no calls sold (no half: one Friday is open, so Normal 35% is about a third of the old
   full sale). Earnings inside the Friday: 50% at the money, still no puts that week. Week lines from each one's
   normal week (1 SD of a 5-session move over the past year): NKE 5.2%, NFLX 5.6%, BABA 6.1%, LULU 6.3% move like
   NVDA (6.0%), so down 10%, up 10/20/30%; UBER 4.0%, so down 7%, up 7/14/21%. No tide. The Size chips in Controls
   now act for them.
   **Two sizes for Nike, Alibaba and Lululemon (9 Dec 2026, sundial v57).** Nik: "very aggressive ... either 50 or
   75, nothing more, nothing less", the mood picks; "Ignore CPI, Fed and earnings. This cadence continues." A careful
   read of the stock itself (up 2+ days crossing an average, down past its 10% line, room tight, IV rank 20 or under)
   sells 50%; anything else 75%, a big up week included. No events, no earnings row (an earnings Friday sells its 50
   or 75% at the money, still no puts that week), no tide. One Friday at a time, as before (one Friday pays the most
   a week: a call's price grows with the square root of time). NFLX and UBER keep the ladder. `two` in mood.ts; the
   Controls row sends `moodWords` for the words under the Size chips.
3. **How many: the +20% test.** The most calls that keep the whole NVDA book from losing money at any rise
   from 0 to +20%, at any close in the next 5 trading days. "The whole book" is shares, calls bought, puts
   bought and everything sold. Sold legs count in full (their premium is the cushion). Bought legs count only
   what the move does to them, not their slow daily decay (that is the cost of protection, not of the rally).
   Applied every week ("20% in a week is normal for NVDA"). Past +20% a loss is accepted. Legs expiring today
   count until 3:45 PM (Nik, 1 Dec 2026: yes), since the sale can now start at the open; from 3:45 PM they settle
   at the close and Close carries any in the money.
   **Cap: no expiry takes more than half** the calls the test allows a book with no calls sold (25 Nov, from data:
   uncapped, the room piles onto one expiry after an early close).
4. **Early profit.** If a call is worth half or less of its sale price at 3:45 PM on its first or second
   trading day, buy it back. That expiry stays empty until the next normal sale.
   After day 2, hold to expiry, even at 90% kept (27 Nov, from data: closing on the last day pays the ask for
   very little risk, and holding never delays the next sale, since calls expiring that day take no room).
5. **In the money before expiry: hold.** No early roll or close.
6. **In the money at expiry:** buy back and sell again. Shares are let go only from lots held over a year.
   **Sold calls: only in the last 30 minutes** (Nik, 10 Dec 2026, after buying back 18 SpaceX calls in the morning
   and watching SpaceX fall: closing early "burns premium and just gets us into this trap for no reason"). A sold
   call in the money is bought back only on its last day, from 3:30 PM (12:30 PM on a half day), when its time value
   is nearly gone. Before then it stays in Expiring today, "in the money, buy back after 3:30 PM", its Keep being what
   a buy-back now would leave (never under $0). From 3:30 PM it is a red Buy back row at the top of To do (Nik, 9 Dec
   2026), with the 3:30 PM pushes and the 9:45 AM IBKR guard as before. His record since 31 Aug: 30 NVDA calls bought
   back in the money early (23 Nov) cost $63.8K and were worth $18.3K at their last close; the cheap early buy-backs
   (rule 4, out of the money) saved $18.5K and stay. Calls within 1% of the strike join Close from 3:30 PM too.
   Sold puts keep the older rule (none sold since 10 Dec): from midnight on the expiry day (Nik, 1 Dec 2026), a put
   in the money over the share average shows in Close, worked out again on every refresh.
7. **Earnings weeks: no calls** on any expiry that spans a report, except the mood names (NVDA, SpaceX), which sell
   25% at the money on it since 8 Dec 2026 (rule 2a), NFLX and UBER on the mood 50% at the money, NKE, BABA and LULU their usual 50 or 75% (no puts on a Friday name
   that week).

## Puts

**No puts on any name since 10 Dec 2026** (Nik: "remove the put selling for all stocks. I don't want to sell puts
anymore. I think I want to wait"): every name's Controls Puts per expiry set to 0 in sundial_controls (was BABA 4,
LULU 6, NFLX 10, NKE 5, TLT 10, UBER 10; NVDA, SpaceX and SPY were already 0), and TLT's big drop (9) off in the code
(`drop: false`). Back on: Controls for the daily and weekly puts, the code for TLT's big drop. With no sold puts the
+line test has less long delta, so a little fewer calls fit (UBER 3 to 2 that day).

8. **Normal.** 2 puts on each new expiry (a week out) at 3:45 PM on every trading day, strike from
   the 11 Nov put table. Earnings weeks: 1 SD. **Off for NVDA and SpaceX since 5 Dec 2026** (Nik: "Put sold will
   only be on extreme scenarios ... Market is too volatile to keep selling puts"): Controls Puts per expiry = 0 in
   sundial_controls; the code default stays 2. The big drop (9) is off for them too since 7 Dec 2026 (Nik: "Stop
   the big-drop puts for NVDA and SpaceX"): calls only.
9. **Big drop (TLT only since 7 Dec 2026).** When NVDA falls 2 daily SD below yesterday's close (daily SD = IV / square root of 252; about
   9% at 71% IV), checked **live every minute**, sell puts up to the cap on the sale's expiry (slotOf), strike from
   the put table at that price. Nik gets a push.
10. **Cap.** Never more than **30 sold puts open** (3,000 shares), counting every open sold put.
11. **In the money before expiry: hold.** At expiry: take the shares if the strike is under the average cost,
    otherwise buy back and sell again.
12. **Early profit: none.** Puts are held.

## Calendar

13. Quiet months (August, late December) and holiday or half-day weeks: **sell as normal.**

## Buys, the Floor and the room push (Nik, 2 Dec 2026)

**Danger buys only since 10 Dec 2026** (Nik: "leave the opportunity buy for now"; "don't suggest to buy 900 shares of
TLT for now"; "Do suggest when Nvidia or SpaceX really jump up and we have to buy to cover up"). `OPP_BUYS = false` in
sundial/index.ts: a share buy shows only when the book is under its line, sized to bring the legs already sold back to
it (no longer topped up to free the calls that did not fit), and NVDA's rally card (16). Off: the buy that frees more
sales (the To do Buy row, "To sell the rest") and the dip card (16) with its push. `true` brings both back.

Nik: "buying puts random dates and buying calls at random strikes and dates, it just doesn't work". Settled:

14. **The floor.** Every share buy (NVDA, SpaceX) gets puts on the far expiry (Jan 2029) near the buy price: buy at
    $155, the $150 puts. Once bought, done. Some shares stay naked by choice. Sundial no longer suggests puts to buy,
    and no longer sells "stay-long" puts against buys.
15. **Buys are his: a mix of shares and calls ~6 months out, ~10% above, rolled every 3 months.** Shares when cheap or
    sideways, calls after a big fall. He sizes every buy.
16. **Buy alerts, timing only** (`_shared/staylong.ts` keeps only the lines): a rally (1 daily SD over yesterday's close,
    the book short at +1 weekly SD, not after a month up 30%) or a dip (1 daily SD under, 10%+ under the 3-month high)
    pushes "a good moment to add" once a day, no counts. The card is Done once shares or calls are bought that day; a
    rally card clears once the book is no longer short. Gone: the 15,000-share plan, 500 a month, the pace, gap and call
    limits, the score line, stay-long calls by delta, calls out at 45 days, and the one-week fence (buys count in the
    call sizing the same minute: "read it every minute and suggest what more we can sell").
17. **The Floor card** (`floor` in each daily name's answer). Worst case = shares covered by year-plus puts, down to the
    put strike, plus what those puts are worth now; naked shares at -50%; calls bought at -50% (their value now less
    their value at half the price). Sold legs left out. The worst case only: **no loss limit** (removed from Controls
    the same day, Nik 2 Dec 2026: "Remove the loss limit in controls find it not useful"), so no puts suggestion. The
    column `sundial_controls.loss_limit` (migration 20261202150000) stays but is no longer read or written.
18. **The room push** (cron `sundial-tick`, `sundial_runs` kind `room`): every minute of the session for every
    daily name (NVDA, SpaceX, SPY, TLT), when the slots and the test fit 2 or more new calls, one push with the sale. Again only once the room has
    grown by 2 over its lowest since the last push, and not within 30 minutes of it.
19. **The Fix card's buy option** is now calls ~6 months out (the monthly 182 days on), 10% above (was 3 months).

---

## The evidence (all 25 Nov 2026)

Model prices (Black-Scholes, no skew). IV before July 2026 = 20-day real moves x 1.10, the median ratio of
NVDA's real IV to its real moves in Jul to Nov 2026. Money scaled to NVDA at $150. Monday, Wednesday and Friday
expiries assumed since 2010. Earnings days = the busiest day of each Feb, May, Aug and Nov.

| Question | What we tested | Result |
|---|---|---|
| Replay 16 to 25 Nov | Sundial against Nik's real trades, same purchases | Sundial -$21K, Nik -$29K (sold legs). Calls equal, big-drop puts +$13K against +$3K |
| Calls in the money early | 187 up-jumps of 2 daily SD since 2010 | Hold -$11.2K a jump, close and resell -$10.4K to -$10.8K, roll -$11.4K. Holding best on 20% days |
| Early profit | 2,387 call slots, 50% kept in the first 2 days | Close only +$1,089 a hit, hold +$861, close and resell closer +$720. Puts: no difference |
| Puts in the money early | 156 falls of 2 daily SD since 2011 | Hold -$5.9K, close at the close -$5.9K, roll -$5.0K but worst -$83K against -$54K |
| Why calls lost | 2,387 slots over 16 years | Normal weeks +$345K, earnings weeks -$689K |
| Earnings weeks | 185 expiries over 68 reports | Calls only -$282K, equal calls and puts -$182K, puts only at 1 SD +$117K (at 1.6x normal IV) |
| Quiet months | By month and holiday weeks, priced by trading days | Half-day weeks best (calls +$950, puts +$883 an expiry). Late-December calls weakest (-$714) |
| Late close (27 Nov) | Legs at 90% kept or more at the close the day before expiry, earnings weeks out. Real Theta quotes since 2016 (268 calls, 306 puts), model since 2010 (984 calls, 1,402 puts) | Hold wins. Real calls: close at the ask $14.6K, hold $3.5K (paid out 3 times, worst $1,706). Real puts: $14.9K against $5.6K. Model calls: hold better by $24K to $43K. Same at 80% and 95%, every period, every expiry day |
| Very cheap NVDA | Chance of a 20%+ week by distance from the 52-week high, since 2010 | About 1 to 2 days in 100 at every level. No special rule |

**SpaceX check (25 Nov, real Theta end-of-day prices since the 12 Jun IPO, 10 contracts an expiry at SPCX $127).**
Every rule held except the 50% early close, which lost $4.9K over 17 cases against holding while SpaceX fell from
$161 to $127; Nik kept it for one rule on both names (SpaceX rose 23% in its August earnings week).

| Rule | SpaceX since June |
|---|---|
| +20% test | 20%+ within a week on 3.6% of days; a 1-in-20 week +19%; weekly SD 8.7% |
| Calls ladder | +$48K over 29 expiries, 3% paid out; Mon/Wed/Fri +$26.5K vs Fridays only +$24.8K (Oct to Nov) |
| Puts ladder | +$6.3K (Oct to Nov -$0.3K) |
| Calls in the money after a jump (4) | hold +$14.0K, close -$4.4K, roll +$11.0K |
| Puts in the money after a drop (2) | hold -$6.1K, close -$8.6K, roll -$5.9K |
| Earnings (2 reports) | calls -$3.1K in August's week (+23%), puts +$5.1K |
| Big drop | fired 8 times, including 20 and 25 Nov |
| Late close at 90% (27 Nov) | calls: close better by $2.1K over 16 cases, all from one +7.4% day (2 Oct); puts: hold better by $773 over 14. Too few to change the rule |

**Decided from data the same night (NVDA since 2010, model prices):**

| Question | Result |
|---|---|
| Expiry cap (1,500 shares, test-sized, early close on) | No cap +$284K, worst week -$88K, worst expiry -$88K. Half +$328K, -$61K, -$42K. A third +$272K, -$55K, -$26K. A quarter +$229K, -$46K, -$21K. Half chosen: most profit, bad weeks well under no cap |
| More room: bigger 3 expiries or a 4th (about 9 days)? | 40 calls open either way: 3 expiries +$404K (+$23.7K a year), 4 expiries +$252K (+$14.9K). Sell more on the same 3 |
| After a jump, sell puts 1.5 SD below (after a drop, calls above) | 175 jumps: same count as the in-the-money calls -$22K; premium-matched (about 5x the contracts) -$244K, worst -$146K. 142 drops: -$49K and -$211K. Not adopted: snap-backs hit the extra legs |

Scripts are in the session scratchpad (engine/, replay/, rolltest/); re-run before relying on a number.

## Next names (agreed 27 Nov 2026, not built yet)

**Sunny's six (book S): BABA, FIS, NFLX, LULU, NKE, UBER.** Sundial replaces the 20 Oct call rule (at the money on
every 100 shares plus 1.5 SD hedge calls). One expiry: each Friday at 3:45 PM for next Friday (Nik tried a smaller
second week too, then: "just do it weekly"). Each name's own test size, the same safety as NVDA's +20% (its 1-in-100
week outside earnings, x1.24): **NKE +11%, FIS +11%, NFLX +20%, LULU +17%, BABA +20%, UBER +19%.** LEAPs and other
bought calls count by what a rise does to them.

**Agreed 27 Nov (Nik's read, then the data):** FIS is **off** (no calls, no puts; the shares just sit). NFLX and UBER test
at **+15%** (Nik: they rarely jump more than 10-12% a week; a smaller test sells MORE calls, so +12% would sell 15-17 a
week; return against worst week is the same at +12, +15 and +20%). **Earnings weeks: sell nothing** (calls lost -$122K
to -$265K over the six by rule, puts at 1 SD -$34K). **Weekly puts** at the put table's strike (about 0.9 SD), outside
earnings weeks: **NFLX 10, UBER 10, BABA 4, LULU 6, NKE 5** a week (per 10 since 2016: NFLX +$56.5K, UBER +$55.2K, BABA
+$72.2K, LULU +$34.9K, NKE +$3.9K; assigned about 1 week in 6). **No 50% early close** on the weekly names or TLT
(27 Nov test, Sundial's weekly calls since 2016: holding +$254K, closing at the mid -$27K less, at the ask -$64K less;
only NFLX gained, +$2.6K at the ask). NVDA and SPCX keep theirs.

**Built 27 Nov (sundial v11, build 2026-11-27.7):** every name carries its own settings in `NAMES` (cadence, test size,
puts, put cap, earnings rule, early close, big drop). Sunny's board shows NFLX, UBER, BABA, LULU and NKE; Nicolay's adds
TLT; Together shows all. A signed-in user sees only the books they own.

| Since 2016, real prices, per 1,000 shares, earnings weeks out | Today's rule | Sundial |
|---|---|---|
| NKE | -$2.3K | +$7.1K |
| FIS (218 weeks) | +$16.7K | +$23.6K |
| NFLX | -$35.5K | -$8.2K |
| LULU | -$9.6K | +$68.3K |
| BABA | +$95.7K | +$115.4K |
| UBER (since 2020) | +$25.5K | +$31.3K |

Losing weeks 15 to 21% against 24 to 35%. Sundial sells about 13 calls about 0.75 SD out, so its worst week is a little
bigger; today's rule won only BABA's 2021-23 fall.

**TLT in Nicolay's book (book N), replacing IWM.** 1,000 shares building to about 5,000. Full size at the SD tables' strike, not NVDA and
SpaceX's third at the money (Nik, 7 Dec 2026). **Weekly at +6.5% (the next
three Mon/Wed/Fri expiries since 6 Dec 2026, above), no richness
gate** (Nik, 27 Nov). TLT's 1-in-100 week is +5.3% since 2003. Real prices: weekly calls -$1.7K in 2016-20 (rising),
+$25.3K in 2021-23 (falling, shares -$30.6K), +$8.1K in 2024-26; weekly beat Mon/Wed/Fri since 2024 (+$8.1K against
+$6.3K); the gate lowered every period. Forward 3 years at real option prices (IV about real moves): Nik's view (72, then
110) calls +$0.5K middle path, flat +$7.9K, early rally +$3.4K, keeps falling +$10.8K (per 1,000 shares).
**Puts (Nik, 27 Nov): 10 a week** at the put table's strike (since 6 Dec 2026, on the next three: "10 puts across 3
expiries", split 3 on Monday's, 3 on Wednesday's and 4 on Friday's, or the Thursday before a Friday holiday; a week
whose Monday is a holiday sells 7; Controls calls it Puts a week), plus extra on a big down day: **10 when TLT falls 2 daily
SD (about 1.5%), 20 in all when it falls 3 daily SD (about 2.3%)**, inside the cap; assignment is how the position grows. **Cap: open puts never exceed the shares still wanted** (5,000 less held;
40 puts at 1,000 shares). History: weekly TLT puts about break-even (+$0.3K per 10 over 530 weeks, shares in at $119.47
against a $117.85 average); drop puts +$1.5K over 37, shares in at $113.10.

The test now checks up to each name's own size (fixed 27 Nov: it used to check to +20% whatever the size; NVDA and
SPCX are unchanged).

## Checks (built 27 Nov 2026)

Two layers watch the engine. Both push Nik only when they find a problem.

- **The check, 10 AM, 12 PM, 2 PM and 4 PM New York** (`sundial` mode `audit`, table `sundial_audits`, cron
  `sundial-audit`). Rebuilds every name's book from IBKR's trades a second way and checks the board is not over or
  under suggesting: calls inside the test, puts per expiry and under the cap, drop puts inside the day's total.
- **The inspection, once a trading day at a random time** (`sundial-inspect`, table `sundial_inspections`, cron
  `sundial-inspect`). Picked from the date between 10 AM and 30 minutes before the close. Shares no code with the
  engine: its own option maths, data reads and count search, and the rules typed again from this page. Checks every
  name: settings as agreed, data fresh, book delta positive now (and what +1 weekly SD does), the reads, the drop
  lines, earnings, strike distances, the chain IV and strikes, the counts and the credit. It also checks every stored
  close the engine reads (the last year) against Theta's official closes: none off by more than 1%, none missing.
  `{"force":true}` runs it now.
- **The review, right after the inspection** (`sundial-review`, saved on the inspection's row). Claude (Opus 5.5,
  medium effort, about 2 minutes and 40 cents) reads this page, the engine's answer, the board, the inspection and the
  day's checks with each name's price at each check, and writes one line per name plus anything worth a look:
  a rule not followed, numbers that do not add up, stale data, or a sale the rules allow that looks risky today. Nik's
  hand trades are never a rule broken. Its first run found TLT's close stuck at $81.95 for 15 sessions, which led to
  SPCX's closes (stuck at $110.95 for 3 Aug to 2 Sep, missing 3 Sep to 13 Oct, so its 50-day line was wrong) and a
  close stored on Thanksgiving (a four-session "week": NVDA read Down week on an up week). Fixed 27 Nov: real closes
  from Theta (SPCX from its 12 Jun listing; Theta's older SPCX rows are a different fund), the close job skips stale
  prices and holidays, and the engine and inspector skip holiday closes.

## Rows that stay put (10 Dec 2026)

Nik saw a SpaceX row come and go every few seconds on 10 Dec. The cause was Theta not answering within 15 seconds (a
research download was running through the same connection); a failed read came back empty, so the name had no expiries
and its row vanished until the next check. Fixed the same day (sundial v64, "build 1 and 2"):

- **A failed Theta read is not "nothing there".** It gives the last good answer kept in the instance: the expiry list,
  open interest and closes for 6 hours, a live chain for 2 minutes. Only Theta's own "no data" (472) or "not on the
  plan" (403) is a real empty.
- **A failed read with nothing to fall back on** (a fresh instance) serves the last good board instead (same day, under
  15 minutes old, marked `stale`). The board built without that name is not kept.
- **A row leaves only for a real reason.** A to do row missing from a build is kept one more check (marked `held`),
  unless IBKR shows a newer trade on the name or it was already held once. So a row goes when IBKR shows the trade, when
  it is placed, or when the numbers say no sale two checks in a row.
- A test time (the scheduler's key with `at`) builds that board alone, not kept in the cache.
- Research downloads run only after 4:15 PM New York or on weekends, so they never share Theta with the live board.

## Not yet

- Built 25 Nov: `sundial` edge function, `_shared/sundial.ts`, `sundial_runs`, scheduler `sundial-tick` (every minute in the session; plan at close minus 15). Pushes go to Nik's login only.
- The Income page redesign reads Sundial's answer ("To sell", "Bought back"), once built.
- Other names after NVDA.
- Bug seen: sunny-home `risk.delta` counts only LEAP contracts as shares, so book N's 1,500 real NVDA shares
  are left out of the delta card.

## The five book metrics (backend only, 15 Dec 2026, build 2026-12-15.1)

Nik: "add 5 metrics for Sundial not on the page but add it in the backend". `POST {mode: 'metrics'}` returns, for
each book the login owns (S, N) and Together (T), every name and a total. Nothing on the board reads it.

| Metric | What it is (Nik's answers, 15 Dec) |
|---|---|
| Calls sold | **Kept**: taken in on calls sold less paid to buy them back, since the book's start (S 31 Aug, N 29 Oct) |
| Put cost | The puts **held now**, at IBKR's cost; puts ending within 2 weeks (sold-put hedges) left out |
| Max loss | Floored shares down to the put strike (highest strikes first, IBKR cost a share) + put cost + bought calls' cost. Shares with no put are the separate **noFloor** line (their value today). Sold legs not counted |
| Covered | Two shares: calls kept / put cost, calls kept / max loss |
| Correlation | Each name's average link (Theta daily closes, last year; SpaceX from 12 Jun 2026) to the other names held, its closest and most different name; the book's average link, real bets (n / (1 + (n - 1) x avg)) and real bets by size (1 / w'Rw, w = shares' value + bought calls' value) |

Positions come from `account_positions_daily` (each account's latest report, so as of last night).

### Five more, same day (build 2026-12-15.2)

Nik asked how much the stock has lost, how much the put has gained, how much more it can gain, and how far the stock
can fall before the put takes over. Of seven options he picked these five. Each name and the total carry them.

| Field | What it is |
|---|---|
| `gain` | So far: shares (IBKR price less IBKR cost a share, also as a %), puts held (worth now less cost, also as a %), bought calls (worth now less cost) |
| `room` | How far the price can fall before the floor starts: `to` = the highest strike that covers shares, `fall` / `fallPct` from today's price, `usd` = what the floored shares lose on the way down to their own strikes; `under` = already below the strike |
| `drop10` | The price 10% lower at once, nothing else changed: shares, puts held and bought calls (Black-Scholes, each leg's own IV backed out of IBKR's mark), and the net. Sold legs left out |
| `floor` | Each put rung (highest strike first): strike, end date, shares it covers, days left; `firstEnd` = the first rung covering shares to run out. The total lists every rung ending within 90 days (`floorEndsSoon`) |

A name held only as options (Netflix, Uber) takes Theta's close on the report day as its price.

## Delta in shares and danger (17 Dec 2026, build 2026-12-17.1)

From the 17 Dec collar handoff (README §5.5). Mode `collar` now gives each name
`delta: {shares, sold, puts, danger, short, per}` and the book `metrics.delta: {usd, shares, danger}`.

| Field | What it is |
|---|---|
| `shares` | How many shares the whole position moves like: shares + every leg's delta x 100 (IBKR's live delta from the leg marks, Black-Scholes when there is none). Puts bought and calls sold pull it down, calls bought add to it |
| `sold`, `puts` | The calls sold's part (as a positive number of shares) and the puts' part (negative) |
| `per` | `shares` / shares held; null for a name held only as options. The Delta sort goes lowest first |
| `danger` | A setting (`DANGER.under` = 0.5, sent as `rules.danger`). True when the name has calls sold, the calls took more delta than the puts did, and it moves like under half its shares; or it has turned short. A low delta from the puts alone is not danger |
| `metrics.delta` | `usd` = the sum of every name's delta x price; `shares` = the shares' own worth; `danger` = the tickers in danger |

When any name is in danger, Sundial's read starts with the fact `Delta in danger` and their names.
First read (17 Dec, 9:44 AM): book $555K of $1.31M of shares (42%); SpaceX (325 of 2,000) and Anthropic (33 of 100) in danger.

## Bet groups at 0.3 (17 Dec 2026, build 2026-12-17.2)

The Allocation tree map's groups (`bets`) join names while their average link is `BET_LINK` = 0.3 or more (was 0.5;
sent as `rules.betLink`). At 0.5 only Nvidia's and Intuit's groups showed, though Real bets was 3.4. At 0.3, together:
SpaceX, Nvidia, Broadcom, SanDisk, Cameco, SPY 43.8%; Alibaba + Alphabet 28.9%; Lululemon + Nike 14.2%; Intuit,
Adobe, FIS, PayPal 4.9%; on their own TLT, Anthropic, CVS, Netflix 8.2%. Real bets itself does not use the cutoff.

## Lines by each stock's own volatility (17 Dec 2026, builds 2026-12-17.3 and .4)

Nik, after the 5-year and forward tests in `research/vol-signals` (not committed): each name's line is 2 of its normal
days, where a normal day is its usual 30-day volatility / sqrt(252) (its realised year, then today's volatility, when
there is no usual yet). Up past the line with 100 shares or more is a day to sell calls; down past it is a chance to add,
on the day itself (waiting for a second day made no difference in the test). A sell card says how far out: 1 call a year
out, about 70% above on a runner, about 30% above on a slower name (`VOL.slow` in `sundial/collar.ts`: FIS, Intuit,
PayPal, Lululemon, CVS, Nike, TLT). Names not in the test count as runners. `rules.sell` still carries the lowest and
highest line and `rules.buy` is null, so phones on TestFlight 84 keep decoding.

Card 3 (Calls sold): "Calls took in" stays the net since the book began; its small "Sold for" is now the calls still open
(`kpi.callsKept.open`), beside what they cost to buy back now.

## Delta wording, calls sold row, call labels (18 Dec 2026, build 2026-12-18.1)

Nik found "Delta 72 of 100" and "Delta in danger 56" confusing. Delta is now always a signed number of shares:
`+72` in normal ink; `+56 · low` in red when it is in danger but still above zero (calls sold take more delta than the
puts and the position moves like under half its shares); `−1,490` in red below zero. No "of N", no "Danger". Sundial's
read splits the old fact into "Delta low" and "Delta negative"; `metrics.delta` adds `low` and `neg` (ticker lists) next
to `danger`, and the book metric reads "· 2 low · 1 negative". Web and phone.

Every position cards add a "Calls sold" row in one format: calls sold now, then the shares held in brackets, e.g.
SpaceX `40 (1,500)`, Netflix `0 (100)`. No bracket for a name with no shares. Under it, "Open calls" (Nik chose open calls now over made
since the book began): what the calls still open took in less what they cost to buy back now, as a % of taken in (green
or red, like Today) then the dollars behind the privacy switch, e.g. SpaceX `−15%  −$2.8K`; "None" with no calls sold.
Worked out from `callLegs` (paid and now), the same sums as the position view's "15% against you".

Web position line: every call strike gets its full label (`$250 call × 20`, `+67% away · Jan 2028`); the short
`$250 × 20` is used only where the full one would hit another label. Before, any name with three or more call strikes
got short labels, so SpaceX looked different from Anthropic. The phone ladder already gave every strike a full row.

## Safe delta range per stock, and the new position cards (18 Dec 2026, builds 2026-12-18.2 and .3)

Nik: "Delta short in one stock can look very different to delta short in another. I'll be worried if the delta is
really short on SpaceX, but not so worried in something like Coca Cola. Work out a safe range for each stock, and for
every new ticker."

The rule (`SAFE` in `sundial/collar.ts`, chosen by Nik at 2%):

- **Big jump** = the larger of what the options price in for a month (2 x usual IV x sqrt(21/252)) and the 95th
  percentile one-month rise over the last year of closes. 18 Dec: TLT 7%, CVS 19%, Nvidia 23%, SpaceX 33%, SanDisk 94%.
- **Low end** = how short the share delta can go before that jump costs more than 2% of the shares' value:
  `−0.02 x shares ÷ big jump`, always zero or below. A calm stock may go further short (CVS −11 of 100, TLT −286 of
  1,000) than a jumpy one (SpaceX −90 of 1,500).
- **High end** = the shares held. Only bought calls on top of the shares put a name above it (Netflix, FIS on 18 Dec).
- Every name with shares gets one automatically, new tickers included (closes come from Theta EOD, IV from the usual).

`delta` per name adds `lo`, `hi`, `zone` (`ok`, `low`, `high`, `co` calls only, `none` no shares) and `jump` (%).
**Danger now means under the low end** (it used to mean calls sold and under half the shares). Sundial's read says
"Below delta range"; the table, the list row and the position's Delta line say "below range" and show the range.
`metrics.delta` lists `low` (below), `high` (above) and `neg` (any short).

The Every position cards follow the 18 Dec handoff (handoff-2026-12-18-position-cards): 300 wide on web, 284 on the
phone, a pastel of the logo's colour (table `BR` on web, `SCBrand` on the phone; unknown tickers are neutral grey), a
status (In range, Below range, Above range, Calls only, No shares), four facts (Since bought, Today, Calls sold with
"N× its shares", Calls worth now with "sold for"), and the delta at 60 px with "of N shares" and "Range −90 to 1,500".
Out of range = a filled pill and the number in the deep shade of the card's colour, never red. The delta keeps its plus
sign (Nik's 18 Dec choice). These replace the morning's "Calls sold 40 (1,500)" and "Open calls" rows.

Speed (Nik: "the Sundial page is very very slow"): the page itself redraws in 5 to 15 ms; the wait was the server, about
1.4 s, reading the database in about ten steps one after another. Both books and the calls-kept and month reads now run
side by side (about 1.1 s). The website also keeps the last reply in the browser (per book and account, cleared on sign
out), so the page opens on it at once and refreshes.

Filter (Nik, 18 Dec): a switch beside the Every position heading, `All N | Out of range M` (below or above the delta
range). Always shown, so the row never moves when a name comes back into range; with none out it says "Every delta is
in its range." Web and phone.

Price (Nik, 18 Dec): each card shows the live share price beside the name, 15 px grey (`SpaceX $150.72`).

## The final design (18 Dec 2026, handoff-2026-12-18-sundial, build 2026-12-18.4)

The top: the account's card, then **Puts bought** and **Calls sold** side by side, then **Real bets** across the full
width with its groups (one column per bet, largest first, "On their own" last, the tree map's colours; one a row on the
phone). No cover is gone. Calls sold now ends "Calls protect the book against a X% drop. Ignoring the puts. They also
paid for N% of the puts." Puts bought keeps "Left to lose" = max loss + no floor (Nik, 17 Dec).

The Today section (up past its line, down past it, the table / list) is gone. Every position has five chips: All, Up
enough to sell calls, Down enough to buy, Delta outside range (the filters keep the order) and IV (the ten richest IV
against their own usual, richest first; the card's bottom leads with "1.3×", then Read: Rich at rules.ivHigh, A little
rich from 1.1, Normal from 0.9, else Cheap). The signals are each stock's own line (2 normal days), as since 17 Dec.

A card: a status line (no pill): soft shade for In range / Calls only / No shares, the text colour for Short, Below
range, Above range and Rich IV, then "/ Sell calls" or "/ Chance to buy" on a signal day. Labels and notes are the card's
soft shade (`--sc-psk` / `SCBrand.soft`). Bottom: Delta, the number (deep shade out of range), "of N shares", then Range
and Calls protect. A tap opens the position under the row (2 px ring, 2 px lift): head, the price line (web, 44 px label
slots) or the ladder (phone), four columns with no sentences, and a foot of seven facts (Today, Delta, Calls protect,
Earnings, IV, Fair value, Size). Its parts rise in at 0/60/100/140 ms; nothing moves under reduced motion. A chip that
hides the open card closes it.

Nik's answers, 18 Dec:
- Short but inside its range says "Short" and is not danger. Danger is below the low end only. The server's zone is
  unchanged ('ok' + delta.short = Short, worked out on the client), so older phones keep working.
- **Calls protect** (changed the same evening, Nik: "use only current open calls, not the ones that are closed") = the
  calls still open at what they would cost to buy back now (`soldWorth`: what is kept if the stock falls and they go to
  nothing) / (shares × price), ignoring the puts. Stops at 100%. No calls open = 0.0% "no calls open". The book's =
  kpi.callsKept.worth / the value of all shares (4.6% on 18 Dec). Also a Book metrics row. The first version used `kept`
  (open and closed, so a name with losing closed calls showed 0% "calls lost $X"); Nik found that confusing.
- The signals keep each stock's own line, not the design's 5-7% / 10%.
- The live price stays beside the name.

Server: the read's fact "Below delta range" is now "Delta in danger"; Book metrics' Delta row ends "· N in danger".
The page title stays Positions' size (42 px), which Nik asked for on 16 Dec, not the design's 32 px.
