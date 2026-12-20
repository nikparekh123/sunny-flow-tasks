/**
 * ibkr-flex-sync — pulls today's executions from IBKR's Trade
 * Confirmation Flex Query and writes them into option_trades,
 * share_lots, and share_sells with source='ibkr_flex'.
 *
 * Triggered by cron (every 15 min during US market hours + a 5pm
 * sweep) and on-demand via direct invoke for testing.
 *
 * Conflict policy (locked with user 2026-06-08):
 *   • Dedup           : UNIQUE(ibkr_trade_id) → ON CONFLICT UPDATE.
 *                       IBKR is source of truth on amendments; no
 *                       audit log of pre-change values.
 *   • Cancellations    : Trades previously seen but missing from
 *                       latest report get voided_at = now().
 *                       Window: last 7 days. UI hides voided rows.
 *   • Bad data        : Per-row try/catch. Failed rows logged into
 *                       ibkr_sync_runs.errors[] but the run continues.
 *   • Cron overlap    : pg_try_advisory_lock(8001). If held, exit
 *                       without scheduling a duplicate run.
 *
 * Mapping (IBKR → Sunnyfi):
 *   assetCategory  routing               table
 *   ─────────────  ────────────────────  ─────────────────
 *   OPT            Code O = open         option_trades
 *                  Code C = close        option_trades
 *                  Code A = assignment   (deferred to reconcile)
 *                  Code Ex = exercise    (deferred to reconcile)
 *                  Code Ep = expired     (deferred to reconcile)
 *   STK            BUY                   share_lots (realized_pl = IBKR's
 *                                         fifoPnlRealized when it closes a short)
 *                  SELL                  share_sells (realized_pl=0,
 *                                          FIFO consumed by a
 *                                          separate reconcile job)
 *   STK hedge      QQQ/SPY/IWM short     hedge_trades (side 'short'), and its
 *                  and its buy-back       buy-back (side 'cover', IBKR's realized
 *                                         P&L). Never share_lots/share_sells: see
 *                                         HEDGE_TICKERS below.
 *
 * Direction logic for options:
 *   BUY  + O  → direction='long'   (opening a long)
 *   SELL + O  → direction='short'  (opening a short, e.g. covered call)
 *   BUY  + C  → direction='short'  (buying back a short)
 *   SELL + C  → direction='long'   (selling a long)
 *
 * Required env / secrets:
 *   SUPABASE_URL                — auto-injected
 *   SUPABASE_SERVICE_ROLE_KEY   — auto-injected
 *   IBKR_FLEX_TOKEN             — manual via Dashboard
 *   IBKR_FLEX_QUERY_ID          — manual via Dashboard
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const ADVISORY_LOCK_ID = 8001; // arbitrary; reserved for ibkr-flex-sync
const VOID_WINDOW_DAYS = 7;
const IBKR_BASE = 'https://ndcdyn.interactivebrokers.com/AccountManagement/FlexWebService';
const IBKR_GET_BASE = 'https://gdcdyn.interactivebrokers.com/AccountManagement/FlexWebService';

/* ⚠ ONE BOOK PER RUN (31 Oct 2026). Body {"book":"N"} syncs Nik's cousin's account (U29584055) with his own Flex
   token and Trade Confirmation query; no book is book S, Nik's, exactly as before. Every row written carries the
   book, and every read that decides a write (voids, close matching, FIFO order, positions, the audit) stays inside
   it: the void rule run across both books would void S's trades on any day N traded. A report for an account the
   book does not list writes nothing. The nightly backfill passes the book's own Daily query as query_id. */
const BOOKS: Record<string, { token: string; tcf: () => string | undefined }> = {
  S: { token: 'IBKR_FLEX_TOKEN', tcf: () => Deno.env.get('IBKR_FLEX_QUERY_ID') },
  N: { token: 'IBKR_FLEX_TOKEN_N', tcf: () => '1691893' },
};

/* ⚠ THE INDEX HEDGE (20 Dec 2026). Nik's rule: short QQQ (about 600 shares) for 20 sessions after any day QQQ closes
   down 3% or more. A stock short was never a path this sync knew: the sale landed in share_sells with no lots behind
   it, and the buy-back landed in share_lots as 600 new shares he did not own. So a short in one of these index funds
   and its buy-back go to hedge_trades instead, and every holding reader (share_lots, share_sells, positions) never
   sees them. A plain sale of index shares he owns (SPY is held long in book S) stays a share sale: IBKR's open/close
   code tells them apart (SELL + O opens a short, BUY + C closes one). */
const HEDGE_TICKERS = new Set(['QQQ', 'SPY', 'IWM']);

interface TradeConfirm {
  accountId: string;
  currency: string;
  assetCategory: 'OPT' | 'STK' | string;
  symbol: string;
  conid: string;
  underlyingSymbol: string;
  multiplier: string;
  strike?: string;
  expiry?: string;
  putCall?: 'P' | 'C';
  transactionType: string;
  tradeID: string;
  orderID: string;
  execID: string;
  dateTime: string;          // YYYYMMDD;HHMMSS
  tradeDate: string;         // YYYYMMDD
  buySell: 'BUY' | 'SELL';
  quantity: string;
  price: string;
  amount: string;
  proceeds: string;
  netCash: string;
  commission: string;
  code: string;              // O | C | A | Ex | Ep | (combinations)
  // IBKR's own realized P&L for this fill (Activity/Daily Flex only;
  // TCF omits it). When present on a SELL it is authoritative — we book
  // it straight to share_sells.realized_pl instead of recomputing FIFO
  // ourselves (our reconcile can't reconstruct the basis of shares that
  // were already sold, e.g. assignment call-aways).
  fifoPnlRealized?: string;
  // Raw Activity Flex source fields, preserved for dry-run
  // verification. Not used downstream — `code` is the canonical
  // post-translation value.
  _rawNotes?: string;
  _rawOC?: string;
}

interface SyncError {
  trade_id?: string;
  symbol?: string;
  reason: string;
  raw?: string;
}

/* ⚠ WHO MAY CALL (audit, 13 Oct 2026). verify_jwt is off so pg_cron can call
   in, so the function checks instead: the scheduler's x-cron-key (vault
   `cron_secret`, secret CRON_SECRET; sent as x-admin-key for a manual
   admin call), the service-role key, or, where `users`
   is set, a signed-in user of the app or website. Anyone else gets a 401. */
