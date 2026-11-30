/**
 * SpaceX's quarterly content for Research (handoff 2026-11-29-research README §4). Everything here comes from SpaceX's
 * own Q3 2026 documents (results and webcast 20 Oct 2026, 10-Q 22 Oct 2026) or from sources named on each row; the
 * live parts (price, news, filings, questions, launches, options) are fetched by index.ts.
 *
 * ⚠ UPDATE EACH QUARTER (next: SpaceX's Q4 report, late January 2027): the scorecard values, the breakers' checks and
 * states, the rules and courts, the open promises from the webcast, `Q` and `UPD`. Never guess a figure: leave a value
 * null (the page shows "No data") rather than fill it.
 */

export const Q = { label: 'Q3 2026', cols: ['Q3 2025', 'Q1 2026', 'Q2 2026', 'Q3 2026'], filed: '2026-10-22', next: 'late January' };
export const UPD = 'From the Q3 10-Q, Oct 22 · next late January';
export const SHARES = 13.58e9;           // shares outstanding (10-Q cover), for the company value
export const SALES = { q3: 14.575e9, runRate: 100e9, q1Lo: 33e9, q1Hi: 37e9 };
/** The multiple, quarter by quarter (handoff 2026-11-30 §8): the close at each quarter end SpaceX has been listed for
    (it listed 12 Jun 2026) against that quarter's sales at a year, with today's shares. Nik, 30 Nov: real quarter ends
    only; the dashed trend line and its next-quarter bar come with the third (end of December). Add a row each report day. */
export const QEND = [{ q: 'Q2 2026', end: '2026-06-30', sales: 7.814e9 }, { q: 'Q3 2026', end: '2026-09-30', sales: 14.575e9 }];

// ── The breakers (nine to start; lines are suggestions until Nik sets them, QUESTIONS.md R1) ──
// state: this quarter's read; `auto` ones the server re-checks on every build. `short` is the one line on the ideas card
// and the Home line when the breaker is not clear.
export interface Breaker { k: string; text: string; auto: boolean; state: 'clear' | 'watch' | 'trip'; check: string; short: string; checked: string }
export const BREAKERS: Breaker[] = [
  { k: 'custb', text: 'Customer B passes 40% of revenue, or its contract is cut', auto: true, state: 'watch',
    check: '34.5% of Q3 revenue, on short contracts at spot rates (24.2% over nine months)',
    short: 'Customer B is 34.5% of revenue; your line is 40%', checked: '2026-10-22' },
  { k: 'runrate', text: 'December revenue under about $8.3B, the $100B run-rate', auto: true, state: 'clear',
    check: 'Known in the late January report', short: 'December revenue under the $100B run-rate', checked: '2026-10-22' },
  { k: 'q1', text: 'Q1 2027 revenue under $33B, the low end of guidance', auto: true, state: 'clear',
    check: 'Guided at $33B to $37B · reported in April', short: 'Q1 2027 revenue under $33B', checked: '2026-10-22' },
  { k: 'comp', text: 'Compute under 2.5 GW at year end, or a 2027 pace too slow for 13 GW', auto: true, state: 'clear',
    check: '1.7 GW at Q3 · the 2 GW promised for October is late', short: 'Compute behind the 2.5 GW year-end line', checked: '2026-10-22' },
  { k: 'fund', text: 'Investment-grade rating lost, or net cash turns negative', auto: true, state: 'clear',
    check: 'Net cash about $52B · rated investment grade', short: 'Funding: rating or net cash', checked: '2026-10-22' },
  { k: 'colossus', text: 'An injunction in the Colossus II Clean Air Act suit', auto: false, state: 'clear',
    check: 'Not dismissed Oct 19 · no injunction', short: 'An injunction at Colossus II', checked: '2026-10-22' },
  { k: 'ship', text: 'No catch of both stages by Q1 2027, or an FAA grounding', auto: true, state: 'clear',
    check: 'Flight 15 (Nov 14) caught the ship; the booster skipped its catch · both stages still to come', short: 'Starship: no catch of both stages, or a grounding', checked: '2026-11-30' },
  { k: 'arpu', text: 'Starlink revenue per user falls below $65', auto: true, state: 'clear',
    check: 'Q3 was $69, Q2 $66', short: 'Starlink revenue per user under $65', checked: '2026-10-22' },
  { k: 'cad', text: 'Launches fall for a fourth quarter in a row', auto: true, state: 'clear',
    check: '44, 40, 38, 35 · Q4 known in late January', short: 'Launches falling a fourth quarter', checked: '2026-10-22' },
];

