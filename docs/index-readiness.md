# Additive database index readiness

**Status:** reviewed against current repository query shapes; no live database inventory, production profiling, or index creation. The first wave adds nine ordinary, explicitly named, non-unique B-tree indexes. A second wave proposes three more for measured admin list query shapes. Existing indexes, including unique and TTL indexes, remain untouched.

## Why these keys?

| Model / proposal | Query path and expected benefit |
| --- | --- |
| College / directory_relevance_v1 | Published default listing sorts by featured, NIRF rank, then rating. Existing featured/rank index misses the final sort field. |
| College / directory_rank_v1 | Published ranking listing and ranked related links sort by NIRF rank without an equality on featured. Existing featured/rank index cannot provide the global rank order. |
| CollegeCourse / college_programmes_active_v1 | College profile programmes filter by college + active status and sort by level and name; the existing unique college/course/specialization constraint cannot provide that order. Also gives the active programme count an appropriate prefix. |
| Course / directory_default_v1 | Published default list orders by displayOrder, then featured and college count. Existing featured-first order cannot satisfy this sort. |
| ExamDate / upcoming_exam_dates_v1 | Active future calendar items use a startDate range and ascending order. Existing exam/year/date index cannot serve a global time range; existing startDate index alone does not restrict status. |
| Lead / recent_phone_duplicate_v1 | Duplicate detection filters normalized phone across *all* sources and a recent creation window, newest first. Existing phone/source/date index has an unconstrained middle key. |
| Lead / crm_recent_stable_v1 | CRM recent list, export, board and trends use createdAt, with _id tie-break for export. Existing status/createdAt and source/createdAt indexes cannot supply unrestricted chronological order. |
| CounsellingBooking / counsellor_reservation_window_v1 | Booking reservation filters counsellor, reserving status and scheduledAt range; daily capacity uses the same equality/range structure. Existing counsellor/schedule index is still useful for all-status schedules. |
| CounsellingBooking / student_booking_history_v1 | Student booking list and private export filter by verified account user and sort by scheduledAt; existing user index does not provide date order. |

| Model / admin default-order proposal | Query path |
| --- | --- |
| College / admin_college_default_order_v1 | Admin list uses `{ updatedAt: -1, _id: 1 }` across visible statuses. |
| Course / admin_course_default_order_v1 | Admin list uses `{ displayOrder: 1, _id: 1 }` across visible statuses. |
| Exam / admin_exam_default_order_v1 | Admin list uses `{ displayOrder: 1, _id: 1 }` across visible statuses. |

**Synthetic admin list query benchmark:** disposable MongoDB 7.0.14, 3,200 documents per collection, exact existing model index declarations, 20-row projected results, mixed soft-deleted and legacy missing flags. Each proposed default-order index removed a blocking SORT. Seven warmed query timings (median, before → after):

| Query | Documents examined | Find latency |
| --- | ---: | ---: |
| College default | 2,976 → 22 | 15.5 → 1.7 ms |
| Course default | 2,976 → 21 | 26.1 → 3.8 ms |
| Exam default | 2,976 → 21 | 14.5 → 3.7 ms |

Exact ordered result IDs were identical before and after for all 12 scenarios: default, status filter, page 10 and a representative escaped substring filter across the three collections. The status filter and generic regex may still require residual FETCH and can scan many keys; arbitrary sorts, rare/no matches and deep offsets have separate costs. This isolates the find query only, not exact count, auth, networking, rendering, or production page latency. No production query or write was performed.

These are candidates for narrower scans, fewer blocking sorts and shorter reservations, not a performance guarantee. Additional predicates (soft-delete, demo exclusions, residual expressions, optional filters) can require FETCH and change plans. The booking overlap expression and very long legacy durations can still scan more keys. An index does not enforce non-overlap; the transaction fence remains responsible for that.

### Deliberately not indexed

- College, course, exam and CRM substring searches currently use escaped, case-insensitive regex or ranking across aliases; conventional B-tree or existing text indexes cannot magically accelerate unanchored regex. Do not change search semantics or claim text index coverage. Search architecture warrants separate benchmark work.
- Exam default sort already has most of its key order covered; avoid a new largely redundant index for the short-name tie-break without measurement.
- Beyond the three measured default-order proposals, generic admin table arbitrary sort columns, free-text filters, and broad count/analytics aggregations are not a reason to index everything. Lead board aggregation still groups all matching records before slicing. A result cap does not cap internal aggregation memory.
- The exact count and deep offset for paginated reads can be expensive even when supporting indexes exist. Do not promise constant-time pagination.
- Prefix-redundant single-field or older compound indexes may be useful for other queries, constraints, collation, or workloads. No drops or syncIndexes.

## Safe rollout

1. Generate a **local-only schema preview** (no environment variables or database connection required): `node --import tsx --conditions=react-server scripts/preview-readiness-indexes.ts`. This prints the real collection names, declared key order and review rationale, not the cluster's actual index list. No customer data is included.
2. With separately approved read-only access, inventory each relevant staging/production collection using `listIndexes`; compare keys, names and options. A same-key differently named index, collation difference, or name conflict is not automatically safe to recreate. Do not drop or rename existing indexes to reconcile differences.
3. Obtain baseline representative query plans in a non-production copy or approved low-traffic production profiling window. Use exact query predicates (including model middleware), sort, limit, and representative filter combinations, with bounded maxTimeMS. Inspect winning plan, totalKeysExamined, totalDocsExamined, sort/spill indicators and returned rows; compare latency under a repeatable workload. Never include real student search terms or records in reports.
4. Build only reviewed missing candidates, one at a time, in staging first, via an authorized operator with `createIndex(key, {name})` after comparing live inventory. Check index-build load/free disk and deployment topology. Verify plans, result semantics/order, and write latency; pause if cluster resources or response times degrade.
5. Schedule the confirmed beneficial subset for an approved production maintenance window. Keep `MONGOOSE_AUTO_INDEX` unset/false. App requests and builds should never auto-create production indexes. Existing `npm run db:indexes` is an explicit broader migration of all declared models, **not** a preview or a targeted rollout; use it only if the full migration has been reviewed. No `syncIndexes`, automatic drops or destructive cleanup.
6. Capture post-rollout listIndexes and measured plan/latency evidence, with no sensitive records. Additional indexes use disk and increase insert/update cost. If a candidate underperforms, leave it for separately reviewed rollback instead of dropping indexes automatically.

No production action is performed by this package.


### Evidence-request aggregate index (R38)

The private evidence-request feature declares a separate **partial, nonunique** index on the SavedItem collection: { entityType: 1, entityId: 1 }, named saved_evidence_request_scope_v1, with partialFilterExpression { 'evidenceRequests.entries.0': { $exists: true } }. It is not one of the ordinary wave-one B-tree proposals. The admin aggregate requires this exact named index; until present, the queue reports unavailable rather than scanning all saved items or reporting a false zero. Owner submission/removal and export remain bounded and owner-only.

Use the actual model-resolved collection name, compare live metadata/options, and only after separate reviewed operator authorization create this one index with SavedItem.collection.createIndex({ entityType: 1, entityId: 1 }, { name: 'saved_evidence_request_scope_v1', partialFilterExpression: { 'evidenceRequests.entries.0': { $exists: true } } }). Verify the readiness inventory and bounded aggregate on a disposable or approved staging copy before any production maintenance window. Do not enable autoIndex, drop existing indexes, expose saved-item IDs or infer a request count from a missing index. No index was created on the live database by this code release.