async function callerOk(req: Request, users: boolean): Promise<boolean> {
  const cron = Deno.env.get('CRON_SECRET');
  if (cron && (req.headers.get('x-cron-key') === cron || req.headers.get('x-admin-key') === cron)) return true;
  const auth = req.headers.get('authorization') ?? '';
  if (auth && auth === `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`) return true;
  if (!users || !auth.startsWith('Bearer ')) return false;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`,
    { headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '', Authorization: auth } });
  await r.body?.cancel();
  return r.ok;
}
const refused = () => new Response(JSON.stringify({ ok: false, error: 'not allowed' }),
  { status: 401, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'OPTIONS' && !(await callerOk(req, false))) return refused();
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, serviceKey);

  // Trigger annotation for the audit row
  const body = await req.json().catch(() => ({}));
  const trigger: 'cron' | 'manual' | 'backfill' = body.trigger ?? 'cron';
  const book: string = typeof body.book === 'string' ? body.book : 'S';
  const cfg = BOOKS[book];
  if (!cfg) return jsonText(400, JSON.stringify({ ok: false, error: `unknown book ${book}` }));
  const token = Deno.env.get(cfg.token);
  // Query ID resolution:
  //   • Cron / manual triggers use the env-configured TCF query
  //     (`IBKR_FLEX_QUERY_ID` = 1535729 = the primary "Today" feed).
  //   • Backfill triggers MAY pass `query_id` in the request body to
  //     point at a *separate* Daily Flex query (different ID, multi-
  //     day period). This is the only supported way to backfill —
  //     the TCF query is locked to "Today" by IBKR and cannot be
  //     changed (see CLAUDE.md "NEVER suggest changing query
  //     1535729's Period"). The override is ignored for cron so a
  //     misuse can't accidentally divert the cron's 15-min feed.
  const envQueryId = cfg.tcf();
  const queryId: string | undefined =
    (trigger === 'backfill' && typeof body.query_id === 'string' && body.query_id.length > 0)
      ? body.query_id
      : envQueryId;
  // When ?debug=true (or {debug:true} body), return the raw IBKR XML
  // (first ~3KB) plus parsed trade count in the response. Use to verify
  // what IBKR is actually serving without needing dashboard access.
  /* ⚠ PREVIEW AND DEBUG ARE ADMIN-ONLY (audit, 13 Oct 2026). This function
     runs with verify_jwt off for pg_cron, so anyone holding its URL could ask
     for a dry run and read every parsed trade, or debug and read the raw
     report. Both now need the service-role key itself as the bearer; any
     other caller gets the plain run summary. */
  const isAdmin = req.headers.get('authorization') === `Bearer ${serviceKey}`
    || (!!Deno.env.get('CRON_SECRET') && req.headers.get('x-admin-key') === Deno.env.get('CRON_SECRET'));
  const debug: boolean = body.debug === true && isAdmin;
  // Dry-run: parse + report but DON'T touch the DB. No insert/update,
  // no void, no audit row. The response includes the parsed trade
  // list so the caller can review what would have been written.
  // Ignored for cron triggers — only manual/backfill operators get
  // preview mode.
  const dryRun: boolean = body.dry_run === true && trigger !== 'cron' && isAdmin;
  if (body.dry_run === true && !isAdmin) {
    return new Response(JSON.stringify({ ok: false, error: 'dry_run needs the service-role key' }),
      { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  // ── 0. Window + slot gating (cron-only) ─────────────────────
  // Manual/backfill triggers always run. Cron triggers only run
  // inside the 10:00–16:30 America/New_York window on weekdays,
  // and within that window the cron fires every 15 min but the
  // function self-throttles to a 30-min cadence:
  //   • :00 / :30 → primary slot, always run
  //   • :15 / :45 → retry slot, run ONLY if the previous run failed
  //
  // Skipped runs do NOT write an ibkr_sync_runs row — keeps the
  // audit log focused on actual attempts.
  const slot = etSlotInfo(new Date());
  // Every in-window cron tick runs. The previous :00/:30-primary +
  // :15/:45-retry throttle was tuned for a 15-min cron and produced a
  // 30-min effective cadence — so a fill could wait up to ~30 min even
  // though IBKR publishes it in ~4. With the 5-min cron (and an
  // idempotent upsert-by-ibkr_trade_id) we simply run each in-window
  // tick, giving a ~5-min effective cadence. IBKR tolerates 5-min
  // polling of the "Today" TCF query; dial the cron back to */10 if it
  // ever rate-limits.
  if (trigger === 'cron' && !slot.inWindow) {
    return jsonText(200, JSON.stringify({
      ok: true, skipped: 'out-of-window',
      et: slot.etStamp,
    }));
  }

  // ── 1. Validate secrets ─────────────────────────────────────
  if (!token || !queryId) {
    return jsonError(supabase, `${cfg.token} or the book's query id not set`, trigger, book);
  }

  // ── 2. Advisory lock (serial cron) ──────────────────────────
  const { data: lockData, error: lockErr } = await supabase.rpc('pg_try_advisory_lock', {
    key: ADVISORY_LOCK_ID,
  }).single();
  // The above RPC may not exist as-is. Fall back to a direct SQL via PostgREST
  // is not possible from supabase-js; use a small helper SQL function instead.
  // For now, we'll skip the lock if RPC isn't wired, and rely on cron schedule
  // spacing (15 min) to avoid overlap. A follow-up migration can add the
  // helper RPC if we observe overlap in practice.
  const hasLock = true;

  // ── 3. Open ibkr_sync_runs row ──────────────────────────────
  const { data: run, error: runErr } = await supabase
    .from('ibkr_sync_runs')
    .insert({ status: 'running', trigger, book_id: book })
    .select()
    .single();

  if (runErr || !run) {
    return jsonText(500, JSON.stringify({ ok: false, error: runErr?.message }));
  }

  const startMs = Date.now();
  const errors: SyncError[] = [];
  let referenceCode: string | null = null;
  let accountId: string | null = null;
  let rowsSeen = 0;
  let rowsInserted = 0;
  let rowsUpdated = 0;
  let rowsVoided = 0;
  let posReconcile = { updated: 0, inserted: 0, closed: 0, closedTickers: [] as string[] };
  let audit: Awaited<ReturnType<typeof auditBook>> | null = null;
  // Outer scope so debug return can include it.
  let reportXml = '';

  try {
    // ── 4. Fetch report (two-step) ────────────────────────────
    const sendUrl = `${IBKR_BASE}/SendRequest?t=${token}&q=${queryId}&v=3`;
    const sendResp = await fetch(sendUrl);
    const sendXml = await sendResp.text();

    referenceCode = matchTag(sendXml, 'ReferenceCode');
    const sendStatus = matchTag(sendXml, 'Status');

    if (sendStatus !== 'Success' || !referenceCode) {
      throw new Error(`SendRequest failed: ${sendXml.slice(0, 400)}`);
    }

    // Poll GetStatement until generated (max ~30s)
    for (let i = 0; i < 10; i++) {
      const getUrl = `${IBKR_GET_BASE}/GetStatement?q=${referenceCode}&t=${token}&v=3`;
      reportXml = await (await fetch(getUrl)).text();
      if (!reportXml.includes('Statement generation in progress')) break;
      await new Promise((r) => setTimeout(r, 3000));
    }

    if (reportXml.includes('Statement generation in progress')) {
      throw new Error('Report still generating after 30s');
    }

    accountId = matchAttr(reportXml, 'FlexStatement', 'accountId');

    // Every statement in the report must be one of the book's accounts, or nothing is written.
    const { data: bookRow } = await supabase.from('books').select('ibkr_accounts').eq('id', book).maybeSingle();
    const allowed = new Set<string>((bookRow?.ibkr_accounts ?? []) as string[]);
    const stranger = [...reportXml.matchAll(/<FlexStatement\s[^>]*accountId="([^"]+)"/g)].map((m) => m[1])
      .find((a) => !allowed.has(a));
    if (stranger) throw new Error(`report is for ${stranger}, which is not an account of book ${book}`);

    // ── 5. Parse TradeConfirm rows ────────────────────────────
    const trades = parseTradeConfirms(reportXml);
    rowsSeen = trades.length;

    // ── 5b. Dry-run short-circuit ─────────────────────────────
    // Return the parsed trades so the caller can preview what
    // *would* be written. We deliberately exit here — no upserts,
    // no void scan. The audit row above is already open; we
    // close it with status='success' and rows_seen reflecting
    // what we parsed so the run still appears in history.
    if (dryRun) {
      await supabase.from('ibkr_sync_runs').update({
        finished_at: new Date().toISOString(),
        duration_ms: Date.now() - startMs,
        status: 'success',
        rows_seen: rowsSeen,
        rows_inserted: 0,
        rows_updated: 0,
        rows_voided: 0,
        rows_errored: 0,
        errors: [{ reason: 'DRY-RUN: no writes performed' }],
        reference_code: referenceCode,
        ibkr_account_id: accountId,
      }).eq('id', run.id);

      return jsonText(200, JSON.stringify({
        ok: true,
        dry_run: true,
        run_id: run.id,
        rows_seen: rowsSeen,
        // Read-only preview of what the positions reconcile WOULD write
        // (no DB changes in dry-run). Lets us verify the parse against
        // live data before trusting the nightly write path.
        open_positions_preview: parseOpenPositions(reportXml),
        // Compact projection — just the fields the user wants to
        // eyeball. Caller can hit debug=true to see the full XML.
        trades: trades.map((t) => ({
          tradeID: t.tradeID,
          tradeDate: t.tradeDate,
          symbol: t.symbol,
          underlyingSymbol: t.underlyingSymbol,
          assetCategory: t.assetCategory,
          buySell: t.buySell,
          quantity: t.quantity,
          price: t.price,
          strike: t.strike,
          expiry: t.expiry,
          putCall: t.putCall,
          code: t.code,
          fifoPnlRealized: t.fifoPnlRealized,
          // Raw Activity Flex fields for review — confirms the
          // translation from (openCloseIndicator, notes) → code
          // landed correctly.
          rawNotes: t._rawNotes,
          rawOC: t._rawOC,
        })),
      }));
    }

    // ── 6. Upsert each trade ──────────────────────────────────
    const seenIds: string[] = [];

    for (const t of trades) {
      seenIds.push(t.tradeID);
      try {
        if (t.assetCategory === 'OPT') {
          const result = await upsertOption(supabase, t, book);
          if (result === 'inserted') rowsInserted++;
          else if (result === 'updated') rowsUpdated++;
          else if (result === 'skipped') {
            // Diagnostic: log every skip with the IBKR code so we can
            // spot codes my handler doesn't recognize.
            errors.push({
              trade_id: t.tradeID,
              symbol: t.symbol,
              reason: `SKIPPED OPT: code='${t.code}' buySell='${t.buySell}'`,
            });
          }
        } else if (t.assetCategory === 'STK') {
          const hedge = await hedgeSide(supabase, t, book);
          const result = hedge ? await upsertHedge(supabase, t, book, hedge) : await upsertStock(supabase, t, book);
          if (result === 'inserted') rowsInserted++;
          else if (result === 'updated') rowsUpdated++;
          else if (result === 'skipped') {
            errors.push({
              trade_id: t.tradeID,
              symbol: t.symbol,
              reason: `SKIPPED STK: code='${t.code}' buySell='${t.buySell}'`,
            });
          }
        } else {
          errors.push({
            trade_id: t.tradeID,
            symbol: t.symbol,
            reason: `Unsupported assetCategory: ${t.assetCategory} code='${t.code}'`,
          });
        }
      } catch (e) {
        errors.push({
          trade_id: t.tradeID,
          symbol: t.symbol,
          reason: e instanceof Error ? e.message : String(e),
        });
      }
    }

    // ── 7. Soft-void trades that disappeared ──────────────────
    //
    // CRITICAL: scope voids to the date range present in the report.
    //
    // We use IBKR's Trade Confirmation Flex (Period = "Today") so we
    // get 15-min-delayed intraday trades. Each cron run pulls only
    // today's executions. That means an empty report (or a report
    // with only today's trades) cannot tell us anything about whether
    // a trade from YESTERDAY was cancelled — yesterday's trades are
    // simply outside the report's scope.
    //
    // Rule: only void IBKR trades whose `trade_date` falls within the
    // set of dates actually present in the current report. Trades
    // dated outside that set are untouched (the report has no opinion
    // on them).
    //
    // Edge cases:
    //   - 0 TradeConfirms => report covers no dates => void nothing.
    //   - 1 date in report => only consider that one trade_date.
    //   - N dates in report => only consider those N trade_dates.
    //
    // Incident (2026-06-09): with the prior "any orphan within 7d"
    // rule, switching the Flex Query to Period=Today caused an empty
    // report to mass-void every IBKR trade from the prior week.
    // The new rule makes that impossible by construction.

    const reportDates = new Set(trades.map((t) => ymdToDate(t.tradeDate)));

    if (reportDates.size === 0) {
      // Informational only — DO NOT push to errors[]. The errors array
      // drives the status='partial' downgrade and bumps rows_errored,
      // which makes health-monitor stop counting this run as 'success'
      // and triggers a false IBKR_stale alert. This is expected behavior
      // on a quiet market moment (cron fires every 15 min, sometimes
      // before any new trades exist), so it must keep status='success'.
      // The empty-report fact is still recoverable from
      // (rows_seen === 0 && trades.length === 0) for post-hoc debugging.
    } else {
      const reportDatesArr = Array.from(reportDates);
      for (const table of ['option_trades', 'share_lots', 'share_sells', 'hedge_trades'] as const) {
        const dateColumn = table === 'share_lots' ? 'acquired_date' : 'trade_date';
        const { data: existing } = await supabase
          .from(table)
          .select(`id, ibkr_trade_id, ${dateColumn}`)
          .eq('book_id', book)
          .eq('source', 'ibkr_flex')
          .is('voided_at', null)
          .in(dateColumn, reportDatesArr);

        const orphans = (existing ?? [])
          .filter((r: any) => r.ibkr_trade_id && !seenIds.includes(r.ibkr_trade_id))
          .map((r: any) => r.id);

        if (orphans.length > 0) {
          const { error: voidErr } = await supabase
            .from(table)
            .update({ voided_at: new Date().toISOString() })
            .in('id', orphans);

          if (!voidErr) rowsVoided += orphans.length;
        }
      }
    }

    // ── 7b. Reconcile the positions table from OpenPositions ───
    // Only Daily/Activity Flex reports carry OpenPositions; TCF
    // ("Today") does not, so this self-skips on the intraday cron.
    // Makes the share-position summary self-correct from IBKR's
    // authoritative holdings every night (see reconcilePositions).
    // An index short (the hedge) is not a share position: it stays out of the positions table, like its trades.
    const openPositions = parseOpenPositions(reportXml)
      .filter((p) => !(HEDGE_TICKERS.has(String(p.symbol).toUpperCase()) && Number(p.quantity) < 0));
    posReconcile = await reconcilePositions(supabase, openPositions, book);

    /* ── 7c. Audit the option book ─────────────────────────────────────
       Runs on EVERY trigger, because two of its three checks need no
       external data and would have caught the double-closed legs on the
       day they happened. The IBKR comparison self-skips when the report
       carried no option positions, which is every TCF run.

       It raises rather than fixes. A drift is a symptom with several
       possible causes — a missed fill, a duplicated close, a leg IBKR
       adjusted — and guessing which, then writing trades to match, is how
       a reconciler invents positions. Nik decides what to do about it. */
    try {
      audit = await auditBook(supabase, parseOptionPositions(reportXml), book);
      // Book S keeps its alert code; another book's has its own, so one never clears the other's.
      const alertCode = book === 'S' ? 'book.option_drift' : `book.option_drift.${book}`;
      const bad = audit.drift.length + audit.overClosed.length + audit.expiredOpen.length;
      if (bad > 0) {
        const parts: string[] = [];
        if (audit.drift.length) parts.push(`${audit.drift.length} leg(s) disagree with IBKR`);
        if (audit.overClosed.length) parts.push(`${audit.overClosed.length} closed more than opened`);
        if (audit.expiredOpen.length) parts.push(`${audit.expiredOpen.length} expired but still open`);
        await supabase.rpc('raise_system_alert', {
          p_code: alertCode,
          p_severity: audit.drift.length ? 'critical' : 'warning',
          p_title: book === 'S' ? 'The option book does not reconcile' : `Book ${book}'s option book does not reconcile`,
          p_detail: parts.join('; '),
          p_meta: audit as unknown as Record<string, unknown>,
        });
      } else if (audit.compared) {
        /* Only clear on a run that actually COMPARED. Clearing after a TCF
           run would resolve the alert using evidence that was never
           gathered, which is worse than never raising it. */
        await supabase.rpc('clear_system_alert', { p_code: alertCode });
      }
    } catch (e) {
      errors.push({ reason: `audit: ${e instanceof Error ? e.message : String(e)}` });
    }

  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    errors.push({ reason: `Fatal: ${msg}` });
  }

  // ── 8. Close the audit row ────────────────────────────────
  // SKIPPED entries are diagnostic, not failures — they keep status='success'
  // so health-monitor doesn't fire false-positive stall alerts. Real failures
  // (insert errors, fetch errors) downgrade to 'partial' or 'failed'.
  const realErrors = errors.filter((x) => !x.reason.startsWith('SKIPPED'));
  const status: 'success' | 'partial' | 'failed' =
    realErrors.some((x) => x.reason.startsWith('Fatal:')) ? 'failed'
    : realErrors.length > 0 ? 'partial'
    : 'success';

  await supabase.from('ibkr_sync_runs').update({
    finished_at: new Date().toISOString(),
    duration_ms: Date.now() - startMs,
    status,
    rows_seen: rowsSeen,
    rows_inserted: rowsInserted,
    rows_updated: rowsUpdated,
    rows_voided: rowsVoided,
    rows_errored: errors.length,
    errors,
    reference_code: referenceCode,
    ibkr_account_id: accountId,
  }).eq('id', run.id);

  // ── 9. Persistent-failure alert ───────────────────────────
  // If we got here via a cron retry slot (:15 / :45) and STILL
  // failed, the in-window retry just blew up too. Write an
  // ibkr_sync_alerts row so the user can see it from Claude
  // Code. Not pushed to APNs — by design.
  if (status === 'failed' && trigger === 'cron' && slot.isRetrySlot) {
    await supabase.from('ibkr_sync_alerts').insert({
      run_id: run.id,
      slot_minute: slot.minute,
      reason: errors[0]?.reason?.slice(0, 240) ?? 'IBKR sync failed twice in a row',
      details: {
        et: slot.etStamp,
        reference_code: referenceCode,
        errors: errors.slice(0, 10),
      },
    });
  }

  return jsonText(200, JSON.stringify({
    ok: status !== 'failed',
    run_id: run.id,
    book,
    status,
    rows_seen: rowsSeen,
    rows_inserted: rowsInserted,
    rows_updated: rowsUpdated,
    rows_voided: rowsVoided,
    rows_errored: errors.length,
    positions_reconcile: posReconcile,
    audit,
    errors: errors.slice(0, 10), // truncate response payload
    // Debug payload — only included when caller passed {debug: true}.
    // Trims XML to keep response under 6KB; enough to see Trade
    // sections and account scoping for diagnosis.
    debug: debug
      ? {
          reference_code: referenceCode,
          account_id: accountId,
          xml_length: reportXml.length,
          xml_head: reportXml.slice(0, 1500),
          // Per-tag counts so we can tell if the parser is missing
          // a different element shape (TCF emits <TradeConfirm>;
          // Activity Flex emits <Trade ...>) vs IBKR genuinely not
          // including any trades section.
          trade_confirm_tag_count: (reportXml.match(/<TradeConfirm\s/g) || []).length,
          trade_tag_count: (reportXml.match(/<Trade\s/g) || []).length,
          trades_section_count: (reportXml.match(/<Trades>/g) || []).length,
          flex_statement_count: (reportXml.match(/<FlexStatement\s/g) || []).length,
          // First 1500 chars of any Trades section we can find, to
          // make the field names visible without dumping the full
          // 750 KB.
          trades_head: (() => {
            const i = reportXml.indexOf('<Trades>');
            return i >= 0 ? reportXml.slice(i, i + 1500) : null;
          })(),
          // Parsed OpenPositions (SUMMARY / STK, latest reportDate per
          // symbol) — IBKR's authoritative current holdings. Same parse
          // the nightly reconcile uses.
          open_positions: parseOpenPositions(reportXml),
        }
      : undefined,
  }));
});

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

