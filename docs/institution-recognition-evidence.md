# Official institution-level recognition evidence

Reviewed 27 December 2026. 99 distinct previously reviewed canonical
identity candidates, not 99 newly published database profiles. The exact
published/non-deleted identity resolver controls whether a panel appears.
No DB accreditation, recognition, rank, admission, review or programme
approval fields are assigned.

## NAAC: 61 exact institution evidence records

59 records reproduce discrete facts from the UGC Annexure I "State wise
List of Universities having valid Accreditation" cited in the Ministry of
Education's Rajya Sabha Unstarred Question 2584 answer on **18 December 2024**.

- Official source: https://www.ugc.gov.in/pdfnews/5242500_RSPQNo-2584--Annexure-I-University-List.pdf
- Official dated reply: https://sansad.in/getFile/annex/266/AU2584_YwQHEI.pdf?source=pqars#page=1
- PDF SHA-256: 36eb41a4b370f7474ce5e7a24014c4b49dc44f3f2da8d3479aab5f47665730aa
- The 192-page PDF has 384 rows / 380 distinct AISHE IDs. Four IDs have
  multiple source records; none of those ambiguous IDs is selected.
- 32 records match the ranked canonical NIRF ID suffix to the exact AISHE
  ID, with full printed name, state, and address independently reviewed.
  Panjab University has a printed state different from its canonical
  Chandigarh state (its address is Chandigarh); SRM's reported
  accreditation address is Kattankulathur rather than canonical Chennai.
  Both are excluded from this historical cohort. Source spelling
  "Chattisgarh" remains as printed, distinct from the canonical spelling.
- 27 records map exact rank-neutral identities to the source university
  name, state and address. The selected AISHE codes were explicitly
  reviewed and pinned. No fuzzy runtime joins.
- For each of the 59 rows, the exact printed name/state, AISHE ID, grade,
  CGPA, cycle number, date of declaration and committee reference are
  transcribed. The PDF does not state validity end dates. The UI labels
  the historical listing date; it never adds a presumed number of years
  to invent a validity end or assign a current accreditation badge.

Two additional NAAC certificates, published on the respective institution's
official site, were visually inspected:

- University of Delhi, North Delhi: A++, CGPA 3.55, cycle 2, dated
  8 August 2025, printed valid-through 7 August 2030.
  https://www.du.ac.in/uploads/2026/02022026_naacA%2B%2B_Certificate.pdf
  linked from https://www.du.ac.in/index.php?page=du-naac .
- Acharya Narendra Dev College, Govindpuri/Kalkaji, New Delhi: A+, CGPA
  3.29, dated 15 December 2023, printed valid-through 14 December 2028.
  The complete grade and dates are also shown on
  https://www.andcollege.du.ac.in/achievements/institute/naaccertification,
  which links the certificate image. The image footer is clipped; cycle
  and committee reference are not inferred.

A certificate's printed end date is not a live regulator-status check.
Institutional accreditation is not assigned to affiliated colleges,
programmes, or other campuses.

## UGC: 80 exact university registry records

The reviewed 27 December 2026 UGC snapshot provides the exact designation,
university type, source ID, name, state and address. Candidates were
selected only where the normalized institution name (case, punctuation,
spaces and ampersand convention), state, website host (allowing the source's
historical HTTP scheme and www convention, not a different host), and
canonical city present in the printed address all match a unique row.
No shared-domain affiliation match or name-only guess is accepted.
42 of the 80 also have one NAAC record. Each links to the exact source-detail
route as well as the UGC official table. No source designation is converted
to programme eligibility or blanket recognition.

## Integration and validation

Insert the standalone InstitutionRecognitionEvidencePanel in the college
overview with evidence=getInstitutionRecognitionEvidence(college). The
resolver returns null for draft, deleted, demo, mismatched or ambiguous
institution identity, website or source note. It does not overwrite any
DB fields or make additional database/network calls. The server-only
manifest stays on the server. Adjust the UGC detail route’s earlier blanket
no-reviewed-crosswalk statement to neutral source-reference-only navigation;
this crosswalk does not imply a presently published canonical profile.

Offline checks:

    node scripts/validate-institution-recognition-evidence.mjs
    node --test scripts/validate-institution-recognition-evidence.test.mjs
    npx vitest run tests/unit/lib/institution-recognition-evidence.test.ts tests/unit/components/institution-recognition-evidence.test.tsx

Optional independent PDF replay (operator obtains the official PDF and
has PyMuPDF installed); verifies original PDF hash, all 384 table rows,
and each of the 59 selected records, offline and without a DB:

    python scripts/verify-naac-annexure-source.py /path/to/official-annexure-I.pdf

No entire PDF or certificate image has been copied into the application.
The manifest contains source citations and factual data only.
