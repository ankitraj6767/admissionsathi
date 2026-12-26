# Official architecture, planning and design programme evidence

Reviewed 27 December 2026. Source-only: no live DB writes, new canonical degree records or production-active relationship claims.

| Reviewed source identity | Exact mapped programme titles | Scoped fee schedules / facts |
| --- | ---: | ---: |
| IR-A-U-0116 SPA New Delhi | 2 | 1 / 2 |
| IR-A-U-0627 SPA Vijayawada | 2 | 4 / 13 |
| IR-A-C-43708 College of Engineering Trivandrum | 1 | 3 / 4 |
| IR-E-U-0013 IIT Hyderabad | 1 | 1 / 6 |
| Total | 6 | 9 / 25 |

19 directly retrieved official HTML/PDF URLs, individually SHA-256 pinned; reviewed PDF page numbers accompany the links. SPA Delhi fee notice pp. 1–2, SPAV annual fee table p.1, reporting notice p.1, and odd-semester mess p.1 were visually inspected because they contain scanned tables. The exact selected programme names are drawn from programmes-2/3; B.Arch only for CET and B.Des only for IITH (their other programme rows are not covered by this cohort).

- SPA Delhi, 15 July 2026 first-semester notice, new B.Arch/B.Plan: ₹74,000 OG/OBC/EWS/PwD and ₹54,000 SC/ST are combined tuition and other charges, not tuition only; hostel separately notified. JoSAA credits may affect individual balance, not extrapolated. Official institutional architecture and planning pages summarise programme durations, studio/practical work and internships. JoSAA 2026 business rules pp.12–13 and 93–94 verify distinct JEE B.Arch Paper IIA and B.Plan Paper IIB requirements and class XII criteria.
- SPA Vijayawada general 2026–27 B.Arch/B.Plan annual schedule (distinct from previously researched supernumerary-only fee notice). First-year category tuition, seat rent, hostel and deposit facts; annual payment basis, day-scholar/hosteller alternatives. Later-year schedule for this admission batch is separately scoped, not guaranteed future amounts. Reporting balance ₹45,000 / ₹38,000 after explicitly stated credits is not an extra fee. Odd-semester mess ₹20,000 separate, no invented even-semester value.
- CET B.Arch: 2026 admission notice, official UG programmes and Kerala CEE prospectus verify the five-year degree, CEE architecture allotment, NATA qualification and equal weight of NATA and class XII marks. Fee evidence is PTA contribution, bus fund and alumni association membership only, not tuition. PTA amounts are the issuer's published category totals; individual fee-head arithmetic and ambiguous CEE payment/refund statement are not presented. No current syllabus or dated intake inferred.
- IITH B.Des: official Department of Design four-year programme and 2023–24 onward curriculum, with UCEED 2027 eligibility from the official exam issuer. No assumed application-open status. Official central January–June 2027 already-enrolled UG fee table p.7 for July 2026 batch (department links to central fee structure) is distinct from 2027 admission; not a B.Des-specific new entrant quote and not a repeat of earlier B.Tech July–December 2026 schedule. Explicit SC/ST/PH tuition waiver and zero one-time fees for this enrolled-batch semester, not zero total.

Exact profile gate uses published non-deleted status, reviewed canonical campus/name, ownership, official website and NIRF marker; official multi-institution exam sources are allowed only by exact URL and institution whitelist. Optional exact active relation matcher checks parent programme title, exact college ID/name/slug, relation status and provenance source ID, programme URL, admissions URL and retrieved date. Non-covered B.Tech subset returns null. No production activation asserted.

Integration: render ArchitectureDesignProgrammeEvidence with college and view courses/admissions/fees. No DB mutation or new course relationships.
