# Self-service account closure versus administrative archive

An ordinary administrative archive/suspension retains an account for its authorized reactivation. Self-service closure is different: anonymisation removes login credentials and identity while retaining the historical owner ID so dependent data does not become an orphan. That ID must not be reassigned to another mailbox or login.

Future self-service closures atomically record `selfClosedAt` alongside the existing anonymisation update. No data migration or index is required. Existing legacy closure rows are recognized using the exact deterministic synthetic email emitted by prior code: `deleted-<that row's ObjectId>@deleted.invalid`. A generic name or unrelated invalid-domain email does not imply closure. The exact fingerprint remains enough even if an old administrative restore already cleared deletion flags but did not replace the alias.

Generic account restore, update, deletion and bulk status operations reject recognized self-closed records even for the highest administrative role. Allowed ordinary account operations continue to compare against the original status, roles, mailbox, deletion state, credential version and closure marker. Closed records are not recoverable by these operations. In any visible legacy incorrectly restored rows, the read-only admin view uses a derived closure flag rather than disclosing internal marker data.

Limitation: an old accidentally restored tombstone whose deterministic alias was already replaced, and which predates the marker, cannot be identified with certainty from the current row. This change does not guess which account might have been closed, perform retrospective writes, or delete retained historical records.
