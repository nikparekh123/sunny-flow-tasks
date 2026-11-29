# Research tab · SpaceX (SPCX) only · design brief

Give this whole file to Claude Design. It is the 8 Nov brief (docs/RESEARCH_TAB_DESIGN_BRIEF.md) cut down to
SpaceX alone (Nik, 29 Nov 2026: "I want to build only spcx for now"). Tesla, and the merger watch that needs both
names, come later as their own idea; leave room for them, but do not design them now.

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
   - SpaceX, SPCX: price, day move and company value.
   - The book's holding in one line (for example "2,100 shares · 10 Jan 2028 calls").
   - When it was last updated.
2. **Alerts.** Thesis-breakers.
   - When none has tripped, it is one line: "All clear · 9 checked". Tapping it opens the list.
   - A tripped breaker goes to the top of the page with what tripped it, when, and the source.
   - A "watching" breaker (getting close) shows its check line.
3. **This week.** The change feed, newest first and grouped by day. Each item shows:
   - one plain line
   - helps, hurts or neutral
   - a tag: fact, claim, forecast, opinion or promise
   - its source, which opens the filing, launch record, video moment or post

   Big items are marked. A quiet week says so.
4. **Valuation.**
   - its value against its sales
   - **what the price assumes:** today's businesses (Starlink, launch) valued at normal peer multiples, and the
     rest, which is the bet (the SI build-out, space data centres, Starship)
   - the weekly move the options market expects, and whether real moves have run bigger or smaller lately

**The shelf (each row opens a page)**

