# MCC NEET PG 2026 final Round 1 observed rank explorer

Official source: [Medical Counselling Committee — Final Allotment Result for PG Counselling Round 1 dated 24.10.2026](https://mcc.nic.in/document/final-allotment-result-for-pg-counselling-round-1-dated-24-10-2026/) and its [1,735-page official result PDF](https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/10/202610241746468472.pdf). Reviewed 27 December 2026 IST.

The exact issuer PDF has 28,723 consecutive allotment serials, every row marked **Allotted**, rank ordered increasingly, with reported rank 1 through last observed 159,922 (not necessarily every possible rank). Aggregating by exact source **allotted quota + institute label/address + programme label + allotted seat category** produces:

- 16,076 exact aggregate groups;
- 1,823 unique exact institution labels, not 1,823 verified/deduplicated institution identities;
- 96 exact programme labels, 10 allotted quotas, 10 allotted seat category labels;
- all 28,723 allotment records preserved in aggregate counts.

Each group's minimum/maximum observed source rank, record count and endpoint PDF pages are stored. Candidate category is a separate issuer field and is not grouped, retained, or displayed. For example, an OBC candidate may receive an Open allotted seat, and the source row is counted as Open. No candidate ID/name, individual allotment records, candidate category, seats estimate, probabilities or marks-to-rank conversions are emitted.

The reproducible extractor uses exact source rectangle column geometry (serial, rank, allotted quota, institute, course, allotted category, candidate category and remarks), validates serial and rank ordering across all pages, and uses an independent Poppler text-layout extraction for all 28,723 serial/rank pairs. The independent extraction rejects address-line false matches by requiring the source left-column positions. Only records marked Allotted are grouped. First-page quota/category abbreviations provide context; displayed labels remain the actual text printed in the result. Whitespace is normalised, but institutions/programmes with differing exact issuer labels are not merged or inferred.

The tracked manifest uses string dictionaries and numeric tuples to reduce size from approximately 4.9 MiB to under 0.9 MB; the rowFields declaration documents each index and count. Source URL, notice index, reviewed date and PDF SHA-256 are pinned.

```sh
# Acquire the exact official PDF above in a private temporary directory.
# PyMuPDF (fitz) and Poppler (pdftotext) are required for extraction.
python scripts/extract-mcc-neetpg-2026-round1.py --pdf /path/to/official.pdf --output /tmp/mcc-neetpg-2026-round1-ranks.json
node --conditions=react-server --import tsx --test scripts/mcc-neetpg-round1-ranks.test.mjs
```

Route: /neet-pg-mcc-historical-ranks. Server-only manifest uses exact quota, programme and allotted category filters plus bounded institution-label search. The server decodes just 24 rows per page. Applicant rank comparison activates only when all three exact categorical filters are selected, uses the last observed rank, and remains local to the browser's displayed page. No rank query parameter, persistence or network submission.

Historical observed rank range is not an eligibility interval, an official preannounced cutoff, enrolment, current availability, future forecast, national rank conversion or admission probability. Other rounds and state counselling are separate. No production database changes or live publishing performed.

A historical rank comparison requires explicit user confirmation that the entered overall rank is on the compatible examination rank list and that the exact displayed allotted quota, programme and seat category are intended. Changing this scope resets confirmation; pagination within the same scope does not change its meaning. A malformed or oversized rank entry is rejected in full, and comparison is withheld for any rows inconsistent with the selected exact scope. This does not establish seat eligibility, likelihood, or current cutoff.

The local historical shortlist reports exact counts for the currently loaded source groups after rank-list compatibility confirmation. The authoritative server group total and page coordinates distinguish complete from partial views. A complete filtered selection allows hiding groups beyond the last observed rank; a partial page never offers that filter or extrapolates its counts to remaining pages. The exact institution search, quota, programme and allotted category still apply. A group is not necessarily a unique institution, and the entered rank stays in the browser; no eligibility, likelihood or recommendation is inferred.
