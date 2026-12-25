import { describe, expect, it } from 'vitest';
import { followUpRows, followUpWindows, parseFollowUpQuery, permittedFollowUpScopes } from '@/lib/admin/follow-up-queue';
const id = '507f1f77bcf86cd799439011';
describe('follow-up queue policy', () => {
    it('honors independently granted lead and counselling scope', () => {
        const lead = { roles: ['lead_manager'], permissions: ['lead.read'] };
        const booking = { roles: ['counsellor'], permissions: ['counselling.read'] };
        expect(permittedFollowUpScopes(lead).map(x => x.key)).toEqual(['leads']);
        expect(parseFollowUpQuery({ family: 'bookings' }, lead)).toBeNull();
        expect(parseFollowUpQuery({ family: 'leads', filter: 'requested' }, lead)).toBeNull();
        expect(parseFollowUpQuery({}, booking)).toEqual({ family: 'bookings', filter: 'requested' });
        expect(() => permittedFollowUpScopes({ roles: ['student'], permissions: ['lead.read'] })).toThrow();
    });
    it('uses the exact IST midnight boundary even when UTC is previous day', () => {
        const now = new Date('2026-12-25T18:29:59.999Z');
        expect(followUpWindows(now).nextMidnight.toISOString()).toBe('2026-12-25T18:30:00.000Z');
        expect(followUpWindows(new Date('2026-12-25T18:30:00.000Z')).nextMidnight.toISOString()).toBe('2026-12-26T18:30:00.000Z');
    });
    it('excludes raw names, phones, meeting links, notes and invalid references', () => {
        const input = { _id: id, status: 'requested', reference: 'private-email@example.org', email: 'private-email@example.org', phone: 'private-phone', studentName: 'private-name', meetingLink: 'private-link', internalNotes: 'private-note' };
        const [row] = followUpRows('bookings', [input]);
        expect(row).toMatchObject({ status: 'requested', assigned: false, href: '/admin/counselling/' + id, contactConsent: 'not_applicable' });
        expect(JSON.stringify(row)).not.toContain('private');
    });
    it('shows duplicate, consent and dated facts without inferring authorization', () => {
        const [row] = followUpRows('leads', [{ _id: id, reference: 'AS261200001', status: 'follow_up', priority: 'urgent', assigned: true, duplicate: true, consent: false, followUpAt: new Date('2026-12-25T00:00:00Z') }]);
        expect(row).toMatchObject({ status: 'follow_up', reference: 'AS261200001', assigned: true, duplicate: true, contactConsent: 'not_recorded', followUpAt: '2026-12-25T00:00:00.000Z' });
    });
});