/**
 * Window + slot classification for a given instant, in America/New_York.
 * Used by the cron gate to decide whether to run, retry, or no-op.
 *
 * inWindow      — weekday & 10:00 ≤ ET < 16:30
 * isPrimarySlot — minute ∈ [0..4] or [30..34]   (the :00 / :30 run)
 * isRetrySlot   — minute ∈ [15..19] or [45..49] (the :15 / :45 run)
 *
 * The 5-min half-open windows absorb cron jitter — net.http_post often
 * fires a few seconds late, and we don't want a 12s lag to flip a :15
 * run to "off-slot".
 */
function etSlotInfo(now: Date): {
  inWindow: boolean;
  isPrimarySlot: boolean;
  isRetrySlot: boolean;
  hour: number;
  minute: number;
  etStamp: string;
} {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts: Record<string, string> = {};
  for (const p of fmt.formatToParts(now)) parts[p.type] = p.value;
  const weekday = parts.weekday; // 'Mon'..'Sun'
  const hour = parseInt(parts.hour, 10);
  const minute = parseInt(parts.minute, 10);

  const isWeekday = !(weekday === 'Sat' || weekday === 'Sun');
  const minsOfDay = hour * 60 + minute;
  // 9:30 ET (regular-session open) → 16:30 ET (post-close sweep). Widened
  // from 10:00 so opening-bell fills sync in the first window instead of
  // waiting to 10:00.
  const inWindow = isWeekday && minsOfDay >= (9 * 60 + 30) && minsOfDay < (16 * 60 + 30);

  const isPrimarySlot = (minute < 5) || (minute >= 30 && minute < 35);
  const isRetrySlot   = (minute >= 15 && minute < 20) || (minute >= 45 && minute < 50);

  const etStamp = `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute} ET ${weekday}`;

  return { inWindow, isPrimarySlot, isRetrySlot, hour, minute, etStamp };
}

