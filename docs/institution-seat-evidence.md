# Source-only institution seat reference evidence

Reviewed 27 December 2026. These 32 exact previously reviewed canonical
institution identity candidates are **not** newly published profiles. The
published/non-deleted identity resolver checks name, city, state,
website and exact reviewed source note; no airline-style live vacancy
display, current admission guarantee, programme import, cutoff/predictor
join, applicant data, or database write is performed.

## Distinct source scopes

### NMC regulator intake, AY 2026–27 (4 institutions)

Official NMC notice dated 21 September 2026, matrix as of **18 September
2026** (excluding INIs): https://nmc.org.in/final-seat-matrix

Official NMC "College and Course Search" and "What's New" still point to
this dated MBBS matrix when reviewed on 27 December 2026. The notice
expressly allows competent-authority revisions; no present-day
availability is represented. Four exact non-INI institution rows were
matched independently with the NMC code, source name/state and the
existing reviewed canonical identity:

- Christian Medical College, Vellore, TN/008/P/4, 100 seats
- King George Medical University, Lucknow, UP/048/G/1, 250 seats
- Regional Institute of Medical Sciences, Imphal, MN/003/G/1, 150 seats
  (125 renewed, 25 increased)
- NEIGRIHMS, Shillong, ML/001/G/1, 50 seats

The current PDF was checked from the official issuer address. Each selected
row carries exact physical PDF page and source serial, plus management,
renewed, increased and total printed seats. No INI is assigned an annual
2026–27 NMC approved count using this excluded-scope source.

### NMC final historical matrix, AY 2025–26 (23 institutions)

Official final MBBS matrix as of **3 December 2025**, notice 11 December
2025, covering AIIMS/INIs/JIPMER in the source overall:
https://nmc.org.in/whats-new/download/910

19 exact AIIMS campus rows and the four non-INI institutions are kept
separately, explicitly historical. No earlier-cycle number is recast as
current. JIPMER's historical NMC row labelled Puducherry is excluded
because the printed 243 seats include Puducherry (182) and Karaikal (61),
confirmed in the official JIPMER 2025–26 MBBS prospectus, p.8:
https://jipmer.edu.in/sites/default/files/2025%20MBBS%20PROSPECTUS.pdf#page=8
The corresponding MCC Puducherry campus code is separately reviewed;
Karaikal's distinct code is never merged.

### MCC original NEET UG 2026 Round 1 matrix (31 institutions)

Official index https://mcc.nic.in/current-events-ug/page/2/
lists the original "Seat Matrix NEET UG MBBS BDS & BSc Nursing Round 1".
Official PDF:
https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/08/202608071226580477.pdf

The PDF file metadata reports creation on 7 August 2026; this is explicitly
labelled as **file metadata**, not a separately printed publication date.
An exact table-cell extraction of all 298 pages yielded 3,493 category rows,
606 unique MCC institute codes, no duplicated institute/branch/quota/
category/gender key, and a sum matching the printed source grand total of
31,728. The single omitted non-data row is the printed grand-total footer.

The selected subset is **32 institution codes, 31 canonical identity
candidates, 39 quota/branch groups and 249 category/gender seat rows**.
The 19 AIIMS, JIPMER Puducherry (200521), two non-INI medical institutes,
KGMU and eight dental colleges are linked by exact institute code,
printed campus name and state. KGMU's Faculty of Dental Sciences is
explicitly a unit at the same Lucknow campus, with an independent official
university source:
https://www.kgmu.org/department.php?department=Faculty-of-Dental-Sciences&dept_type=1
Its code 200288/ BDS remains distinct from code 200296/ MBBS.
The government MGPGI source confirms that the former Mahatma Gandhi Dental
College and Hospital is the same institute now called Mahatma Gandhi
Postgraduate Institute of Dental Sciences:
https://mgpgi.py.gov.in/about-us . MCC code 200242 uses the old abbreviation.
Other distinct colleges or constituent campuses sharing a parent university
name are not merged (e.g. Saveetha and DY Patil parent profiles, AIIMS
CAPFIMS, Rewari, Madurai, and JIPMER Karaikal).

Category and gender codes are displayed exactly as printed, with the
source quota label intact. One MAIDS quota label is visibly incomplete in
the source ("Delhi NCR Children/Widows of Personnel of the"); the UI
explicitly notes the incomplete label and makes no eligibility inference.
No source category is manufactured with a zero row, and no cross-quota
institution-wide sanctioned seat total is calculated in the UI. Original
Round 1 seat matrix cells are neither available vacancies now nor
regulator-approved annual intake, and later modifications are possible.
No student-specific advice, counselling result or rank was reconstructed.

## Integration

Insert the standalone InstitutionSeatEvidencePanel with
evidence=getInstitutionSeatEvidence(college) in the canonical Admissions
tab (root owns shared route edits). The manifest and adapter stay server
side, with bounded rows per exact profile. No network or DB query is
required, and no live application data is modified.

Validate pinned source facts and identity collision guards:

    node scripts/validate-institution-seat-evidence.mjs
    node --test scripts/validate-institution-seat-evidence.test.mjs
    npx vitest run tests/unit/lib/institution-seat-evidence.test.ts tests/unit/components/institution-seat-evidence.test.tsx

Optional independent source replay using three supplied official PDFs and
PyMuPDF, comparing exact selected cells and original PDF checksums:

    python scripts/verify-institution-seat-source-pdfs.py /path/to/nmc2026.pdf /path/to/nmc2025.pdf /path/to/mcc2026.pdf

Full official PDFs and candidate personal information are not copied into
the application. Only discrete source facts, page/row references and
public source URLs are retained.
