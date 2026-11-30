# Research tab · SpaceX (SPCX) only · design brief

Give this whole file to Claude Design. It is the 8 Nov brief (docs/RESEARCH_TAB_DESIGN_BRIEF.md) cut down to
SpaceX alone (Nik, 29 Nov 2026: "I want to build only spcx for now"). Tesla, and the merger watch that needs both
names, come later as their own idea; leave room for them, but do not design them now.

The numbers in this brief are SpaceX's own Q3 2026 figures (the results release and webcast of 20 Oct 2026 and the
10-Q of 22 Oct 2026), read on 29 Nov 2026, unless marked as a placeholder.

Reuse Sunny's existing parts wherever they fit: the card glass, the economy cards (value, last four points, trend,
read), the To do rows, the Search answer cards. If nothing fits, say so and propose a new part. This brief says what
to build, what data each part gets and how often it changes. It says nothing about look; that stays with the UI Kit.

## What it is

A tab for long-term ideas Nik is researching. The first idea is **SpaceX (SPCX)**, which his cousin is buying big.
More ideas come later (Tesla next), each with its own page built the same way.

It answers three questions, in this order:
1. Is anything wrong? (a thesis-breaker tripped)
2. What changed this week, and does it help or hurt?
3. What is the price assuming, and is the story on track?

## Where it lives

- **Tab bar:** today it is Home | Sundial | Positions plus the Search circle (Nicolay's login has no Sundial). A
  Research tab makes four tabs plus Search at 393 wide. Whether it is a tab, or opens from Home or Search instead, is
  open for design.
- **Research opens on a list of ideas.** There is one today. Its row shows SPCX with price and day move, how many
  things changed this week, and a flag when a thesis-breaker tripped. With only one idea, the tab may open straight
  into it: your call.
- **Home:** one line, only when a thesis-breaker trips or something big lands. Tapping it opens the idea. Otherwise
  nothing on Home.
- **Push:** a notification the moment a thesis-breaker trips.
- **Search:** "what changed on SpaceX this week" answers with this tab's cards.
- **Logins:** the research is the same for every login. Only the "your holding" line follows the book on screen. Nik
  will decide later whether his cousin's login sees this tab, so design it to work either way.

## The idea page, top to bottom

The top half is about now. The bottom is a shelf of reference pages. Each shelf row shows a one-line summary and
opens its own page.

**Top half**

1. **Header.**
   - SpaceX, SPCX: price, day move and company value (13.58B shares × price: about $1.81T at $133.59).
   - The book's holding in one line (for example "2,100 shares · 10 Jan 2028 calls").
   - When it was last updated.
2. **Alerts.** Thesis-breakers.
   - When none has tripped, it is one line: "All clear · 9 checked". Tapping it opens the list.
   - A tripped breaker goes to the top of the page with what tripped it, when, and the source.
   - A "watching" breaker (getting close) shows its check line.
   - The first breakers, from the Q3 documents (the lines are suggestions until Nik sets them):
     - **Customer B:** one AI compute customer was 34.5% of Q3 revenue (about two thirds of SI), renting at spot
       rates on short contracts. Breaks above 40%, or on any cut or loss of the contract. Watching now.
     - **$100B run-rate:** December revenue under about $8.3B. Known in the late-January report.
     - **Q1 2027 revenue:** under the $33B low end of guidance.
     - **Compute:** under 2.5 GW at year end, or a 2027 pace too slow for 13 GW.
     - **Funding:** the investment-grade rating lost, or net cash (about $52B) turning negative. Q4 capex is guided at
       $35B to $40B, and the $40B GPU financing of 26 Oct adds to what is owed.
     - **Colossus II:** an injunction in the Clean Air Act suit (the court refused to dismiss it on 19 Oct).
     - **Starship:** no catch of both stages by Q1 2027, or an FAA grounding.
     - **Starlink revenue per user:** under $65 (Q2 was $66, Q3 $69).
     - **Launch cadence:** falling for a fourth quarter (44, 40, 38, 35).
3. **This week.** The change feed, newest first and grouped by day. Each item shows:
   - one plain line
   - helps, hurts or neutral
   - a tag: fact, claim, forecast, opinion or promise
   - its source, which opens the filing, launch record, video moment or post

   Big items are marked. A quiet week says so. Company news comes from SpaceX's investor relations feed, tagged as
   fact; recent examples: $40B GPU financing, "the largest GPU financing ever" (26 Oct 2026); a director, Don
   Harrison, leaves the board (6 Nov 2026); "SpaceX to Invest in the Next Generation of Americans" (25 Nov 2026).
4. **Valuation.**
   - its value against its sales, both on the latest quarter run at a year (Q3: $14.6B, about $58B a year) and on
     guidance (the $100B run-rate target for December; Q1 2027 guided at $33B to $37B)
   - **what the price assumes:** today's businesses at normal peer multiples (SI on its current earnings: half of Q3
     revenue and of Adj EBITDA; Connectivity; launch), and the rest, which is the bet (compute growing to 13 GW in
     2027, Starship, Starlink Mobile as a carrier)
   - the weekly move the options market expects, and whether real moves have run bigger or smaller lately