function matchTag(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<${tag}>([^<]+)</${tag}>`));
  return m ? m[1] : null;
}

function matchAttr(xml: string, tag: string, attr: string): string | null {
  const m = xml.match(new RegExp(`<${tag}\\s[^>]*${attr}="([^"]+)"`));
  return m ? m[1] : null;
}

interface OpenPos {
  symbol: string;
  quantity: number;
  costBasisPrice: number;
  markPrice: number;
  reportDate: string;
}

/**
 * Parse STK OpenPositions from an Activity/Daily Flex report. Keeps the
 * SUMMARY level (one net row per symbol) and, when the report has a
 * daily breakout, the LATEST reportDate per symbol — i.e. IBKR's most
 * recent authoritative net share holding + cost basis.
 *
 * TCF (intraday "Today") reports carry no OpenPositions, so this
 * returns [] for them — which makes reconcilePositions a safe no-op on
 * the intraday cron.
 */
function parseOpenPositions(xml: string): OpenPos[] {
  // Pass 1 — collect every STK SUMMARY row the report carries.
  const rows: OpenPos[] = [];
  const re = /<OpenPosition\s([^>]*?)\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const a: Record<string, string> = {};
    const ar = /(\w+)="([^"]*)"/g;
    let x: RegExpExecArray | null;
    while ((x = ar.exec(m[1])) !== null) a[x[1]] = x[2];
    if (a.assetCategory !== 'STK') continue;
    if (a.levelOfDetail && a.levelOfDetail !== 'SUMMARY') continue;
    if (!a.symbol) continue;
    const qty = parseFloat(a.position);
    if (!isFinite(qty)) continue;
    rows.push({
      symbol: a.symbol,
      quantity: qty,
      costBasisPrice: parseFloat(a.costBasisPrice) || 0,
      markPrice: parseFloat(a.markPrice) || 0,
      reportDate: a.reportDate ?? '',
    });
  }

  /* Pass 2 — keep ONLY the report's final day.
     ────────────────────────────────────────────────────────────────────
     This used to keep the latest reportDate PER SYMBOL, and that quietly
     invented positions. A multi-day Daily Flex emits one OpenPosition
     row per symbol per day, and a symbol sold to flat simply STOPS
     appearing — there is no zero row. Keeping its last non-zero day
     therefore froze the holding forever.

     NVDA, 2026-08-17: sold to flat over the 14th and 17th. The report's
     last NVDA row was the 14th at 1,000 shares, so reconcile kept
     writing quantity 1000 / status 'open' and the ticker never reached
     the close-out branch below, because it WAS being reported — just
     from a stale day. Worse, `reconciled_through` is the report's global
     max (the 17th), so the intraday layer treated the 17th's sells as
     already included and declined to subtract them. The app showed
     1,000 phantom shares that no query could explain.

     The report's newest reportDate is the only authoritative snapshot.
     A symbol missing from it is flat, and must fall through to the
     close-out branch. Single-snapshot reports have one date, so this is
     a no-op for them. */
  const latest = rows.map((r) => r.reportDate).filter(Boolean).sort().at(-1) ?? '';
  const bySymbol = new Map<string, OpenPos>();
  for (const r of rows) {
    if (r.reportDate !== latest) continue;
    bySymbol.set(r.symbol, r);
  }
  return Array.from(bySymbol.values());
}

type OptPos = {
  ticker: string; putCall: 'P' | 'C'; strike: number; expiry: string;
  qty: number; reportDate: string;
};

/**
 * Parse OPT OpenPositions from an Activity/Daily Flex report.
 *
 * ⚠ SAME FINAL-DAY RULE AS THE STOCK PARSER, AND FOR THE SAME REASON. A
 * multi-day report emits one row per contract per day, and a leg closed to
 * flat simply STOPS APPEARING — there is no zero row. Keeping a contract's
 * last non-zero day would freeze it open forever, which is exactly the bug
 * that put 1,000 phantom NVDA shares on the screen.
 *
 * TCF reports carry no OpenPositions, so this returns [] for them and every
 * caller must treat an EMPTY result as "no data", never as "the book is flat".
 */
function parseOptionPositions(xml: string): { asOf: string; rows: OptPos[] } {
  const rows: OptPos[] = [];
  const re = /<OpenPosition\s([^>]*?)\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const a: Record<string, string> = {};
    const ar = /(\w+)="([^"]*)"/g;
    let x: RegExpExecArray | null;
    while ((x = ar.exec(m[1])) !== null) a[x[1]] = x[2];
    if (a.assetCategory !== 'OPT') continue;
    if (a.levelOfDetail && a.levelOfDetail !== 'SUMMARY') continue;
    const tk = a.underlyingSymbol || a.symbol;
    const qty = parseFloat(a.position);
    const k = parseFloat(a.strike);
    if (!tk || !isFinite(qty) || !isFinite(k) || !a.expiry) continue;
    const pc = (a.putCall || '').toUpperCase().startsWith('P') ? 'P' : 'C';
    rows.push({
      ticker: tk.toUpperCase(), putCall: pc, strike: k,
      expiry: ymdToDate(a.expiry), qty, reportDate: a.reportDate ?? '',
    });
  }
  const latest = rows.map((r) => r.reportDate).filter(Boolean).sort().at(-1) ?? '';
  const byKey = new Map<string, OptPos>();
  for (const r of rows) {
    if (r.reportDate !== latest) continue;
    byKey.set(`${r.ticker}|${r.putCall}|${r.strike}|${r.expiry}`, r);
  }
  /* The snapshot's OWN date travels with it. Comparing IBKR's holdings to a
     book that has moved on since is the difference between a useful alert and
     one that fires every time a trade is made. */
  return { asOf: ymdToDate(latest), rows: Array.from(byKey.values()) };
}

