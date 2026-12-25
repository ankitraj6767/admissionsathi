# Privileged account access operations

User management and role management are different controls. Administrative status transitions, deletion and actual archive restoration can revoke or re-enable privileges just like editing the roles themselves. A changed login mailbox or phone on a staff account can also redirect account access. Those real changes require both existing `users.manage` and `roles.manage`. Unchanged full-form fields and ordinary student lifecycle operations remain permitted by the original user-management permission.

Delegated role managers may change access only within their own effective permission scope: both the previous and resulting effective grants must be covered. This matches the role-matrix previous/next scope policy and includes downgrade, status and identity changes, not just newly added grants. Super Admin rules, explicit-denial grant checks, self-access protections, and transactional retained-owner safeguards remain in place.

The existing mutation compare-and-set uses the same prior roles, grants/denials, mailbox, status, deletion and closure fields used in authorization. Bulk status preflight checks every target; normal non-privileged edits and student restoration remain available. No role migrations, new permissions or data changes are introduced.