// ── The scorecard (README §2.3). v: display per column (null = not reported on its own), n: raw for the bars. ──
// ln: Nik's line [level, text] where a breaker sets one (all three suggested, R1); read + tone only with a line.
export interface Num { t: string; d: string; v: (string | null)[]; n: (number | null)[]; tr: string; ln?: [number, string]; read?: string; tone?: string; live?: boolean }
export interface Stage { t: string; stages: [string, 'done' | 'next' | 'later', string][]; read: string; tone: string }
export const NUMS: Record<string, Num> = {
  sirev: { t: 'SI revenue', d: '$7.6B', v: ['$813M', null, '$2.6B', '$7.6B'], n: [0.813, null, 2.561, 7.56], tr: 'Up 3x on last quarter' },
  siebitda: { t: 'SI Adj EBITDA', d: '$5.0B', v: ['−$428M', null, '$1.1B', '$5.0B'], n: [-0.428, null, 1.146, 4.953], tr: 'From a loss a year ago' },
  comp: { t: 'Compute online', d: '1.7 GW', v: ['0.6', null, '1.4', '1.7'], n: [0.6, null, 1.4, 1.7], tr: 'Up 0.3 GW on last quarter',
    ln: [2.5, 'Breaks under 2.5 GW at year end · suggested'], read: 'Needs 0.8 GW more by Dec 31; the 2 GW due in October is late', tone: 'neutral' },
  sicapex: { t: 'SI capex', d: '$16.4B', v: ['$4.8B', null, '$15.8B', '$16.4B'], n: [4.8, null, 15.8, 16.4], tr: 'Up from $15.8B last quarter' },
  custb: { t: 'Customer B share of revenue', d: '34.5%', v: ['Under 10%', null, null, '34.5%'], n: [8, null, null, 34.5], tr: '24.2% over nine months',
    ln: [40, 'Breaks above 40%, or on any cut · suggested'], read: 'One AI compute customer, about two thirds of SI, on short contracts at spot rates', tone: 'watch' },
  adv: { t: 'Advertising revenue', d: '$538M', v: ['$454M', null, '$367M', '$538M'], n: [0.454, null, 0.367, 0.538], tr: 'Up from $367M last quarter' },
  subs: { t: 'Consumer subscribers', d: '13.6M', v: ['7.2M', null, '12.0M', '13.6M'], n: [7.2, null, 12, 13.6], tr: 'Up 1.6M on last quarter' },
  arpu: { t: 'Starlink revenue per user', d: '$69', v: ['$83', null, '$66', '$69'], n: [83, null, 66, 69], tr: 'Up from $66 last quarter; down from $83 a year ago',
    ln: [65, 'Breaks below $65 · suggested'], read: 'Cheaper plans and new countries pulled it down over the year; Q3 was helped by customer mix', tone: 'neutral' },
  connrev: { t: 'Connectivity revenue', d: '$5.2B', v: ['$3.1B', null, '$4.3B', '$5.2B'], n: [3.097, null, 4.291, 5.248], tr: 'Up 22.3% on last quarter' },
  connebitda: { t: 'Connectivity Adj EBITDA', d: '$3.5B', v: ['$1.9B', null, '$2.6B', '$3.5B'], n: [1.923, null, 2.597, 3.499], tr: 'Up 34.7% on last quarter' },
  ent: { t: 'Enterprise and government revenue', d: '$2.1B', v: ['$1.1B', null, '$1.8B', '$2.1B'], n: [1.111, null, 1.806, 2.127], tr: 'Up 17.8% on last quarter' },
  launches: { t: 'Launches', d: '35', v: ['44', null, '38', '35'], n: [44, null, 38, 35], tr: 'Down from 38 last quarter and 44 a year ago', live: true },
  mass: { t: 'Mass to orbit', d: '476 t', v: ['525 t', null, '485 t', '476 t'], n: [525, null, 485, 476], tr: 'Down from 485 t last quarter' },
  rev: { t: 'Revenue', d: '$14.6B', v: ['$5.6B', null, '$7.8B', '$14.6B'], n: [5.576, null, 7.814, 14.575], tr: 'Up 86.5% on last quarter' },
  ebitda: { t: 'Adj EBITDA', d: '$8.8B', v: ['$2.2B', null, '$3.5B', '$8.8B'], n: [2.169, null, 3.538, 8.809], tr: 'Up 2.5x on last quarter' },
  capex: { t: 'Capex', d: '$19.6B', v: ['$6.9B', null, '$18.4B', '$19.6B'], n: [6.9, null, 18.4, 19.6], tr: 'Up from $18.4B last quarter' },
};
// Flight 15 (14 Nov 2026): the tower caught the ship for the first time; the booster skipped its catch and came down in
// the Gulf (Interesting Engineering, Aerospace America, CBS Austin, read 30 Nov).
export const SHIP: Stage = { t: 'Starship', stages: [['Flight 14: first orbit', 'done', 'Sep 28'], ['Flight 15: ship caught by the tower', 'done', 'Nov 14'],
  ['Flight 16: both stages caught, first from Florida', 'next', 'No date yet'], ['Ship reflown, refuelled in orbit', 'later', 'Early 2027']],
  read: 'The ship was caught on Flight 15; the booster skipped its catch and came down in the Gulf', tone: 'neutral' };
