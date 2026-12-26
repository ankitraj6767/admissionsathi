export const SAVED_PAGE_SIZE = 24;
export const SAVED_MAX_PAGE = 200;

export function savedPage(value: unknown): number {
    // Query params may be duplicated or contain arbitrary input; never let
    // them trigger a fractional, negative or unbounded database offset.
    return typeof value === 'string' && /^\d{1,3}$/.test(value)
        ? Math.max(1, Math.min(SAVED_MAX_PAGE, Number(value))) : 1;
}

export function isSavedPage(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= SAVED_MAX_PAGE;
}

export function savedPageHref(page: number): string {
    return page <= 1 ? '/dashboard/saved' : '/dashboard/saved?page=' + page;
}
