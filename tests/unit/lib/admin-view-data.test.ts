import { describe, expect, it } from 'vitest';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { adminListProjection, adminListViewRow, adminDetailProjection, adminDetailViewSnapshot, adminFormViewSnapshot } from '@/lib/admin/view-data';

const id = '507f1f77bcf86cd799439011';
describe('admin client view data policy', () => {
    it('list includes only declared visible columns and does not serialize hidden booking contacts, meeting passcode or notes', () => {
        const resource = ADMIN_RESOURCES.counselling;
        const row = { _id: id, reference: 'BK261200001', studentName: 'Fixture', counsellorName: 'Counsellor', type: 'career', status: 'confirmed', scheduledAt: '2026-12-26T08:00:00Z', email: 'fixture-private-email', phone: 'fixture-private-phone', meetingLink: 'https://meet.example.org/?pwd=fixture-private-secret', internalNotes: 'fixture-private-note', reservationRevision: 'fixture-private-revision', studentSummary: 'fixture-private-summary' };
        expect(adminListProjection(resource)).toEqual({ _id: 1, reference: 1, studentName: 1, counsellorName: 1, type: 1, scheduledAt: 1, status: 1 });
        const view = adminListViewRow(resource, row);
        expect(view).toMatchObject({ _id: id, reference: row.reference, studentName: row.studentName, status: row.status });
        expect(JSON.stringify(view)).not.toContain('fixture-private');
        // A single authorized detail still exposes its explicitly configured
        // meeting field; this is deliberately not an authorization change.
        expect(adminDetailViewSnapshot(resource, row)).toMatchObject({ meetingLink: row.meetingLink, internalNotes: row.internalNotes });
        expect(adminDetailViewSnapshot(resource, row)).not.toHaveProperty('reservationRevision');
    });
    it('avoids broad user lists and form payloads containing hidden credential/owner/profile metadata', () => {
        const user = ADMIN_RESOURCES.users;
        const row = { _id: id, name: 'User', email: 'user@example.invalid', phone: '9876500000', roles: ['student'], status: 'active', passwordHash: 'fixture-secret-hash', passwordReset: { tokenHash: 'fixture-secret-token' }, emailVerification: { tokenHash: 'fixture-secret-verification' }, profile: { dateOfBirth: 'fixture-private-dob' }, consent: { ipHash: 'fixture-private-ip' }, credentialVersion: 9, adminAccessRevision: 7, extraPermissions: ['lead.read'], deniedPermissions: [] };
        const list = adminListViewRow(user, row);
        expect(list.roles).toEqual(['student']);
        expect(list).not.toHaveProperty('phone');
        expect(list).not.toHaveProperty('extraPermissions');
        const detail = adminDetailViewSnapshot(user, row);
        const form = adminFormViewSnapshot(user, row);
        expect(detail).toMatchObject({ _id: id, phone: row.phone, extraPermissions: ['lead.read'] });
        expect(form).toMatchObject({ phone: row.phone, extraPermissions: ['lead.read'] });
        expect(form).not.toHaveProperty('_id');
        for (const payload of [list, detail, form, adminDetailProjection(user)]) {
            expect(JSON.stringify(payload)).not.toMatch(/fixture-secret|fixture-private|credentialVersion|adminAccessRevision|passwordHash|passwordReset|emailVerification/);
        }
    });
    it('preserves nested editable field and list shapes without siblings or malformed object payloads', () => {
        const resource = ADMIN_RESOURCES.colleges;
        const row = { _id: id, name: 'Campus', status: 'published', updatedAt: '2026-12-25T00:00:00Z', city: id, cityName: 'City', feeRange: { min: 100, max: 200, hidden: 'fixture-private-fee' }, contact: { website: 'https://campus.example.org', hidden: 'fixture-private-contact' }, seo: { title: 'Title', description: 'Description', hidden: 'fixture-private-seo' }, logo: { url: '/logo.png', alt: 'Logo', mediaId: id, hidden: 'fixture-private-image' }, gallery: [{ kind: 'image', url: '/gallery.png', displayOrder: 1, hidden: 'fixture-private-gallery' }] };
        const list = adminListViewRow(resource, row);
        expect(list.feeRange).toEqual({ min: 100 });
        const form = adminFormViewSnapshot(resource, row);
        expect(form).toMatchObject({ feeRange: { min: 100, max: 200 }, contact: { website: row.contact.website }, seo: { title: 'Title', description: 'Description' }, logo: { url: '/logo.png', alt: 'Logo', mediaId: id }, gallery: [{ kind: 'image', url: '/gallery.png', displayOrder: 1 }] });
        expect(JSON.stringify(form)).not.toContain('fixture-private');
        expect(adminDetailViewSnapshot(resource, row)).toMatchObject({ updatedAt: row.updatedAt, cityName: 'City' });
        expect(adminListViewRow(ADMIN_RESOURCES.users, { _id: id, email: { token: 'fixture-private-token' }, roles: ['student', { private: 'fixture-private-role' }] })).toEqual({ _id: id, roles: ['student'] });
    });
    it('never expands the projection to search fields or raw parent objects that are not displayed', () => {
        expect(adminListProjection(ADMIN_RESOURCES.users)).not.toHaveProperty('phone');
        expect(adminListProjection(ADMIN_RESOURCES.colleges)).not.toHaveProperty('feeRange');
        expect(adminDetailProjection(ADMIN_RESOURCES.colleges)).toMatchObject({ 'feeRange.min': 1, 'feeRange.max': 1, 'seo.title': 1, cityName: 1, updatedAt: 1 });
        expect(adminDetailProjection(ADMIN_RESOURCES.colleges)).not.toHaveProperty('contact');
    });
});
