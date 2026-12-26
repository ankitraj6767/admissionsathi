# IGNOU canonical institution identity (cohort 6)

Reviewed on 27 December 2026 (India). The [Ministry of Education Annual Report 2024–25, PDF page 236](https://www.education.gov.in/sites/upload_files/mhrd/files/document-reports/MoE_AR_En.pdf#page=236) lists Indira Gandhi National Open University under Central Universities at Maidan Garhi, New Delhi 110068. [Page 235](https://www.education.gov.in/sites/upload_files/mhrd/files/document-reports/MoE_AR_En.pdf#page=235) identifies IGNOU as funded directly by the Ministry. The [official IGNOU contact page](https://www.ignou.ac.in/contactUs?nav=9) confirms the same headquarters address. This is the canonical university identity, not a specific regional/study centre. The [India Code Act](https://www.indiacode.nic.in/indiacode/handle/123456789/1850?view_type=browse) separately establishes the 1985 national-level open university.

Exact source marker for dependent reviewed evidence:

- Local provenance ID: `issuer-ignou-new-delhi`
- Name: `Indira Gandhi National Open University`
- City: `New Delhi`; State: `Delhi`
- Ownership: `Government`; category metadata: `University` (no course category mapped)
- Official website: `https://www.ignou.ac.in/`
- Canonical planned slug: `indira-gandhi-national-open-university-new-delhi`
- Exact note prefix: `Official institution identity (issuer-ignou-new-delhi): https://www.education.gov.in/sites/upload_files/mhrd/files/document-reports/MoE_AR_En.pdf#page=236.`

The existing rank-neutral importer is extended for this exact cohort and retrieval date only; all previous cohort hashes, data, source notes and date checks remain unchanged. The separate non-government identity validator includes the added exact protected identity. No rankings, accreditation, approval, course/exam links, fee, placement, study mode, admission availability or broad verification badge inferred.

Validate only:

    node scripts/import-verified-institution-identities.mjs --file=data/verified/official-institution-identities-6.json --validate-only
    node --test scripts/import-verified-institution-identities-cohort6.test.mjs

When the tested release is present on the authorized live DB machine, preview this exact identity separately:

    node scripts/import-verified-institution-identities.mjs --database=admissionssathi --file=data/verified/official-institution-identities-6.json

Review whether it proposes one new identity and geography only; existing changed/archived/deleted/ranking/domain/alias matches must remain protected. Follow the standard verified data migration runbook's explicit DB name, private backup directory and fresh digest. No further link or publication operation follows until actual live identity import is independently confirmed. Use the separately reviewed programme/source evidence lane to populate specific IGNOU course facts; never force a join. No live DB operation occurred during this source/package preparation.
