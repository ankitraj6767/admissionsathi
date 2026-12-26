# On-demand UGC source records

The existing 2,807-row UGC snapshot now supports a single dynamic route,
`/official-institution-catalogue/[kind]/[sourceId]`. The 1,500 college
source rows and 1,307 university source rows are distinct **source records**,
not 2,807 unique Admissionsathi college profiles. Each visible directory
card links to its exact ID. The source snapshot is read on the server,
a module-level exact-ID Map performs a single lookup, and each response
renders one row. There is no DB query, network source refresh, client registry
array, `generateStaticParams`, or static enumeration. Existing catalogue
pagination remains 24 entries. Since the source detail pages lack
independently complete institution content, robots metadata is noindex/follow.
The page does not emit an EducationalOrganization, ratings, placement,
admission or course JSON-LD assertion.

College IDs include the retrieval date because the source table position can
change in a future snapshot; university source IDs retain the issuer's
registry record ID. Wrong kind, unknown, stale, malformed and oversized IDs
fail closed to not found. The displayed name, state, address, designation,
affiliation, type and other fields retain the source listing's semantics.
Website links are displayed only when they pass the existing secure-link
validator. The UGC listing is not an independent current programme
approval or admission guarantee. The unavailable evidence disclosure names
the eight major tab areas, without manufacturing empty profile tabs or
inferring absence.

No reviewed per-record UGC→published Admissionsathi profile crosswalk is
available in this patch. Therefore the detail page includes only a generic
college directory link, not a guessed matching canonical detail URL.
Publication of the registry identity draft candidates remains a separate
reviewed migration and is not performed by opening these records.
