# Token Launch Radar: rebuild and audit

**Scope.** This is the source for the existing dashboard’s data and build, not a new frontend or a contest submission. It runs offline with Node 22.18+ and the standard library. Python 3 is only for retrieving the public kit or cross-checking the output. No wallet, tokens, installation, live API or transaction is required. The original dashboard lives in the same repository. Preserve the root README and its existing badges when integrating this module.

## Rebuild

Get [the competition kit](https://make.fun/c/token-radar-01/kit). This snapshot is deliberately frozen. The optional fetch helper downloads the public kit on request; the build itself performs no network I/O.

```sh
python3 scripts/fetch_input.py  # or: --kit /path/to/token-radar-01-kit.tar.gz
node main.ts --input input --output out-data --data-only
node --test tests/model.test.mjs
python3 tests/verify.py input/snapshot.json out-data/board.json out-data/data.js
node main.ts --input input --dashboard dashboard --output out-view --prepare
node tests/offline.mjs out-view
```

Open `out-view/dashboard/index.html` from disk to see the page. Readable root `board.json` and the existing `data.js` interface are retained for the current repository. The built page loads the **same** data from local record-aligned JS parts in `dashboard/zz-data/`, not from a parent directory or network. It preserves the visual front end from the supplied folder; only the existing data script tag is rewritten. The parts load before the original app code.

**Final packaging** is separate: first capture the actual board, an actual protocol detail and a filtered result in a browser into the repository’s `screenshots/`. Use fresh output directories so old assets never enter a dossier.

```sh
node main.ts --input input --output out-final
node tests/offline.mjs out-final --dossier
```

Without options the runtime reads `/input/snapshot.json`, locates `dashboard/` and `screenshots/` next to `main.ts`, and writes into `/output`; `MAKEFUN_OUTPUT_DIR` is also supported. Default/full mode refuses to emit `dossier.json` without the images; preparation mode intentionally writes no dossier. Passing dimensions/file formats does not prove a screenshot actually came from the live page: verify each one visually. Do not use screenshots from the starter, test fixtures or another project as an entry.

## Data and model

The [sealed competition input](https://make.fun/bounty/token-radar-01) contains 758 records at or above $5 million TVL, captured on 2026-11-14. The source field contains the exact fetch time. Its SHA-256 is `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393` (247,940 bytes). The official list is authoritative above the $50 million floor: its parent-protocol check used a field not published in the 10-column snapshot. Omissions above this floor are not re-admitted.

All 40 mandatory slugs are kept. Another 125 discoveries below the floor have both token fields null, pass visible product/exchange/category/version screens and do not share the normalized first name-word of an observed token-bearing family. This heuristic can omit unrelated protocols and miss related ones: no parentage is inferred as fact. Wrapper/staking and bridge products are excluded as observable; the mandatory list takes precedence. The 416 records with a recorded ticker or CoinGecko ID are **references, not launches**. The 177 other records are excluded: 92 above the floor absent from the official list, 80 visible products/versions and five possible name families.

1. Form a comparison pool from positive observed market caps and TVLs after removing visible wrapper/bridge/exchange products. Prefer CoinGecko ID for identity; use the symbol when no ID is available. The largest eligible TVL record represents each identity (slug breaks ties). There are 87 such peers. Market cap, not FDV, is the numerator.
2. Winsorize the peer ratios to global linearly interpolated 5th–95th percentiles. For each quantile (25%, 50%, 75%), blend local category and global ratios in log space using local weight `n/(n+6)`; use the global quantile only if no category peers exist. Examples are the nearest same-category peers by absolute log TVL distance (global fallback); those original ratios are shown unclipped.
3. Multiply the row’s TVL by each blended ratio, by `1 + clamp(7d percent,-40,40)/200`, and by `0.90+0.20×clamp(tracking age in days,0,1095)/1095`. Unknown age/growth is neutral (1×). Round each multiplier to six decimals before applying it and round scenario USD to whole dollars. The median scenario sorts descending; slug breaks exact ties.
4. Low/high are sensitivity scenarios, not confidence bounds. No token supply, fee stream, valuation at launch, verified airdrop, entitlement, issuance probability or personal payout is observed. Tracking age is not protocol age. Every plan is a category-specific, read-only protocol research checklist with no spending or signature required.

**USDD is a useful classification caveat.** Slug `usdd` is explicitly on the official watchlist; both sealed fields are null, so the row stays and is ranked under the same model. Separately, [issuer documentation](https://docs.usdd.io/introduction/readme.md) describes the existing dollar stablecoin and [lists deployments](https://docs.usdd.io/developers/deployment-addresses). The row shows this to the reader in its research steps and discloses both links in `external_context`. Nothing here establishes any separate governance token, new launch or incentive. These references are editorial context, not live input to the valuation.

## Provenance and reproducibility

`lib/model.ts` computes from the sealed input; no ranked list, slug whitelist (other than the input’s mandatory list) or implied values are copied into it. `lib/research-copy.json` carries only category-level editorial templates and the method prose from the team's [earlier public preview](https://github.com/YUYU276/token-launch-radar/tree/ee64bfaa77af5271bd0b4d7bb1d3fc00978093b3). USDD's hand-labelled sourced note is an explicit display exception, not a selection or valuation override. The full sealed-input audit recovers **every prior rank, slug, value and value range**, every comparison factor, and all 416 reference objects. The only prior row with a content change is USDD (two disclosed checklist strings and a new separately labelled context field). See `docs/rebuild-verification.json`.

`vendor/makefun-board.ts` is the exact prescribed helper from the public kit: SHA-256 `9ca51b6e5cd84fe46cb0efa61e2ea99365a1fb0e21f2b75e6007f977f0dc326e`. The kit requires it at this path. The dashboard may have up to 400 files / 4 MiB; the board 100–4,000 rows; each farm plan 3–12 steps of 20–600 characters. Three to four real PNG/JPEG views (≤512 KiB apiece; short side ≥800 px, long side ≤1440 px) accompany the final submission. The final dossier is capped at 1.5 MiB.

**The vendor’s 65,536-byte limit is on the entire dossier text, not on an individual source file.** Its source excerpt uses sorted paths, falls back to complete lines and reports omitted content. On the checked-in visual frontend the core HTML, CSS and app fit in full, before `zz-data`. All data remain available locally even when most records fall outside the excerpt. This backend does not produce, invent or certify screenshot provenance, rankings, submission acceptance or rewards.

