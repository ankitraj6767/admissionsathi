# Public geographic relationship visibility

Active city records now require an exact scalar state ID resolved to an active, nondeleted parent state before a city route, directory list, autocomplete, sitemap, static parameter or public facet can appear. The parent name and canonical slug replace stale denormalized city state labels for public geography pages. City results no longer leak archived, deleted, orphan or malformed location references or use a deleted parent to crowd out eligible cities before result limits.

The college directory and match picker use this same parent predicate. Match category/state/city targets also exclude soft-deleted records before projection. A published college itself may retain its own recorded city/state display text and historical data; this does not republish a hidden geography record or silently edit stored fields. Existing CRM owner/location reads are unchanged. The admin internal-link diagnostic uses the same strict visible city slug list, and strict build reads still surface failures instead of silently treating them as empty results. Existing cache tags and immutable deploy policy remain; cache versions invalidate prior unsafe results and a fresh deployment updates static HTML.

No production data mutation, role changes or new indexes.