export const FACTS: Record<string, { t: string; per: string; rows: [string, string, string?][] }> = {
  reach: { t: 'Reach', per: 'Q3 2026', rows: [['Aircraft fitted', '3,800+', 'About 12,000 contracted'], ['Starlink Mobile', '22M a month'], ['Countries', '174'], ['Satellites', '11.1K']] },
  spx: { t: 'Starship and margin', per: 'Q3 2026', rows: [['Starship launches', '2'], ['Space operating income', '−$7M', 'Q2 −$542M · Q3 2025 $259M']] },
  bal: { t: 'Balance sheet', per: 'Sep 30, 2026', rows: [['Backlog', '$63.0B', '67% within a year'], ['Cash', '$51.3B', 'Plus $38.6B in securities'], ['Debt', '$38.0B'], ['Cash from operations, nine months', '$13.1B', 'Against $48.1B of capex']] },
};
// group, core, context numbers, fact cards; the breaker each group's status follows
export const GROUPS: [string, string[], string[], string[], string, string[]][] = [
  ['SI', ['sirev', 'siebitda', 'comp', 'sicapex', 'custb'], ['adv'], [], 'Revenue, compute, Customer B', ['custb', 'comp']],
  ['Connectivity', ['subs', 'arpu', 'connrev', 'connebitda'], ['ent'], ['reach'], 'Subscribers, revenue per user', ['arpu']],
  ['Space', ['launches', 'mass', 'ship'], [], ['spx'], 'Launches, Starship', ['cad', 'ship']],
  ['Money', ['rev', 'ebitda', 'capex'], [], ['bal'], 'Revenue, capex, cash', ['fund', 'runrate', 'q1']],
];

