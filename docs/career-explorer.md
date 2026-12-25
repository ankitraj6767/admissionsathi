# Career exploration: source-linked, practical and transparent
Public route: `/career-explorer`. A conditional existing career-counselling CTA links to it; no data import, account or backend is needed. Consider adding to the site's public navigation, sitemap and student dashboard using existing admin-controlled link conventions.

## Evidence and scope
Thirteen student-exploration pathways across seven areas: technology/digital, design, healthcare/pharmacy, business/finance, green energy/agriculture, retail/hospitality and law/architecture. Source links were reviewed 26 Dec 2026 and are recorded with each pathway and publisher in `src/config/career-explorer.ts`:
- Directorate General of Employment / National Career Service: NCO 2015 role reference (historical occupational classification; not labour market data).
- National Qualification Register / NCVET: role/qualification files, registry entries and contextual version/validity information. The precision farming record is explicitly historical, graphic designer validity date is not reported, and Solar PV Installer lists the source's dated validity, not current provider availability.
- Indian Nursing Council, Pharmacy Council of India, Council of Architecture, official AIBE portal: specific education or professional guidance; no claim that a given degree alone confers a professional registration, current-cycle eligibility or licence.
- National Career Service, National Qualification Register, Skill India Digital Hub and NATS official portal links for next steps.
Original, independently written work summaries, study options to investigate and safe learning exercises. No copied official prose, fabricated salaries, employment probabilities, job guarantees, vacancy assertions, private student profile, automated assessment or unsupported comparisons. Education stages explicitly control which examples to consider, not actual eligibility.

## UX/acceptance
- Filter by stage, sector and multiple keywords; searchable Indian degree abbreviations. All filtering is in-memory.
- Save up to three pathways for comparison; selected roles persist across filter changes, not page reloads. Remove or clear selections at any time, no storage/server transmission.
- Clear zero results, explicit limited coverage, every pathway has a source with publisher/type/context, official links open in new tabs with accessible indication.
- Safe learning activities do not require clinical practice, electrical work or legal advice; regulated pathways ask students to check current recognition and registration conditions.
- Cards and shortlist stack on mobile; native label-associated selectors, live result count, keyboard-visible focus, 44px minimum controls.
- Source review is manual; do not present an expired qualification as current coursework. Revalidate before adding entry, availability, cost, employment or personal eligibility claims.

Focused test commands:
`vitest run tests/unit/lib/career-explorer.test.ts tests/unit/components/career-explorer.test.tsx`
