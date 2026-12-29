// The phone's own words for a story: the same facts, said in one short line (file 02 and 10 of the design). It works from the
// finished sentence, so the web and the phone can never say two different things. A sentence it does not know stays as it is,
// and the phone then sets it in two lines. Amounts keep their { } so they can be hidden.
type Rule = [RegExp, string | ((...m: string[]) => string)];
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const A = '(\\{[^}]*\\}|[−-]?\\$[\\d.,]+[KMB]?)', P = '([\\d.]+%)';
/** "The calls you sold" is calls sold, "your shares" is shares: the words of the lines themselves. */
const own = (s: string) => s.replace(/^the (calls|puts) you (sold|bought)$/i, '$1 $2').replace(/^your shares$/i, 'shares').replace(/^the hedge$/i, 'hedge');
const re = (s: string) => new RegExp(`^${s.replace(/~A/g, A).replace(/~P/g, P)}$`);
/** "up 1.9%" is +1.9%, "down 2.7%" is −2.7%, "flat" is flat. */
const sg = (s: string) => s === 'flat' ? 'flat' : s.replace(/^(up|rose|gained) /, '+').replace(/^(down|fell|lost) /, '−');
const RULES: Rule[] = [
  [re('The calls you sold for ~A cost ~A now'), (_, a, b) => `Calls: sold ${a}, now ${b}`],
  [re('The puts you paid ~A for are worth ~A now'), (_, a, b) => `Puts: paid ${a}, now ${b}`],
  [re('Time value went up ~A today'), (_, a) => `Time value up ${a} today`],
  [re('Nicolay is (.+?)( today| this week| this month| overnight| in \\w+)?, Sunny is (.+)'), (_, a, _o, b) => `Nicolay ${sg(a)}, Sunny ${sg(b)}`],
  [re('Sunny is (.+?)( today| this week| this month| overnight| in \\w+)?, Nicolay is (.+)'), (_, a, _o, b) => `Sunny ${sg(a)}, Nicolay ${sg(b)}`],
  [re('You are up while the market is down today'), 'You are up, the market is down'],
  [re('You are down while the market is up today'), 'You are down, the market is up'],
  [re('You (fell|rose) while the market (rose|fell) today'), (_, a, b) => `You ${a}, the market ${b}`],
  [re('(.+) is most of your (loss|gain)'), (_, a, b) => `Your ${b} is mostly ${a}`],
  [re('(.+) is falling much harder than its rivals'), (_, a) => `${a} falls more than rivals`],
  [re('(.+) (fell|rose) while other (.+) (rose|fell)'), (_, a, b, c, d) => `${a} ${b}, other ${c} ${d}`],
  [re('(.+) is (down|up), and so are other (.+)'), (_, a, b, c) => `${a} is ${b}, like other ${c}`],
  [re('(.+) (rose|fell), and so did other (.+)'), (_, a, b, c) => `${a} ${b}, like other ${c}`],
  [re('(.+) lead?s? your six companies( today| this week)?'), (_, a, b) => `${a} leads your six${b ?? ''}`],
  [re('(.+) led your six companies( today| this week)?'), (_, a, b) => `${a} led your six${b ?? ''}`],
  [re('(.+) (?:beat|missed) expectations (\\d+) quarters in a row'), (m, a, n) => `${a} ${m.includes(' missed ') ? 'missed' : 'beat'} ${n} quarters in a row`],
  [re('(.+) earned (−?\\$[\\d.]+) a share, (−?\\$[\\d.]+) was expected'), (_, a, b, c) => `${a}: ${b}, expected ${c}`],
  [re('(.+) lost (\\$[\\d.]+) a share, .+'), (_, a, b) => `${a} lost ${b} a share`],
  [re('Your (best|worst) day was (.+): you (rose|fell) ~P, QQQ (rose|fell) ~P'), (_, w, d, a, b, c, e) => `${cap(w)} day, ${d}: ${a === 'rose' ? '+' : '−'}${b}, QQQ ${c === 'rose' ? '+' : '−'}${e}`],
  [re('You borrowed ~A against ~A of shares, it costs about ~A a day'), (_, a, _b, c) => `Borrowed ${a}, ${c} a day`],
  [re('Dividends paid you ~A since (.+), ~A (less|more) than the interest'), (_, a, _d, b, c) => `Dividends ${a}, interest ${b} ${c === 'less' ? 'more' : 'less'}`],
  [re('You are (down|up) ~A since (.+) and paid ~A in interest'), (_, w, a, _d, b) => `${w === 'up' ? 'Made' : 'Down'} ${a}, interest ${b}`],
  [re('You made ~A since (.+) and paid ~A in interest'), (_, a, _d, b) => `Made ${a}, interest ${b}`],
  [re('You own ([\\d,]+) shares, with your options they act like ([\\d,]+)'), (_, a, b) => `${a} shares act like ${b}`],
  [re('The dollar (rose|fell) ~P in a month, the euro (rose|fell) ~P'), (_, a, b, c, d) => `Dollar ${a === 'rose' ? '+' : '−'}${b}, euro ${c === 'rose' ? '+' : '−'}${d}`],
  [re('(.+) is ~P under its fair value, (.+) is ~P (under|over)'), (_, a, b, c, d, e) => `${a} ${b} under fair value, ${c} ${d}${e === 'over' ? ' over' : ''}`],
  [re('(.+) is expected to earn (\\d+)% (less|more) than 3 months ago, .+'), (_, a, b, c) => `${a}: ${b}% ${c} profit expected`],
  [re('(.+) is expected to lose (\\d+)% (less|more) than 3 months ago, .+'), (_, a, b, c) => `${a}: ${b}% ${c} loss expected`],
  [re('(.+?) (raised|cut) its (.+) to (.+?)(?: at (?:most|least))?, from (.+)'), (_, a, b, _g, c, d) => `${a} ${b} its goal, ${c.replace(/ pounds$/, '')} from ${d}`],
  [re('(.+?)[’\'‘]s sales (grew|fell) (\\d+)% in a year, its price (rose|fell) (\\d+)%'), (_, a, b, c, d, e) => `${a}: sales ${b === 'grew' ? '+' : '−'}${c}%, price ${d === 'rose' ? '+' : '−'}${e}%`],
  [re('(.+?)[’\'‘]s sales doubled in a year, its price (rose|fell) (\\d+)%'), (_, a, d, e) => `${a}: sales doubled, price ${d === 'rose' ? '+' : '−'}${e}%`],
  [re('(.+?)[’\'‘]s sales are ([\\d.]+) times .+, its price (rose|fell) (\\d+)%'), (_, a, b, d, e) => `${a}: sales ${b} times, price ${d === 'rose' ? '+' : '−'}${e}%`],
  [re('(.+) (rose|fell) (\\d+)% in a (month|year), (.+) (rose|fell) (\\d+)%'), (_, a, b, c, w, d, e, f) => `In a ${w}: ${a} ${b === 'rose' ? '+' : '−'}${c}%, ${d} ${e === 'rose' ? '+' : '−'}${f}%`],
  [re('QQQ is (\\d+)% under its highest close of the year, SPY (\\d+)%'), (_, a, b) => `From the high: QQQ −${a}%, SPY −${b}%`],
  [re('Employers (added|cut) (\\d+K) jobs in (\\w+), .+'), (_, a, b, c) => `${b} jobs ${a} in ${c}`],
  [re('What if (.+) is called at (\\$[\\d.,]+)\\? .+ make ~A'), (_, a, b, c) => `${a} called at ${b}: +${c}`],
  [re('What if (.+) passes (\\$[\\d.,]+)\\? Your ([\\d,]+) calls need ([\\d,]+) shares, you have ([\\d,]+)'), (_, a, b, _n, c, d) => `${a} over ${b}: need ${c}, have ${d}`],
  [re('~P of workers have no job, prices rise ~P a year'), (_, a, b) => `No job: ${a}. Prices: +${b}`],
  [re('~P of card debt is paid late, ~P of workers have no job'), (_, a, b) => `Card debt late: ${a}, no job: ${b}`],
  [re('A 30-year mortgage costs ~P, the 10-year rate is ~P'), (_, a, b) => `Mortgage ${a}, 10-year ${b}`],
  [re('The 10-year rate is ~P, (?:up|down) from ~P.*'), (_, a, b) => `10-year: ${a}, was ${b}`],
  [re('Inflation is ~P, (?:up|down) from ~P.*'), (_, a, b) => `Inflation: ${a}, was ${b}`],
  [re('Gas is (\\$[\\d.]+), (?:up|down) from (\\$[\\d.]+).*'), (_, a, b) => `Gas: ${a}, was ${b}`],
  [re('(.+) made you ~A since (.+), (.+) lost you ~A'), (_, a, b, _d, c, d) => `${a} +${b}, ${c} −${d}`],
  [re('Your (\\d+) companies act like ([\\d.]+) bets, .+'), (_, a, b) => `${a} companies act like ${b} bets`],
  [re('(.+) led the sectors( this week| today| this month)?, you (.+)'), (_, a, b, c) => `${a} led${b ?? ''}, you ${c.replace('were near the bottom', 'near the bottom').replace('beat them all', 'beat them all')}`],
  [re('(.+?) leads? the sectors( this week| today| this month)?, you (.+)'), (_, a, b, c) => `${a} lead${b ?? ''}, you ${c}`],
  [re('Your 3 big bets( this week| today| this month)?: all (rose|fell), .+'), (_, b, c) => `Your 3 big bets all ${c}${b ?? ''}`],
  [re('Your 3 big bets(?: this week| today| this month)?: (.+) (?:is|are) up, (.+) (?:is|are) down'), (_, a, b) => `${a} up, ${b} down`],
  [re('(Sunny|Nicolay) had the better week, (up|down) ~P, (Sunny|Nicolay) (rose|fell) ~P'), (_, a, b, c, d, e, f) => `${a} ${b === 'up' ? '+' : '−'}${c}, ${d} ${e === 'rose' ? '+' : '−'}${f}`],
  [re('(Sunny|Nicolay) ended (up|down) ~P, (Sunny|Nicolay) ended (up|down) ~P'), (_, a, b, c, d, e, f) => `${a} ${b === 'up' ? '+' : '−'}${c}, ${d} ${e === 'up' ? '+' : '−'}${f}`],
  [re('(.+) ended the week (up|down) ~P, .+'), (_, a, b, c) => `${a} ${b === 'up' ? '+' : '−'}${c} this week`],
  [re('(.+) costs (\\d+(?:\\.\\d)?)% more than a year ago, (.+) (\\d+(?:\\.\\d)?)% more'), (_, a, b, c, d) => `${a} +${b}%, ${c} +${d}% in a year`],
  // the stories of the clock (stories-clock.ts)
  [re('Of your companies (.+) (?:is up|rose) most, (.+) (?:down|fell) most'), (_, a, b) => `${a} best, ${b} worst`],
  [re('All your companies (?:are (up|down)|(rose|fell)), (.+) most'), (_, a, b, c) => `All yours ${a ?? b}, ${c} most`],
  [re('(.+), (.+) and (.+) (?:are|were) your (strongest|weakest)'), (_, a, b, c, d) => `${cap(d)}: ${a}, ${b}, ${c}`],
  [re('(.+) made the most(?: money)?, (.+) lost the most'), (_, a, b) => `${cap(own(a))} made most, ${own(b)} lost most`],
  [re('Nothing (made money|lost money), (.+) (lost|made) the most'), (_, a, b, c) => `Nothing ${a}, ${own(b)} ${c} most`],
  [re('The market points (.+) this morning'), (_, a) => `The market points ${a}`],
  [re('Markets close early today, at 1:00 PM'), 'Closes early, at 1:00 PM'],
  [re('Markets are closed today, (.+)'), (_, a) => `Closed today, ${a}`],
  [re('Markets are closed (.+), (.+)'), (_, a, b) => `Closed ${a.replace(/^on /, '')}, ${b}`],
];
/** The short line, or null when the full sentence is already short enough or not known here. */
export function short(w: string): string | null {
  if (w.replace(/[{}]/g, '').length <= 27) return null;
  for (const [r, to] of RULES) { const m = w.match(r); if (m) return typeof to === 'string' ? to : to(...(m as unknown as string[])); }
  return null;
}
