# Vercel ISR write budget

The Vercel **Writes** metric is durable ISR output, not MongoDB write count,
request count, or a count of ISR runs. Vercel meters it in 8 KB units and does
not charge ISR write units for revalidation when the rendered content is
unchanged. A 30-day **All Projects** chart cannot identify this project or
attribute writes to individual routes.

## Current policy: no durable page ISR

The production build reads MongoDB and emits immutable HTML and RSC files for
the homepage, default directories, published college and course profiles and tabs,
exam sections, articles, resource details and public information pages. It also
builds the manifest and sitemap shards. Dynamic parameters use a fixed allowlist
and no on-demand fallback. Timed data caching is bypassed inside build workers.
A failed database read or missing core catalog blocks a production release.

**Rebuild after publication, removal or correction.** A saved edit, including an
unpublish, does not replace a deployed static file. Deploy a fresh build against
the updated database. Do not promote an old preview built against a different
database. Local offline builds without a database cannot enumerate catalog
slugs. Use `npm run test:recovery` for a build with an isolated database.

The build creates up to 600 directory views from published names, tags, facets
and common combinations used in public links. The generated routing table is
local to the build. Use `npm run build` so the table and HTML are built together.
Unknown searches, additional filters, overflow and named counsellors use live
routes. The build also includes standalone pages, loan providers, predictor
forms, scholarship details, course levels, exam categories and resource indexes.
Redeploy when those change, including after changing predictor dropdown options.
Predictor calculations, review moderation and booking availability stay live.
When adding filters, update the rewrite keys and the routing tests together.
The generic booking form reads referral fields in the browser and computes
its seven-day timetable in India time. Named appointments, accounts, admin,
search, moderation, news, analytics and submissions still use server functions.
Their total CPU varies with traffic. No daily CPU limit is enforced.

The production build runs `scripts/verify-no-isr.mjs`. It rejects expiring
or partial output and on-demand prerender fallbacks. Review the immutable route
count in deployment logs. Compare production Function invocations and Active CPU
over a full day after the cutover. Historical usage remains in the billing window.

## Earlier mitigations

- The sitemap index supplied the current time as every child sitemap's
  modification date. Static URLs and records without a trusted timestamp also
  received the generation time. This made regenerated XML change without a
  content edit. The index is now static and both index and shards omit
  unknown dates. Actual recorded content dates are still emitted.
- Public analytics counters updated Mongoose's `updatedAt` on every
  college, course, exam and article view. The sitemap and its recently updated
  ordering read those timestamps. View increments now leave timestamps alone;
  actual document edits still advance them. This does not rewrite stored
  dates or disable analytics.
- College, course and exam detail pages have multiple independently rendered
  URLs per entity, with prebuilt cohorts of up to 120, 200 and 200 entities
  respectively. This multiplied potential cache entries; the build now warms at most 12
  entities per family. Other valid slugs remain available on demand. The
  startup write impact depends on deployment and traffic; runtime writes
  still depend on requests and changing content. College/course detail revalidation is now
  30 minutes, and exam detail is 15 minutes. Both page and underlying detail
  data policies were adjusted so shorter detail TTLs do not undercut them.
  Route TTLs can still be reduced by other dependencies. Newly published slugs,
  existing editorial invalidation tags, and news freshness are unchanged.
  College and exam tabs also avoid speculative viewport prefetch.
- Arbitrary search filters, custom sorts and deep pages previously generated
  durable **Next.js Data Cache** keys. College, course, exam, article and news
  lists now persist only one canonical first-page query each. Other requests
  still query the same repository; this shifts cache misses for repeated
  filtered searches toward MongoDB, so monitor those routes separately. Do not
  interpret this separate cache improvement as measured ISR billing savings.

The daily notification job is an authenticated no-store endpoint and was not
changed. No production data or Vercel plan/settings were changed by this patch.

## How to verify the savings

1. In Vercel Usage → ISR → Writes, filter to the **AdmissionSathi** project
   and record the production deployment SHA and baseline daily write units.
   If route breakdown is available, check sitemap shards first, then college
   and exam detail routes. Do not compare against the all-project total.
2. Compare matching traffic windows after the updated production deployment
   stabilizes. Exclude the deployment's first cache warm-up window. Use daily
   write units and, if available, write units per 1,000 requests. Keep Function
   invocations, MongoDB reads and representative filtered-page latency on the
   comparison as guardrails.
3. Confirm unchanged sitemaps do not get new artificial dates; verify new
   content edits still change the correct live URL/metadata. Avoid broad cache
   purges as a measuring tool: they can recreate the work being measured.

Reference: [Vercel ISR usage and pricing](https://vercel.com/docs/incremental-static-regeneration/limits-and-pricing).
