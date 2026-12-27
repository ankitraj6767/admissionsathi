# BITSAT final cutoff evidence — 2025–26 and 2026–27

Official archive: [BITS admissions final cutoff scores](https://www.bitsadmission.com/FD/BITSAT_cutOffs.html?yr=2026-2027). Reviewed 2026-12-28 IST. Archived source response SHA-256: `88a35a2e101f5740f7bd0c983d7ed6d2136436d53247c396aa798edc2cfb43d7`. The HTML provides year sections with exact final cutoff and maximum marks labels. The extraction retains only the two current historical sections of interest. Each exact campus/programme row includes its year section, table number and row coordinate; independent lxml and Python stdlib HTMLParser agree on the source cells.

- Academic year 2025–26: 48 rows (17 Pilani, 15 K K Birla Goa, 16 Hyderabad).
- Academic year 2026–27: 50 rows (18 Pilani, 15 K K Birla Goa, 17 Hyderabad).
- Both sections explicitly use a maximum of 390 marks; 98 rows, 48 exact literal programme/campus pairs, two 2026-only archive observations (Pilani and Hyderabad B.E. Pharmaceutical Engg.). No fuzzy joins.
- Example B.E. Computer Science: Pilani 304→308, K K Birla Goa 274→274, Hyderabad 270→272.

The source calls these **final BITSAT cut-off scores**, not opening ranks, individual admission outcomes or iteration-by-iteration cutoffs. It explicitly discusses PCM tie-breaking when equal scores exceed available seats. The archive's same nominal mark range permits describing the reported numerical difference between exact records; it does not establish a future score forecast, calibrated admission odds or marks-to-rank conversion. Programme/subject eligibility, qualifying marks, preferences and any current rules must be verified separately via [official BITSAT FAQs](https://www.bitsadmission.com/FD/BITSAT_FAQs.html?06012025=).

The new route `/bitsat-historical-cutoffs` shows both source years and optional browser-local personal score comparison for the explicit selected academic cycle and scale. A tie boundary is visibly distinct from being above the cutoff; unsupported/malformed values and unlisted cycle rows abstain. Score and scope changes reset confirmation and local filtered view. No personal input is submitted, persisted or sent in a URL.

Reproduction:

```sh
python scripts/extract-bitsat-2025-26-final-cutoffs.py path/to/reviewed-issuer.html data/verified/bitsat-2025-26-final-cutoffs.json
node --conditions=react-server --import tsx --test scripts/bitsat-final-cutoff-evidence.test.mjs
```
