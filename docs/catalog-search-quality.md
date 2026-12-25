# Catalogue search quality
## Student experience
- Indian institution abbreviations and common city variants: IIT Delhi, IIT Mumbai, IIM Bengaluru, NLSIU, AIIMS, SPA, NIPER, etc.
- Degree synonyms and punctuation variants: B.Tech, BTech, B.Pharm, M.Pharm, B.Arch, BSc, LLB, BA LLB, CSE/ECE. A branch is not treated as equivalent to another branch.
- Query concepts may occur in different fields on the same document. The result is drawn from the existing published catalogue, not an invented institution or programme. College publication/demo guards remain intact.
- Primary exact names before prefix and alias matches, then other concept matches; deterministic tie-breaking within a bounded candidate set. No unsupported review star in autocomplete.
- Admin search synonym alternatives now actually execute, with stable identity deduplication and entity scope respected. Directories use the same built-in catalogue matcher, but do not consult administrative synonym records.
- Explicit unavailable status prevents false zero-match messages, analytics, and outage cache fills. Empty-state examples are suggestions, not assertions of available records.
## Performance and limits
Maximum 80 input characters, five alternatives, ten concepts per variant, one Mongo read per college/course autocomplete with bounded candidate set (40–120 records); other entities use at most three alternatives, short-circuit after filling the group. Existing rate-limit, timeout and public suggestion cache remain. No fuzzy edit-distance, full catalog semantic search or cross-collection programme+college join claimed. Exact rank is limited to the candidate set; if the catalog grows substantially, next step is indexed normalized aliases/synonyms or Atlas Search, with relevance benchmarks and query latency measurements. No schema migration or DB writes required.
## Acceptance
- Exact abbreviated/punctuated degree and city-name variants retrieve matching published profiles.
- No unrelated degree branch, wrong city, draft college or exact legacy demo college is presented.
- An active admin synonym with no direct literal match retrieves actual existing records; inactive synonym ignored.
- Keyword input cannot inject wildcard regex instructions; blank/punctuation-only input yields no matches.
- Failed DB reads are marked unavailable, not zero; their responses are not cached or logged as zero.
- Preserve keyboard selection, accessible result summary, existing directory browse and scope.
