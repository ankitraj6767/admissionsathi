# Integration fixture refresh

The global review queries now join reviews to published, non-deleted College identities. The old content repository fixtures fabricated several denormalised slugs but shared an unseeded college ID. The narrow content-review-fixtures.patch:
- creates a default published College per test and separate identities for the multi-college filtering, tie and limit tests;
- checks that a stale denormalised label cannot place a review under another college's canonical slug and current name;
- replaces the historical helpful-vote order assertion with a deterministic date order, asserts that votes are not exposed and that stored votes remain unchanged;
- checks the now-complete review preview ratings projection and retains the existing no-email/no-IP assertions.

The review service integration suite already covers publication visibility, valid overall ratings, moderation transitions, private identities, duplicate leases and anonymous public fields. Predictor service/action tests already cover guest proof, owner capture, replay and reservations. Counselling lifecycle and action tests already cover cancellation, pending reschedule, feedback ownership and booking replay. No additional stale assertions were identified in those files by static inspection.

The related legacy contact/queue tests were already refreshed in the separate contact-preferences-integrity package: newsletter action rejection/no CRM write, owner-scoped sent in-app read filters, atomic claim/cancelled state, and fake-provider template capture replacing console logs. Apply that package's test files as staged rather than re-copying them here.

No database tests were run in this environment. Integration fixtures are not production data.
