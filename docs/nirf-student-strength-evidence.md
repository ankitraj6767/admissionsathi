# Historical NIRF student-strength and full tuition reimbursement evidence

Reviewed **27 Dec 2026 (India)**. These rows are from the **official institution-submitted NIRF 2025** PDFs pinned in the separate [NIRF placement cohort 5 review](nirf-placement-cohort5.md). Every source URL, exact institution ID, category, name, city/state, website and ranking-source identity is preserved. In each PDF, locate the **Total Actual Student Strength** table and the exact printed programme group. The 2025 is the submission edition; the table does not explicitly give a separate academic-year label. We therefore do not call these current 2026–27 enrolment, 2023–24 graduate counts or current scholarships.

Coverage: 57 exact source identities, 143 rows of source programme groups with four exact numeric cells: total student strength and reported full tuition fee reimbursement counts for State/Central Government, institution funds and private bodies. 50 disclosures explicitly label the groups as all programmes of all years; seven use the generic programme column (we preserve the narrower scope). PG-Integrated with no duration printed remains unqualified. One inconsistent/zero source row for NIT Jalandhar UG four year was omitted. Rows were checked against the male/female and geographical count totals and reimbursement counts bounded by the same printed student total. No demographic inference, data on individual students or other unrelated fields is retained. No aggregation or inferred percentage/eligibility.

For example, IIT Roorkee's [official 2025 Engineering submission](https://www.nirfindia.org/nirfpdfcdn/2025/pdf/Engineering/IR-E-U-0560.pdf#page=1) reports in the UG four-year strength group: 4,462 students, 126 reported full tuition reimbursements from State/Central Government, 1,992 from institution funds, 1 from private bodies. The values are not a sum of unique scholarship recipients, amount awarded, application opening, applicant qualification or promise of a waiver. Reported zero counts are not absence of schemes.

## Integration (server-only independent panel)

Files:

- `src/lib/nirf-student-strength-evidence.ts` — exact published, not-deleted canonical NIRF source identity resolver; requires name/city/state/website and exact ID+ranking-source note marker. No fuzzy match, source alias or DB write.
- `src/components/colleges/nirf-student-strength-evidence.tsx` — standalone panel with two modes. Feed the resolved historical evidence to **Overview** and **Scholarships** respectively:

    import { getNirfStudentStrengthEvidence } from '@/lib/nirf-student-strength-evidence';
    import { NirfStudentStrengthPanel } from '@/components/colleges/nirf-student-strength-evidence';

    const sourceEvidence = getNirfStudentStrengthEvidence(college);

    // Overview or another relevant student context:
    <NirfStudentStrengthPanel evidence={sourceEvidence} view="overview" />

    // Scholarships:
    <NirfStudentStrengthPanel evidence={sourceEvidence} view="scholarships" />

It returns null for unmatched evidence and leaves any admin-published student/aid details untouched. Keep the existing scholarship scheme finder and official application guidance; this history cannot establish individual schemes or applicant eligibility. Do not promote these rows to aggregate College.totalStudents, faculty ratio, scalar fee/aid fields or current scholarship DB records.

Offline validation:

    node scripts/validate-nirf-student-strength-evidence.mjs
    node --test scripts/validate-nirf-student-strength-evidence.test.mjs
    npx vitest run tests/unit/lib/nirf-student-strength-evidence.test.ts

The validator requires the exact preceding placement cohort 5 identity manifest, pins this data hash and checks complete, bounded programme-group counts. Independent production and actual live identity checks remain required.
