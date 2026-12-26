import { assessDecisionCandidate, DECISION_CRITERIA, type DecisionWorksheet } from '@/lib/college-decision';

/** RFC-style CSV quoting with spreadsheet formula-injection neutralisation for
 * human-entered labels and notes. Numeric weights/ratings are generated here. */
export function decisionCsvCell(value: string | number): string {
    let text = String(value);
    if (typeof value === 'string' && /^[=+\-@]/.test(text.replace(/^[\s\u0000-\u001f\u007f\ufeff]+/, ''))) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
}

/** A local private worksheet snapshot, not a public college comparison,
 * automated recommendation or admission forecast. Evidence notes (including
 * zero-weight criteria) are omitted by default and require explicit inclusion. */
export interface DecisionCsvOptions {includeNotes?:boolean;}
export function buildDecisionCsv(state: DecisionWorksheet, {includeNotes=false}:DecisionCsvOptions={}): string {
    const rows: (string | number)[][] = [
        ['Candidate', 'Public college slug (if selected)', 'My criterion', 'Priority weight (0–3)',
            'My rating (1–5; blank means unknown)', ...(includeNotes?['My evidence or question']:[]),
            'Complete weighted fit (out of 5; blank until fully rated)', 'Rated active priorities'],
    ];
    for (const candidate of state.candidates) {
        const assessment = assessDecisionCandidate(candidate, state.weights);
        for (const criterion of DECISION_CRITERIA) {
            rows.push([
                candidate.name, candidate.catalogueSlug ?? '', criterion.label, state.weights[criterion.id],
                candidate.ratings[criterion.id] ?? '', ...(includeNotes?[candidate.notes[criterion.id]]:[]),
                assessment.score === null ? '' : assessment.score.toFixed(1), `${assessment.ratedCount}/${assessment.activeCount}`,
            ]);
        }
    }
    return rows.map((row) => row.map(decisionCsvCell).join(',')).join('\r\n') + '\r\n';
}

export function downloadDecisionCsv(state: DecisionWorksheet, {includeNotes=false}:DecisionCsvOptions={}): void {
    if (state.candidates.length === 0) return;
    // BOM lets spreadsheet apps open Unicode names and scripts reliably.
    const blob = new Blob(['\ufeff', buildDecisionCsv(state,{includeNotes})], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    try {
        anchor.href = url;
        anchor.download = includeNotes?'admission-sathi-private-choice-worksheet-with-notes.csv':'admission-sathi-private-choice-worksheet-without-notes.csv';
        document.body.appendChild(anchor);
        anchor.click();
    } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}
