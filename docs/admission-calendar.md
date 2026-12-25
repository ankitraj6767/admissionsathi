# Reviewed admission calendar

The public **/admission-calendar** page is independent from students' personal admission planners and does not connect to account calendars.

## Source policy

- Dated exams come only from the reviewed and validated data/verified/exams-2027-official.json manifest for the 2027 exam/admission cycle. These can include 2026 events for a 2027 intake.
- Scholarship student application windows come only from the reviewed and validated data/verified/scholarships-2026-27-official.json manifest for AY 2026–27.
- No unsourced catalogue date, demo seed, inferred exam schedule, or personal planner date is combined into this page. Issuer URLs use the existing approved exam source-host validation or exact NSP calendar links.
- The page displays the snapshot review date, issuer source and official portal, including tentative flags. Exams without dated evidence appear as reviewed cycle notes, not guessed dates or selectable entries. The snapshot is not a guarantee of current openings, eligibility or awards; students must confirm subsequent issuer notices.
- The verified source manifests are the update boundary. If a newer official notice changes a date or flags it tentative, revise and validate the manifest before shipping. Do not silently splice newer unsourced database rows into the calendar.

## India-time date precision

The upcoming/current and past filters use Asia/Kolkata calendar dates. A date-only source remains visible through that local calendar day; this is a display rule, not a claimed midnight cutoff. Explicit source times are shown in IST. Source years and academic-year labels are retained, not rebased to the current year.

## Local iCalendar selection

Nothing is exported until the student explicitly selects events and downloads the .ics file. Selection stays in page memory; no private plan dates or account data are read or sent. If a filter hides a selected event, the interface reports the hidden count.

The export preserves source precision:
- Single date-only events become all-day markers.
- Multi-day examination ranges with dates only use an exclusive next-day DTEND, preserving the issuer's inclusive end date.
- Explicit IST clock times become their corresponding UTC iCalendar instants.
- Application windows and mixed-precision ranges use separate start/end markers; iCalendar DATE and DATE-TIME values are never mixed in one event or replaced with guessed times.
- Scholarship selections export the recorded student deadline date marker rather than blocking an entire multi-month application window.

Tentative records are marked both in summary text and as STATUS:TENTATIVE. Source descriptions retain the reviewed date and official portal. All files are generated locally with RFC 5545 text escaping and UTF-8 line folding. No event attendee, alarm, automatic synchronization, external reminder or calendar connection is generated.

## QA

Focused unit tests cover source manifests, exact IST/date-only boundaries, mixed-precision exports, tentative markings, source filters and explicit selection. The mobile end-to-end smoke test exercises filtering and browser download; run it only against the isolated test environment or approved preview.
