# Public catalogue relationships

Direct references from a published course or institution to exams, and from an exam to courses, only resolve currently published, nondeleted target records. Category references require active, nondeleted targets. Filter at the relationship read, before any limit, rather than leaking names and slugs from unpublished records. Existing relationship order is retained. Independent issuer-sourced programme or resource records are unaffected.

Public detail cache keys which contain linked records have been versioned to avoid reading prior cached results with stale targets. Existing exam/course invalidation tags remain in effect. The deployed static HTML remains immutable under the existing Vercel write-budget policy; editorial changes need a fresh deployment to update that HTML. No live data changes or cache configuration changes are required.

Tests assert query predicates and order and stage an isolated synthetic MongoDB fixture.
