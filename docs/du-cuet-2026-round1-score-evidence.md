# University of Delhi CUET UG historical score explorer

Official source: [University of Delhi Admission Branch — 2026–27 First Round of Allocation and Admissions, Minimum Allocation Score](https://admission.uod.ac.in/userfiles/17072026-CutOff_UG_Round_One_compressed.pdf), listed on the [official admissions portal](https://admission.uod.ac.in/). Reviewed 27 Dec 2026 IST.

- 58 pages, all 1,393 consecutive college/programme source serials, 67 distinct exact college labels, 221 distinct exact programme labels (not 1,393 distinct Course identities).
- 11 category columns: UR, OBC-NCL, SC, ST, EWS, SIKH, PwBD, KM, SGC, ORPHAN FEMALE and ORPHAN MALE.
- 8,209 exact nonblank minimum allocation scores, preserved as printed decimal strings; 7,114 blank cells retained as null rather than fabricated zero.
- Source serial 1276's programme label crosses pages 53–54. The extractor reconstructs its explicit continuation only if the reviewed label fragment, serial, pages and empty category cells exactly match. It is one record, not an extra course.

The reproducible extractor validates the 20-cell PDF grid (including merged header slots), page count, exact headers, serial coverage, category cell type, unique college/programme identity, and separately checks every nonblank numeric sequence using Poppler's pdftotext -layout. This independently verifies all 1,393 source serials and 8,209 score values. Only official institution/programme and aggregate historical score evidence is retained; no candidate information is included. The manifest records the source PDF SHA-256.

```sh
# Obtain the exact official PDF from the URL above in a private temporary location.
# Use pdfplumber and Poppler (pdftotext) to reproduce the tracked manifest.
python scripts/extract-du-cuet-2026-round1.py --pdf /path/to/official.pdf --output /tmp/du-cuet-2026-round1-scores.json
node --conditions=react-server --import tsx --test scripts/du-cuet-historical-scores.test.mjs
```

Public route: /du-cuet-historical-scores. Queries exact programme, college and category on the server using 24-row browsing or a complete exact-programme pool bounded to 64 rows (currently max 55), serialising only one selected category score and source metadata per result row. Larger future pools remain page-only with an incomplete-coverage disclosure. Source order stays intact across different programmes; optional score sorting is restricted to a selected programme. Invalid/ambiguous query filters fail closed. Applicant score comparison is optional and browser-local, with explicit same programme/subject/category/scoring-basis confirmation and exact four-decimal arithmetic. Historical match/below/abstention counts include only rows in the reviewed exact pool; match-only filtering requires complete unique coverage. Blanks remain abstentions. No score query parameter, network submission or admission probability.

This is a reference to the exact 2026–27 Round I university allocation outcome, not a national CUET rank conversion, an all-programme universal score threshold, future cutoff, admission probability or guarantee. Programme-specific eligibility, subjects, score scales, category rules, tie-breaking and available seats also determine allocation. Blank evidence is not proof of absence of seats or admission. No production DB changes or publish were performed.
