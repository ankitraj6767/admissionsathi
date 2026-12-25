# Read-only media reference inventory

Review references from a media library card. The selected asset's identifier and eligible stored URLs are matched by exact equality against a fixed set of public-capable CMS fields.

## Checked fields and scope

- College logo, banner, gallery IDs/URLs/thumbnail/embed, brochure/video URLs and SEO image.
- Course hero media and SEO image.
- Article feature media and SEO image; news link and SEO image; resource thumbnail, file/external/video link and SEO image.
- Header/footer/legal navigation (public, guest and authenticated items, excluding staff-only items).
- Known homepage configuration and draft image/CTA/link/source URL paths.
- Standalone page SEO image; explicit public non-secret logo/favicon/QR media settings.
- Only non-deleted CMS content is checked; current drafts, archived records and disabled homepage sections can still have stored references. These are matching CMS records, not a claim that a page is publicly rendered now.

An asset ID is checked in BSON ObjectId/string form. URL aliases are restricted to eligible stored public library URLs, normalized safe versions and the configured canonical site origin for local /uploads paths. No origin guessing, network probing, alternate CDN transforms, substring matches or raw file reads. Unsafe or unknown legacy URLs remain ID-only; URL-only families are not checked in that case.

Each family requires its current CMS read/manage permission in addition to staff media.read. The report does not return raw CMS contents/URLs, user/account data, secret settings, private uploads, asset uploader IDs or stored usage pointer details. It uses exact lookup predicates, bounded 51-row sentinel queries (up to 50 displayed matches), explicit projected boolean field matches, no disk use, a 2.5-second query time limit per authorized family, and sequential inspection to protect database load. No full collection count scan or arbitrary regex.

A complete result means complete only **for the explicitly checked fields and known aliases**. Excess matching rows, inconsistent projections, timeout, unavailable DB, missing safe URL or inaccessible families are separately labelled truncated/partial/unavailable/not checked/restricted. A record may match multiple fields; the count is matched CMS records, not link occurrences. Stored library usage metadata is a separate potentially stale count and may refer to other scopes.

Rich-text HTML/links, article revision history, other public models, generated pages, provider aliases/transformations and external website references are not inspected. Direct editor links are offered where known; specialized builders list the matching section/menu/setting and fields. No count, including zero, establishes an asset is unused or can be safely deleted.

This is read-only evidence review. Existing asset archiving remains library-only, retains the public file, and still respects its recorded usage guard. No reference, file, asset, provider or DB record is mutated by this inventory.

Focused mock tests and an actual disposable Mongo integration fixture cover exact ID/URL matches, nested draft homepage and scope permissions. No live profiling or DB execution was performed during development.
