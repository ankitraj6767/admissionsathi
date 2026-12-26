# Reviewed exam identity expansion, cohort 2
Reviewed 27 Dec 2026 IST. This is a repository-pinned source cohort, not a live database count or a current-admissions guarantee.

46 distinct additional named exam families, 32 2026 editions and 14 2027 editions; 40 source-linked calendar milestones; 25 exact published Course candidates; 18 contextual named institutional references. Combined with cohort 1: 95 distinct manifest identities, 89 calendar milestones, 58 exact Course candidates, 30 contextual references. Existing records/aliases are never overwritten. No variants, repeated annual editions, papers, phases or counselling milestones are counted as extra exams. No college acceptance link is inferred from contextual institution prose.

Official state portals include Telangana's eight named exams, Odisha's OJEE and CPET, UP JEECUP, B.Ed and nursing/allied-health admissions, Bihar's BCECE Board, Jharkhand's JCECE Board and MP Employees Selection Board. National/university sources include SRM, KIIT, Amrita, MAHE, COMEDK, NEST/NISER, IISER, Symbiosis, LPU, Council of Architecture, IIIT Hyderabad, ISI and CMI. Every row pins its actual issuer URL and edition; several issuer websites respond only through indexed published pages instead of direct HTTP. Dates without times stay date-only, and explicit tentative dates retain their flag. Historical issuer notices may have been revised; no current opening is implied.

The existing importer accepts a second **explicit reviewed cohort**, defaulting to cohort 1. Whole manifest equality, source host allowlist, cross-cohort alias validation, exact Course matching, deterministic cohort-scoped IDs, existing records (including deleted/archived identities) collision-protection, no replacement, dry-run by default and exact reviewed SHA/transaction drift check remain enforced.

```sh
node --conditions=react-server --import tsx scripts/import-verified-exam-identities.mjs --offline --cohort 2
node --conditions=react-server --import tsx scripts/import-verified-exam-identities.mjs --cohort 2 --database admissionssathi
# Review exact insert/skip/deferred plan; only then provide reviewed digest and a new absolute private backup path outside repository:
node --conditions=react-server --import tsx scripts/import-verified-exam-identities.mjs --cohort 2 --database admissionssathi --apply --expect-plan-sha <reviewedSHA> --backup <absolutePrivateBsonPath>
```

No Atlas connection or writes were performed here. Import serially; run source-only and live preview separately; missing or duplicate course rows are deferred rather than created. Unknown modes, fees, seats, cutoffs, dates and admissions status are not guessed.
