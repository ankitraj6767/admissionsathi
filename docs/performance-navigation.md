# Admission Sathi navigation performance

## Baseline (production, December 27, 2026 IST)

A synthetic Chromium visitor on the public deployment measured click-to-visible destination headings. The current deployment returned a prerendered RSC response on each navigation (because speculative prefetch was disabled).

| Route | Baseline click to destination heading |
| --- | ---: |
| Colleges | 2,482 ms |
| Courses | 1,758 ms |
| Exams | 2,231 ms |
| Admission planner | 1,699 ms |

The RSC response time was 508–842 ms. A separate single-request HTTP trace to the dynamic college matcher returned 1,903 ms to first byte and 3,732 ms to complete the response. These are synthetic observations, not a statistically representative production percentile.

The production function configuration was `iad1` (Washington, DC), while a read-only database topology check identified the Atlas primary in AWS `ap-south-1` (Mumbai). A warm indexed listing sample returned 20 colleges/courses and 15 exams in 65–74 ms end-to-end, with MongoDB execution time of 0–1 ms and no collection scan. That supports investigating network latency, not adding redundant indexes. The release pins Vercel functions to `bom1` (Mumbai), which Vercel documents as the same AWS reference region. Confirm the effective deployed region and connectivity after deployment.

Sources: [Vercel function regions](https://vercel.com/docs/functions/configuring-functions/region) and [region identifiers](https://vercel.com/docs/regions).

## Navigation budget and guardrails

- Goal: warm, prefetched desktop navigation within 100 ms where the router can serve the destination from its local cache. Do not promise that an uncached route, database query, authentication or image download completes within 100 ms.
- Measure time from deliberate activation to the actual destination heading and separately to usable content. Loading skeletons are not complete pages. Report cold and warm results independently, across desktop/mobile and realistic networks.
- Keep automatic prefetch limited to a small, reviewed list of canonical public index pages. Other public catalogue links use delayed intent-based AUTO prefetch. Never prefetch capability URLs, arbitrary search queries, personalized dashboards, or full dynamic admin records.
- Admin navigation is permission-scoped and may warm only the loading shell on intent. All authorization stays live on the server; neither user nor permission data is shared across requests. Generic resource lists stream their heading and data separately. The dashboard renders independent authorized panels.
- The college matcher streams its real page heading and next actions before catalogue reads. Cache only bounded, public reference options under existing catalogue/geo/category invalidation tags; personalized query results remain live. An unavailable read is not an empty catalogue.
- Do not add unbounded image downloads, large client-side catalogue payloads or speculative requests as the verified catalogue grows. Keep pagination server-side, use appropriately sized images and source-only assets.

## Verification

Run `node scripts/verify-release.mjs` in an offline test environment, including focused router and streaming tests. For a deployed revision, verify its Git SHA/READY state and region, run:

```sh
node scripts/smoke-public-routes.mjs https://admissionsathi-sepia.vercel.app
```

This checks public routes and protected redirects, not the speed of a signed-in admin session. Use a separate authenticated safe test fixture for admin timing. Confirm the complete destination content and no permission or data-freshness regressions. The 100 ms goal must be measured rather than asserted.
