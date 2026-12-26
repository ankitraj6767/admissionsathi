import { isPlanDate, PLAN_STATUSES, PLAN_STEPS, sortPlans, type PlanItem } from './admission-planner';

export type ChecklistSummaryOptions = { includeDates: boolean; includeStatus: boolean };
/** Plain text only. Remove line/control and direction-mark injection from user-entered labels. */
function singleLine(value: string): string {
    return value.replace(/[\p{Cc}\p{Bidi_Control}\u2028\u2029]/gu, ' ').replace(/\s+/gu, ' ').trim();
}

export function buildPlannerChecklistSummary(items: PlanItem[], selected: ReadonlySet<string>, options: ChecklistSummaryOptions): string | null {
    const plans = sortPlans(items.filter(item => selected.has(item.id)));
    if (!plans.length || plans.length !== selected.size || new Set(plans.map(item => item.id)).size !== plans.length) return null;
    const sections = plans.map((item, index) => {
        const completed = new Set(item.completed);
        const done = PLAN_STEPS.filter(step => completed.has(step.id)).length;
        const lines = [
            `${index + 1}. ${singleLine(item.college)}`,
            ...(item.programme ? [`Programme: ${singleLine(item.programme)}`] : []),
            ...(options.includeStatus ? [`Self-recorded status: ${PLAN_STATUSES.find(status => status.id === item.status)?.label ?? 'Not recorded'}`] : []),
            ...(options.includeDates ? [`Personal target date: ${isPlanDate(item.targetDate) ? item.targetDate : 'Not set'}`] : []),
            `Self-recorded checklist: ${done}/${PLAN_STEPS.length} complete`,
            ...PLAN_STEPS.map(step => `[${completed.has(step.id) ? 'x' : ' '}] ${step.label}`),
        ];
        return lines.join('\n');
    });
    return [
        'ADMISSION SATHI — PERSONAL APPLICATION CHECKLIST',
        'Self-recorded planning progress only; not an official application status, deadline, eligibility or document requirement list.',
        'Confirm dates, required documents and submission steps on each institution’s official portal.',
        'Private offline copy. Review before sharing. This snapshot does not update automatically.',
        ...sections,
    ].join('\n\n') + '\n';
}

/** Create only the explicitly reviewed text, with a fixed filename and no remote destination. */
export function downloadPlannerChecklistSummary(text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    try {
        anchor.href = url;
        anchor.download = 'admission-sathi-personal-checklists.txt';
        document.body.appendChild(anchor);
        anchor.click();
    } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}