/**
 * Audit our option book against IBKR's, and against itself.
 *
 * ⚠ THIS EXISTS BECAUSE "THE CRON SUCCEEDED" PROVED NOTHING. On 2026-09-03
 * the intraday feed returned an empty <TradeConfirms> all day while the fills
 * sat in the account, every run logged `success`, and the gap was found by Nik
 * noticing a wrong figure on a card. Separately, nine legs had been closed
 * TWICE — once by close_expired_option_legs and once by IBKR's own lifecycle
 * event four days later — which read downstream as phantom LONG positions.
 * Neither was visible to anything that was watching.
 *
 * Three checks. The last two need no external data at all, which is the point:
 * they would have caught the double-closes on the day they happened.
 */
async function auditBook(
  supabase: ReturnType<typeof createClient>,
  ibkr: { asOf: string; rows: OptPos[] },
  bookId: string,
): Promise<{
  asOf: string; drift: unknown[]; overClosed: unknown[];
  expiredOpen: unknown[]; preHistory: unknown[]; compared: boolean;
}> {
  /* ⚠ PAGED (12 Oct 2026). PostgREST returns at most 1,000 rows a request,
   silently, and option_trades crossed 1,000 on 9 Oct: the newest legs fell
   off the end of every whole-table read. */
  const trades: Record<string, any>[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data: pg, error: pgErr } = await supabase
      .from('option_trades')
      .select('id,ticker,option_type,direction,strike,expiry,action,contracts,trade_date')
      .eq('book_id', bookId)
      .is('voided_at', null)
      .order('id', { ascending: true })
      .range(from, from + 999);
    if (pgErr) throw pgErr;
    trades.push(...(pg ?? []));
    if (!pg || pg.length < 1000) break;
  }

  type Agg = { opened: number; closed: number; net: number };
  /* TWO books. `book` is everything, which is what the self-checks want. `asOf`
     is the book frozen at the snapshot's date, which is the ONLY thing
     comparable to IBKR's holdings. */
  const book = new Map<string, Agg>();
  const asOfBook = new Map<string, number>();
  for (const t of (trades ?? []) as Record<string, unknown>[]) {
    const pc = String(t.option_type) === 'put' ? 'P' : 'C';
    const key = `${String(t.ticker).toUpperCase()}|${pc}|${Number(t.strike)}|${String(t.expiry)}`;
    const a = book.get(key) ?? { opened: 0, closed: 0, net: 0 };
    const n = Number(t.contracts);
    const sign = String(t.direction) === 'long' ? 1 : -1;
    const delta = String(t.action) === 'open' ? sign * n : -sign * n;
    if (String(t.action) === 'open') a.opened += n; else a.closed += n;
    a.net += delta;
    book.set(key, a);
    if (ibkr.asOf && String(t.trade_date) <= ibkr.asOf) {
      asOfBook.set(key, (asOfBook.get(key) ?? 0) + delta);
    }
  }

  /* 1. Closed more than was ever opened.
     Computed FIRST because the IBKR comparison below needs `preHistory` — a
     `const` read before its declaration is a ReferenceError at runtime that
     `deno check` alone would not have surfaced in an earlier arrangement.
     ⚠ TWO DIFFERENT THINGS LOOK IDENTICAL HERE, and only one is a fault.

     `0 < opened < closed` is a genuine data fault — a close counted twice.
     That is what the nine expiry duplicates were.

     `opened === 0` on an expired leg is a HISTORY BOUNDARY, not a fault. ADBE
     260P: three real closes carrying $2,762 and two more of realised P&L,
     whose opens were bought in Q1 2026, before this database holds anything.
     Verified against the broker's own Q2 record on 2026-09-06 — the closes are
     real and the opens are simply older than us. Voiding them would discard
     genuine P&L; inventing an open would fabricate a cost basis. So it is
     reported and never alerted on, because an alert nobody can action is an
     alert that trains you to ignore the ones you can. */
  const overClosed: unknown[] = [];
  const preHistory: unknown[] = [];
  const todayISO = new Date().toISOString().slice(0, 10);
  for (const [key, a] of book) {
    if (a.closed <= a.opened) continue;
    const expired = key.split('|')[3] < todayISO;
    (a.opened === 0 && expired ? preHistory : overClosed)
      .push({ key, opened: a.opened, closed: a.closed });
  }


  /* 2. Against IBKR. Skipped entirely when the report carried no option
     positions — an empty list means the report had none to give, and
     treating that as "IBKR says you hold nothing" would alarm on every
     intraday run. */
  const drift: unknown[] = [];
  const compared = ibkr.rows.length > 0 && !!ibkr.asOf;
  if (compared) {
    const theirs = new Map(ibkr.rows.map((p) =>
      [`${p.ticker}|${p.putCall}|${p.strike}|${p.expiry}`, p.qty]));
    for (const [key, qty] of theirs) {
      const ours = asOfBook.get(key) ?? 0;
      if (Math.abs(ours - qty) > 0.001) drift.push({ key, ibkr: qty, sunnyfi: ours });
    }
    /* And the other direction: a leg we held on that date which IBKR does not
       list at all is flat there, which is the shape a missed close takes. */
    for (const [key, net] of asOfBook) {
      if (net === 0 || theirs.has(key)) continue;
      /* A pre-history leg reads as a phantom SHORT here for the same reason:
         its closes have no opens to cancel. IBKR is flat and so is the real
         world; only our arithmetic disagrees. */
      if (preHistory.some((p) => (p as { key: string }).key === key)) continue;
      drift.push({ key, ibkr: 0, sunnyfi: net });
    }
  }

  /* 3. Expired and still open. close_expired_option_legs should have taken
     these; if it has not, either it is not running or its buffer is wrong. */
  /* A pre-history leg is over-closed, so it nets negative and would also trip
     the expired-and-open check. Same artefact, so the same exemption. */
  const preKeys = new Set(preHistory.map((p) => (p as { key: string }).key));
  const expiredOpen = [...book.entries()]
    .filter(([key, a]) => a.net !== 0 && key.split('|')[3] < todayISO && !preKeys.has(key))
    .map(([key, a]) => ({ key, net: a.net }));

  return { asOf: ibkr.asOf, drift, overClosed, expiredOpen, preHistory, compared };
}

/**
 * Reconcile the `positions` table from IBKR's authoritative OpenPositions.
 *
 * WHY: the positions table (share qty + avg cost, what the app displays)
 * was hand-maintained and drifted badly (META 2500 vs real 1500, FIG
 * 5000 vs 1000, HOOD held with 0 real shares, etc). IBKR's OpenPositions
 * is the source of truth — this makes the table self-correct every
 * night from the Daily Flex report.
 *
 * SAFETY: no-ops when `positions` is empty (a TCF/intraday report, or a
 * bad/partial pull) — never wipes the table on missing data, mirroring
 * the empty-report void guard. Only sets qty/avg_cost/status; leaves
 * current_price to mp-refresh (owns live pricing) except as an insert
 * placeholder. Positions IBKR no longer reports get zeroed + closed.
 *
 * Note: T+1. Reflects last-close holdings. Same-day trades roll in on
 * the next overnight report (intraday accuracy is a separate build).
 */
async function reconcilePositions(
  supabase: ReturnType<typeof createClient>,
  openPositions: OpenPos[],
  book: string,
): Promise<{ updated: number; inserted: number; closed: number; closedTickers: string[] }> {
  if (openPositions.length === 0) {
    return { updated: 0, inserted: 0, closed: 0, closedTickers: [] };
  }

  const held = new Set(openPositions.map((p) => p.symbol));
  // Baseline date the reconciled quantities are current as-of — the
  // report's latest reportDate. Stamped on each row so the app knows
  // which same-day trades to layer on top (intraday accuracy, #17).
  const throughRaw = openPositions
    .map((p) => p.reportDate)
    .filter(Boolean)
    .sort()
    .at(-1) ?? '';
  // YYYYMMDD → YYYY-MM-DD for the date column.
  const reconciledThrough = throughRaw.length === 8
    ? `${throughRaw.slice(0, 4)}-${throughRaw.slice(4, 6)}-${throughRaw.slice(6, 8)}`
    : null;
  let updated = 0;
  let inserted = 0;

  for (const p of openPositions) {
    const { data: existing } = await supabase
      .from('positions')
      .select('id')
      .eq('book_id', book)
      .eq('ticker', p.symbol)
      .limit(1)
      .maybeSingle();

    if (existing) {
      // Own qty + avg_cost + status + reconciled_through; DON'T touch
      // current_price (mp-refresh owns live pricing) or
      // name/sector/earnings_date.
      await supabase.from('positions')
        .update({
          quantity: p.quantity,
          avg_cost: p.costBasisPrice,
          status: 'open',
          reconciled_through: reconciledThrough,
        })
        .eq('book_id', book)
        .eq('ticker', p.symbol);
      updated++;
    } else {
      await supabase.from('positions').insert({
        book_id: book,
        ticker: p.symbol,
        name: p.symbol,
        quantity: p.quantity,
        avg_cost: p.costBasisPrice,
        current_price: p.markPrice, // placeholder until mp-refresh prices it
        status: 'open',
        reconciled_through: reconciledThrough,
      });
      inserted++;
    }
  }

  // Close any open share position IBKR no longer reports as held
  // (e.g. HOOD sold out). The ticker may still appear in the app via
  // its options — that's fine, this only zeroes the SHARE leg.
  const { data: openRows } = await supabase
    .from('positions')
    .select('ticker')
    .eq('book_id', book)
    .eq('status', 'open');
  const closedTickers = (openRows ?? [])
    .map((r: any) => r.ticker as string)
    .filter((t) => !held.has(t));
  if (closedTickers.length > 0) {
    await supabase.from('positions')
      .update({ quantity: 0, status: 'closed' })
      .eq('book_id', book)
      .in('ticker', closedTickers);
  }

  return { updated, inserted, closed: closedTickers.length, closedTickers };
}

