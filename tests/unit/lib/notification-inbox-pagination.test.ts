import { describe, expect, it } from 'vitest';
import { inboxHref, inboxPage, inboxView, isInboxPage, INBOX_MAX_PAGE } from '@/lib/notification-inbox-pagination';

describe('bounded owner inbox query', () => {
    it.each([undefined, null, '0', '-2', '2.5', '1e2', ['2'], 2, '1234567890'])('normalizes invalid page %j', value => expect(inboxPage(value)).toBe(1));
    it('bounds page values and generates only exact view/page keys', () => {
        expect(inboxPage('999')).toBe(INBOX_MAX_PAGE);
        expect(inboxPage('25')).toBe(25);
        expect(isInboxPage(0)).toBe(false);
        expect(isInboxPage(201)).toBe(false);
        expect(isInboxPage('2')).toBe(false);
        expect(inboxView(['unread'])).toBe('all');
        expect(inboxView('unread')).toBe('unread');
        expect(inboxView('private-owner')).toBe('all');
        expect(inboxHref(1,'all')).toBe('/dashboard/notifications');
        expect(inboxHref(2,'all')).toBe('/dashboard/notifications?page=2');
        expect(inboxHref(1,'unread')).toBe('/dashboard/notifications?view=unread');
        expect(inboxHref(2,'unread')).toBe('/dashboard/notifications?view=unread&page=2');
    });
});
