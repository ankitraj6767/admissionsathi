# Institution-specific distance/online prospectus programme evidence

Reviewed **27 December 2026 IST**. This cohort is independent of generic
course title tables and the UGC-DEB source-only registry. It contains 66
specific programme references from four official issuer prospectuses:

| Canonical identity | Count | Scope |
|---|---:|---|
| issuer-ignou-new-delhi | 29 | IGNOU January 2027 Common Prospectus V.L.1.1 summary programme rows; exact institutional programme code pages corroborate distance mode |
| IR-O-U-0108 | 22 | Jamia Millia Islamia CDOE July 2026 prospectus, selected degree/diploma/certificate entries; separately listed ODL and online MBA route and fees |
| IR-O-U-0056 | 6 | Tezpur CDOE 2026–27 information brochure, exact semester fee components + stated totals, mode identified in 2026 Spring admission notice |
| IR-O-U-0120 | 9 | University of Delhi SOL undergraduate prospectus 2026–27; Category A first-year schedules only |

The fees are factual source line items at their **original bases**:
annual, semester installment, stated programme total, category-specific
first-year total, included component or conditional additional charge.
Do not sum overlapping amounts, annualize partial schedules, or use
these numbers as total tuition or current quotes. JMI programme-specific
registration figures can differ from the general application fee table;
the uncertainty is explicit. IGNOU MCA bridge fees are conditional and
not part of the basic programme fee. DU SOL fees represent Category A
(UR/OBC/SC/ST) first-year amounts only; other categories and concessions
have separate tables.

Eligibility and admissions route are concise factual summaries, not
individual eligibility decisions, nor copies of prospectus explanatory
prose. Dates are original or dated issuer notices with exact scope;
later corrections, extension and next-intake availability must be
checked on the official admission portal. No live admission boolean,
unverified exam link, placements, seats, or fees for other study modes
are inferred. Sources may have additional fees and conditions not in
this cohort.

## Primary sources

* IGNOU official Student Services downloads page:
  https://www.ignou.ac.in/pages/54 ; Jan 2027 prospectus:
  https://www.ignou.ac.in/viewFile/services/common_prospectus/Common-Prospectus-January-2027-V-L-1-1.pdf .
  SHA-256 `2118c7f0722af8873f6f51dedb358dfa0be4d476587c294a13ec9a2cc309c087`.
  Review summary table physical pages 32–34,39,54 and fee/exam instructions
  pages 26–27,32. Each programme has exact official per-code website URL
  checked for ODL title. The Dec 23 general fresh-admission release is at
  https://www.ignou.ac.in/announcement/MediaRelease?nav=210 and specifies
  21 Dec commencement and 15 Feb 2027 deadline for notified programmes,
  not independent confirmation of each programme's current availability.
* JMI official July CDOE prospectus linked directly from JMI admission portal:
  https://admission.jmi.ac.in/application/assets/pdfFile/prospectus/CDOEProspectus/Prospectus_2026_27_July.pdf .
  SHA-256 `39badd14858a3a5d1ad411be02e6c6f01018da3533d599c5aaa784104d21de5b`.
  Physical PDF pp8,22,25,27–29,31 identify historical schedule,
  programme/mode/fee/eligibility and selection routes.
* Tezpur official CDOE information brochure:
  https://baan.tezu.ernet.in/tu_codl/prospectus/Information_Brochure-2026-27.pdf .
  SHA-256 `e6c2b47d4033837e76b018d54a4123a9f9d9947ceb102f1a442b90d3a4b1ff07`.
  Physical pp14–15,24–25; official named distance-mode evidence in Spring
  2026 notice https://etdr.tezu.ernet.in/tu_codl/notification/Admission_Notice_Spring_27_01_2026.pdf .
  Autumn 2026 admission portal updates identify historical extension
  and closure; not a current intake statement.
* University of Delhi SOL undergraduate prospectus linked by SOL:
  https://www.sol.du.ac.in/assets/2026-27/UG%20Prospectus%202026-27-with%204%20year_nw_2.pdf .
  SHA-256 `57a6d12a40bbeb3b98a5e4ceee29752fb8d0a345fd097d1062d15928231ae10e`.
  Physical pp19–23,29,32,35,38. The portal https://www.sol.du.ac.in/ labelled
  undergraduate 2026–27 admission closed on the review date; that status
  does not imply future-cycle availability.

The manifest's exact canonical JSON SHA-256 is
`ef0e0f031a0d753b3fa928a963387858cb085bc8a4851de47f412ea066168bcf`.
The four downloaded PDFs were inspected and source-page facts reviewed;
the PDFs themselves are not redistributed.

## Delivery and profile display

Standalone `/official-distance-programme-prospectus` renders only the
selected institution with server-only evidence and native HTML disclosure
rows. Existing public college tab pages can call:

    <InstitutionProspectusEvidence college={college} view="courses" />
    <InstitutionProspectusEvidence college={college} view="fees" />
    <InstitutionProspectusEvidence college={college} view="admissions" />

This checks exact published/nondeleted identity, name, city, state,
website and issuer/ranking provenance marker; otherwise it returns null.
It performs **zero additional database reads** and does not replace stored
course records. The UI clearly separates the source-only evidence and can
coexist with existing CMS data. IGNOU requires the separately reviewed
rank-neutral identity `issuer-ignou-new-delhi` from MoE Annual Report
2024–25 p236 plus official institutional contact source; do not use any
other similarly named university. If the canonical identity has not yet
been imported, the source information remains reachable only through
the standalone directory.

No actual MongoDB changes, canonical Course creation, CollegeCourse
association, fabricated admission flags, generic exam associations or
deployment occurred in this patch. Study modes and degree variants
cannot always coexist under the current CollegeCourse unique key;
future canonical imports need exact reviewed programme and specialization
mapping, and may require a separate mode-aware identity model. The
source references are immediately usable for verified informational
display without that risky schema change.

Test:
    node node_modules/vitest/vitest.mjs run tests/unit/lib/institution-prospectus-programmes.test.ts --maxWorkers=1
