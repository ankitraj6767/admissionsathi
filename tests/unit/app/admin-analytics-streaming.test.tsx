import { PassThrough } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
    guard: vi.fn(), counts: vi.fn(), statuses: vi.fn(), trend: vi.fn(), sources: vi.fn(),
    events: vi.fn(), pageViews: vi.fn(), topPages: vi.fn(), oldOverview: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: mock.guard }));
vi.mock('@/services/admin/analytics-summary.service', () => ({ getAnalyticsFunnelCounts: mock.counts }));
vi.mock('@/services/analytics.service', () => ({ getEventCounts: mock.events, getEventTrend: mock.pageViews, getTopPages: mock.topPages, getDashboardOverview: mock.oldOverview }));
vi.mock('@/db/repositories/lead.repository', () => ({ leadCountsByStatus: mock.statuses, leadTrend: mock.trend, leadCountsBySource: mock.sources }));
vi.mock('@/components/admin/dashboard-charts-lazy', () => ({ EventBarChart: () => null, LeadTrendChart: () => null, SourceBreakdownChart: () => null }));
import AdminAnalyticsPage from '@/app/admin/analytics/page';

beforeEach(() => {
    vi.resetAllMocks();
    mock.guard.mockResolvedValue({});
    mock.counts.mockResolvedValue({ searches: 11, predictorSessions: 23, bookings: 4 });
    mock.statuses.mockResolvedValue({ new: 8, converted: 2 });
    mock.trend.mockResolvedValue([]); mock.sources.mockResolvedValue([]);
    mock.events.mockResolvedValue([]); mock.pageViews.mockResolvedValue([{ date: '2026-12-01', count: 6 }]); mock.topPages.mockResolvedValue([]);
});

describe('admin analytics delivery', () => {
    it('never loads old dashboard counts; shares statuses and streams the funnel independently of top pages', async () => {
        let finishPages!: (rows: []) => void;
        mock.topPages.mockReturnValue(new Promise<[]>((resolve) => { finishPages = resolve; }));
        const tree = await AdminAnalyticsPage();
        expect(mock.oldOverview).not.toHaveBeenCalled();
        expect(mock.statuses).toHaveBeenCalledOnce();
        expect(mock.guard).toHaveBeenCalledExactlyOnceWith('analytics.view');

        const out = new PassThrough();
        let html = '';
        out.on('data', chunk => { html += chunk.toString(); });
        const complete = new Promise<void>((resolve, reject) => { out.on('end', resolve); out.on('error', reject); });
        const stream = renderToPipeableStream(<html><body>{tree}</body></html>, {
            bootstrapScripts: ['/test-bootstrap.js'],
            onShellReady() { stream.pipe(out); },
            onShellError(error) { out.destroy(error as Error); },
            onError(error) { out.destroy(error as Error); },
        });
        try {
            await vi.waitFor(() => expect(html).toContain('Loading top pages'));
            await vi.waitFor(() => expect(html).toContain('Predictor runs'));
            expect(html).toContain('Conversion rate');
            expect(html).not.toContain('No public page views recorded yet');
            finishPages([]);
            await complete;
            expect(html).toContain('No public page views recorded yet');
        } finally { finishPages([]); }
    });

    it('does not start aggregate reads after denied authorization', async () => {
        mock.guard.mockRejectedValueOnce(new Error('DENIED'));
        await expect(AdminAnalyticsPage()).rejects.toThrow('DENIED');
        for (const load of [mock.counts, mock.statuses, mock.trend, mock.sources, mock.events, mock.pageViews, mock.topPages]) expect(load).not.toHaveBeenCalled();
    });
    it('renders only canonical public rows even for an analytics-only role receiving contaminated legacy data', async () => {
        mock.guard.mockResolvedValue({ roles: ['exam_manager'], permissions: ['analytics.view'] });
        mock.topPages.mockResolvedValue([
            { _id: '/admin/users/synthetic-private-id', count: 99 },
            { _id: '/%61dmin/users/encoded-id', count: 80 },
            { _id: '/dashboard/saved', count: 70 },
            { _id: '/colleges/fixture?synthetic-secret', count: 60 },
            { _id: '/colleges/fixture', count: 4 },
        ]);
        const tree = await AdminAnalyticsPage();
        const out = new PassThrough(); let html = '';
        out.on('data', chunk => { html += chunk.toString(); });
        const complete = new Promise<void>((resolve, reject) => { out.on('end', resolve); out.on('error', reject); });
        const stream = renderToPipeableStream(<html><body>{tree}</body></html>, {
            onShellReady() { stream.pipe(out); },
            onShellError(error) { out.destroy(error as Error); },
            onError(error) { out.destroy(error as Error); },
        });
        await complete;
        expect(mock.guard).toHaveBeenCalledWith('analytics.view');
        expect(html).toContain('/colleges/fixture');
        for (const secret of ['synthetic-private-id', 'encoded-id', '/dashboard/saved', 'synthetic-secret']) expect(html).not.toContain(secret);
    });
});
