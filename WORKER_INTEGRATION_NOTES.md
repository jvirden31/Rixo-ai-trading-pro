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
