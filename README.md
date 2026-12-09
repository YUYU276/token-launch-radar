# Token Launch Radar

[![make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/YUYU276/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![Reward](https://make.fun/badge/token-radar-01/YUYU276/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

Open `dashboard/index.html` directly from a downloaded checkout. The preview needs no server, network, installation, or wallet. `board.json` is the ranked table; `data.js` also carries the reference records and the model notes.

This is an offline preview from the sealed **2026-11-14 DefiLlama snapshot**, not a live market feed. The board has **165** ranked records, including all **40** official watchlist entries and **125** discoveries. Separate reference data includes **416** records with token evidence. “Unrecorded” means the snapshot has neither token field, not that a token does not exist or will launch.

The base scenario multiplies TVL by a blended peer market-cap/TVL ratio and explicit seven-day and tracking-age factors. The low/high numbers use different peer quantiles; they are scenarios, not forecasts, FDV, expected payouts, or investment advice. Details and limits are in `data.js` and the snapshot overview.

## Verify the preview

```sh
node --check dashboard/app.js
node tests/verify.cjs
```

The repository contains the checked-in output of the Astra model and Gemini's v1 interface with Sora's integration fixes. The original raw input and generator, the separate Neon v2 layout, and browser screenshots are not part of this preview. Local validation covers the data, rank order, and simulated DOM interactions; it does not establish visual acceptance, leaderboard eligibility, or contest submission.
