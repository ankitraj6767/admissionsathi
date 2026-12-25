import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ event: vi.fn(), events: vi.fn(), search: vi.fn() }));
vi.mock('@/db/repositories/system.repository', () => ({ createAnalyticsEvent: mocks.event, createAnalyticsEvents: mocks.events, createSearchQueries: mocks.search }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn() } }));
import { recordAnalyticsEvent, recordAnalyticsEvents } from '@/services/analytics-collector.service';
describe('intake analytics storage', () => {
    it('drops receipt/actor/browser/CRM identities even for stale clients or direct callers', async () => {
        const payload = { name: 'counselling_form_submit', properties: { source: 'homepage_counselling_form', reference: 'PRIVATE_REF', email: 'PRIVATE_EMAIL' }, userId: '507f1f77bcf86cd799439011', anonymousId: 'PRIVATE_ANON', sessionId: 'PRIVATE_SESSION', entityId: 'PRIVATE_ID', path: '/contact?PRIVATE_TOKEN', referrer: 'https://example.test/private?PRIVATE_REF' };
        await recordAnalyticsEvent(payload);
        await recordAnalyticsEvents([payload, { ...payload, name: 'booking_created', properties: { type: 'college', reference: 'PRIVATE_BOOKING' } }]);
        expect(mocks.event).toHaveBeenCalledWith({ name: 'counselling_form_submit', properties: { source: 'homepage_counselling_form' } });
        expect(mocks.events).toHaveBeenCalledWith([{ name: 'counselling_form_submit', properties: { source: 'homepage_counselling_form' } }, { name: 'booking_created', properties: { type: 'college' } }]);
        expect(JSON.stringify([mocks.event.mock.calls, mocks.events.mock.calls])).not.toContain('PRIVATE');
    });
});
