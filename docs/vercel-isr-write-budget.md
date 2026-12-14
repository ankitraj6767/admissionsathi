# Vercel ISR write budget

The Vercel **Writes** metric is durable ISR output, not MongoDB write count,
request count, or a count of ISR runs. Vercel meters it in 8 KB units and does
not charge ISR write units for revalidation when the rendered content is
unchanged. A 30-day **All Projects** chart cannot identify this project or
attribute writes to individual routes.

## Current policy: no durable page ISR

- The app layout uses `revalidate = 0` so HTML and RSC are rendered at request
  time. Explicitly cached public data reads are a separate layer and remain
  enabled with their existing TTLs, per-request deduplication, and invalidation.
  Do not switch the root to `force-dynamic` just to disable route output caching.
- Catalog, exam and content URLs no longer generate static parameters or schedule
  route regeneration. Existing slugs, SEO metadata, not-found behavior and
  editorial invalidation remain in place. No blanket shared cache is applied
  to pages, logged-in state, API responses or personalized requests.
- The sitemap index remains immutable build output. Its data-backed XML shards
  render on demand with a 12-hour shared HTTP cache lifetime.
  They no longer write durable ISR entries.
- The production build runs `scripts/verify-no-isr.mjs`. It rejects expiring
  or partial page output and any dynamic prerender fallback. Immutable build
  output, such as the sitemap index and robots.txt, is still allowed.
- Shared public navigation links do not speculatively fetch destinations on
  viewport entry, hover, focus, or touch; activation still uses ordinary Next.js
  navigation. Other links retain their own prefetch settings. Monitor Function invocations, active CPU and MongoDB latency after
  switching from ISR to request-time rendering.

Vercel's already-metered usage cannot be reset by a code deployment. To verify
new writes, select **AdmissionSathi** in Vercel Usage and use an interval
entirely after the verified production cutover. Earlier deployment traffic
or other projects are outside this build's control.

## Public CDN caching and CPU

The allowlist in `next.config.ts` gives Vercel a separate HTML lifetime from
15 minutes for news to 12 hours for catalog details. It leaves the browser
policy unchanged. Session requests, Server Actions, RSC, searches, pagination,
custom sorting and named counsellor availability are excluded from the rules.
Public filters use distinct URLs. Each cold URL or region can still invoke a
function. A cache lifetime cannot enforce a daily CPU ceiling.

Publication actions expire the affected data and request eviction of related
`as-public-*` CDN tags after the response. Direct database edits bypass those
actions. On a failed purge, check `cdn.public_refresh_failed` in the logs.
An old page or a temporary fallback delivered as successful HTML can persist
until eviction or expiry. Check a repeat GET in the same region after more
than two minutes for `x-vercel-cache: HIT` and an increasing `age`. Compare
the project's production Active CPU and cache hits over full days after deployment.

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
