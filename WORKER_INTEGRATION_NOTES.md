# Worker Integration Notes — Dec 11, 2026

Update applied on top of Phase 7. No rebuild. Only `index.html` and
`service-worker.js` changed (plus this note).

## What changed

- The app now defaults its market-data proxy to the existing Cloudflare
  Worker: `https://rixo-market-api.jvirden31.workers.dev`
  (`DEFAULT_PROXY_URL` in `index.html`). If no proxy URL is saved on the
  device, that Worker URL is used. A saved proxy URL still wins.
- The Markets > Data Source placeholder now shows the Worker URL, and the
  status/setup text describes the Worker instead of saying no backend exists.
- `fetchLiveQuoteFromProxy` and `fetchLiveCandlesFromProxy` now also accept
  Finnhub's native quote/candle shapes (`c`, `t`, `d`/`dp`, `{o,h,l,c,v,t}`
  arrays) in addition to the Worker's normalized shapes. The Worker returns
  normalized data, so this is tolerance only.
- Service-worker cache bumped `rixo-pro-v7` → `rixo-pro-v8` so devices pick
  up the new files.

## What did NOT change

- All six tabs: Home, Markets, Portfolio, Scanner, Risk, History.
- localStorage key `rixo_ai_trading_pro_v1`; saved accounts load unchanged
  (cash, positions, history, orders, risk settings, journal). No reset.
