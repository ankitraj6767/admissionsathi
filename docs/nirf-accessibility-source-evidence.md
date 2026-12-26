# Historical accessibility and faculty-entry source evidence

Reviewed 27 Dec 2026 (India). Same 57 exact official NIRF 2025 PDFs as placement cohort5 and student-strength disclosures. In each exact institutional submission, find **PCS Facilities** and the three numbered questions. All 57 selected institutions report the same three qualitative responses (lifts/ramps in more than 80% of buildings; provision for walking aids including wheelchairs and inter-building transport: Yes; specially designed accessible toilets in more than 80% of buildings). These are *institutional answers in the 2025 submission*, not independent physical accessibility checks. Do not infer all buildings, services available today, hostel, lab, sports, transport details, campus media, or individual accommodation. The exact 171 responses are source-linked. For 55 of the source submissions a complete count titled “Number of faculty members entered” is also included; this is not a current aggregate faculty count. No ratio is calculated.

Independent server-only resolver requires the exact already validated published NIRF source identity via the student-strength resolver; historical display remains additive and never overwrites admin-published campus facts. Import `getNirfAccessibilityEvidence` from `@/lib/nirf-accessibility-evidence` and `NirfAccessibilityPanel` from `@/components/colleges/nirf-accessibility-evidence`. In Facilities, resolve the current canonical college and add:

    <NirfAccessibilityPanel evidence={getNirfAccessibilityEvidence(college)} />

This is a separate historical evidence panel, not a substitute for existing institution-issued facility details. It shows a direct official source link and encourages confirming required arrangements. No DB writes or publication of unverifiable claims.

Offline validation: `node scripts/validate-nirf-accessibility-evidence.mjs`; `node --test scripts/validate-nirf-accessibility-evidence.test.mjs`; `npx vitest run tests/unit/lib/nirf-accessibility-evidence.test.ts`. Depends on the pinned student-strength manifest and resolver. If there is no exact published identity match, panel returns null.
