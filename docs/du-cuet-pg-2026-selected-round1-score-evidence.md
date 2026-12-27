# DU CUET PG selected 2026–27 two-year Round I evidence

## Official primary sources

- [University of Delhi two-year PG Round I minimum allocation score table](https://admission.uod.ac.in/userfiles/downloads/2026/16062026_PG_Minimum_Allocation_Scores_Round1.pdf), 84 physical PDF pages, SHA-256 `e678fbb08665bfc94e1c59e863b1940cbfa7aabd4f09b1ddbfaef566167ec7d4`.
- [DU two-year PG 2026 programme bulletin](https://admission.uod.ac.in/2025/userfiles/downloads/2025/23122025_Bulletin-of-Information-Two-Year_PG_compressed.pdf), SHA-256 `992f3aed7ad332545c6b91944bc03a9eba91e295a4aeec0f79ee70373dcb5570`. Physical pages 56 (MCA SCQP09), 36 (MA Economics COQP10), 21 (MA English LAQP01), 38 (MA Political Science HUQP18), 67 (M.Com COQP08).
- [DU CSAS(PG) 2026](https://admission.uod.ac.in/userfiles/downloads/2026/15052026_PG-CSAS.pdf), SHA-256 `30267329e1775bcb5f4bbfefa0f0752a85ebcec12b114426f7d0630d20011261`, chapters 1 and 5. C1 common merit and C2 eligible DU programme-specific merit remain distinct; social category and allocation rules apply separately.
- [2026 official NTA CUET(PG) bulletin](https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2025/12/202512161583029269.pdf), chapter 2: 75 questions and +4/-1 marks; nominal single-paper score bounds −75 to 300. The source comparison is for the exact compatible published programme score, not reconstructed raw marks, percentile, or NTA rank.

## Scope and verification

The independently reviewed aggregate rows cover five programmes only. All exact source rows for these five literal programme labels are retained: MCA 7, MA Economics 14, MA English 157, MA Political Science 209 and M.Com 124 = 511 rows, 14 printed categories and 40 exact department/college/centre labels. The extraction cross-checks each PDF grid row against Poppler source serial, exact programme, admission category and numeric score. No individual candidate information is present or derived. Performance based routes, one-year PG, GAT-B, and other programme/paper scopes are not inferred.

Programme codes are recorded from the matching physical pages of the separate official bulletin; C1/C2 and social-category labels remain exact. Examples: MCA C1 UR 228 (SCQP09, row 1331); MA Economics C1 UR 253 and C2 UR 244 (COQP10). MA Political Science C1 UR has 25 exact source rows; 225 is at or above just one historical score, below 24. These historical rows are not current eligibility or admissions outcomes.

Public route `/du-cuet-pg-historical-scores` uses a bounded 24-row source explorer, returns a complete exact programme/category pool when at most 64 rows, and compares scores only once the user verifies the same 2026 programme, paper, category and score basis. Personal scores are browser-local, never submitted. No probabilities, national marks-to-rank conversion or cross-cycle prediction.

Reproduction:

```sh
python scripts/extract-du-pg-2026-round1-selected-scores.py path/to/official-pdf data/verified/du-cuet-pg-2026-round1-selected-scores.json
node --conditions=react-server --import tsx --test scripts/du-pg-2026-round1-selected-scores.test.mjs
```