- $300 simulated starting balance for new accounts.
- Black (#09070f) / neon-purple (#a855f7) / silver design.
- Paper trading only. No broker connection, no real money. Live data, when
  enabled, supplies prices only.
- The old Node backend in `server/proxy.js` is still in the project folder
  but is NOT used by the app and is NOT pushed to GitHub Pages. The Worker
  is the live-data source.
- No API key is stored in the app. The proxy-URL field still rejects any
  URL that looks like it contains a key or token.

## Known live-data state (checked Dec 11, 2026)

- Worker `/health`: ok, key configured.
- Stock quotes work: AAPL $341.43, NVDA $125.57 (Finnhub).
- Stock candles currently fail: Finnhub returns 403 on `/stock/candle` at
  every timeframe, so the Worker returns 502 "Finnhub request failed: 403".
  The app shows "Live candles unavailable" instead of a sample chart. This
  is a Finnhub plan/key issue on the Worker side, not an app bug.
- Crypto quote/candles (Binance path) currently fail: "Crypto quote/candles
  unavailable".
- Supported symbols on the Worker: AAPL, NVDA, TSLA, SPY, QQQ, DIA, IWM,
  GLD, BTC, ETH, EUR/USD. Anything else returns "Unsupported symbol".

## Still to test on the phone

- Markets > Data Source > Test Live Connection (should pass for AAPL).
- Switch to Live Mode, then check Markets rows and the Market Chart show
  live quotes; charts will show the unavailable message until the Finnhub
  candle issue is fixed.
- Confirm an existing saved account still loads after the update.

## Frontend auto-connect — Dec 13, 2026

Problem: after the Worker went live, the app on the phone still showed
"Simulated (active)", a blank proxy URL field, and "Live Data: NOT
CONNECTED" with sample prices, because nothing auto-saved the URL, nothing
auto-tested the connection, and live mode required two manual taps.

Frontend-only fix in `index.html` (Worker untouched, no rebuild):

- On load, if no proxy URL is saved, the default Worker URL is saved to
  localStorage (`rixo_proxy_url_v1`) and shown in the field. A user-saved
  different URL still wins.
- On load, the app automatically tests the connection: `GET /health`, then
  a live AAPL quote. Status shows checking → connected, or NOT CONNECTED
  with the reason.
- If the test succeeds and the user has not explicitly saved simulated
  mode, live mode enables automatically and quotes are fetched for all
  Markets symbols (AAPL, NVDA, TSLA, BTC, ETH, EURUSD) plus chart candles.
  A saved simulated preference is respected: URL populated and connection
  verified, but the app stays simulated until Switch to Live Mode is tapped.
- Status now shows the actual sources (Finnhub stocks/forex, Kraken
  crypto), last refresh time, and per-symbol unavailable reasons. The
  "Illustrative sample prices" notice switches to live wording in live
  mode; sample labels remain wherever simulated data is shown.
- Refresh Live Data re-fetches all quotes + chart candles, updates prices,
  status, and last-refresh time, and reports per-symbol failures without
  wiping previously fetched good quotes.
- Any connection failure leaves/returns the app to simulated sample data,
  clearly labeled, with NOT CONNECTED status and the reason. Sample prices
  are never displayed as live.
- Manual Test Live Connection / Switch to Live Mode / Use Simulated Data /
  Save Proxy URL still work; saving a new URL re-tests automatically.
- Service-worker cache bumped `rixo-pro-v8` → `rixo-pro-v9`.

Unchanged: six tabs, account data + `rixo_ai_trading_pro_v1`, $300 start,
design, charts, paper-trading safeguards (stale-quote rejection, order
confirmations, sample advance disabled in live mode). Stock candles still
return Finnhub 403 (Premium), so stock charts show unavailable in live
mode; BTC/ETH quotes and candles work via Kraken.

## Service-worker cache-poisoning fix — Dec 13, 2026

Root cause of "Live mode selected, but no fresh quotes are available" on
the phone: the service worker intercepted ALL GET requests, including
cross-origin Worker API calls, and served them cache-first with
`caches.match(event.request, { ignoreSearch: true })`, storing every
response. The first quote fetched (the AAPL connection-test quote) was
cached, and every later `/api/quote?symbol=BTC|ETH|NVDA|...` matched that
same entry because the query string was ignored. All six symbols showed
identical stale AAPL values, so every quote failed the 60-second freshness
check and Refresh Live Data changed nothing. `/health` and candles were
cached the same way, and failed API fetches fell back to index.html HTML.
The Worker, CORS, parsing, and timestamps were all correct; jsdom tests
passed because jsdom runs no service worker.

Fix (frontend only, Worker untouched):
- `service-worker.js` now handles same-origin GET requests only (the app
  shell). Cross-origin requests return without `respondWith`, so Worker
  API calls go straight to the network and are never cached. The offline
  index.html fallback applies to page navigations only, never to asset or
  API requests.
- Cache bumped `rixo-pro-v9` → `rixo-pro-v10`; activation deletes all other
  caches, purging the poisoned v9 cache including the cached API
  responses. `skipWaiting`/`clients.claim` kept.
- `index.html`: `fetchWithTimeout` adds `cache: "no-store"` to cross-origin
  API fetches (health, quote, candles) as belt-and-braces against the HTTP
  cache. No parsing, freshness, or trading logic changed.

Unchanged: six tabs, account data + `rixo_ai_trading_pro_v1`, $300 start,
design, charts, paper-trading safeguards (stale-quote rejection NOT
weakened), Worker URL and Worker code.

## Stock candle 502 — root cause + clearer message (Dec 13, 2026)

Live refresh reported "6 quotes fetched successfully, but AAPL candles
return Proxy HTTP 502". Investigated independently of quote fetching:

- `/api/candles` for AAPL/NVDA/TSLA returns HTTP 502 with body
  `{"error":"Finnhub request failed: 403"}` at every timeframe. The Worker
  wraps any upstream Finnhub failure as a 502, so the 502 is the Worker's
  wrapper, not a Worker bug: the underlying cause is Finnhub's Premium
  restriction on `/stock/candle` (the free key gets 403). EURUSD quote is
  the same story (forex is Premium; 502 wrapping Finnhub 403).
- BTC/ETH candles are unaffected: 100 candles each at all six timeframes
  (1m/5m/15m/1h/4h/1d) via Kraken. Live stock quotes still work via
  Finnhub; crypto quotes via Kraken.

Frontend-only change (Worker, URL, secret, account data, and safeguards
untouched):
- Quote/candle fetch errors now include the upstream reason from the
  response body, e.g. "Proxy returned HTTP 502 (Finnhub request
  failed: 403)", instead of a bare status code.
- The live chart's unavailable message now names the symbol and, for
  stock/forex symbols, states the Finnhub plan restriction while noting
  live quotes still work. Sample candles are never shown as live.

Options for stock candles remain: run quotes-only (stock charts show
unavailable), add a free candle source as a second Worker secret, or pay
Finnhub only after confirming which plan unlocks candles.

## Twelve Data stock candles — built Dec 13, 2026 (pending key + deploy)

Hbk approved Twelve Data for stock candles (free Basic plan). Built and
tested locally only; NOT deployed and NOT pushed yet.

- New Worker file (local): `rixo-market-api-worker-twelvedata.js`, based on
  the deployed Kraken file. Stock candles (AAPL, NVDA, TSLA, SPY, QQQ, DIA,
  IWM, GLD) and EURUSD candles route to Twelve Data
  `GET https://api.twelvedata.com/time_series` (interval map 1m→1min,
  5m→5min, 15m→15min, 1h→1h, 4h→4h, 1d/1D→1day; EURUSD symbol `EUR/USD`;
  `outputsize=100`, `timezone=UTC`). Response normalized to the existing
  shape `{candles:[{time,open,high,low,close,volume}] ascending, source:
  "Twelve Data"}`, time in ms epoch.