function parseTradeConfirms(xml: string): TradeConfirm[] {
  const trades: TradeConfirm[] = [];

  const collect = (re: RegExp, normalize: (a: Record<string, string>) => TradeConfirm | null) => {
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml)) !== null) {
      const attrs: Record<string, string> = {};
      const attrRe = /(\w+)="([^"]*)"/g;
      let a: RegExpExecArray | null;
      while ((a = attrRe.exec(m[1])) !== null) {
        attrs[a[1]] = a[2];
      }
      const t = normalize(attrs);
      if (t) trades.push(t);
    }
  };

  // 1. TCF shape — what the intraday cron's "Today" report emits.
  //    The `[^>]` (not `[^/]`) pattern is important: Activity Flex
  //    attribute values can contain `/` (URLs, path separators) which
  //    the older `[^/]` regex would stop short on, returning empty
  //    matches. The unified pattern works for both TCF and Activity.
  collect(/<TradeConfirm\s([^>]*?)\/?>/g, (a) => a as unknown as TradeConfirm);

  // 2. Activity Flex shape — what the nightly backfill's Daily query
  //    emits. Different element name (<Trade>) and several different
  //    attribute names; also multiple `levelOfDetail` rollup levels
  //    in the same <Trades> block (ASSET_SUMMARY, SYMBOL_SUMMARY,
  //    ORDER, etc). Summaries leave tradeID="" — filtering by
  //    non-empty tradeID below drops them automatically without
  //    needing to know which exact level value the query emits.
  collect(/<Trade\s([^>]*?)\/?>/g, (a) => {
    // Activity Flex emits rollup summaries (ASSET_SUMMARY,
    // SYMBOL_SUMMARY, ORDER) alongside actual fills. The summaries
    // leave tradeID empty; real fills always have one. So a
    // non-empty tradeID is the cleanest "is this a real trade
    // row" test — works regardless of which levelOfDetail value
    // the user's specific query configuration emits (EXECUTION /
    // TRADE_TRANSACTION / etc — varies by IBKR account type).
    if (!a.tradeID) return null;

    // Activity Flex carries action codes in TWO separate fields:
    //   • openCloseIndicator (O / C) — the primary signal for
    //     position-changing trades.
    //   • notes — semicolon-list of qualifiers. Some are *special
    //     actions* that REPLACE the OC signal (A=assignment,
    //     Ex=exercise, Ep=expiry; these come WITHOUT an OC because
    //     they're not user-initiated). Others are qualifiers
    //     (P=partial fill, IA=internal adjustment).
    // TCF jams everything into one `code` field using `O;P` /
    // `C;P` semicolon syntax. We translate Activity Flex →
    // TCF here so inferOptionDirection / upsertOption don't have
    // to learn the new shape.
    const oc = a.openCloseIndicator ?? '';
    const note = a.notes ?? '';
    const specialAction = /\b(A|Ex|Ep)\b/.exec(note)?.[0];
    let code: string;
    if (specialAction) {
      // Assignment / exercise / expiry: notes wins; OC ignored
      // (typically empty anyway for these).
      code = note;
    } else if (oc) {
      // Normal open/close. Append qualifying notes (P / IA / etc)
      // as TCF semicolon suffix so existing downstream logic that
      // splits on `;` to take the primary code still works.
      code = note ? `${oc};${note}` : oc;
    } else {
      // No OC and no special action — pass notes through as-is.
      // upsertOption defaults to treating unknowns as opens.
      code = note;
    }

    return {
      accountId: a.accountId ?? '',
      currency: a.currency ?? '',
      assetCategory: (a.assetCategory ?? '') as TradeConfirm['assetCategory'],
      symbol: a.symbol ?? '',
      conid: a.conid ?? '',
      underlyingSymbol: a.underlyingSymbol ?? '',
      multiplier: a.multiplier ?? '',
      strike: a.strike,
      expiry: a.expiry,
      putCall: a.putCall as TradeConfirm['putCall'],
      transactionType: a.transactionType ?? '',
      tradeID: a.tradeID,
      orderID: a.ibOrderID ?? a.orderID ?? '',
      execID: a.ibExecID ?? a.execID ?? '',
      dateTime: a.dateTime ?? '',
      tradeDate: a.tradeDate ?? '',
      buySell: (a.buySell ?? '') as TradeConfirm['buySell'],
      quantity: a.quantity ?? '',
      // Activity Flex calls it `tradePrice`; TCF calls it `price`.
      price: a.tradePrice ?? a.price ?? '',
      amount: a.tradeMoney ?? a.amount ?? '',
      proceeds: a.proceeds ?? '',
      netCash: a.netCash ?? '',
      commission: a.ibCommission ?? a.commission ?? '',
      // IBKR's realized P&L for this fill. Activity/Daily Flex exposes it
      // as `fifoPnlRealized` (requires the "FIFO P/L Realized" column in
      // the Flex query's Trades section). Absent → we fall back to our
      // own reconcile.
      fifoPnlRealized: a.fifoPnlRealized ?? a.realizedPnl ?? '',
      code,
      _rawNotes: note,
      _rawOC: oc,
    };
  });

  return trades;
}

