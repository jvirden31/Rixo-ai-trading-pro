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
