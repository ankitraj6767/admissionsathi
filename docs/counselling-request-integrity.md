# Counselling requests, not fabricated reservations

New public counselling submissions create a `requested` record and CRM lead.
A named accepting counsellor is a preference only. Requested times are future
preferences (IST in student-facing copy); the write does not reserve capacity.
No meeting URL is inferred from a counsellor template, no placeholder join link
is persisted, and no confirmation or appointment reminder is queued.

The CRM lead keeps its normal assignment, audit and staff notification; its
generic student acknowledgment is suppressed for this form to avoid duplicate
or ambiguous wording. The student receives only `booking.requested` email
(if provided) and WhatsApp acknowledgments. Existing editable notification
templates can target this new event; fallback text is explicit and does not
promise delivery, availability or a confirmed date.

Replays verify both original user/guest ownership and normalized phone/email.
An existing booking is returned with its actual status, and no duplicate side
effects. A duplicate Mongo key can recover a matching winning booking, not
another owner's. Stored meeting links are shown only for confirmed/rescheduled
records with an acceptable HTTPS URL (placeholder domains, credentialed URLs,
other protocols rejected). This is syntax and recorded status, not an
independent guarantee that a meeting exists.

Public rescheduling (including staff using that action) returns the booking to
requested, removes the previous meeting link, records the previous schedule,
and acknowledges the request without claiming the new date is confirmed.
Compare-and-set includes both original time and status. Queued historical
confirmation/reminder notifications with exact old booking dedupe keys are
cancelled after a successful change/cancellation. Sent history is preserved;
a notification already claimed/processing may require separate reconciliation.
Actual confirmation/reservation must be handled via the admin availability
workflow, not by the public action.

Existing admin-created confirmed records and their real links are not mutated
by this rollout, and historical synthetic links aren't exposed. No live DB
migration or submission was run. Admin confirmation conflict detection and
notification dispatch after genuinely verified reservation are separate admin
workflow work; this change itself does not claim to implement atomic reservation
or guarantee confirmations.
