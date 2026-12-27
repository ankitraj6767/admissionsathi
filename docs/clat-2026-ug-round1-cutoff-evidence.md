# CLAT 2026 UG first provisional cutoff summaries

Reviewed 27 Dec 2026 IST. Source: [Consortium of National Law Universities First Provisional Allotment List — CLAT 2026](https://clat2026.consortiumofnlus.ac.in/clat-2026/first-list.html). Every one of the 37 UG institution/programme PDFs linked in its official index was retrieved. Only the **Cut-Off Rank Table** summaries are retained — no candidate rows, names or admit-card identifiers.

- 37 distinct first-list institution/programme entries, not 37 distinct institutions.
- 464 aggregate reservation cutoff rows; 415 numeric AIR cutoffs and 415 numeric category rank cutoffs, retained separately.
- 43 exact horizontal reservation ** markers. The issuer defines this marker as deemed fulfilled where the category was already adequately represented in vertical reservations; it is not a numeric cutoff.
- 6 rows with blank AIR and dash category rank; no zero or substitute rank is inferred.

The extraction script validates the exact official source index, PDF summary grid with separate reservation description, seats, AIR cutoff and category rank cutoff columns, vertical/horizontal group markers, unique exact category within each list, positive numeric ranks, source URLs/pages and source PDF SHA-256. A second independent Poppler layout parser verifies each of the 464 printed numeric/marker sequences; no candidate records are emitted. Reservation seat counts are printed as context and never summed (horizontal reservations overlap vertical ones).

Reproduce from the 37 issuer PDFs named 01.pdf–37.pdf in the exact UG index order:
```sh
python scripts/extract-clat-2026-ug-round1.py --index /path/to/official-index.html --pdf-dir /path/to/official-pdfs --output /tmp/clat-2026-ug-round1-cutoffs.json
node --conditions=react-server --import tsx --test scripts/clat-historical-ranks.test.mjs
```

The /clat-historical-ranks route retains 24-row browsing and filters by official programme/list entry and exact reservation label and type. An exact reservation pool of up to 64 source rows is returned in full; the current largest pool contains 37 rows. If a future pool exceeds the bound, only the current page is compared and clearly labelled incomplete. The optional personal rank form checks these roster rows locally with explicit AIR or exact category rank selection; the rank is never sent in a URL or network request. Separate category names, domicile reservations, horizontal rules and AIR/category-rank metrics are not collapsed. Selecting a reservation is required before numerical comparison. Missing or ** rows remain abstentions. A complete, unique pool may be filtered locally to historical rank matches, with at-or-better, beyond-cutoff and abstention counts; this is not an eligibility or admission forecast.

This is historical **first provisional** 2026 allocation evidence, not final admission, marks-to-rank prediction, an admission probability, reserved status verification, current vacancy or future guarantee. Applicants need their exact scorecard, eligibility and current counselling rules. No DB operations or live publishing were performed.