- Secret name: `TWELVE_DATA_API_KEY` (Cloudflare Worker secret, added by
  Hbk himself — never in chat, never in code). If the secret is missing,
  stock/forex candles return 503 `{"error":"Twelve Data not configured"}`
  and everything else is unaffected, so deploying before the secret is
  added breaks nothing new.
- Twelve Data errors (error body or non-200) return 502
  `{"error":"Twelve Data request failed: <code/message>"}` — clear and
  honest, never sample data.
- In-Worker cache ~60s per symbol+interval, successes only (free plan:
  8 credits/min, 800/day).
- `/health` adds `twelveDataConfigured` boolean (presence only).
- Untouched: Finnhub stock/forex quotes, Kraken BTC/ETH quotes+candles,
  CORS, symbol/timeframe validation, Worker URL, account data, safeguards.
- Frontend: chart unavailable line 2 now "Live quote still works —
  candles unavailable right now."; below-chart note is dynamic
  (`chartDataNotice`) — simulated keeps the sample-data wording, live
  reads "Live chart via Cloudflare Worker (Kraken crypto, Twelve Data
  stock candles). Sample candles are never shown as live."
  Service-worker cache v10→v11.

Remaining: Hbk signs up for Twelve Data free, adds `TWELVE_DATA_API_KEY`
secret in Cloudflare, deploy the new Worker file, live-test stock candles
(all timeframes) + Kraken/quote regression, then push frontend (v11).

## EURUSD quote via Twelve Data — built Dec 13, 2026 (pending deploy + push)

Hbk approved moving the EURUSD quote to Twelve Data too (it was the last
unavailable item: Finnhub `/forex/rates` 403s on the free plan). Built and
tested locally only; NOT deployed and NOT pushed yet.

- Worker (`rixo-market-api-worker-twelvedata.js`): forex quote
  (EURUSD / EUR/USD) now routes to Twelve Data
  `GET https://api.twelvedata.com/quote?symbol=EUR/USD` with the existing
  `TWELVE_DATA_API_KEY` secret. Normalized to the existing quote shape
  `{price, change, volume:0, timestamp (ms epoch), source:"Twelve Data"}`
  from `close` / `percent_change` / `timestamp` (unix seconds).
- Successes cached ~60s (separate `EUR/USD|quote` cache key) for the free
  plan's 8 credits/min. Missing secret → 503
  `{"error":"Twelve Data not configured"}`; upstream error body or
  non-200 → 502 `{"error":"Twelve Data request failed: <code> <message>"}`;
  invalid/missing price or timestamp → 502 with reason. Never sample data.
- Untouched: Finnhub stock quotes, Kraken BTC/ETH quotes+candles, Twelve
  Data stock/forex candles, CORS, validation, `/health`, Worker URL,
  account data, safeguards.
- Frontend: live source wording now "Finnhub stock quotes, Twelve Data
  candles + EURUSD, Kraken crypto" (live-mode line, CONNECTED line,
  sample-price notice); chart note says Twelve Data stock/forex candles.
  Service-worker cache v11→v12.

Remaining: deploy the updated Worker file (secrets already in place),
live-test EURUSD quote + stock/crypto regression, push frontend (v12),
Hbk close/reopens the app once so v12 activates.

## Full E2E test + bug-fix pass — Dec 14, 2026 (local, pending push approval)

jsdom suite 145/145 (portfolio/trading 23, orders 19, scanner 20, risk 14,
history 21, markets 30, live-orders 2, mobile/desktop CSS 16) plus a live
Worker jsdom load (all 6 quotes distinct with Finnhub/Twelve Data/Kraken
labels, 100 AAPL live candles). Bugs reproduced first, then fixed:
flat market scored SELL in scanner/AI (equality now neutral); live timeframe
switch did not fetch candles; chart tap/drag/scroll used sample candles in
live mode; portfolio valuation, sell estimate, and order-fill net used
sample prices in live mode (now latest live quote / actual fills); import
accepted unknown symbols (NaN equity) and stored credential-like fields in
transactions (now sanitized field-by-field); daily-loss default 2% -> 1%
per spec and warning at >= limit; risk calculator now shows position value
and warns when it exceeds account balance; static sample-only notices on
Home/Portfolio now switch with data mode; AI/scanner source labelling
accurate (live vs sample). Service worker cache rixo-pro-v12 -> v13.
Paper-only, 6 tabs, design, localStorage key, account data, stale-quote
safeguards, and Worker unchanged. Not pushed/deployed pending approval.

## Phase 8 — Complete Platform Upgrade (built Dec 14, 2026, pending push approval)

Frontend only; Worker untouched (security review read-only). Backup in
`~/workspace/rixo-ai-trading-pro-pre-phase8-backup/`. Service worker cache
rixo-pro-v13 -> v14.