// ── Rules and regulators (10-Q of 22 Oct; FCC, FAA and court records) ──
const STG = ['Proposed', 'Applied', 'Passed', 'In force'], CT = ['Filed', 'Dismissal ruled', 'Trial', 'Ruling'];
const U = { fcc: 'https://www.fcc.gov/', faa: 'https://www.faa.gov/space', sec: 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001181412' };
export const RULES = { sum: '4 at regulators · 3 in court', upd: 'Updated Oct 22 · checked by hand', items: [
  ['FCC', 'United States', '15,000 Starlink Mobile V2 satellites', 'Room for phone service from space at scale', 'helps', STG, 3, 'Approved', 'No date', 'Launches start with V3', 'FCC order', U.fcc],
  ['FCC', 'United States', 'EchoStar spectrum deal', 'Spectrum for Starlink Mobile service from early 2028', 'helps', STG, 2, 'Approved May 12', 'Nov 30, 2027', 'Expected closing', 'FCC approval, May 12', U.fcc],
  ['FCC', 'United States', '800 MHz spectrum deal', 'More spectrum for Starlink Mobile', 'helps', STG, 1, 'Applied', 'First half of 2027', 'Expected closing', 'Q3 10-Q', U.sec],
  ['FAA', 'United States', 'Flight 15 licence', 'Covered a return to the tower and catching both stages; flown Nov 13', 'helps', STG, 3, 'Used', 'No date yet', 'Flight 16 needs its own licence', 'FAA', U.faa],
  ['Federal court', 'United States', 'Colossus II Clean Air Act suit', 'An injunction would slow compute at Colossus II', 'hurts', CT, 1, 'Not dismissed Oct 19', 'No date', 'No injunction hearing set', 'Q3 10-Q', U.sec],
  ['Courts and Virginia', 'United States', 'Grok image suits and an Attorney General notice', 'Legal cost and limits on Grok', 'hurts', CT, 0, 'Filed', 'No date', 'Waiting on the courts', 'Q3 10-Q', U.sec],
  ['European Commission', 'European Union', '€120M fine on X', 'A fine on X, now under appeal', 'hurts', ['Fined', 'Appealed', 'Ruling'], 1, 'Under appeal', 'No date', 'Appeal pending', 'Q3 10-Q', U.sec],
] as [string, string, string, string, string, string[], number, string, string, string, string, string][],
  big: '800 MHz spectrum deal', line: 'FCC, first half of 2027 · more spectrum for Starlink Mobile · Helps', sub: '3 approved · 1 pending · 3 in court' };

// ── The promise ledger, open: every dated promise from the Q3 webcast (Oct 20), who said it ──
// [due (ISO, for sorting and Late), due as said, what, who, what happened (optional: [status, when, line])]
export const OPEN: [string, string, string, string, [string, string, string]?][] = [
  ['2026-10-31', 'Oct 31', 'About 2 GW of compute by end of October', 'Johnsen, Musk'],
  ['2026-11-30', 'Nov 30', 'Flight 15 in November, catching booster and ship', 'Musk', ['part', 'Nov 14', 'Flew Nov 13; the ship was caught, the booster was not']],
  ['2026-12-31', 'Dec 31', 'Both stages back to the tower this year', 'Shotwell'],
  ['2026-12-31', 'Dec 31', '2.5 to 3 GW of compute by year end', 'Johnsen, Musk'],
  ['2026-12-31', 'Dec 31', 'A $100B run-rate on December revenue', 'Johnsen'],
  ['2026-12-31', 'Dec 31', 'Q4 capex of $35B to $40B', 'Johnsen'],
  ['2026-12-31', 'Dec 31', 'Aviation production doubled', 'Shotwell'],
  ['2027-03-31', 'Mar 31, 2027', 'Q1 revenue of $33B to $37B', 'Johnsen'],
  ['2027-04-30', 'Early 2027', 'Ship reflown and refuelled in orbit', 'Shotwell'],
  ['2027-06-30', 'Jun 2027', 'Terafab test chip in May or June', 'Musk'],
  ['2027-06-30', 'Jun 30, 2027', 'Starship flying weekly', 'Musk'],
  ['2027-07-31', 'Mid 2027', 'A few hundred V3 satellites up', 'Shotwell'],
  ['2027-12-31', 'Dec 31, 2027', 'Starship flying twice a week', 'Musk'],
  ['2027-12-31', 'Dec 31, 2027', '13 GW of compute, "highly confident"; 20 GW a stretch', 'Musk'],
  ['2027-12-31', 'Dec 31, 2027', 'Run-rate revenue of $500B to $1T', 'Musk'],
  ['2028-04-30', 'Early 2028', 'Starlink Mobile service on the new spectrum', 'Shotwell'],
  ['2028-09-30', 'Q3 2028', 'Terafab volume production', 'Musk'],
  ['2028-12-31', '2028', 'First Louisiana launch; 2029 "highly likely"', 'Musk'],
  ['2029-12-31', 'About 2029', 'About 100x Starlink bandwidth and about 100,000 satellites', 'Musk'],
];
export const WEBCAST = { said: 'Oct 20', src: 'Q3 webcast', url: 'https://ir.spacex.com/events/event-details/2026/Q3-2026-Earnings/default.aspx' };

// ── The board (SpaceX's leadership page, read 30 Nov 2026: eight directors; Don Harrison left 6 Nov) ──
export const BOARD: [string, string][] = [
  ['Elon Musk', 'Founder and CEO'], ['Gwynne Shotwell', 'President and COO'],
  ['Ira Ehrenpreis', 'Independent · chairs Compensation and Nominating'], ['Randy Glein', 'Independent · chairs Audit'],
  ['Antonio J. Gracias', 'Independent · Compensation and Nominating'], ['Steve Jurvetson', 'Independent · Audit'],
  ['Luke Nosek', 'Independent · Compensation and Nominating'], ['Roelof Botha', 'Independent · Audit'],
];

// ── Rivals and partners (sourced 30 Nov 2026; one tracker for every satellite bar: Jonathan McDowell, planet4589.org) ──
const MCD = 'https://planet4589.org/space/con/conlist.html';
export const RIVALS = {
  sum: "Starlink 11,185 satellites to Amazon Leo's 428", upd: 'Updated Nov 30 · by hand',
  big: '11,185 to 428', line: 'Starlink satellites against Amazon Leo, the nearest rival', sub: 'SpaceX carried 76% of mass to orbit in H1 2026, China about 10%',
  pairs: [
    { t: 'Satellite broadband', m: 'Satellites in orbit', rows: [['Starlink', '11,185', 11185, true], ['Eutelsat OneWeb', '654', 654, false], ['Amazon Leo (was Kuiper)', '428', 428, false]] as [string, string, number, boolean][],
      read: 'Amazon Leo lost 40 satellites on Vulcan’s first Leo flight on Nov 15 and has not started service', upd: 'Nov 29', src: 'McDowell’s satellite counts', url: MCD },
    { t: 'Phones from space', m: 'Satellites in orbit for phone service', rows: [['Starlink Mobile', '636', 636, true], ['AST SpaceMobile', '12', 12, false]] as [string, string, number, boolean][],
      read: 'Starlink Mobile has 22M users a month through partner carriers; AST has AT&T, Verizon and Vodafone behind it and aims for 45 satellites by mid 2027', upd: 'Nov 29', src: 'McDowell; AST’s Nov 9 results', url: 'https://www.sec.gov/Archives/edgar/data/0001780312/000119312526453758/asts-ex99_2.htm' },
    { t: 'Launch', m: 'Share of mass to orbit, first half of 2026', rows: [['SpaceX', '76%', 76, true], ['China', 'About 10%', 10, false], ['Everyone else', 'About 14%', 14, false]] as [string, string, number, boolean][],
      read: 'BryceTech’s count; SpaceX said “almost 90%” on the Q3 call. By number of launches SpaceX flew 46% this year', upd: 'Jun 30', src: 'BryceTech, Q2 2026', url: 'https://brycetech.com/reports/report-documents/bryce-briefing-2026-Q2/Bryce_Briefing_2026_Q2.pdf' },
  ],
  partners: [
    ['T-Mobile', 'Starlink', 'Phone service from satellites today · may turn rival as Starlink Mobile becomes a carrier'],
    ['Rogers, Deutsche Telekom, KDDI, Telstra and 9 more', 'Starlink', 'Phone service from satellites'],
    ['AT&T', 'AST SpaceMobile', 'Investor and partner'],
    ['Verizon', 'AST SpaceMobile', 'Investor and partner'],
    ['Vodafone', 'AST SpaceMobile', 'Investor and partner'],
  ] as [string, string, string][],
};

// ── The promise ledger, past (sourced 30 Nov 2026; due dates as said: early = Mar 31, late, Q4 or a bare year = Dec 31) ──
// [what, who, said, due, done, status, days late, source]
export const PAST_ROWS: [string, string, string, string, string, 'kept' | 'late' | 'dropped', number | null, string][] = [
  ['Starlink V3 satellites launching', 'SpaceX', 'Jul 2025', 'H1 2026', 'Sep 2026', 'late', 90, 'https://www.ispreview.co.uk/index.php/2026/09/spacex-successfully-puts-26-operational-starlink-v3-broadband-satellites-into-orbit.html'],
  ['First uncrewed Starships to Mars', 'Musk', 'Sep 2024', 'Late 2026', 'Dropped', 'dropped', null, 'https://www.nbcnews.com/science/space/spacex-prioritizes-moon-before-mars-musk-says-rcna258168'],
  ['The tower catches the Starship upper stage', 'Musk', 'Oct 2024', 'Early 2025', 'Nov 2026', 'late', 593, 'https://aerospaceamerica.aiaa.org/spacex-achieves-first-starship-tower-catch/'],
  ['T-Mobile satellite texting beta', 'SpaceX and T-Mobile', 'Aug 2022', 'Dec 2023', 'Jan 2025', 'late', 393, 'https://www.androidcentral.com/phones/t-mobile-customers-direct-to-cell-beta-registration'],
  ['Polaris Dawn, the first private spacewalk', 'SpaceX and Isaacman', 'Feb 2022', 'Q4 2022', 'Sep 2024', 'late', 619, 'https://www.space.com/spacex-polaris-dawn-astronaut-mission-launch-success'],
  ['Inspiration4, the first all-private crew in orbit', 'SpaceX', 'Feb 2021', 'Q4 2021', 'Sep 2021', 'kept', null, 'https://www.scientificamerican.com/article/spacex-launches-four-civilians-into-orbit-on-historic-inspiration4-flight/'],
  ['Starlink public beta', 'Musk', 'Apr 2020', 'Oct 2020', 'Oct 2020', 'kept', null, 'https://www.satellitetoday.com/connectivity/2020/10/28/spacex-launches-better-than-nothing-public-starlink-beta-with-99-month-service/'],
  ['Starship lands on the Moon', 'Shotwell', 'Oct 2019', '2021', 'Not yet', 'late', 1795, 'https://techcrunch.com/?p=1903146'],
  ['Starship reaches orbit', 'Musk', 'Sep 2019', 'Mar 2020', 'Sep 2026', 'late', 2372, 'https://payloadspace.com/starship-reaches-orbit-on-14th-test-flight/'],
  ['The dearMoon crew around the Moon', 'Musk', 'Sep 2018', '2023', 'Dropped', 'dropped', null, 'https://www.space.com/japanese-billionaire-cancels-spacex-starship-moon-dearmoon-flight'],
  ['The first crew to Mars', 'Musk', 'Sep 2017', '2024', 'Dropped', 'dropped', null, 'https://www.space.com/38313-elon-musk-spacex-fly-people-to-mars-2024.html'],
  ['Two cargo ships land on Mars', 'Musk', 'Sep 2017', '2022', 'Dropped', 'dropped', null, 'https://www.space.com/38313-elon-musk-spacex-fly-people-to-mars-2024.html'],
  ['Two paying tourists around the Moon on Dragon', 'SpaceX', 'Feb 2017', 'Late 2018', 'Dropped', 'dropped', null, 'https://spaceflightnow.com/2017/02/27/spacex-to-send-two-private-citizens-around-the-moon-and-back/'],
  ['A used Falcon 9 booster flies again', 'SpaceX and SES', 'Aug 2016', 'Late 2016', 'Mar 2017', 'late', 89, 'https://spaceflightnow.com/2017/03/31/spacex-flies-rocket-for-second-time-in-historic-test-of-cost-cutting-technology/'],
  ['Red Dragon lands on Mars', 'SpaceX', 'Apr 2016', '2018', 'Dropped', 'dropped', null, 'https://www.space.com/37563-spacex-drops-plans-for-powered-dragon-landings.html'],
  ['Astronauts fly on Crew Dragon', 'Musk', 'May 2014', '2016', 'May 2020', 'late', 1246, 'https://www.nasa.gov/blogs/spacestation/2020/05/31/crew-dragon-docks-to-space-station/'],
  ['Falcon Heavy flies', 'Musk', 'Apr 2011', '2013', 'Feb 2018', 'late', 1498, 'https://www.nasa.gov/history/5-years-ago-first-flight-of-the-falcon-heavy-rocket/'],
  ['Falcon 1 flies', 'SpaceX', 'Nov 2003', 'Early 2004', 'Mar 2006', 'late', 723, 'https://www.space.com/2196-spacex-inaugural-falcon-1-rocket-lost-launch.html'],
];
export const PAST = (() => {
  const kept = PAST_ROWS.filter((r) => r[5] === 'kept').length, late = PAST_ROWS.filter((r) => r[5] === 'late').length;
  return { score: `${kept} of ${PAST_ROWS.length} on time`, sub: 'The late ones ran a median 1.7 years late; 6 were dropped',
    dots: PAST_ROWS.map((r) => r[5]).sort((a, b) => ['kept', 'late', 'dropped'].indexOf(a) - ['kept', 'late', 'dropped'].indexOf(b)),
    rows: PAST_ROWS.map(([what, who, said, due, done, st, dl, url]) => ({ k: what, what, said: `Said ${said} (${who}) · due ${due}`, done, st,
      dl: st === 'kept' ? 'On time' : st === 'dropped' ? 'Not done' : done === 'Not yet' ? `${dl!.toLocaleString('en-US')} days overdue` : `${dl!.toLocaleString('en-US')} days late`, url })), late };
})();

// ── Size of the prize (sourced 30 Nov 2026): SpaceX's own figure from its S-1 (20 May 2026) against an independent one ──
// [market, size, whose, independent, how it is priced]
const S1 = 'https://www.sec.gov/Archives/edgar/data/1181412/000162828026040364/spaceexplorationtechnologib.htm';
export const PRIZE = {
  big: '2x to 60x', line: "SpaceX's own market sizes against the independent ones", sub: 'Terafab as claims only · not priced until you set the method',
  rows: [
    { m: 'AI compute', size: '$2.4T a year', whose: "SpaceX's own (S-1)", ind: 'IDC: over $1T a year of AI infrastructure by 2029', priced: 'Not priced yet', url: S1, iurl: 'https://www.idc.com/resource-center/blog/ai-infrastructure-spending-caps-historic-year-at-90-billion-in-q4-2025-2029-spending-to-eclipse-1-trillion/' },
    { m: 'Satellite broadband', size: '$870B a year', whose: "SpaceX's own (S-1)", ind: 'Goldman Sachs: $108B by 2035, $457B in its bull case', priced: 'Not priced yet', url: S1, iurl: 'https://www.goldmansachs.com/insights/articles/the-global-satellite-market-is-forecast-to-become-seven-times-bigger' },
    { m: 'Direct-to-phone', size: '$740B a year', whose: "SpaceX's own (S-1)", ind: 'Omdia: $12B by 2030', priced: 'Not priced yet', url: S1, iurl: 'https://www.lightreading.com/satellite/smartphone-satellite-direct-to-device-service-revenue-to-approach-12-billion-by-2030-omdia' },
    { m: 'Launch', size: 'Inside a $370B space market', whose: "SpaceX's own (S-1)", ind: 'Novaspace: $665B over the 10 years to 2035, satellites and launch together', priced: 'A share, not a market size', url: S1, iurl: 'https://nova.space/?p=25277' },
    { m: 'Space data centres', size: '100 GW of compute launched a year, no dollar figure', whose: "SpaceX's own goal (S-1)", ind: 'BCG: $240B to $320B a year by 2040', priced: 'Not priced yet', url: S1, iurl: 'https://www.bcg.com/publications/2026/space-based-data-centers-cost-outlook' },
    { m: 'Terafab chips', size: '1 TW of chips a year · test chip May or June 2027 · volume about Q3 2028', whose: 'Claim', ind: 'Claims only · no market figure (Morgan Stanley puts the plant at $35B to $45B)', priced: 'Not priced', claim: true, url: 'https://www.fool.com/earnings/call-transcripts/2026/10/20/spacex-spcx-q3-2026-earnings-call-transcript/', iurl: 'https://futurism.com/artificial-intelligence/elon-musk-terafab-finances' },
  ],
};

// ── What the price assumes (Nik, 30 Nov: "yes use those companies"): today's businesses at listed peers' multiples,
// refreshed weekly from their SEC filings and closing prices; the rest of the company value is the bet.
// Bases are SpaceX's Q3 2026 figures at a year (x4): SI and Connectivity on Adj EBITDA, Space (launch) on revenue, as
// Rocket Lab has no earnings to compare. Net cash: $51.3B cash + $38.6B securities - $38.0B debt (10-Q, Sep 30).
export const PEERS: Record<string, { name: string; cik: number }> = {
  CRWV: { name: 'CoreWeave', cik: 1769628 }, ORCL: { name: 'Oracle', cik: 1341439 },
  TMUS: { name: 'T-Mobile', cik: 1283699 }, VZ: { name: 'Verizon', cik: 732712 }, T: { name: 'AT&T', cik: 732717 },
  RKLB: { name: 'Rocket Lab', cik: 1819994 },
};
export const PIECES = [
  { k: 'si', l: 'SI on its current earnings', base: 4.953e9 * 4, basis: 'ebitda', peers: ['CRWV', 'ORCL'], baseD: 'Q3 Adj EBITDA $5.0B, at a year' },
  { k: 'conn', l: 'Connectivity at telecom multiples', base: 3.499e9 * 4, basis: 'ebitda', peers: ['TMUS', 'VZ', 'T'], baseD: 'Q3 Adj EBITDA $3.5B, at a year' },
  { k: 'launch', l: 'Launch at peer multiples', base: 1.767e9 * 4, basis: 'sales', peers: ['RKLB'], baseD: 'Q3 Space revenue $1.8B, at a year' },
] as const;
export const NET_CASH = 51.3e9 + 38.6e9 - 38.0e9;
export const BET = 'The bet: compute to 13 GW, Starship, Mobile as a carrier';
