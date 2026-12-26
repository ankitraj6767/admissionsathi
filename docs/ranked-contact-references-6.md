# Ranked campus contact references, cohort 6 (27 Dec 2026)

25 additional distinct ranked NIRF profile fingerprints, disjoint from the existing contact evidence source IDs. Twenty-four directly opened official institutional webpages, one directly opened historical official NUJS notice 20 July 2026 (PDF p3). Contacts are published institutional role mailboxes or unambiguous fixed office landlines, and page-only links where a contact could not be independently transcribed. No named individuals, personal numbers, personal mailboxes, student IDs, response or live application status claims. Historical and programme-specific contact information stays explicitly labelled. Sources that returned errors/empty content were not used. GNLU page with unrelated footer links excluded; no copied third-party content.

The exact published/nondeleted identity resolver requires matching name, city, state, website and reviewed NIRF source fingerprint. These references supplement, never mutate or replace, administrator contact fields. No DB writes. Server panel: `<RankedContactReferencesPanel rows={getRankedContactReferences(college)} />`. Integrate alongside existing contact panel, suppress empty state only when evidence is nonempty.

Run `node scripts/validate-ranked-contact-references.mjs` from repo root and run focused Vitest and ESLint on the six files.
