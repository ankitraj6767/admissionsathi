export const INBOX_PAGE_SIZE = 40;
export const INBOX_MAX_PAGE = 200;
export type InboxView = 'all' | 'unread';

export function inboxPage(value: unknown): number {
    return typeof value === 'string' && /^\d{1,3}$/.test(value)
        ? Math.max(1, Math.min(INBOX_MAX_PAGE, Number(value))) : 1;
}

export function isInboxPage(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= INBOX_MAX_PAGE;
}

export function inboxView(value: unknown): InboxView {
    return value === 'unread' ? 'unread' : 'all';
}

export function inboxHref(page: number, view: InboxView): string {
    const params = new URLSearchParams();
    if (view === 'unread') params.set('view', 'unread');
    if (page > 1) params.set('page', String(page));
    const query = params.toString();
    return '/dashboard/notifications' + (query ? '?' + query : '');
}
