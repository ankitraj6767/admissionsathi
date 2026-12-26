import { PassThrough } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ require: vi.fn(), panels: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requireStaffPage: mock.require }));
vi.mock('@/services/admin/operations-dashboard.service', () => ({ loadOperationsDashboardPanels: mock.panels }));
vi.mock('@/components/admin/dashboard-charts-lazy', () => ({ EventBarChart: () => <p>Events chart</p>, LeadTrendChart: () => null, SourceBreakdownChart: () => null }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ children, href }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href}>{children}</a> }));

import AdminDashboardPage from '@/app/admin/page';

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => { resolve = done; });
    return { promise, resolve };
}

beforeEach(() => {
    mock.require.mockReset(); mock.panels.mockReset();
    mock.require.mockResolvedValue({ id: 'staff', name: 'Reader', roles: ['staff'], permissions: ['analytics.view'] });
});

describe('admin dashboard independent streaming', () => {
    it('streams authorized dashboard heading and overview before analytics finish', async () => {
        const overview = deferred<{ searches: { total: number; zeroResults: number } }>();
        const analytics = deferred<{ events: []; topPages: [] }>();
        mock.panels.mockReturnValue({ overview: overview.promise, analytics: analytics.promise, content: Promise.resolve({}), crm: Promise.resolve({}) });
        const tree = await AdminDashboardPage();
        const out = new PassThrough();
        let html = '';
        out.on('data', (chunk) => { html += chunk.toString(); });
        const done = new Promise<void>((resolve, reject) => { out.on('end', resolve); out.on('error', reject); });
        const stream = renderToPipeableStream(<html><body>{tree}</body></html>, {
            bootstrapScripts: ['/test-bootstrap.js'],
            onShellReady() { stream.pipe(out); },
            onShellError(error) { out.destroy(error as Error); },
            onError(error) { out.destroy(error as Error); },
        });
        try {
            await vi.waitFor(() => expect(html).toContain('Loading platform overview'));
            expect(html).toContain('Command centre');
            expect(html).not.toContain('Loading student enquiry pipeline');
            expect(html).not.toContain('Loading content and calendar');
            overview.resolve({ searches: { total: 9, zeroResults: 2 } });
            await vi.waitFor(() => expect(html).toContain('Platform overview'));
            expect(html).not.toContain('Tracked events · last 30 days');
            analytics.resolve({ events: [], topPages: [] });
            await done;
            expect(html).toContain('Tracked events · last 30 days');
        } finally {
            overview.resolve({ searches: { total: 0, zeroResults: 0 } });
            analytics.resolve({ events: [], topPages: [] });
        }
    });

    it('does not start dashboard loaders when the staff guard denies', async () => {
        mock.require.mockRejectedValueOnce(new Error('DENIED'));
        await expect(AdminDashboardPage()).rejects.toThrow('DENIED');
        expect(mock.panels).not.toHaveBeenCalled();
    });
});
