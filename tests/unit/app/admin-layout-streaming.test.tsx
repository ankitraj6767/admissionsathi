import { describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ staff: vi.fn(), badges: vi.fn(), settings: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requireStaffPage: mock.staff }));
vi.mock('@/services/admin/dashboard.service', () => ({ getAdminBadgeCounts: mock.badges }));
vi.mock('@/services/settings.service', () => ({ getSettings: mock.settings }));
vi.mock('@/components/admin/admin-shell', () => ({ AdminShell: () => null }));

import AdminLayout, { metadata } from '@/app/admin/layout';
import { DEFAULT_BRANDING } from '@/lib/branding';

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => { resolve = done; });
    return { promise, resolve };
}
const actor = { id: 'private-id', name: 'Fixture', email: 'private@example.invalid', roles: ['lead_manager'], permissions: ['lead.read'] };

describe('admin layout authorization and optional shell data', () => {
    it('does not delay shell on pending badge/settings reads, serializes only sanitized presentation promises', async () => {
        const badges = deferred<{ newLeads: number; pendingReviews: number; draftContent: number }>();
        const settings = deferred<Record<string, unknown>>();
        mock.staff.mockResolvedValue(actor);
        mock.badges.mockReturnValue(badges.promise);
        mock.settings.mockReturnValue(settings.promise);
        const element = await AdminLayout({ children: <p>Authorized content</p> });
        expect(element.props.actor).toEqual({ name: 'Fixture', roles: ['lead_manager'], permissions: ['lead.read'] });
        expect(mock.badges).toHaveBeenCalledExactlyOnceWith({ leads: true, reviews: false, articles: false });
        expect(element.props.children.props.children).toBe('Authorized content');
        badges.resolve({ newLeads: 2, pendingReviews: 0, draftContent: 0 });
        settings.resolve({ 'site.name': 'Configured fixture', password: 'private' });
        expect(await element.props.badges).toEqual({ newLeads: 2, pendingReviews: 0, draftContent: 0 });
        expect(await element.props.branding).toEqual({ ...DEFAULT_BRANDING, name: 'Configured fixture' });
    });

    it('checks the live staff guard before shell data and keeps private metadata database independent', async () => {
        mock.staff.mockRejectedValueOnce(new Error('DENIED'));
        await expect(AdminLayout({ children: null })).rejects.toThrow('DENIED');
        expect(mock.badges).not.toHaveBeenCalled();
        expect(mock.settings).not.toHaveBeenCalled();
        expect(metadata.robots).toEqual({ index: false, follow: false });
    });

    it('skips ambient counts when none of their permissions are present', async () => {
        mock.staff.mockResolvedValue({ ...actor, permissions: ['exam.read'] });
        mock.settings.mockResolvedValue({});
        const element = await AdminLayout({ children: null });
        expect(element.props.badges).toBeNull();
        expect(mock.badges).not.toHaveBeenCalled();
        expect(await element.props.branding).toEqual(DEFAULT_BRANDING);
    });
});
