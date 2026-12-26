# CAT 2026 minimum numerical criteria, IIM 2027–29 cycle

Reviewed 27 Dec 2026 IST. Source-only comparison for fourteen programme-specific current policies from eight IIMs and 98 exact category/column rows:

- [IIM Ahmedabad PGP — Table 4](https://iima.ac.in/sites/default/files/2026-09/AdmissionProcedure_PGP_1009_2026.pdf#page=4), 8 rows, explicitly Non-PwD/PwD columns for four category groups.
- [IIM Ahmedabad PGP-FABM — Table 1](https://iima.ac.in/sites/default/files/2026-09/AdmissionProcedure_PGP-FABM_1009_2026.pdf#page=3), 12 rows, explicitly delineated AC1/AC2 versus AC3/AC4/AC5 columns and category/PwD group. Source specifies positive raw section scores and uses wording "above" minimum cutoffs. Equality on this source is surfaced as a boundary to verify, not as a pass.
- [IIM Lucknow MBA, MBA-ABM and MBA-SM — Stage 1a Table 1](https://www.iiml.ac.in/sites/default/files/2026-12/IIML%20Admission%20Policy%20Batch%202027-2029.pdf#page=1), 18 rows, three distinct programme columns; MBA-SM has an additional minimum 24 months work experience.
- [IIM Indore PGP — Stage I Table 1](https://iimidr.ac.in/wp-content/uploads/2026/11/Admissions-Procedure-PGP-2027-29-Batch.pdf#page=3), six rows.
- [IIM Indore PGP-HRM — Stage I Table 1](https://iimidr.ac.in/wp-content/uploads/2026/12/Admissions-Procedure-PGP-HRM-2027-29-Batch.pdf#page=3), six rows.
- [IIM Kozhikode PGP — Stage 1 Table 1](https://iimk.ac.in/uploads/programsmenu/PGP%20Admissions%20Policy%2027-29%20%281%29_20261208042925.pdf#page=1), four rows, with separately published Class X/XII percentages and positive scaled-score and graduation/professional-qualification criteria. Class X/XII minima are shown but not evaluated.
- [IIM Calcutta MBA — Stage I Table 1](https://www.iimcal.ac.in/programs/pgp/admission/admission-policy/admission-procedure-for-domestic-candidates), six rows; non-negative raw scores in every section also required.

- [IIM Amritsar MBA](https://www.iimamritsar.ac.in/academics/mba/admission), [MBA-BA](https://iimamritsar.ac.in/academics/mba-ba/admission-process), [MBA-HR](https://www.iimamritsar.ac.in/academics/mba-hr/admission-process) — three independent current policy HTML tables; 18 rows. Even though the printed figures are identical, each is its own programme policy and source hash. Positive raw scores in all sections are additional required conditions.
- [IIM Guwahati MBA](https://www.iimg.ac.in/admission-process/) — five exact categories with both non-PwBD and PwBD columns; 10 rows, each has explicit overall and common sectional threshold.
- [IIM Rohtak PGP](https://www.iimrohtak.ac.in/panel/assets/images/prospectus/17982697367201.pdf#page=6) — ten category-specific **overall-only** registration minima. Three sectional thresholds are not stated in Table 1; stored null and displayed as Not listed, never zero; only overall is evaluated.

IIM Udaipur's current [2027–29 policy](https://mba.iimu.ac.in/admissions/) specifies TBA in all sectional and overall cells as retrieved, so no guessed minimums are included. Historical prior-cycle policy is not a substitute.

The extractor reads the exact PDF layout table titles, source category rows and number columns, and the current Calcutta, Amritsar and Guwahati HTML tables with the explicit 2027–29 policy heading. Source SHA-256 retained. Do not copy historical CAT 2025/2024 thresholds into CAT 2026 policies.

Route: /cat-minimum-percentile-criteria. The user provides CAT 2026 scorecard percentiles (all four for full policies, overall only for explicitly overall-only Rohtak rows), selects the exact printed category and column independently per programme, and reads numerical comparison only. Percentile input is checked in integer hundredths; blanks do not become zero. No raw-score inference, unofficial AIR, percentile prediction, profile-dependent composite estimate, actual shortlisting result or admission guarantee. Additional conditions remain visible, including eligibility, academic records, work experience, stage-specific composite scoring and interviews; no actual shortlist may be inferred. Inputs remain local browser state, not in URL/network or persisted.

Reproduction:
- Retrieve the twelve exact issuer documents above locally as iima.pdf, iima-fabm.pdf, iiml.pdf, iimi.pdf, iimi-hrm.pdf, iimk.pdf, iimc.html, iimam-mba.html, iimam-ba.html, iimam-hr.html, iimg.html and iimr.pdf.
- Run the extractor (Python, lxml and Poppler pdftotext):
```sh
python scripts/extract-cat-2026-minimum-criteria.py --source-dir /path/to/retrieved-policy-files --output /tmp/cat-2026-minimum-percentile-criteria.json
node --conditions=react-server --import tsx --test scripts/cat-minimum-percentile-criteria.test.mjs
```

No database operations or live publishing performed. Use the institutional policy and the official admissions portal for the actual application and shortlist.

## Other score-to-rank evidence audit

- [NTA JEE Main 2026 results, p.3](https://www.nta.ac.in/Download/Notice/Notice_20260420194021.pdf#page=3): 1,538,468 unique candidates appeared, but best session-specific normalized NTA scores are used for candidates appearing twice. The simple national population × (1 − percentile) calculation is not an exact AIR or calibrated estimate.
- [NBEMS NEET PG 2025 results notice](https://natboard.edu.in/viewNotice.php?NBE=WnNqeCtjTjRvM0kwODBNTXYwN1AvQT09): single-shift raw score out of 800 and rank, no normalization. The official complete 4,850-page result PDF is indexed but attempts to obtain the full official file returned HTTP 403/503 across issuer hosts. No sampled rows, identifiers, candidate or synthetic training data used. A full authorized retrievable copy is a prerequisite for all-score aggregate historical ranges and held-out evaluation.
- CAT official percentile ties and rounding can only support an accurate rank interval when exact applicable candidate count and issuer percentile convention are both verified; approximate appeared counts alone are insufficient. CLAT ties require section and other issuer criteria; published total participation is not a score-to-rank distribution. The existing source-native historical admission cutoffs and CAT minima are distinct from exam score/rank prediction.