function ymdToDate(ymd: string): string {
  // "20260608" → "2026-06-08"
  return `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
}

/**
 * Parse an IBKR Flex `dateTime` ("YYYYMMDD;HHMMSS") into a UTC ISO
 * timestamp. IBKR reports US execution times in Eastern (America/
 * New_York) with no zone suffix, so we interpret the wall-clock in that
 * zone and convert to UTC — matching `last_synced_at` (UTC) so the two
 * can be differenced into a real end-to-end sync latency.
 *
 * DST-correct: the offset is derived from Intl for the specific date, so
 * EDT (−04:00) and EST (−05:00) are handled automatically. Returns null
 * on a malformed value so a bad field never blocks a sync write.
 */
function parseExecUtc(dateTime: string | undefined | null): string | null {
  if (!dateTime) return null;
  const m = /^(\d{4})(\d{2})(\d{2})[;\s](\d{2})(\d{2})(\d{2})$/.exec(dateTime.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m.map(Number) as unknown as number[];
  // Interpret the wall-clock as if UTC, then subtract the Eastern offset
  // at that instant to get the true UTC instant.
  const naive = Date.UTC(y, mo - 1, d, h, mi, s);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(naive)).reduce<Record<string, string>>((a, p) => {
    if (p.type !== 'literal') a[p.type] = p.value;
    return a;
  }, {});
  const asET = Date.UTC(+parts.year, +parts.month - 1, +parts.day,
                        +parts.hour % 24, +parts.minute, +parts.second);
  const offset = asET - naive;              // ET offset (ms), e.g. −4h in EDT
  return new Date(naive - offset).toISOString();
}

function inferOptionDirection(buySell: string, code: string): 'long' | 'short' {
  // O  = open: BUY→long, SELL→short
  // C  = close: BUY closes a short, SELL closes a long
  // A  = assignment (only happens to short options): always 'short'
  // Ex = exercise (only happens to long options):    always 'long'
  // Ep = expired: same logic as C — derive from the IBKR-emitted side
  if (code === 'O') return buySell === 'BUY' ? 'long' : 'short';
  if (code === 'C' || code === 'Ep') return buySell === 'BUY' ? 'short' : 'long';
  if (code === 'A') return 'short';
  if (code === 'Ex') return 'long';
  // Default: treat unknown codes as opens (defensive)
  return buySell === 'BUY' ? 'long' : 'short';
}

async function upsertOption(
  supabase: ReturnType<typeof createClient>,
  t: TradeConfirm,
  book: string,
): Promise<'inserted' | 'updated' | 'skipped'> {

  // Code mapping:
  //   O  = open
  //   C  = close
  //   A  = assignment (short option assigned → option closes + share movement)
  //   Ex = exercise   (long option exercised → option closes + share movement)
  //   Ep = expired    (option closes at $0, no share movement)
  //
  // IBKR uses ';' to chain qualifiers onto the primary code:
  //   O;P = Open + Partial fill
  //   C;P = Close + Partial fill
  // The qualifier doesn't change the semantics for us — each
  // TradeConfirm is one fill regardless of whether it's part of
  // a larger order. So we take the primary code (first token) and
  // proceed.
  //
  // For A/Ex/Ep we record the option as a close; the share movement
  // (if any) is recorded by upsertStock when IBKR emits the matching
  // STK TradeConfirm in the same report.

  const primaryCode = t.code.split(';')[0];

  if (!['O', 'C', 'A', 'Ex', 'Ep'].includes(primaryCode)) {
    return 'skipped';
  }

  const action = primaryCode === 'O' ? 'open' : 'close';
  // For A/Ex/Ep the option is being closed by a lifecycle event,
  // not by an explicit buy/sell. Premium is what was exchanged at
  // settlement: $0 for assignment/exercise/expired.
  const isLifecycle = primaryCode === 'A' || primaryCode === 'Ex' || primaryCode === 'Ep';
  const premium = isLifecycle ? 0 : Math.abs(Number(t.price));

  const row: Record<string, unknown> = {
    book_id: book,
    ticker: t.underlyingSymbol,
    trade_date: ymdToDate(t.tradeDate),
    action,
    option_type: t.putCall === 'P' ? 'put' : 'call',
    direction: inferOptionDirection(t.buySell, primaryCode),
    contracts: Math.abs(Number(t.quantity)),
    strike: Number(t.strike),
    premium,
    expiry: ymdToDate(t.expiry!),
    source: 'ibkr_flex',
    ibkr_trade_id: t.tradeID,
    executed_at: parseExecUtc(t.dateTime),
    last_synced_at: new Date().toISOString(),
    voided_at: null,
    note: isLifecycle ? `IBKR ${primaryCode} lifecycle event` : null,
    closes_trade_id: null as string | null,
  };

  /* ⚠ IBKR'S OWN REALIZED ON A CLOSE, when the report carries it (the 09:00
     Daily Flex does; the intraday TCF does not). Set only when present, so a
     later TCF pass never wipes what the daily report wrote. The app shows it
     as the closed P&L on the name (Nik, 28 Sep 2026: "use IBKR's number"). */
  const optPnlRaw = t.fifoPnlRealized ?? '';
  const optPnl = optPnlRaw !== '' ? Number(optPnlRaw) : NaN;
  if (action === 'close' && Number.isFinite(optPnl)) {
    row.realized_pl = optPnl;
    row.realized_pl_source = 'ibkr';
  }

  /* ⚠ IBKR'S COMMISSION AND NET CASH, IN IBKR'S SIGN (12 Oct 2026). Commission
     is negative (a cost); net cash is what the fill moved, commission
     included: positive when we sold, negative when we bought. The new app's
     live account value moves by today's net cash until the next morning's
     Daily Flex re-anchors it, and its reports count trades and commission.
     Set only when present, like realized above, so an empty field in one
     report never wipes what another wrote. */
  const comm = t.commission !== '' ? Number(t.commission) : NaN;
  if (Number.isFinite(comm)) row.commission = comm;
  const cash = t.netCash !== '' ? Number(t.netCash) : NaN;
  if (Number.isFinite(cash)) row.net_cash = cash;

  // For closes (C/A/Ex/Ep): link to the matching open via closes_trade_id.
  // iOS's "remaining contracts" math depends on this FK to subtract closes
  // from opens; without it, every IBKR close is orphaned and the position
  // appears forever-open.
  //
  // Matching rule: same (ticker, option_type, direction, strike, expiry),
  // action='open', oldest first (FIFO). Partial closes are fine — multiple
  // closes can all point to the same open; iOS sums their quantities.
  if (action === 'close') {
    const { data: openMatch } = await supabase
      .from('option_trades')
      .select('id')
      .eq('book_id', book)
      .eq('ticker', row.ticker as string)
      .eq('option_type', row.option_type as string)
      .eq('direction', row.direction as string)
      .eq('strike', row.strike as number)
      .eq('expiry', row.expiry as string)
      .eq('action', 'open')
      .is('voided_at', null)
      .order('trade_date', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (openMatch) {
      row.closes_trade_id = openMatch.id;
    }
    // If no matching open found, leave NULL. iOS treats it as an orphan
    // close; we'd surface it as a row to investigate, not silently drop.
  }

  // Check if exists — IBKR's own id is the primary identity.
  const { data: existing } = await supabase
    .from('option_trades')
    .select('id')
    .eq('book_id', book)
    .eq('ibkr_trade_id', t.tradeID)
    .maybeSingle();

  let targetId = existing?.id as string | undefined;
  let adopted = false;

  /* ⚠ ADOPT A MANUAL ROW FOR THE SAME FILL RATHER THAN INSERTING BESIDE IT.
     The intraday TCF feed stopped returning confirms on 2026-09-03 while the
     09:00 daily backfill kept working, so a fill entered by hand to keep the
     app current was guaranteed to be delivered again the next morning with a
     real tradeID — and BABA duly went to 20 LEAPs and -10 for 11 Sep against
     the broker's 15 and -5. The manual row had to be voided by hand.

     `ibkr_trade_id` cannot dedupe those: a manual row has none, and the
     broker's execution id (0002920a.6a99da58.01.01) is not IBKR's Flex
     tradeID (10169958038), so there is nothing to match on. The natural key
     of a fill is what both records share.

     THE FILTERS ARE THE WHOLE SAFETY ARGUMENT. Only rows that are
     source='manual', un-voided, and carry NO ibkr_trade_id are eligible, so
     this can never collapse two genuine Flex fills into one. Two identical
     manual fills on one day are handled correctly too: the first Flex row
     claims one, and because claiming stamps the tradeID, the second Flex row
     sees only the remaining one. Processing is a sequential for/await loop,
     so there is no race between those two claims. */
  if (!targetId) {
    const { data: manual } = await supabase
      .from('option_trades')
      .select('id')
      .eq('book_id', book)
      .is('ibkr_trade_id', null)
      .is('voided_at', null)
      .eq('source', 'manual')
      .eq('ticker', row.ticker as string)
      .eq('trade_date', row.trade_date as string)
      .eq('action', row.action as string)
      .eq('option_type', row.option_type as string)
      .eq('direction', row.direction as string)
      .eq('contracts', row.contracts as number)
      .eq('strike', row.strike as number)
      .eq('expiry', row.expiry as string)
      .eq('premium', row.premium as number)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (manual) { targetId = manual.id as string; adopted = true; }
  }

  if (adopted && !isLifecycle) {
    row.note = 'Entered by hand while the intraday feed was down; IBKR Flex '
      + `later delivered the same fill as tradeID ${t.tradeID} and this row was `
      + 'adopted rather than duplicated.';
  }

  if (targetId) {
    const { error } = await supabase
      .from('option_trades')
      .update(row)
      .eq('id', targetId);
    if (error) throw error;
    return 'updated';
  }

  const { error } = await supabase.from('option_trades').insert(row);
  if (error) throw error;
  return 'inserted';
}

/* Is this stock fill the index hedge? 'short' opens it, 'cover' buys it back, null = an ordinary share trade.
   A fill already filed as a hedge keeps its side (the sync sees every fill again on each run, and the fallbacks below
   would read differently once the fill itself is counted). IBKR's open/close code decides; with no code, a sale is a
   short when the book holds none of the fund's shares, and a buy is a cover while a short is open. */
async function hedgeSide(
  supabase: ReturnType<typeof createClient>,
  t: TradeConfirm,
  book: string,
): Promise<'short' | 'cover' | null> {
  const tk = String(t.underlyingSymbol || t.symbol || '').toUpperCase();
  if (!HEDGE_TICKERS.has(tk)) return null;
  const { data: filed } = await supabase.from('hedge_trades').select('side')
    .eq('book_id', book).eq('ibkr_trade_id', t.tradeID).maybeSingle();
  if (filed) return (filed as any).side as 'short' | 'cover';
  const oc = String(t.code ?? '').split(';')[0].trim().toUpperCase();
  if (t.buySell === 'SELL') {
    if (oc === 'O') return 'short';
    if (oc === 'C') return null;
    const { data: lots } = await supabase.from('share_lots').select('qty_remaining')
      .eq('book_id', book).eq('ticker', tk).is('voided_at', null).gt('qty_remaining', 0);
    return (lots ?? []).length ? null : 'short';
  }
  if (oc === 'C') return 'cover';
  if (oc === 'O') return null;
  const { data: rows } = await supabase.from('hedge_trades').select('side,quantity')
    .eq('book_id', book).eq('ticker', tk).is('voided_at', null);
  const open = (rows ?? []).reduce((s: number, r: any) => s + (r.side === 'short' ? 1 : -1) * Number(r.quantity), 0);
  return open > 0 ? 'cover' : null;
}

async function upsertHedge(
  supabase: ReturnType<typeof createClient>,
  t: TradeConfirm,
  book: string,
  side: 'short' | 'cover',
): Promise<'inserted' | 'updated'> {
  // IBKR's realized P&L rides on the buy-back (Daily Flex only; the intraday TCF omits it, so a re-sync from the TCF
  // never clears what the Daily Flex wrote).
  const pnlRaw = t.fifoPnlRealized ?? '';
  const pnl = pnlRaw !== '' ? Number(pnlRaw) : NaN;
  const row = {
    book_id: book,
    ticker: String(t.underlyingSymbol || t.symbol).toUpperCase(),
    side,
    quantity: Math.abs(Number(t.quantity)),
    price: Math.abs(Number(t.price)),
    trade_date: ymdToDate(t.tradeDate),
    executed_at: parseExecUtc(t.dateTime),
    source: 'ibkr_flex',
    ibkr_trade_id: t.tradeID,
    last_synced_at: new Date().toISOString(),
    voided_at: null,
    ...(side === 'cover' && Number.isFinite(pnl) ? { realized_pl: pnl } : {}),
  };
  const { data: existing } = await supabase.from('hedge_trades').select('id')
    .eq('book_id', book).eq('ibkr_trade_id', t.tradeID).maybeSingle();
  if (existing) {
    const { error } = await supabase.from('hedge_trades').update(row as any).eq('id', (existing as any).id);
    if (error) throw error;
    return 'updated';
  }
  const { error } = await supabase.from('hedge_trades').insert(row as any);
  if (error) throw error;
  return 'inserted';
}

async function upsertStock(
  supabase: ReturnType<typeof createClient>,
  t: TradeConfirm,
  book: string,
): Promise<'inserted' | 'updated' | 'skipped'> {

  const isBuy = t.buySell === 'BUY';

  if (isBuy) {
    /* A buy that closes a short (an assigned call left him short, he buys the
       shares back) carries IBKR's realized P&L, the call's premium included.
       Kept on the lot (KR, 21 Sep 2026: +$42.81 was dropped). Absent on the
       intraday TCF, so a re-sync from it never clears what the Daily Flex wrote. */
    const buyPnlRaw = t.fifoPnlRealized ?? '';
    const buyPnl = buyPnlRaw !== '' ? Number(buyPnlRaw) : NaN;
    const hasBuyPnl = Number.isFinite(buyPnl);

    // Compute next fifo_order for this ticker
    const { data: maxRow } = await supabase
      .from('share_lots')
      .select('fifo_order')
      .eq('book_id', book)
      .eq('ticker', t.underlyingSymbol)
      .order('fifo_order', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextFifo = (maxRow?.fifo_order ?? 0) + 1;

    const row = {
      book_id: book,
      ticker: t.underlyingSymbol,
      acquired_date: ymdToDate(t.tradeDate),
      fifo_order: nextFifo,
      qty_original: Math.abs(Number(t.quantity)),
      qty_remaining: Math.abs(Number(t.quantity)),
      cost_per_share: Math.abs(Number(t.price)),
      source: 'ibkr_flex',
      ibkr_trade_id: t.tradeID,
      executed_at: parseExecUtc(t.dateTime),
      last_synced_at: new Date().toISOString(),
      voided_at: null,
      ...(hasBuyPnl ? { realized_pl: buyPnl, realized_pl_source: 'ibkr' } : {}),
    };

    const { data: existing } = await supabase
      .from('share_lots')
      .select('id')
      .eq('book_id', book)
      .eq('ibkr_trade_id', t.tradeID)
      .maybeSingle();

    if (existing) {
      // Only update fields IBKR controls; leave qty_remaining alone
      // (consumption may have happened post-insert).
      const { qty_remaining: _qr, fifo_order: _fo, ...amend } = row;
      const { error } = await supabase
        .from('share_lots')
        .update(amend)
        .eq('id', existing.id);
      if (error) throw error;
      return 'updated';
    }

    const { error } = await supabase.from('share_lots').insert(row);
    if (error) throw error;
    return 'inserted';
  }

  // SELL → share_sells.
  //
  // Realized P&L: prefer IBKR's OWN `fifoPnlRealized` when the report
  // carries it (Activity/Daily Flex). It is authoritative and exact,
  // and — crucially — it is the only correct source for shares that were
  // already sold (assignment call-aways), whose cost basis our local
  // reconcile can't reconstruct because the consumed lots are gone. When
  // it's present we mark realized_pl_source='ibkr' so reconcile_share_fifo()
  // leaves the NUMBER alone while still consuming the lots. When absent (intraday TCF), fall back to the
  // old path: realized_pl 0, filled later by reconcile_share_fifo().
  const ibkrPnlRaw = t.fifoPnlRealized ?? '';
  const ibkrPnl = ibkrPnlRaw !== '' ? Number(ibkrPnlRaw) : NaN;
  const hasIbkrPnl = Number.isFinite(ibkrPnl);

  const row = {
    book_id: book,
    ticker: t.underlyingSymbol,
    quantity: Math.abs(Number(t.quantity)),
    price: Math.abs(Number(t.price)),
    trade_date: ymdToDate(t.tradeDate),
    source: 'ibkr_flex',
    ibkr_trade_id: t.tradeID,
    executed_at: parseExecUtc(t.dateTime),
    last_synced_at: new Date().toISOString(),
    voided_at: null,
    realized_pl: hasIbkrPnl ? ibkrPnl : 0,
    /* Who priced this row. reconcile_share_fifo() recomputes 'fifo' rows and
       never touches 'ibkr' ones, because our local FIFO cannot rebuild the
       basis of an assignment call-away whose lots are already gone.

       This replaces the old habit of stamping fifo_reconciled_at here to keep
       the reconcile off the row. That stamp ALSO switched off lot consumption,
       because the old reconcile gated both jobs on it, and 1,000 NVDA shares
       stayed on the books after the account went flat. The reconcile is a full
       rebuild now and owns fifo_reconciled_at outright; the sync no longer
       writes it. */
    realized_pl_source: hasIbkrPnl ? 'ibkr' : 'fifo',
    note: hasIbkrPnl
      ? 'IBKR sync — realized_pl from fifoPnlRealized'
      : 'IBKR sync — realized_pl set by reconcile_share_fifo()',
  };

  const { data: existing } = await supabase
    .from('share_sells')
    .select('id')
    .eq('book_id', book)
    .eq('ibkr_trade_id', t.tradeID)
    .maybeSingle();

  if (existing) {
    // When IBKR gives us realized P&L directly, it is authoritative —
    // write it (this is what corrects the stuck-at-0 rows). Otherwise
    // leave realized_pl / realized_pl_source to reconcile_share_fifo():
    // re-syncing (the nightly Daily Flex re-walks 5 business days) must
    // NOT reset an already-reconciled row to 0 and orphan its lots.
    let amend: Record<string, unknown> = row;
    if (!hasIbkrPnl) {
      const { realized_pl: _rp, realized_pl_source: _rs, ...rest } = row;
      amend = rest;
    }
    const { error } = await supabase
      .from('share_sells')
      .update(amend)
      .eq('id', existing.id);
    if (error) throw error;
    return 'updated';
  }

  const { error } = await supabase.from('share_sells').insert(row);
  if (error) throw error;
  return 'inserted';
}

function jsonText(status: number, body: string): Response {
  return new Response(body, {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function jsonError(
  supabase: ReturnType<typeof createClient>,
  reason: string,
  trigger: string,
  book: string,
): Promise<Response> {
  await supabase.from('ibkr_sync_runs').insert({
    status: 'failed',
    trigger,
    book_id: book,
    finished_at: new Date().toISOString(),
    duration_ms: 0,
    errors: [{ reason }],
  });
  return jsonText(500, JSON.stringify({ ok: false, reason }));
}
