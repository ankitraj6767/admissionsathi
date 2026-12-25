# Source freshness review

Catalogue Quality → Source freshness review complements the existing quality, evidence inventory and import-reconciliation workspaces. It is read-only, permission scoped, and never fetches outside sources or updates a review date.

## Editorial priorities, not official deadlines

| Family | Suggested recheck interval | Scope |
| --- | --- | --- |
| Programme and admission links | 90 days | Active programme rows; unknown admission state stays unknown. |
| Fee-schedule references | 180 days | Active programme rows, only bounded schedule metadata; historical schedules are identified explicitly, no rate/fee amount read. |
| Ranking references | 365 days | Active historical ranking rows; link/evidence review does not invalidate a historical category rank or imply a newer edition. |
| Exam calendar | 30 days | Active upcoming/ongoing/non-dated rows; past dated events excluded from this operational queue. |
| Scholarships | 30 days | Published schemes with non-expired or undated application deadlines; no inference that a future deadline means applications are open. |
| Lender identity | 180 days | Published provider identity information only, no review or display of commercial terms. |

Intervals are internal review priorities and do not establish legal, academic or current application validity. Source retrieval day is the recorded date, never a document's last edit date. Invalid, missing and future-dated review dates are distinct; ages and scope use India calendar days. Historical fees are not current fee estimates. No gap does not imply source accuracy.

## Bounded evidence and access

The selected family must be within the current staff member's existing CMS permissions, beyond college.read access to the workspace. One bounded metadata-only aggregate per selected family, oldest recorded review date first, with 600 + 1 sentinel rows and 4-second maxTimeMS; no global count claims. A narrow escaped name search can reduce the sample. Queue counts describe inspected records; overlapping indicators are labelled and displayed in 20-record pages. A truncated sample, unavailable query and empty successful read remain distinct.

Each item links to an existing review/editor route and validated public HTTPS source URLs. Unsafe/credential-bearing/private identifier query links are not rendered; raw notes, private records, fee amounts and lender commercial terms are not returned. Source-note presence and fee-fact structure are basic recorded metadata indicators only. Fee schedule metadata is capped at 20 rows per programme and truncation is flagged; changes must use reviewed source manifest/import process rather than ad hoc fee edits.

College identity/source-note review stays in the existing quality workspace. There is no dedicated identity retrieval date on those college records, so the queue does not manufacture one from last-modified time. No write, publication, import or automated verification is performed.

Mock regressions and an actual disposable Mongo integration fixture are included; no live DB/network access was used in development.