**The shelf (each row opens a page)**

5. **Scorecard.**
   - The numbers are grouped by segment: SI, Connectivity, Space and Money.
   - **Core** numbers come first, **context** numbers after. From the Q3 documents (Q3 2025 · Q2 2026 · Q3 2026):
     - **SI, core:** revenue $813M · $2,561M · $7,560M; Adj EBITDA −$428M · $1,146M · $4,953M; compute 0.6 · 1.4 ·
       1.7 GW; capex $4.8B · $15.8B · $16.4B; Customer B's share of all revenue under 10% · · 34.5%.
     - **SI, context:** advertising $454M · $367M · $538M.
     - **Connectivity, core:** consumer subscribers 7.2M · 12.0M · 13.6M; revenue per user $83 · $66 · $69; revenue
       $3,097M · $4,291M · $5,248M; Adj EBITDA $1,923M · $2,597M · $3,499M.
     - **Connectivity, context:** enterprise and government revenue $1,111M · $1,806M · $2,127M; aircraft fitted
       3,800+ (about 12,000 contracted); Starlink Mobile 22M monthly users; 174 countries; 11.1K satellites.
     - **Space, core:** launches 44 · 38 · 35; mass to orbit 525 · 485 · 476 tonnes.
     - **Space, context:** Starship launches (2 in Q3); operating income $259M · −$542M · −$7M.
     - **Money, core:** revenue $5,576M · $7,814M · $14,575M; Adj EBITDA $2,169M · $3,538M · $8,809M; capex $6.9B ·
       $18.4B · $19.6B.
     - **Money, context:** backlog $63.0B (67% within a year); cash $51.3B plus $38.6B securities against $38.0B
       debt; nine months' cash from operations $13.1B against $48.1B of capex.
     - Q1 2026 is not reported on its own (only the nine months), so "last four points" may show three plus the
       nine-month figure; design for a missing point.
   - Each number is built like an economy card: the value, its last four points, the trend ("Down 3 quarters in a
     row"), Nik's line (the level that breaks the story) and a good-or-bad read.
   - Some items are a status, not a number: Customer B, the Starship milestones. These show stages with dates.
6. **Rules and regulators.**
   - Only the rules that can move the thesis. Each shows who decides, where, its stage (proposed, applied, passed, in
     force, struck down, denied), helps or hurts, and the next date. The first ones:
     - FCC: 15,000 Starlink Mobile V2 satellites approved; the EchoStar spectrum deal approved on 12 May 2026
       (closing expected 30 Nov 2027); the 800 MHz deal pending (closing expected in the first half of 2027).
     - FAA: the Flight 15 licence, expected to cover returning to the launch site and catching both stages.
     - Courts: the Colossus II Clean Air Act suit (not dismissed, 19 Oct); the Grok image suits and a Virginia
       Attorney General notice; the EU's €120M fine on X, under appeal.
7. **Rivals and partners.**
   - Head-to-head pairs, each with one number on both sides and one read:
     - Kuiper against Starlink
     - AST SpaceMobile against Starlink Mobile
     - Rocket Lab, Blue Origin, ULA and China against Falcon (SpaceX says it carries about 90% of all mass to orbit,
       China about 6%)
   - Carriers: Verizon and AT&T with AST. T-Mobile is not mentioned in the Q3 documents, and Starlink Mobile aims to
     become a US carrier itself, so show T-Mobile as a partner that may turn rival.
   - SpaceX's own documents name no rival but China, so this section's numbers come from the rivals' filings and
     the FCC.
8. **Musk promise ledger (SpaceX).**
   - **The score:** how many SpaceX promises were kept on time, and how late the rest typically run.
   - **Open promises:** soonest due first.
   - **Past promises:** kept, late or dropped, with days late.
   - Each promise shows the date said, where it was said, what was promised, the due date and the source.
   - Second-hand promises (someone quoting Musk) are marked.
   - The first entries, all from the Q3 webcast of 20 Oct 2026, in management's own words (who said it in brackets):
     - **Due by end of 2026:** Flight 15 in November, catching booster and ship (Musk); both stages back to the tower
       this year (Shotwell); about 2 GW of compute by end of October and 2.5 to 3 GW by year end (Johnsen, Musk); a
       $100B run-rate on December revenue and Q4 capex of $35B to $40B (Johnsen); aviation production doubled
       (Shotwell).
     - **2027:** Q1 revenue of $33B to $37B (Johnsen); reflying the ship and refuelling in orbit early in the year
       (Shotwell); Starship weekly in the first half, twice weekly in the second (Musk); a few hundred V3 satellites by
       mid-year (Shotwell); 13 GW of compute by year end, "highly confident", 20 GW a stretch (Musk); run-rate revenue
       of $500B to $1T by year end (Musk); Terafab test chip in May or June (Musk).
     - **2028 and later:** Starlink Mobile service on the new spectrum in early 2028 (Shotwell); the first Louisiana
       launch, 2028 the aim and 2029 "highly likely" (Musk); Terafab volume production around Q3 2028 (Musk); about
       100x Starlink bandwidth and about 100,000 satellites within about 3 years (Musk).
9. **Owners and insiders.**
   - The board (SpaceX's leadership page: Ira Ehrenpreis, Randy Glein, Antonio J. Gracias, Steve Jurvetson, Luke
     Nosek, Roelof Botha), with board changes as they are announced.
   - Insider sales and buys, with a one-line summary ("3 insiders sold $41M in 30 days, none bought").
   - Top-holder changes each quarter.
   - Short interest and days to cover.
10. **Links and notes.**
    - **Shared links:** Nik shares a YouTube, X or article link. It becomes a dated card: who, when and how long,
      plus a "talks their book" note when it applies. Under that comes each claim, with its tag and timestamp. A
      timestamp opens the video at that moment.
    - Claims that feed another section say where they went (the promise ledger, the scorecard).
    - Things we couldn't confirm are listed as unconfirmed.
    - **Notes:** dated notes from Nik or Claude, for the items no feed covers (Customer B, Cursor, Grok, lawsuits).
    - Design where **Add a link** and **Add a note** live. That could be on this page, the iOS share sheet into
      Sunny, or both.
11. **Size of the prize.** Once a year, one row per market (AI compute, satellite broadband, direct-to-phone, launch,
    space data centres):
    - the size
    - whose estimate it is (Musk's own, or an independent one)
    - what today's price assumes ("SpaceX needs about 9% of it")
    - The Q3 documents give only management's own figures (connectivity "several hundred billion dollars" a year;
      bandwidth demand up 1,000 times in 3 to 5 years; about 90% of mass to orbit today) and no independent estimate,
      so design the "no independent estimate yet" state.
    - Terafab (terafab.ai, a joint Tesla and SpaceX page, undated): about 1 TW of chips a year from a roughly
      100,000,000 sq ft site; the AI5, AI6 and D3 chips; scale goals of 1 billion Optimus robots, 10 million tonnes a
      year to orbit and 1 TW+ of solar. These are claims, tagged as such with the page as source, never valuation
      inputs. Terafab's dated promises (test chip in May or June 2027, volume around Q3 2028) come from the Q3 call
      and sit in the promise ledger.
12. **What shareholders are asking.** SpaceX runs an investor question portal before each call (Q3: 102 questions,
    1,707 people, closed 19 Oct). Show the top questions by votes, tagged as questions, never as facts. It has no
    answers; the webcast took two of them. Its text must be shown as plain text.

## The data

The server sends **one JSON document per idea**, `sunny-research?idea=spacex`, built like Home's. Every number
arrives twice: as a raw value, and as a `display` string the design shows as-is. Every section carries `updated`
(when it last changed) and `next` (when the next update is due), so a late feed shows its last good value with a date
and is never blank. The `company` field stays on every item (always `SPCX` for now), so Tesla can join the same shape.

Shared shapes:
- `tone`: `helps` | `hurts` | `neutral` | `watch`
- `tag`: `fact` | `claim` | `forecast` | `opinion` | `promise`
- `source`: `{ "kind": "filing|launch|regulator|company|news|video|post|note|data", "name": "SEC 8-K", "url": "...", "at": "2026-11-06T08:41:00-05:00" }`

The values below show the shape. The Q3 numbers (Customer B, revenue per user, segment figures, the value, the
promise) are real; the rest are placeholders.

```json
{
  "idea": "spacex",
  "title": "SpaceX",
  "asOf": "2026-11-09T16:05:00-05:00",
  "names": [
    { "ticker": "SPCX", "name": "SpaceX", "price": 133.59, "priceDisplay": "$133.59",
      "move": 0.048, "moveDisplay": "4.8%", "valueDisplay": "$1.81T", "sharesOut": 13580000000,
      "holding": { "book": "N", "line": "2,100 shares · 10 Jan 2028 calls" } }
  ],

  "breakers": [
    { "id": "customer_b", "company": "SPCX",
      "text": "Customer B passes 40% of revenue, or its contract is cut",
      "status": "watching",
      "check": "34.5% of Q3 revenue, on short contracts at spot rates (24.2% over nine months)",
      "how": "auto", "checked": "2026-10-22", "trippedAt": null,
      "source": { "kind": "filing", "name": "10-Q Q3 2026", "url": "...", "at": "2026-10-22T16:05:00-04:00" } }
  ],

  "changes": [
    { "id": "c_1020", "date": "2026-10-20", "company": "SPCX", "section": "scorecard",
      "line": "Q3 revenue $14.6B, SI now half of it; Customer B 34.5% of the total",
      "tone": "watch", "tag": "fact", "big": true,
      "source": { "kind": "filing", "name": "Q3 2026 results", "url": "...", "at": "2026-10-20T16:05:00-04:00" } }
  ],

  "valuation": [
    { "ticker": "SPCX", "valueDisplay": "$1.81T",
      "salesDisplay": "$58B a year on Q3 · $100B run-rate target for December", "multiple": "31x Q3 sales",
      "pieces": [
        { "label": "SI on its current earnings", "display": "placeholder" },
        { "label": "Connectivity at telecom multiples", "display": "placeholder" },
        { "label": "Launch at peer multiples", "display": "placeholder" },
        { "label": "The bet: compute to 13 GW, Starship, Mobile as a carrier", "display": "placeholder", "share": null } ],
      "implied": { "week": "7.2%", "read": "Real moves ran bigger than this 5 of the last 8 weeks" } }
  ],

  "scorecard": [
    { "id": "starlink_arpu", "company": "SPCX", "group": "Connectivity", "tier": "core",
      "title": "Starlink revenue per user", "plain": "Average monthly revenue per home subscriber",
      "kind": "number", "freq": "quarterly",
      "value": 69, "display": "$69", "period": "Q3 2026",
      "points": [ { "p": "Q3 2025", "d": "$83" }, { "p": "Q1 2026", "d": null, "note": "not reported alone" },
                  { "p": "Q2 2026", "d": "$66" }, { "p": "Q3 2026", "d": "$69" } ],
      "trend": "Up from $66 last quarter; down from $83 a year ago",
      "line": { "value": 65, "display": "$65", "bad": "below", "setBy": "Nik" },
      "read": "Cheaper plans and new countries pulled it down over the year; Q3 was helped by customer mix",
      "tone": "watch", "updated": "2026-10-20", "next": "2027-01-28", "source": {} },
    { "id": "starship", "company": "SPCX", "group": "Space", "tier": "core",
      "title": "Starship", "kind": "status",
      "stages": [ { "label": "Flight 14", "status": "done", "date": "2026-09" },
                  { "label": "Flight 15: catch booster and ship", "status": "next", "due": "2026-11" },
                  { "label": "Ship reflown, refuelled in orbit", "status": "planned", "due": "2027 early" } ] }
  ],

  "rules": [
    { "id": "fcc_800mhz", "company": "SPCX", "where": "United States", "who": "FCC",
      "title": "800 MHz spectrum deal", "stage": "applied", "tone": "helps",
      "read": "More spectrum for Starlink Mobile",
      "next": { "date": "2027-06-30", "what": "expected closing, first half of 2027" }, "updated": "2026-10-20", "source": {} }
  ],

  "rivals": [
    { "id": "broadband", "title": "Satellite broadband", "metric": "Satellites in orbit",
      "ours": { "name": "Starlink", "display": "11,100" },
      "theirs": [ { "name": "Kuiper", "display": "300" } ],
      "read": "Kuiper is years behind but has Amazon's money", "updated": "2026-11-02" }
  ],
  "partners": [
    { "carrier": "T-Mobile", "with": "Starlink", "what": "Phone service from satellites; may turn rival as Starlink Mobile becomes a carrier" },
    { "carrier": "Verizon", "with": "AST SpaceMobile", "what": "Investor and partner" },
    { "carrier": "AT&T", "with": "AST SpaceMobile", "what": "Investor and partner" }
  ],

  "promises": {
    "score": { "SPCX": { "display": "4 of 15 on time", "late": "the rest run about 3 years late" } },
    "items": [
      { "id": "p_runrate_100b", "company": "SPCX", "said": "2026-10-20", "where": "Q3 2026 webcast (Johnsen)",
        "what": "$100B annual run-rate on December revenue", "due": "2026-12-31",
        "status": "open", "secondHand": false, "source": {} },
      { "id": "p_space_dc", "company": "SPCX", "said": "2026-11-06", "where": "Ron Baron on CNBC",
        "what": "Space data centres begin launching", "due": "2028-12-31",
        "status": "open", "secondHand": true, "source": {} }
    ]
  },

  "owners": {
    "insiderLine": "3 insiders sold $41M in 30 days, none bought",
    "insiders": [ { "date": "2026-11-03", "company": "SPCX", "who": "Director", "action": "sold",
                    "display": "$12M", "plan": true, "source": {} } ],
    "holders": [ { "company": "SPCX", "name": "Baron Capital", "change": "+1.2%", "quarter": "Q3 2026" } ],
    "short": [ { "company": "SPCX", "pct": "2.4% of float", "days": "1.1 days to cover", "asOf": "2026-10-31" } ]
  },

  "links": [
    { "id": "l_baron", "kind": "video", "site": "YouTube",
      "title": "Ron Baron on CNBC Squawk Box", "who": "Ron Baron",
      "whoNote": "Top holder; says he talks his book",
      "published": "2026-11-06", "shared": "2026-11-08", "length": "6:40",
      "url": "https://www.youtube.com/watch?v=kvlEa0RpSmA", "status": "ready",
      "claims": [
        { "at": "3:20", "tag": "promise", "text": "Musk says space data centres launch from 2027 to 2028", "goesTo": "promises" } ],
      "unconfirmed": [ "Power figures for China and the US" ] }
  ],
  "notes": [ { "id": "n_1", "date": "2026-11-08", "by": "Nik", "company": "SPCX", "section": "SI", "text": "..." } ],

  "tam": [
    { "market": "Space data centres", "company": "SPCX", "display": "$1T by 2035", "whose": "Musk",
      "independent": "$200B", "priced": "Today's value needs about 9% of it", "updated": "2026-11" }
  ],

  "shelf": [
    { "id": "scorecard", "title": "Scorecard", "summary": "1 of 9 core numbers past its line" }
  ]
}
```

A link's `status` is one of these:
- `reading`: about a minute
- `ready`
- `no_transcript`: the video has no captions
- `needs_text`: X posts can't be read without the paid X API, so Nik pastes the text or a screenshot

## How often it updates

The app reads the document when the tab opens and on pull to refresh. The price refreshes every 15 seconds in market
hours, like Home. The server rebuilds the document every 15 minutes on weekdays from 6 AM to 10 PM ET, and right away
whenever a feed brings something new.

| Part | Source | How often |
|---|---|---|
| Price, day move, company value | the app's quote feed | every 15 s, 9:30 to 4:00 ET |
| Filings: 8-K, 10-Q, Form 4, 13D/G, S-3 | SEC EDGAR (free) | checked every 15 min |
| Quarterly results, webcast transcript, guidance | SpaceX investor relations (release, transcript PDF) | quarterly, on report day |
| Company news (results, financings, board changes) | SpaceX IR press releases: RSS `https://ir.spacex.com/rss/pressrelease.aspx`, or JSON `https://ir.spacex.com/feed/PressRelease.svc/GetPressReleaseList` (headline, date, PDF link) | checked every 15 min |
| Earnings dates, webcasts, decks | SpaceX IR events, JSON `https://ir.spacex.com/feed/Event.svc/GetEventList` (the RSS event feed is empty) | daily; the call is announced about 4 days before |
| Board | SpaceX IR leadership page (6 directors and the governance papers); changes arrive as press releases | when a release says so |
| SpaceX on X | not readable without the paid X API | only links Nik shares by hand |
| What shareholders are asking | SpaceX's investor question portal (public JSON of questions and votes, no answers) | before each call |
| Launches, Starship tests, anomalies | public launch data (free) | hourly, every 15 min on launch days |
| FCC and FAA decisions | FCC and FAA sites (free) | daily |
| Implied weekly move | option chains Sunny already pulls | daily after the close |
| Scorecard numbers | earnings, 10-Q, shareholder letter | quarterly, on report day |
| Valuation | price live, sales quarterly, peer multiples weekly | as listed |
| News lines in This week | a reading pass after the close (news source to decide) | daily |
| Rivals | company posts, launch data | weekly |
| Musk posts and promises | a weekly pass, plus any shared link | weekly (Saturday); open turns late on its due date |
| Short interest | FINRA | twice a month |
| Top holders | 13F filings | quarterly, 45 days after quarter end |
| Shared links | Nik shares a link | ready about a minute later |
| Notes | Nik or Claude | when written |
| Size of the prize | research pass | once a year |
| Thesis-breakers | re-checked whenever any input above updates | push the moment one trips |

## States to design

- **Alerts:**
  - All clear.
  - One breaker watching.
  - One tripped, which also shows the Home line and the push text.
- **A quiet week:** nothing changed.
- **Report day:** scorecard numbers marked as new today.
- **A late or broken feed:** the last good value with its date and a "late" mark.
- **No line set yet:** the number and trend with no good-or-bad read, until Nik sets the line.
- **A promise turning late on its due date.**
- **A claim confirmed or proven wrong later:** the tag changes, with the date.
- **Shared links:** reading, ready, no transcript, needs text.
- **The book does not hold SPCX:** no holding line.
- **Privacy on:** money and holdings hidden, as elsewhere in the app.
- **Screen and accessibility:**
  - 393 and 430 wide
  - large Dynamic Type
  - VoiceOver says helps or hurts in words

## Words and numbers

- No em dashes or en dashes; use · or -.
- Money is in K and M as everywhere in Sunny, and B and T for company values. Prices and strikes are exact.
  Percentages take one decimal.
- Helps or hurts is always written as a word, never shown only by a mark.
- Tags read Fact, Claim, Forecast, Opinion, Promise.

## Open for design

- Where Research lives: a fourth tab next to Search, or opened from Home or Search.
- The top half and the shelf, against one long page.
- Whether the ideas list shows when there is only one idea.
- Where Add a link and Add a note live.
- Room for a second name later: Tesla joins as its own idea, and a merger watch (the value ratio, the share swap, who
  would own the combined company, the stage) appears when both are covered. Do not design it now.

## Not in scope

- **Tesla**, its scorecard, the robotaxi state grid, and the merger watch. They come later.
- **Options positioning:** walls, flow, and implied against real for the ladder. These stay on Positions and Walls.
- **Orders:** the app never trades.
- A full news reader.
- Reading X automatically, which needs the paid X API (decide later).
