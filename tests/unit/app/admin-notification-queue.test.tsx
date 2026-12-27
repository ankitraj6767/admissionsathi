import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ guard: vi.fn(), report: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: mocks.guard }));
vi.mock('@/services/admin/notification-queue.service', () => ({ getAdminNotificationQueue: mocks.report }));
vi.mock('@/components/admin/admin-page-header', () => ({ AdminPageHeader: () => <h1>Notification queue</h1> }));
vi.mock('@/components/ui/intent-link', () => ({
    IntentLink: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a>,
}));
import AdminNotificationsPage from '@/app/admin/notifications/page';
const actor = { roles: ['admin'], permissions: ['notification.manage'] };
beforeEach(() => { vi.resetAllMocks(); mocks.guard.mockResolvedValue(actor); });
async function render(params: Record<string, string | undefined> = {}) {
    return renderToStaticMarkup(await AdminNotificationsPage({ searchParams: Promise.resolve(params) }));
}
describe('notification queue server view', () => {
    it('guards before loading queue', async () => {
        mocks.guard.mockRejectedValueOnce(new Error('Forbidden'));
        await expect(render()).rejects.toThrow('Forbidden');
        expect(mocks.report).not.toHaveBeenCalled();
    });
    it('shows true All count and preserves meaningful delivery/error labels under active filters', async () => {
        mocks.report.mockResolvedValue({
            status: 'ready', query: { state: 'sent', channel: 'email', page: 1 }, allTotal: 100, unknownCount: 1, counts: [{ _id: 'sent', count: 12 }],
            result: { total: 2, page: 1, totalPages: 1, pageSize: 25, items: [
                { _id: '1', state: 'sent', channel: 'email', event: 'booking', title: 'Notice', body: 'Body', attempts: 1, hasProviderReceipt: true, lastError: 'Manual review required' },
                { _id: '2', state: 'sent', channel: 'email', event: 'booking', title: 'Legacy notice', body: 'Body', attempts: 1, hasProviderReceipt: false },
            ] },
        });
        const html = await render({ state: 'sent', channel: 'email' });
        expect(mocks.guard).toHaveBeenCalledExactlyOnceWith('notification.manage');
        expect(mocks.report).toHaveBeenCalledWith(actor, { state: 'sent', channel: 'email' });
        expect(html).toContain('All 100'); expect(html).not.toContain('All 2');
        expect(html).toContain('sent 12'); expect(html).toContain('Unknown state 1');
        expect(html).toContain('Provider acceptance recorded (not recipient receipt)');
        expect(html).toContain('Sent state recorded; no provider acceptance reference on this record');
        expect(html).toContain('Manual review required');
        expect(html).toContain('Selected channel: email');
    });
    it('distinguishes invalid and unavailable queries from empty queue', async () => {
        mocks.report.mockResolvedValueOnce({ status: 'invalid' }).mockResolvedValueOnce({ status: 'unavailable' });
        expect(await render({ state: 'invalid' })).toContain('Invalid queue filters');
        const html = await render();
        expect(html).toContain('Notification queue unavailable');
        expect(html).not.toContain('Queue is empty');
    });
});
