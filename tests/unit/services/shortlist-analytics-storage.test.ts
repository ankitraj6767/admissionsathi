import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ event: vi.fn(), events: vi.fn(), search: vi.fn() }));
vi.mock('@/db/repositories/system.repository', () => ({ createAnalyticsEvent: mocks.event, createAnalyticsEvents: mocks.events, createSearchQueries: mocks.search }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn() } }));
import { recordAnalyticsEvent, recordAnalyticsEvents } from '@/services/analytics-collector.service';
describe('shortlist aggregate analytics storage', () => {
    it('strips selected college, account, guest, session and note identifiers even for legacy direct callers', async () => {
        const payload = { name: 'college_compare', properties: { slug: 'PRIVATE_COLLEGE', count: 2, note: 'PRIVATE_NOTE' }, anonymousId: 'PRIVATE_ANON',
            userId: '507f1f77bcf86cd799439011', sessionId: 'PRIVATE_SESSION', entitySlug: 'PRIVATE_ENTITY', path: '/compare-colleges?colleges=PRIVATE' };
        await recordAnalyticsEvent(payload);
        await recordAnalyticsEvents([payload, { ...payload, name: 'college_save' }]);
        expect(mocks.event).toHaveBeenCalledWith({ name: 'college_compare', properties: { count: 2 } });
        expect(mocks.events).toHaveBeenCalledWith([{ name: 'college_compare', properties: { count: 2 } }, { name: 'college_save', properties: { type: 'college' } }]);
        expect(JSON.stringify([mocks.event.mock.calls, mocks.events.mock.calls])).not.toContain('PRIVATE');
    });
});
