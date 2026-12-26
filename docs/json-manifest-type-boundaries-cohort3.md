# Source manifest compile-time boundaries, cohort 3
Requires already shipped allowArbitraryExtensions: true. Ten additional JSON manifests imported exclusively through existing strict source validators; no raw JSON property consumers in src or tests, no test changes, no code or JSON source changes. Preserve the exact bytes and runtime static imports. These declarations affect compile-time module shape only.
Focused actual 10 source loaders and their unchanged unit tests: before → after JSON lines 27,672 → 0; symbols 191,249 → 143,657; types 27,220 → 22,356; instantiations 26,814 unchanged; memory 253,381K → 238,193K; total compiler time 4.87s → 3.46s, both exit 0. 34/34 tests in 10 files passed.
Exact SHA256 of unchanged source manifests:
- data/verified/himachal-hpcet-2026-round2-cutoffs.json: 2c88f71c900e744e672f55d52e365e0bc96c4c6195ab7479881dfe49464bc6c7
- data/verified/josaa-2026-round5-nit-cse.json: 1a8d1f0c6785ee1910c2b8ba8a73389b1af4b7503be8902b4e88492c4a7c701b
- data/verified/keam-2026-engineering-phase2-last-ranks.json: c138899333ad9240fe235d135f3f1bd90c8724476ea7539ad0f50c0be616f0dc
- data/verified/kerala-2026-architecture-phase1-phase2-last-ranks.json: 7b1a6ae355c7cb2d50d83e5942234171cd717532f1d0e9f6bff030ac27a55db4
- data/verified/kerala-2026-medical-second-phase-last-ranks.json: caeb819cbf28ad3a730cc407217be45bc71b34ce88133f36928a2945bde6fc41
- data/verified/maharashtra-2025-26-health-admitted-cutoffs.json: d07a9e9269344e2f4e839f10e841ec9b74597a73e03bf678ae95fb17f04f427f
- data/verified/nift-pg-2026-orcr.json: 594a003397852c7876695fcd0af4b96d47a7ad119e5d0cc9c20c68c3371e31df
- data/verified/nift-ug-2026-round3-orcr.json: aba451cd2baad9a01d3fc3d66ee69b764d8edb66f15066f3627e57c4fbc37c7e
- data/verified/punjab-ptu-2025-round1-max-ranks.json: d991e1e09b8c23b3a14d12928544285f0e6ee2a31c0b2f591e0eaa2223f13e88
- data/verified/uceed-bdes-2026-orcr.json: c9ed8cb8506e0231ab1a5603f08db15cb0d542d6f50535f714c9108aefd774e3
Exact combined original source size: 726,718 bytes.