- Stability: 30s live auto-refresh (pauses when tab hidden, exponential
  backoff to 5 min with visible reconnecting state), per-symbol fresh/stale
  age in Markets, 60s client candle cache per symbol/timeframe (Twelve Data
  credit protection), provider status panel (Finnhub/Twelve Data/Kraken last
  success/error), in-app diagnostics log (last 30 events).
- Charts: visible-window high/low/% change stats, richer tap readout
  (OHLC + candle % + volume), measure mode (tap two candles -> % change).
  Indicators/timeframes preserved; live/sample candles never mixed.
- Scanner: custom watchlist (all 11 Worker-supported symbols, persisted in
  the account object), price above/below + signal-change alerts (in-app
  banner + history, checked on refresh/advance), per-indicator vote
  breakdown ("Why this signal?"), rule-based labelling kept.
- Portfolio analytics: realized/unrealized split, win/loss, best/worst,
  throttled live equity snapshots (max 1/5min) so the performance chart
  tracks live value, per-trade journal notes, trades CSV + summary JSON
  downloads.
- Backup & recovery: automatic restore point (rixo_ai_trading_pro_backup_v1)
  saved before any import/reset/restore, one-tap restore, import preview
  with confirm/cancel before applying, 2 MB import cap, dated export
  filename (existing).
- Security: escapeHtml on all imported/user strings rendered via innerHTML
  (history, transactions, orders, positions, investments, Worker errors,
  backend AI text), CSP meta (unsafe-inline required by inline script/
  handlers — documented limitation; object-src/base-uri/form-action locked),
  referrer no-referrer, import sanitization extended to watchlist/alerts/
  notes. No keys in frontend; CORS unchanged.
- Mobile: 44px+ touch targets, 16px inputs (no iOS zoom), overflow-x
  hidden, safe-area tab padding kept.

Tests: rebuilt regression suite 153/153 (superset of the prior 145; one
assertion updated for the intentional 60s candle cache), Phase 8 suite
119/119, live Worker smoke (auto-live, all providers OK, 100 AAPL candles).
Nothing pushed yet — awaiting approval.

### SPY as a core asset — Dec 14, 2026 (pre-push verification)
Hbk required SPY verified before pushing Phase 8. Before: SPY existed only
in the scanner/watchlist config (SUPPORTED_SYMBOLS label "SPY · S&P 500 ETF"
+ sample seed) — not in the chart selector, Markets list, or Quick Trade.
Now SPY is a full core asset: initialPrices SPY 600 (sample seed, simulated
mode only), categories SPY "stock", assetNames SPY "SPDR S&P 500 ETF Trust".
Chart selector option "SPY · SPDR S&P 500 ETF Trust (Stock)"; chart title
line above the canvas shows ticker + full name for every asset. SPY also
added to Quick Trade, Advanced Orders, and AI-analysis selectors (generic
asset model — same paper-trade/order/safeguard paths as AAPL/NVDA/TSLA).
Live quote via Worker/Finnhub, candles via Worker/Twelve Data; live candle
failure shows "Live candles unavailable for SPY" — sample never shown as
live. QQQ/DIA/IWM/GLD remain watchlist-only (SPY only, as requested).
Default watchlist unchanged. Live check Dec 14 ~4:13 PM ET: SPY quote
$697.43 Finnhub (4:00 PM close print), SPY 1h candles 100 Twelve Data
ascending, last close 697.4. Tests: SPY suite 30/30 + regression spot
checks 7/7 (jsdom, mock Worker; prior 153/119 suites were in wiped /tmp).

## Paper-trading label fix — Dec 15, 2026 (pending approval + push)
Issue: SPY Quick Trade order preview on iPhone had no clear paper-trading
label (only a small 11px muted notice below the buttons; confirm dialogs
said "SIMULATION ONLY" without the exact label).
Fix: prominent "PAPER TRADE — SIMULATED — NO REAL MONEY" banner
(.paper-label, 15px bold white on purple-bordered panel, full-width,
wraps) above the BUY/SELL buttons in Quick Trade, above PLACE SIMULATED
ORDER in Advanced Orders, and above the options chain. All six order
confirmation dialogs (market buy, sell/close-all, close position, options
buy, investment close-all, limit/stop-loss/take-profit place) now start
with the exact label. Service-worker cache v14 -> v15. No trading logic,
account data, tabs, Worker, or providers changed. jsdom suite 38/38
(run twice): label present/visible before submit for BUY/SELL x
market/limit/stop-loss/take-profit, SPY + AAPL, options, seeded account
unchanged, paper math unchanged, no broker endpoints (single fetch
wrapper to the market-data Worker only).
