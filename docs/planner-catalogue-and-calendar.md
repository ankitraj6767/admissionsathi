# Personal admission planner: catalogue import and calendar export

The planner remains browser-local and requires no account or calendar service.

## Review and import

- A student can review the comparison tray already stored in the browser, selected published comparison columns, or a discovery college linked from College Match.
- A bounded read-only catalogue lookup receives **only public college slugs** (up to four), with cookies omitted and no persistent response cache. It never receives the student's personal plan names, target dates, application statuses or checklist progress.
- Only published, non-deleted, non-demonstration institutions can appear. Programme options require an active college-course association, published canonical course and recorded programme/admissions evidence.
- Missing programmes remain unknown; users can still make a personal college-only plan and enter a programme manually.
- Review does not add anything automatically. Adding an individual choice creates a fresh local planning entry with an empty target date and checklist. Existing progress and manual draft text are preserved; duplicate college/programme plans and over-capacity imports are prevented.
- A catalogue profile link is stored as an optional public slug, without changing the version-one storage format. Editing the college name removes that link.

## Calendar export

The downloaded .ics file contains only active plans with manually entered, valid target dates. The dates are floating all-day dates, not converted to UTC. The file contains no institutional deadline claims, attendees, organizer, alarms or external calendar integration. Every event is explicitly described as a personal target, not an official admission deadline. Calendar text is escaped and folded at UTF-8 octet boundaries.

The user decides whether to import the local file into a calendar; repeated imports may be handled differently by different calendar applications. No event is created, updated or emailed by Admission Sathi.

## Verification

The planner's strict storage decoder remains backwards-compatible with version-one entries lacking a catalogue slug. Unit/component tests cover explicit review, safe import, duplicates, private draft preservation, invalid links, unavailable records, and local export. New public catalogue route/service tests use mocks; no production database or external account is accessed during verification.
