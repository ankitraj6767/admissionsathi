# Source manifest compile-time boundaries, cohort 2
Requires already shipped `allowArbitraryExtensions: true` — no config changes. 8 CCMT chunk exact declarations, JEMScN 2026 and Kerala AYUSH/allied 2026 raw source declarations. Existing CCMT production loader takes `readonly unknown[]` and pins/validates every record and chunk/order/canonical digest; all unchanged. Narrow test fixture now starts from the validated typed first chunk, explicitly proves deep equality with raw first chunk before changing exactly one minGateScore, preserving original tamper-guard intent. No casts or bypass. Source bytes untouched.
- ccmt-2026-r1-01-gate-scores.json
- ccmt-2026-r1-02-gate-scores.json
- ccmt-2026-r1-03-gate-scores.json
- ccmt-2026-r1-04-gate-scores.json
- ccmt-2026-r1-05-gate-scores.json
- ccmt-2026-r2-01-gate-scores.json
- ccmt-2026-r2-02-gate-scores.json
- ccmt-2026-r2-03-gate-scores.json
- jemscn-2026-orcr.json
- kerala-2026-ayush-allied-second-phase-last-ranks.json

Focused actual 3 strict validators + unchanged existing tests apart from the single validated CCMT fixture change (407 compiler files), before vs after: JSON lines 9,812 → 67; types 33,282 → 16,769; instantiations 13,602 → 13,263; compiler memory 291,971K → 210,153K (28% reduction); total compiler time 5.23s → 3.45s (34% reduction). Both focused compiler exit 0. All 13 actual source integrity tests in 3 files passed, including CCMT all 6,648 exact rows, 5,373 supplemental rows, chunk order/digest/tamper checks, JEMScN 446 and AYUSH/allied 361. Original source hashes unchanged and independently compared byte-for-byte:
- `data/verified/ccmt-2026-r1-01-gate-scores.json` SHA256 `8b010894191fb47e10fc8ec0d94e219c9113b74c709f150708844ab06b43e412`
- `data/verified/ccmt-2026-r1-02-gate-scores.json` SHA256 `eb35d856d5896a92ea64fd179821b0d4b0990ee125be447323dafba19e710ecc`
- `data/verified/ccmt-2026-r1-03-gate-scores.json` SHA256 `13b4b9ca32d3af1cf37077d1a67e40a99292b890e37fa48be18f9d3d118b2d30`
- `data/verified/ccmt-2026-r1-04-gate-scores.json` SHA256 `f40dec14bcfcd38a3e699b2aceb2accfbf2b7196ded5eb765320d8e0038d7d86`
- `data/verified/ccmt-2026-r1-05-gate-scores.json` SHA256 `11e0b1e5f17e448bce1d892cd2ce9457797e5e40605669484c94856b2ff75b16`
- `data/verified/ccmt-2026-r2-01-gate-scores.json` SHA256 `2def2466e5cf38547486f16a5ca4d3097adfc877cfa9aba6dacfca7e13ad1333`
- `data/verified/ccmt-2026-r2-02-gate-scores.json` SHA256 `58bbdfbf8c7e48c0c31bffda0dcf0de98a1ce51a3bc46307e4be80a429f10194`
- `data/verified/ccmt-2026-r2-03-gate-scores.json` SHA256 `f09dc84d54473fb128b289e64fccc66e5b4888929cf9fc7cf7466e68b0627470`
- `data/verified/jemscn-2026-orcr.json` SHA256 `eb8c1787da40acba9d540f6257ba92aaa3d00e8a98ebb49a1203825cc57ebb49`
- `data/verified/kerala-2026-ayush-allied-second-phase-last-ranks.json` SHA256 `e42f04144e0a72fbeadbb3d53b256e2341424b345edff9b7799122233a705d3c`