5. **Scorecard.**
   - The numbers are grouped by segment: SI, Connectivity, Space and Money.
   - **Core** numbers come first, **context** numbers after.
   - Each number is built like an economy card: the value, its last four points, the trend ("Down 3 quarters in a
     row"), Nik's line (the level that breaks the story) and a good-or-bad read.
   - Some items are a status, not a number: Customer B, the Starship milestones. These show stages with dates.
6. **Rules and regulators.**
   - Only the rules that can move the thesis: spectrum (FCC), launch licences (FAA), and any country decisions on
     Starlink. Each shows who decides, where, its stage (proposed, applied, passed, in force, struck down, denied),
     helps or hurts, and the next date.
7. **Rivals and partners.**
   - Head-to-head pairs, each with one number on both sides and one read:
     - Kuiper against Starlink
     - AST SpaceMobile against Starlink Mobile
     - Rocket Lab, Blue Origin, ULA and China against Falcon
   - Carriers are shown as partners: T-Mobile with Starlink; Verizon and AT&T with AST.
8. **Musk promise ledger (SpaceX).**
   - **The score:** how many SpaceX promises were kept on time, and how late the rest typically run.
   - **Open promises:** soonest due first.
   - **Past promises:** kept, late or dropped, with days late.
   - Each promise shows the date said, where it was said, what was promised, the due date and the source.
   - Second-hand promises (someone quoting Musk) are marked.
9. **Owners and insiders.**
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
11. **Size of the prize.** Once a year, one row per market (satellite broadband, direct-to-phone, launch, space data
    centres):
    - the size
    - whose estimate it is (Musk's own, or an independent one)
    - what today's price assumes ("SpaceX needs about 9% of it")

## The data

The server sends **one JSON document per idea**, `sunny-research?idea=spacex`, built like Home's. Every number
arrives twice: as a raw value, and as a `display` string the design shows as-is. Every section carries `updated`
(when it last changed) and `next` (when the next update is due), so a late feed shows its last good value with a date
and is never blank. The `company` field stays on every item (always `SPCX` for now), so Tesla can join the same shape.

Shared shapes:
- `tone`: `helps` | `hurts` | `neutral` | `watch`
- `tag`: `fact` | `claim` | `forecast` | `opinion` | `promise`
- `source`: `{ "kind": "filing|launch|regulator|company|news|video|post|note|data", "name": "SEC 8-K", "url": "...", "at": "2026-11-06T08:41:00-05:00" }`

The values below show the shape. Most are placeholders. The real ones are the Baron video, Starlink ARPU falling
from $83 to $69 and the carrier partners.

```json
{
  "idea": "spacex",
  "title": "SpaceX",
  "asOf": "2026-11-09T16:05:00-05:00",
  "names": [
    { "ticker": "SPCX", "name": "SpaceX", "price": 133.59, "priceDisplay": "$133.59",
      "move": 0.048, "moveDisplay": "4.8%", "valueDisplay": "$1.9T",
      "holding": { "book": "N", "line": "2,100 shares · 10 Jan 2028 calls" } }
  ],

  "breakers": [
    { "id": "arpu_floor", "company": "SPCX",
      "text": "Starlink revenue per user falls below $65",
      "status": "watching",
      "check": "Q3 was $69, down 3 quarters in a row",
      "how": "auto", "checked": "2026-11-09", "trippedAt": null, "source": {} }
  ],

  "changes": [
    { "id": "c_1029", "date": "2026-11-06", "company": "SPCX", "section": "scorecard",
      "line": "Musk says space data centres launch from 2027 to 2028",
      "tone": "helps", "tag": "promise", "big": true,
      "source": { "kind": "video", "name": "Ron Baron on CNBC",
                  "url": "https://www.youtube.com/watch?v=kvlEa0RpSmA&t=200" } }
  ],

  "valuation": [
    { "ticker": "SPCX", "valueDisplay": "$1.9T", "salesDisplay": "$24B a year", "multiple": "79x sales",
      "pieces": [
        { "label": "Starlink at telecom multiples", "display": "$250B" },
        { "label": "Launch at peer multiples", "display": "$60B" },
        { "label": "The bet: SI build-out, data centres, Starship", "display": "$1.59T", "share": 0.84 } ],
      "implied": { "week": "7.2%", "read": "Real moves ran bigger than this 5 of the last 8 weeks" } }
  ],

  "scorecard": [
    { "id": "starlink_arpu", "company": "SPCX", "group": "Connectivity", "tier": "core",
      "title": "Starlink revenue per user", "plain": "Average monthly revenue per home subscriber",
      "kind": "number", "freq": "quarterly",
      "value": 69, "display": "$69", "period": "Q3 2026",
      "points": [ { "p": "Q4 2025", "d": "$83" }, { "p": "Q1 2026", "d": "$77" },
                  { "p": "Q2 2026", "d": "$72" }, { "p": "Q3 2026", "d": "$69" } ],
      "trend": "Down 3 quarters in a row",
      "line": { "value": 65, "display": "$65", "bad": "below", "setBy": "Nik" },
      "read": "Falling as cheaper plans and new countries grow; still above the line",
      "tone": "watch", "updated": "2026-10-29", "next": "2027-01-28", "source": {} },
    { "id": "starship", "company": "SPCX", "group": "Space", "tier": "core",
      "title": "Starship", "kind": "status",
      "stages": [ { "label": "V3 first flight", "status": "done", "date": "2026-09-14" },
                  { "label": "Ship caught", "status": "next", "due": "2026-12" } ] }
  ],

  "rules": [
    { "id": "fcc_spectrum", "company": "SPCX", "where": "United States", "who": "FCC",
      "title": "More spectrum for direct-to-phone", "stage": "applied", "tone": "helps",
      "read": "Would raise phone speeds and capacity",
      "next": { "date": "2026-12-15", "what": "FCC open meeting" }, "updated": "2026-11-04", "source": {} }
  ],

  "rivals": [
    { "id": "broadband", "title": "Satellite broadband", "metric": "Satellites in orbit",
      "ours": { "name": "Starlink", "display": "9,000" },
      "theirs": [ { "name": "Kuiper", "display": "300" } ],
      "read": "Kuiper is years behind but has Amazon's money", "updated": "2026-11-02" }
  ],
  "partners": [
    { "carrier": "T-Mobile", "with": "Starlink", "what": "Phone service from satellites" },
    { "carrier": "Verizon", "with": "AST SpaceMobile", "what": "Investor and partner" },
    { "carrier": "AT&T", "with": "AST SpaceMobile", "what": "Investor and partner" }
  ],

  "promises": {
    "score": { "SPCX": { "display": "4 of 15 on time", "late": "the rest run about 3 years late" } },
    "items": [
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
