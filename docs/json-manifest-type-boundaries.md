# Source manifest compile-time boundaries
Use the `.d.json.ts` declarations plus `allowArbitraryExtensions: true`. Runtime imports retain original exact `.json` files; declarations are unknown at the compile-time boundary, and every selected actual source loader uses its existing strict validated typed return. No runtime JSON edits, no validation weakening, no test fixture adaptations needed. Files selected from R25 because source/test audit found each imported only by its validated loader (not mutated as raw fixture). The remaining CCMT chunks and directly inspected JSON fixtures are deliberately unchanged.
- ccmt-2026-round3-gate-scores.json
- ccmn-2026-jam-closing-results.json
- haryana-hstes-2025-be-btech-rank-pairs.json
- nift-ug-2026-round1-2-orcr.json
- jac-delhi-2026-round4-cutoff-ranks.json
- josaa-2026-round5-nit-other-programmes.json
- wbjee-2026-pharmacy-orcr.json
- ap-eapcet-2024-mpc-last-ranks.json
- josaa-2026-round5-iiit-gfti-cse.json
- kerala-2026-pharmacy-second-phase-last-ranks.json

## Verified compiler/runtime evidence
TypeScript 5.9.3 bundler resolution, `resolveJsonModule: true` with `allowArbitraryExtensions: true`, resolves the adjacent `.d.json.ts`. A `never` assignment probe confirms the actual type is `unknown`. Without flag TS6263; `.json.d.ts` is ignored under this resolution mode. Vitest imported the real JSON equal to disk and matching canonical SHA; esbuild bundled actual JSON (365,480 bytes).

Focused actual 10 strict validators + their exact existing tests (446 compiler files), before vs after:
- JSON lines 84,465 → 5,601
- Types 62,965 → 52,118
- Instantiations 32,515 → 32,515
- Reported compiler memory 378,605K → 298,650K (21.1% lower)
- Total compiler time 15.42s → 7.59s (50.8% lower)
- Both focused compiler runs exit 0; all 42 existing source integrity tests in 10 test files pass after declarations, including exact counts, strict pins/hash, tamper rejects and compact transport.

Original source JSON byte hashes (verified exact copy unchanged):
- `data/verified/ap-eapcet-2024-mpc-last-ranks.json` SHA256 `d46559c8bfb2febf209460ed39b0d7b6d698dbfee3ac2b85ebf71dc54e386881`
- `data/verified/ccmn-2026-jam-closing-results.json` SHA256 `95447a3a31c9529911966f4a9b248f8725949472b2655a8b490c5708407bef88`
- `data/verified/ccmt-2026-round3-gate-scores.json` SHA256 `f43e75813aa873095efad3a0338f3c640d05a490bda99be699630ee81de01f3d`
- `data/verified/haryana-hstes-2025-be-btech-rank-pairs.json` SHA256 `85acfe90e87e288001efde88f185d13bfb4728f5b066f4dfbb61cf51e1fb68a3`
- `data/verified/jac-delhi-2026-round4-cutoff-ranks.json` SHA256 `7cef04bbbfdf87041de271fafc8a8ad410fcff7e8a8af83a727ae79e07403777`
- `data/verified/josaa-2026-round5-iiit-gfti-cse.json` SHA256 `b16f31f89b26bbdfffa88a0722fed4966f88ab6032b13c3d0c387be04e1d1638`
- `data/verified/josaa-2026-round5-nit-other-programmes.json` SHA256 `983293c6e5645df4b264738483328ec809d8a2a754e5b2057aeb521a7b0d0135`
- `data/verified/kerala-2026-pharmacy-second-phase-last-ranks.json` SHA256 `69304292e1e7c60587a6b3d1faf025e523a33b0b3ee539d4644fa7a49ec7c5e6`
- `data/verified/nift-ug-2026-round1-2-orcr.json` SHA256 `6b0ebca3d7e15450948f3573716de61bbf137bde91b7c51fff27f902168ca070`
- `data/verified/wbjee-2026-pharmacy-orcr.json` SHA256 `55fa48ac3dfe7deb9fff7c04f0022f12b86811c6a75b6fc45ac80d9aa1abead5`
