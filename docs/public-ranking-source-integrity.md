# Public college ranking provenance

College overview previously requested no source URL even though its ranking table tried to render one. It displayed every active ranking row separately, so duplicates/contradictory values could appear as separate claims.

The new one-institution indexed aggregate groups exact publisher/year/category scope (case/outer whitespace normalization only) before the existing 20-scope limit. More than one active nondeleted row is ambiguous even if the rank appears identical: no arbitrary rank or source is shown; staff can reconcile via the existing rankings editor or catalogue review. Demo-labelled rows are excluded as before. Separate publishers, editions and categories remain independent; no rows are changed. Single valid ranks remain explicitly recorded catalogue values.

Only safe HTTPS evidence URLs without credentials/signed query parameters are eligible. For NIRF the exact official edition/category table and matching recorded institution name are required; other valid links are labelled recorded sources, not independently verified. Actual recorded checked date is shown if valid and nonfuture. Legacy unlinked rows retain their recorded rank without source claim; internal source notes do not cross the projection. A versioned cached overview refresh avoids stale pre-fix rows; deployed immutable HTML updates through the normal fresh build.
