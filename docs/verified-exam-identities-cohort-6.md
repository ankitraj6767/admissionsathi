# Official examination identity cohort 6

42 additional genuinely distinct admission test families (31 historical 2026 and 11 issuer-listed 2027 editions); 91 calendar milestones separately counted, 18 exact course association candidates and 22 contextual institution references. All six expansion cohorts total 275 distinct identities, 448 milestones, 149 course candidates and 145 contextual institution references. Core national seed identities are separate, and source preview is not canonical database publication.

Official issuer links occur in every row. Main source groups: [CGSSB revised schedule](https://cgssb.cgstate.gov.in/uploads/pdfs/1794995351403-632675730.pdf#page=1), [Jharkhand CEEB](https://jceceb.jharkhand.gov.in/links/exam_notice.aspx), [OUAT admissions](https://ouat.ac.in/admissions/), [Pantnagar admissions notice](https://www.gbpuat.ac.in/academics/admissions/24-03-26Admission%20Notice%202026.pdf#page=2), [SSUHS notices](https://www.ssuhs.ac.in/entrance), [NERIST](https://nerist.ac.in/wp-content/uploads/2026/01/Admission-Notification_NEE-2026.pdf#page=1), [Gauhati University timeline](https://admissions.gauhati.ac.in/timeline/), [FDDI 2027 notice](https://fddiindia.com/pdf/AdmissionNotification2027-28.pdf#page=3).

CGSSB's calendar dates are tentative. Its grouped PAT/PVPT row remains one family. Existing Chhattisgarh B.Ed and D.El.Ed identities are not duplicated; revised 2027 dates are May 6 and June 3 respectively, needing separate reviewed edition migration. Multiple NERIST papers and basic/post-basic sittings in a joint Jharkhand nursing notice likewise remain one family. SSUHS revised schedules are not inferred where an amendment was unverified. Dates retain source precision and cycle. No candidate-level result data is retained. No invented fees, seats, cutoffs, exam-day times, admission status or canonical college links.

Run without database:
```bash
node --import tsx --conditions=react-server scripts/import-verified-exam-identities.mjs --offline --cohort 6
node --import tsx --conditions=react-server --test scripts/import-verified-exam-identities-cohort6.test.mjs scripts/official-exam-catalogue.test.mjs
```

Live import remains separate, dry run default, exact approved plan digest, private backup and transactional drift check required. No DB writes in this cohort preparation.
