# Official 2026–27 engineering fee reference cohort

Reviewed on 2026-12-27 IST. **20 distinct institutions, 152 precisely scoped amount facts and 23 official source references**, separate from canonical CollegeCourse fee models. Selected exact B.Tech (or explicitly shared B.Tech/other degree) schedules, each matched to the existing 64-profile JoSAA 2026 B.Tech crosswalk. No fees from third-party education sites. No live writes.

Sources comprise official current institution-provided fee sections on JoSAA 2026 profiles and independent institute prospectus/circular evidence. The source manifest pins exact source URL, physical PDF page/HTML section, retrieval date and SHA-256 of the downloaded file where obtainable. NIT Raipur registrar's circular of 16 April 2026, physical PDF p2, was reviewed in the indexed official PDF but the direct download failed, so its source hash is explicitly null and the review method is separate. No fabricated file fingerprints.

Coverage: IIT Bhubaneswar, Mandi, Indore, Kharagpur, Hyderabad, Jodhpur, Gandhinagar, (BHU) Varanasi, Goa, Jammu; NIT Agartala, Goa, Karnataka Surathkal, Raipur, Rourkela, Silchar, Srinagar, VNIT Nagpur; Tezpur University; NIFTEM Kundli (not Thanjavur).

Previous fee-evidence cohorts cover IIT Bombay, Delhi, Madras, Kanpur, NIT Tiruchirappalli, NIFTEM Thanjavur; these are excluded here rather than duplicating existing evidence. Durgapur's linked PDF was stale 2025–26; other undated or 2023–25 JoSAA fee tables are deliberately not included. IIT Indore and Jodhpur current institute circular terms supersede differing earlier JoSAA amounts. IIT Gandhinagar's indicative table explicitly notes revised amounts will be communicated; it is not an individual fee invoice. IIT Kharagpur's tuition line is not explicitly labelled recurring, so no annual/semester tuition frequency is inferred. Domestic category scopes/waivers and named published fee bases are retained, not transformed into a generic feeRange or course-wide tuition figure.

Separate kinds:
- `tuition`: exact stated tuition by category/basis; zero only for explicit waived category, never a free-course claim.
- `academic`, `other`: academic and other stated charges; "after seat acceptance deduction" amounts not promoted to full tuition.
- `one_time`, `deposit`: admission items and caution/security money; refundable status only when issuer says so.
- `hostel`, `mess`: distinct housing/dining/utility scope where source explicitly states it; variable charges remain marked.
- `combined`: exact quoted combined amounts are not additive with components. Do not calculate fees from a sum, extrapolate annual/full-course totals, or infer a personal cost guarantee.

Integration: `EngineeringFeeEvidence` server-only panel in college fees/courses tab (fees tab preferred). It matches published nondeleted exact existing canonical name, city/state, contact website, ownership and source marker through the reviewed JoSAA membership gate. No additional DB query and no mutation. Other campuses, drafts, missing/protected identity and previously covered institutions render no panel. The input dataset is digest-pinned; source URL and per-institution JoSAA SHA gates prevent source substitution. An indexed-source exception is restricted to the one NIT Raipur source and labelled.

The panel separates categories and fee kinds with source links, explicit non-additivity and caution against using historical fees as current admission/payment instructions. Current admission availability not inferred.
