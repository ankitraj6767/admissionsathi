# Source-only official exam catalogue

Route `/official-exam-catalogue` shows the seventeen reviewed expansion manifests, **576 distinct exam/selection-test identities, 855 separately counted milestones, 272 course association candidates and 410 contextual institution references**. These figures are source-only and do not represent published canonical exams, successful imports, institutional eligibility or active admissions. Initial national exam seed records are separate. Source references do not create canonical exam pages, live course links or acceptance counts.

The read-only route validates manifest schemas, unique cross-cohort identity/alias keys, exact per-exam issuer hosts, strict HTTPS/no credentials or query parameters, source-pinned relationships, exact calendar date/time precision, ordering and edition windows. CUET PG uses the pre-existing explicit core issuer mapping, not an arbitrary fallback. It imports no database repository or importer code. There is no user-controlled source payload.

Search is bounded at 80 characters, uses name, exact short name/alias, slug or issuer, and rejects URL/email, control text and repeated query parameters. Filters are allowlisted exact level, category and source-edition year; pagination is 24 records server-side with deterministic bounded pages. The HTML contains only the chosen page; full manifests are not sent as client props. Filter and pagination variants are noindex, canonical base. Official external links use noopener/noreferrer and name the issuer role; programme/institution references are contextual text, not guessed canonical links. Date-only milestone values never gain invented times. Source review dates and explicit historical/tentative notices remain visible; there is no inferred current open/closed status.

Verification:
```bash
node --conditions=react-server --import tsx --test scripts/official-exam-catalogue.test.mjs
npx vitest run tests/unit/app/official-exam-catalogue-page.test.tsx
```

This preview complements rather than replaces `/exams`; publishing canonical records requires the reviewed serial database-import workflow separately.
