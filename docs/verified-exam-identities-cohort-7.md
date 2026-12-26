# Official exam identity cohort 7

29 genuinely distinct additional admission test families (19 issuer-listed 2027, 10 historical 2026), 49 milestones independently counted, 14 course association candidates, 28 contextual institution references. Seven expansion cohorts total **304 distinct identities, 497 milestones, 163 course candidates and 173 contextual institutions references**. These numbers are source register coverage, not live canonical database counts or admissions availability.

Official sources include [NLSAT 2027](https://www.nls.ac.in/news-events/nlsat-2027-admissions-notification/), [IIMB UG 2027](https://ug.iimb.ac.in/ug-admissions-2027/), [UDIT uDAT](https://www.iiad.edu.in/ADMISSIONS/), [WUDAT](https://worlduniversityofdesign.ac.in/blog/design-entrance-exams-in-india/), [JAIN JET](https://www.jainuniversity.ac.in/jet-pg), [Chandigarh CUCET](https://cucet.cuchd.in/), [UPGET 2026](https://abvmuup.edu.in/downloads/UPGET-2026.pdf#page=1), [Calicut CU-CET](https://admission.uoc.ac.in/downloads/1774265657_Notifications_entrance5721.pdf#page=1), [Kerala University CSS UG](https://admissions.keralauniversity.ac.in/cssug2026/pdfs/fyugp_entrance_exam_timetable_2026.pdf#page=1), [KUEST Research](https://kzu.ac.in/course/phd-set) and [Silicon SUAT](https://silicon.ac.in/wp-content/uploads/2026/10/Jan-2027-Ph.D.-Admission-Notice.pdf#page=2). Every individual record carries exact issuer links and distinct cycle.

NLSAT and JAIN JET remain one family each despite separately published programme papers. UDIT nonconsecutive dates are separate milestones, not a continuous date range. IIMB UG 2027 test occurred in 2026; tentative interview/offer weeks are narrative, not invented exact days. TISS 2026 non-CUET exam was explicitly for vacant seats only. AIFSET is a private organizer's multi-institution entrance and Invertis confirms its accepted context; no schedule asserted because time-varying portal snapshots conflict. SKUAST Jammu one combined UG/Masters test family. No candidate result identifiers retained; no fabricated current availability, admission percentages or cutoff ranks.

Future separate edition migration: existing UID DAT now has [2027 issuer notice](https://uid.edu.in/admission/) for January 3 and 4, 2027, and existing CMI official https://www.cmi.ac.in/admissions/ has May 15, 2027 14:00 entrance date. Also AEEL 2027 issuer [notice](https://www.amrita.edu/admissions/aeel/) applies to life sciences, agriculture, pharmacy and nursing; allied health admissions separately specify NEET 2027. These are previously represented identities, not additions to inflate this cohort.

Validation (source-only, no DB):
```bash
node --import tsx --conditions=react-server scripts/import-verified-exam-identities.mjs --offline --cohort 7
node --import tsx --conditions=react-server --test scripts/import-verified-exam-identities-cohort7.test.mjs scripts/official-exam-catalogue.test.mjs
```

The existing strict dry-run importer, exact plan digest, private backup and transactional drift checks remain required for live publication.
