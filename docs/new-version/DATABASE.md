# The database for the new version

Done December 27, 2026. Table names are in `code` for whoever builds.

**In short:** the new set of tables is in place next to the old one, filled with your real history, and it keeps itself up to date. Today's app and website still run on the old tables until you switch.

## What was done

| Step | Result |
|---|---|
| New tables | 26 added, plus 2 ready-made lists (every trade, and everything held right now) |
| History filled in | One line a day per account, company and part, from September 1 (Nicolay: account from October 29, trades from November 12) |
| Checked against IBKR | 126 account days. The parts add up to IBKR's own total on every one, with a gap of $0.00 |
| Prices | 24,718 daily prices in one table instead of two, with the dates fixed |
| Put away | 10 tables that nothing reads. Moved to the archive, not deleted |
| Removed | 13 empty columns that never held a value, and 13 indexes that were doubled or never used |
| Privacy | Tested: Nicolay's login sees only Nicolay's account. A login with no account sees nothing |

## Why it is faster

| | Today | New |
|---|---|---|
| One month, every company and part | Home rereads and re-adds thousands of old rows on each build | About 1 thousandth of a second in the database |
| What a page downloads | Home's stored package is 0.3 to 1.3 MB before it is squeezed for sending | One small package per page, sent only when something changed. **The place for it is ready. The code that fills it is part of the build** |
| Old days | Worked out again on every build | Worked out once at the close, then left alone |

## The new tables

| For | Tables | Filled? |
|---|---|---|
| The account, day by day | `account_days`, `leg_days` | Yes, daily |
| The account through the day | `account_ticks` | Starts Monday at the open, every 5 minutes |
| The hedge | `hedge_periods`, `hedge_checks` | The current one is in. Checks come with the build |
| Companies | `companies` (name, industry, sector fund, rivals) | 191. The 1,000 to 2,000 list comes with the build |
| Prices | `prices_daily` | Yes, daily. Rivals and some funds have no prices yet |
| Your views | `views`, `view_ranges`, `view_log` | Your five delta ranges are in. Views and fair values are empty until you set them |
| Bets and links | `bets_days`, `links` | With the build. Past days can be worked out again |
| Economy and outside numbers | `outside_series`, `outside_values` | The 12 readings are named, values come with the build |
| Reports | `company_reports`, `report_facts` | With your first PDFs |
| Notes, goals, settings | `notes`, `goals`, `user_settings` | Empty |
| Messages and letters | `notices`, `letters` | Empty |
| Login | `devices`, `login_requests`, `login_log`, `search_fails` | Empty |
| Speed | `pages` | Empty |

If your next design files change something, these are easy to adjust, because nothing uses them yet.

## What happens to the old tables

| Group | How many | When |
|---|---|---|
| Stay: trades, positions, account reports, live prices, calendar, sync logs | 29 | They feed both versions |
| Put away tonight | 10 | Done |
| Leave when you switch: the old Home and Sundial packages, gamma walls and trade tape, scanners, strike picker, old order screens, minute-by-minute option prices | 57 | The day the old app is turned off |

That last group is 1.6 GB of today's 1.9 GB. After the switch the live part is about 100 MB.

## Things found on the way

1. **Averages are dated one day early since December 7.** The price source changed how it stamps its days. In today's app a "crossed its 50-day" can show the wrong day. Fixed in the new table, not in today's app.
2. **Some saved closing prices are a little off since November,** because they are taken after the close. 51 of 265 December prices we could check were off by more than 0.2%, and 12 by more than 1%. The new table uses the official close where we have one.
3. **Shares bought or sold today** are not in Home's cash, margin or day change until IBKR's report the next morning. Sundial does count them. The new tables count them at once.
4. **Nicolay's trade sync is not watched.** If it stops, no warning is sent. Only yours is checked.
5. Dividends and interest are not part of shares, calls, puts or hedge. The design needs a small line for them, or the parts will not add up to the account's change.

## For whoever builds

- Files: `supabase/migrations/20261227060000` to `20261227063000`.
- Jobs: `new-version-daily` (10:55 and 13:55 UTC, last 10 days only), `new-version-prices` (22:15 UTC), `account-ticks-5min` (market hours).
- `made` = change in value plus cash from trades. `unrealized` = `made` less `realized`, so the two always add up. On a day options turn into shares, profit moves between two parts of the same company.
- Together is never stored. Add S and N. Only `bets_days` and `pages` may hold T.
- `account_days.legs_gap` must stay 0. If it does not, a trade is missing.
- Bring an archived table back with `alter table archive.<name> set schema public;`
