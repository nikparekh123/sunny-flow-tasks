# Keep, change, drop

Everything today's app, website and server do, checked in the code on December 27, 2026. The new design wins unless a line below says otherwise.

## Your call (12)

Nothing waits on these. **My pick stands unless you say otherwise.**

| # | Today | New design | My pick |
|---|---|---|---|
| 1 | Search that answers questions, and voice on the phone. 131 questions so far, the last on December 7 | Not there | Leave out for now, keep the code |
| 2 | Try a trade, pick a strike, switch legs off. No tried strikes are saved right now | Not there | Drop |
| 3 | Calls protect counts open calls only. You said so on December 18 | Counts closed calls too | Keep yours: open only |
| 4 | Realized, interest and fees follow the 1W to All buttons | No buttons | This month, with the total since the start under it |
| 5 | SpaceX research page with rules and alerts. No links or notes saved | Company page instead | Drop, the company page replaces it |
| 6 | To do list with an 8 AM reminder. Nothing open, last used in November | Notes on each position | Drop |
| 7 | Aftershock: stocks that fell 15% in a day | Not there | Drop |
| 8 | "Do not get assigned" message on the day calls end, and a warning before a dividend. Works for 9 fixed companies | Not there | Keep, for every company |
| 9 | Share average after calls and puts, weekly yield, payback | Not there | Keep share average in the pop-up, drop the other two |
| 10 | What if slides to 50%. You asked for it on December 21 | Stops at 20% | Keep 50% |
| 11 | Light screen in market hours. You asked for it on December 1 | Dark all day | Follow the new design |
| 12 | Activity also lists averages crossed and big moves | Trades only | Follow the new design |

## Keep as it is

| Where | What |
|---|---|
| Numbers | Account value, day change, realized, unrealized, time value, margin, interest, fees: same sums as today |
| Together | Sunny plus Nicolay. A day counts only when both have reported |
| Hedge | The 3% rule, 20 trading days, $25K limit, read from IBKR, no button |
| Forecast | How far things move, the five past periods, the warning on weak links |
| Planner | Helps or hurts, cost, most it can lose, worst day, "you hold it" |
| Home | Index strip, economy good and bad lines, sectors, coming up, movers against the move options priced |
| Activity | "IBKR synced 12:30 PM", and the red mark when it stops |
| Phone | Face ID after 1 hour away, back to the same place, text size, spoken amounts, Siri "Hide Sunny numbers" |
| Speed | Last numbers show at once, then refresh. Every 15 seconds in market hours |
| Sync | Every IBKR rule, exactly as it is |

## Change

| Where | From | To |
|---|---|---|
| Login | One 10-digit code | Email and code, web approved on the phone |
| Stay logged in on the web | One year | Until 30 minutes without use |
| Tabs | Home, Sundial, Research, Search | Home, Sundial, Performance on the phone |
| Home | Chart with range buttons, many cards | Story chart, six numbers, then cards |
| Sundial cards | Best first, with logos | By size with a number, no logos |
| Delta to keep | Worked out from a normal week | Your percents in My views |
| Fair value | One number, buy at 70% of it | Low and high from your PDFs |
| Most you can lose | From what you paid | From what it is worth today |
| Performance | Cards on Home | Its own page |
| Notifications | No limit, no quiet hours, amounts can show | 3 a day, none from 9 PM to 7 AM, no amounts |
| Reports | Weekly and monthly in the app | Letters by email |
| Hide amounts | Misses the web Forecast and Planner, and phone Search and Activity | Every page |
| Read marks | Per device | Same on every device |
| Phone app switcher | Amounts can be seen | Covered (my addition, for clients) |

## Drop

Positions tab and Every leg, the ticker chart with its layers, gamma walls, levels, strike picker, old orders and roll list, theta checks, income cards, moment tabs on the web, the opening bell, the light theme, the old app, and the old Options page.

## Rules that must not get lost

**Money**
1. Money paid in is never a gain, and money taken out is never a loss.
2. IBKR's own profit always beats ours. Every close since the start counts.
3. A finished week never changes.
4. A sale made today is not a loss of its whole price.
5. Short QQQ, SPY or IWM shares, and every QQQ option, are the hedge. Never a company, a bet or a card.
6. Calls bought use IBKR's average cost.
7. A missing number is left out, never shown as zero.

**IBKR**

8. An empty report removes nothing. A report removes trades only for the days it covers.
9. Query 1535729 is always Today. Missed trades come from the separate daily query.
10. Ended options wait 6 days before we close them, because IBKR reports them late.
11. An account that is not the client's stops the sync.

**Prices**

12. No bid means half the ask.
13. Outside market hours the account is an estimate and says "est."
14. After a report, the extra earnings volatility comes out of the option price.
15. New York time decides everything, with holidays and early closes.
16. A failed refresh never replaces a good answer.
17. Stock splits are typed in by hand today. The new version should pick them up by itself.

**The screen**

18. Numbers may change while you look. Order and place may not.
19. The app opens where you left it. The lock covers the page, it does not rebuild it.
20. A finger must rest a moment before a chart reads, so scrolling still works.
21. The money scale on the profit chart holds still while the date moves.
22. A hidden amount also loses its plus or minus.
23. Another login on the same phone clears what was saved.
24. "Short" but inside the range is not a danger.
25. Facts, not orders.

## Not used by anything today

Old Home and Income screens on the phone, the first Sundial board, five web files (`Queue`, `Board2`, `Controls2`, `HowItWorks`, `PayoffMini`), and the server functions `payoff-book`, `quote-macro`, `quote-ticker`, `sundial-inspect`, `sundial-review` and `refresh-signals`. Do not copy them. Do not delete `public/sundial/how.html` before the switch: the phone's code still points to it.
