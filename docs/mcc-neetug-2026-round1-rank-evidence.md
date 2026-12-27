# MCC NEET UG 2026 final Round 1 observed rank explorer

Official source: [MCC Final Allotment Result for Round 1 of UG Counselling 2026](https://mcc.nic.in/document/final-allotment-result-for-round-1-of-ug-counselling-2026/) and [official 1,272-page result PDF](https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/08/20260824606525705.pdf). Source PDF printed 24 August 2026; reviewed 27 December 2026 IST.

Full source grid extraction accounts for all 29,946 consecutive serials and strictly increasing positive overall reported ranks, with independent Poppler verification of every serial/rank pair.

- 29,623 plain Allotted records, grouped by exact allotted quota + institution label/address + course + allotted seat category into 3,296 aggregate groups;
- 606 exact source institution labels (not deduplicated/validated college identities), three programme labels (MBBS, BDS, B.Sc. Nursing), 21 exact included quota labels and 10 allotted categories;
- 275 NRI-priority annotated allotments and 48 CW secondary-rank annotated allotments excluded from the general overall-rank comparator. Those 323 records depend on explicit special priority or secondary counselling rank; a plain rank comparison would mislead. Only aggregate exclusion counts are retained; no individual priority or secondary rank is emitted.

First and last observed source rank, record count and source PDF endpoint pages are stored. Candidate category is a separate field, not the allotted category, and is never emitted. The exact source institution and course labels are not merged. The source observed minimum and maximum ranks of included records are 1 and 1,194,233, not necessarily every intervening rank or a national qualifying range.

The extraction script applies PyMuPDF's rotation matrix to the rotated source table pages before reading rectangle geometry. It validates all 29,946 exact serial/rank pairs against a second independent Poppler layout extraction, requires recognised remarks and retains only plain Allotted rows in the table. Source PDF and hash, round and retrieval date are tracked. The compact dictionary manifest is under 0.2 MB.

```sh
# Acquire the exact official PDF above in a private temporary directory.
# PyMuPDF (fitz) and Poppler (pdftotext) required.
python scripts/extract-mcc-neetug-2026-round1.py --pdf /path/to/official.pdf --output /tmp/mcc-neetug-2026-round1-ranks.json
node --conditions=react-server --import tsx --test scripts/mcc-neetug-round1-ranks.test.mjs
```

Route: /neet-ug-mcc-historical-ranks. Server-only compact manifest and 24-row pages; exact programme, quota and allotted category filters, institution label search. Local rank comparison is enabled only with all three exact quota/programme/allotted category selections. Applicant overall rank stays in browser memory on the displayed page, never in URL or transmitted.

Historical observed allotment extrema are not an eligibility interval, official preannounced cutoff, confirmed enrolment, current seats, admission probability, marks-to-rank model or guarantee. State counselling and other rounds are separate. No DB operation or live publishing was performed.

A historical rank comparison requires explicit user confirmation that the entered overall rank is on the compatible examination rank list and that the exact displayed allotted quota, programme and seat category are intended. Changing this scope resets confirmation; pagination within the same scope does not change its meaning. A malformed or oversized rank entry is rejected in full, and comparison is withheld for any rows inconsistent with the selected exact scope. This does not establish seat eligibility, likelihood, or current cutoff.

The local historical shortlist reports exact counts for the currently loaded source groups after rank-list compatibility confirmation. The authoritative server group total and page coordinates distinguish complete from partial views. A complete filtered selection allows hiding groups beyond the last observed rank; a partial page never offers that filter or extrapolates its counts to remaining pages. The exact institution search, quota, programme and allotted category still apply. A group is not necessarily a unique institution, and the entered rank stays in the browser; no eligibility, likelihood or recommendation is inferred.
