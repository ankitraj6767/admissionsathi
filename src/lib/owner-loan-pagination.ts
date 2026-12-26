export const LOAN_SCENARIO_PAGE_SIZE = 40;
export const LOAN_ENQUIRY_PAGE_SIZE = 30;
export const LOAN_HISTORY_MAX_PAGE = 200;
export type LoanHistorySection = 'scenarios' | 'enquiries';
export type LoanHistoryPages = { scenarios: number; enquiries: number };

function pageNumber(value: unknown): number {
    return typeof value === 'string' && /^\d{1,3}$/.test(value)
        ? Math.max(1, Math.min(LOAN_HISTORY_MAX_PAGE, Number(value))) : 1;
}

export function loanHistoryPages(query?: { scenarios?: unknown; enquiries?: unknown }): LoanHistoryPages {
    return { scenarios: pageNumber(query?.scenarios), enquiries: pageNumber(query?.enquiries) };
}

export function isLoanHistoryPage(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= LOAN_HISTORY_MAX_PAGE;
}

/** The URLs contain only bounded page numbers; no financial inputs, reference
 * IDs or private record IDs. Keep the other section's current page. */
export function loanHistoryHref(current: LoanHistoryPages, section: LoanHistorySection, page: number): string {
    const next = { ...current, [section]: page };
    const query = new URLSearchParams();
    if (next.scenarios > 1) query.set('scenarios', String(next.scenarios));
    if (next.enquiries > 1) query.set('enquiries', String(next.enquiries));
    const search = query.toString();
    return '/dashboard/loans' + (search ? '?' + search : '') + '#loan-' + section;
}
