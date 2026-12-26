# Official examination identities, cohort 8

Reviewed 27 December 2026 IST. The repository-reviewed manifest adds **30 distinct admission examination families** (20 explicitly 2027 entries; 10 older editions), **56 issuer calendar notices**, **23 exact candidate course links**, and **28 institutional contextual references**. The combined eight source cohorts contain 334 distinct identities, 553 base notices, 186 course candidates and 201 institution references. The public official exam calendar retains its separate UID-DAT supplement and CMI precision refinement (554 total milestones). No canonical DB rows were changed.

| Scope | Exam families / important evidence |
|---|---|
| Official 2027 calendars | PULSE (four issuer dates, including two in December 2026); K-LAT (10 Jan); KIITEE Management (9–11 Jan); FEAT and FDAT (five application/test cycles plus optional earlier window each; expressly subject to change); Azim Premji University NET (round 2 exam 2 May); MRNAT (three explicitly scheduled phases); Guru Kashi PhD entrance (10 Jan); Medicaps PhD 2027 intake (selection in Dec 2026) |
| Other 2027 issuer identities, no invented common date | WPU Goa, IEMJEE, IEMCET, SNUCEE, SAU-ET, VGUCET, SOLLACE, BMU-SAT, BMU-MAT, Brainware BET, Integral IUET |
| Historical source references only | TG POLYCET, TG CPGET (2025 issuer notice plus contemporary participant reference), JSAT, JAAT, Krea KAT, GLAET, MRST, Meghalaya B.Sc Nursing CEE, Osmania Radiological Physics entrance, Madurai Kamaraj University PG entrance |

Direct issuer URLs and dates are attached to each fact in the JSON manifest. An exam identity does not equal its rounds, subject papers, or calendar milestones. Separate FEAT/FDAT, IEMJEE/IEMCET, K-LAT/KIITEE Management, BMU-SAT/BMU-MAT, and MRNAT/MRST are explicitly separate named pathways, not padding. PULSE's on-campus source says offline but also describes computer-based checking; no pen-and-paper mode is inferred. Dates labelled tentative/subject to change remain marked; exact times only when expressly published. Historical exam announcements are not current application availability.

The Kolhan LL.B test notice labels the edition 2026 but schedules January 2027. The existing exact edition-date guard does not permit that event after edition end, so it is deliberately omitted instead of mislabeling a new edition. AP POLYCET 2022 source was too stale for this cohort. No speculative recurrence, fees, placements, rank or eligibility are created.

```sh
node --import tsx --conditions=react-server scripts/import-verified-exam-identities.mjs --cohort 8 --offline
node --import tsx --conditions=react-server --test scripts/import-verified-exam-identities-cohort8.test.mjs scripts/official-exam-catalogue.test.mjs scripts/official-exam-calendar.test.mjs
```

The importer defaults to read-only preview, requires exact tracked manifest, defers nonmatching canonical course links, skips existing identities and denies mutated evidence. Production apply requires reviewed plan hash, private backup and transaction drift verification. No production DB writes in this patch.
