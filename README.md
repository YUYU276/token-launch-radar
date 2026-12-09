# Token Launch Radar

[![make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/YUYU276/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![Reward](https://make.fun/badge/token-radar-01/YUYU276/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

Open `dashboard/index.html` directly from a downloaded checkout. The preview needs no server, network, installation, or wallet. `board.json` is the ranked table; `data.js` also carries the reference records and the model notes.

This is an offline preview from the sealed **2026-11-14 DefiLlama snapshot**, not a live market feed. The board has **165** ranked records, including all **40** official watchlist entries and **125** discoveries. Separate reference data includes **416** records with token evidence. “Unrecorded” means the snapshot has neither token field, not that a token does not exist or will launch.

The base scenario multiplies TVL by a blended peer market-cap/TVL ratio and explicit seven-day and tracking-age factors. The low/high numbers use different peer quantiles; they are scenarios, not forecasts, FDV, expected payouts, or investment advice. Details and limits are in `data.js` and the snapshot overview.

## Rebuild and verify

```sh
node --check dashboard/app.js
node tests/verify.cjs
node --test tests/model.test.mjs
# After obtaining the official sealed snapshot as input/snapshot.json:
node main.ts --input input --dashboard dashboard --output out-view --prepare
node tests/offline.mjs out-view
```

The repository includes the deterministic Astra generator and Gemini's v1 interface with Sora's integration fixes. Open the generated `out-view/dashboard/index.html` offline to review what the judge's dossier will use. The only intentional data change from the first preview is the disclosed USDD stablecoin context; ranks, estimates, and sealed labels are unchanged. See [backend reproducibility](docs/BACKEND.md) for the official kit, method, validator, and screenshot instructions. The separate Neon v2 layout and actual browser screenshots aren't included. Full mode intentionally refuses to emit a dossier without three authentic screenshots. No contest entry has been made.

### Capture and package

Take exactly three actual browser captures from the freshly generated `out-view/dashboard/index.html`, using a 1280 × 900 viewport at 1× scale. Save them in the repository’s `screenshots/` directory, without stale captures or fixtures:

1. `01-board.jpg`: the unfiltered list shows **165 Protocols**. This file sorts first and becomes the cover.
2. `02-detail.jpg`: a real row’s detail is open. For USDD, verify the stablecoin caveat is visible.
3. `03-filtered.jpg`: the Watchlist filter is active and the list shows **40 Protocols**.

Aim for **350 KiB or less per JPEG** and check legibility. The 512 KiB per-image limit is not a usable budget for all three pictures: if they are each that large, their base64 alone exceeds the **1.5 MiB final dossier** limit. The final build checks the exact combined size.

```sh
node main.ts --input input --output out-final
node tests/offline.mjs out-final --dossier
```

Original project source is under the [MIT license](LICENSE); the supplied helper keeps the [upstream license](vendor/LICENSE). The sealed input is provided separately in the official kit.
