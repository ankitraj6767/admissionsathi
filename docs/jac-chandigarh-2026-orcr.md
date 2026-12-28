# JAC Chandigarh 2026 B.Tech / B.Arch aggregate historical OR-CR
- Issuer index: https://jacchd.admissions.nic.in/or-cr/
- Issuer-linked complete ORCR report: https://admissions.nic.in/JACCHD/applicant/report/orcrreport.aspx?boardid=113012621
- Retrieved 28 December 2026 IST. Exact HTML response SHA256 51312e65e23c27b5232a6ed71a5778f7e1113b07998bc595e35f0e7db8399378. Only public ORCR aggregate cells retained; no raw HTML or hidden form state copied to repo.
- Independent lxml and stdlib HTMLParser extraction matched all 788 × 8 = 6,304 table cells. 787 distinct rows and exact dimensions: 5 rounds, 5 institutions, 19 programme titles, 3 quota labels, 28 category labels. Literal decimal/integer formatting retained, no reversed endpoints. No AIR equivalence or cross-round rank conversion or inferred missing/eligibility/vacancy.
- Rebuild: python scripts/build-jac-chandigarh-2026-orcr.py /path/to/official.html data/verified/jac-chandigarh-2026-orcr.json
