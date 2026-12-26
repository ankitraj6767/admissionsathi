# Official dental and pharmacy programme evidence (reviewed 27 December 2026)

Scope: source-only profile evidence, no database writes, no new canonical course records, no application-open inference. Five published profile identities and 13 existing programme titles were checked against public rendered overview pages and the reviewed programmes-2 manifest. This adds 21 issuer reference rows, 15 scoped schedules and 50 fee facts, with 11 directly downloaded issuer HTML/PDF source hashes. The 9 DPU MDS specialty rows all reference the single reviewed MDS parent programme title; they are not nine assumed active relationships.

| Exact NIRF identity | Reviewed titles | Reference rows | Schedules / fee facts |
| --- | ---: | ---: | ---: |
| IR-N-C-28507 Maulana Azad Institute of Dental Sciences | 2 | 2 | 1 / 1 |
| IR-N-I-1110 Dr. D. Y. Patil Vidyapeeth | 2 | 10 | 11 / 32 |
| IR-P-U-0107 Jamia Hamdard | 3 | 3 | 2 / 6 |
| IR-P-U-0391 Birla Institute of Technology & Science - Pilani | 3 | 3 | 1 / 11 |
| IR-P-U-0078 Panjab University | 3 | 3 | 0 / 0 |

## Source and scope caveats

- MAIDS Delhi government course pages and 2026 reporting checklists distinguish the BDS round-3 float-candidate reporting charge from tuition. The source catalogue specialty list is not a 2026 intake or vacancy matrix.
- DPU Pimpri dental 2026–27 brochure pages 21–25 has separate general INR and NRI USD annual tuition and one-time eligibility prices. Examination fees, annual escalators, specialty intake and changing MCC matrix are explicitly scoped. Stale exam-year wording in the BDS eligibility paragraph is noted. MDS route is the 2026 NEET-MDS document checklist rather than a generic NEET-PG claim.
- Jamia Hamdard prospectus pages 17, 18 and 153 (visually inspected for eligibility text in the two programme tables): the published minimum age date for B.Pharm says 31 December 2025, preserved as printed and flagged; general/SFS fee scopes separate; conditional PCI intake additions are not summed. The documented institution website migration to jamiahamdard.ac.in is already present in the reviewed programme manifest.
- BITS first and higher-degree 2026–27 brochures and Pilani higher-degree fee schedule: no fee duplication for B.Pharm, no campus equivalence. Hostel and advances are separate from tuition. The official admission-domain URLs are limited to the BITS identity.
- Panjab University UIPS course page directly retrieved; B.Pharm explicitly lists P.U. CET 2026. M.Pharm course page rules not cycle-specific. The 2026 official handbook was indexed but direct PDF retrieval failed; no indexed-only fee values are published here, and older approximate 2025–26 amounts are not repeated.

All URLs, source-page numbers and SHA-256 hashes are in the reviewed JSON. No PDF binaries or private applicant documents are included. The snapshot digest is independently fixed in the server-only resolver. Institution scope checks require exact published non-deleted identity, source marker, website, campus and ownership. The optional active-relation resolver additionally requires a relation ID, exact linked college ID/name/slug, active status, reviewed programme title and matching provenance source ID, programme URL, admissions URL and retrieved date. A profile-only panel does not assert that the programme is active. Any future database import requires an independent review.

Integration: render ActiveClinicalProgrammeEvidence in exact college profile course, admissions and fee tabs using view='courses'|'admissions'|'fees'. Panjab emits no fee-only section if this cohort has no new verified fee schedule. No mutation route.
