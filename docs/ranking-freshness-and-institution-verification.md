# Official edition freshness and institution verification

## NIRF 2026 edition check (25 December 2026 UTC / 26 December IST)

The issuer's live website at `https://www.nirfindia.org/Home/Index` was opened and its Ranking menu expanded. It listed 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017 and 2016 only. The proposed archive `https://www.nirfindia.org/Rankings/2026/Ranking.html` returned a 404 page. The official login page `https://login.nirfindia.org/` contained 2026 institution data-submission notices, not published ranking results. No authoritative 2026 category ranking tables were verified in that check. The most recent published edition actually observed is `https://www.nirfindia.org/Rankings/2025/Ranking.html`.

Do not fabricate 2026 ranks, rename 2025 rows, overwrite historic ranks or infer a new category rank. The observed result is time-stamped, not an assertion that the 2026 edition cannot be released later. Recheck the issuer before any refresh; a future release should add source-linked edition/category records at the exact reviewed identities.

## New public directory

Route: `/institution-verification`. New config, pure helper, responsive interactive component, route and tests only; no schema, database, existing directory, admin navigation or sitemap changes. Root can optionally integrate the new route into CMS-aware student navigation, sitemap, student dashboard and institution-source cards.

The guide links eleven authorities:
- UGC university category directory, adverse notices, and current public verification notice
- UGC Distance Education Bureau year/session recognition and official FAQs
- AICTE approval dashboard (applicability depends on institution/qualification)
- NMC medical college/course search
- PCI separate degree, diploma, Pharm.D, M.Pharm lists
- Council of Architecture institution lists by year and level
- National Dental Commission college search at legacy dciindia.gov.in domain
- Indian Nursing Council institution lists and notices
- Bar Council of India legal education notices (not a confirmed positive approval database)
- NBA programme-level accreditation search including period
- NAAC institution-level accreditation authority information at UGC. The NAAC public site did not load in browser/web access; the directory explicitly marks this link as information-only, not a live accreditation result lookup.

No individual institution is marked verified, recognised, approved, accredited or safe merely because of these links. Links are public official source destinations, not embedded copied institutional records. Recognition, statutory approval, accreditation and historical NIRF rating/ranking are separate concepts; current validity, campus, exact award, academic session, study mode and affiliation must be checked.

## UX & validation

- Native select controls filter relevant authority guidance by programme area and campus/distance mode; this is guidance, not automated legal applicability.
- Require separate UGC DEB mode/session verification when exploring distance/online. Keep regulator information relevant to chosen field.
- Six-step local checklist. Progress is explicitly not independent verification. No sign-in, data collection, storage or network calls.
- Accessible responsive cards, keyboard-visible focus, clear labelled links opening official sites in a new tab, honest information-only status and caveats.

Tests:
`vitest run tests/unit/lib/institution-verification.test.ts tests/unit/components/institution-verification-directory.test.tsx`

No production data changes, external contact or push.
