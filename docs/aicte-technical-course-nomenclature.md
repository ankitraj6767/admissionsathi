# Selected official AICTE technical course nomenclature

The official All India Council for Technical Education Approval Process
Handbook 2024–2027 (https://aicte.gov.in/sites/default/files/APH%20Final.pdf)
was reviewed on 27 December 2026 IST. Annexure 11 is a list of approved
nomenclatures for levels and technical disciplines. This selected cohort
only extracts factual cells from four unambiguous Engineering and
Technology sections:

* 11.1 Diploma (PDF physical pages 129–134, printed 113–118): 341 distinct level-title entries.
* 11.2 Post Diploma (PDF 134, printed 118): 49 entries.
* 11.3 Under Graduate (PDF 135–137, printed 119–121): 268 entries.
* 11.6 Post Graduate Degree (PDF 140–144, printed 124–128): 516 entries.

There are 1,361 source title cells, 187 duplicate cells collapsed by exact
case-insensitive title within the same level, 1,174 level-specific title
entries and 858 distinct normalized title strings. The PDF's physical page
numbers are preserved. The editor deliberately did not infer a level from
the inconsistent 11.1 header on PDF page 145 or its continuation; the
remaining mixed level/minor/honours tables are not counted. Source title
spellings and footnote markers are kept as printed, with whitespace collapsed.
Readers must consult relevant handbook notes and updated regulatory sources.

The dataset does **not** claim that any institution offers those courses,
that an approval is current, that applications are open or that the same
name at another level is equivalent. The nomenclature table does not
provide institution-specific fees, admission eligibility, exam requirements,
duration or career outcomes. It is displayed in a separate source-only
title explorer at `/official-technical-course-nomenclature`, with
server-side 24-row pagination; no generic Course or CollegeCourse relations
are manufactured and no MongoDB writes are performed.

## Reproducibility

* Official PDF SHA-256: `153d54816f2cf11489218e239113544e8d49b73680009688baa7dc4880636051`.
* Canonical JSON SHA-256: `b104bb538363375f5a138dd9c568ac028f9ea379bc2ee0c938a0f6a5a3b9d5f5`.
* The offline extractor requires PyMuPDF (reviewed 1.26.6), exact PDF
  checksum, physical page/column bounds and expected source-cell counts.
  It refuses a different PDF rather than extrapolating.
* The JSON schema and digest are pinned before serving.

    python scripts/extract-aicte-technical-nomenclature.py reviewed-APH.pdf /tmp/aicte-preview.json
    cmp /tmp/aicte-preview.json data/verified/aicte-aph-2024-27-technical-nomenclature.json
    node node_modules/vitest/vitest.mjs run tests/unit/lib/official-aicte-technical-nomenclature.test.ts --maxWorkers=1

An updated edition or correction needs separate review. Source PDF is
linked, not redistributed by this patch.
