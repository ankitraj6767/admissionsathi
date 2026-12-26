import { PassThrough } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ require: vi.fn(), summary: vi.fn(), breakdown: vi.fn(), board: vi.fn(), table: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: mock.require }));
vi.mock('@/services/admin/lead-admin.service', () => ({ getLeadSummary: mock.summary, getLeadBreakdown: mock.breakdown, getLeadBoardData: mock.board, getLeadTableData: mock.table }));
vi.mock('@/components/admin/lead-board', () => ({ LeadBoard: () => <p>Authorized CRM board</p> }));
vi.mock('@/components/admin/lead-table', () => ({ LeadTable: () => <p>Authorized CRM table</p> }));
vi.mock('@/components/admin/lead-toolbar', () => ({ LeadToolbar: () => <p>CRM controls</p> }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ children, href }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href}>{children}</a> }));

import AdminLeadsPage from '@/app/admin/leads/page';

const table = { result: { items: [], page: 1, pageSize: 25, totalPages: 1, total: 0 }, counsellors: [] };
function gate<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => { resolve = done; });
    return { promise, resolve };
}

beforeEach(() => {
    vi.resetAllMocks();
    mock.require.mockResolvedValue({ permissions: ['lead.read'] });
});

describe('CRM records delivery', () => {
    it('streams action-ready table before unrelated summary and breakdown, only loads requested view', async () => {
        const records = gate<typeof table>();
        const summary = gate<null>();
        const breakdown = gate<{ sources: null; counsellors: null }>();
        mock.table.mockReturnValue(records.promise);
        mock.summary.mockReturnValue(summary.promise);
        mock.breakdown.mockReturnValue(breakdown.promise);
        const tree = await AdminLeadsPage({ searchParams: Promise.resolve({ view: 'table' }) });
        expect(mock.require).toHaveBeenCalledExactlyOnceWith('lead.read');
        expect(mock.board).not.toHaveBeenCalled();
        expect(mock.table).toHaveBeenCalledOnce();
        const out = new PassThrough();
        let html = '';
        out.on('data', chunk => { html += chunk.toString(); });
        const done = new Promise<void>((resolve, reject) => { out.on('end', resolve); out.on('error', reject); });
        const stream = renderToPipeableStream(<html><body>{tree}</body></html>, {
            bootstrapScripts: ['/test-bootstrap.js'],
            onShellReady() { stream.pipe(out); },
            onShellError(error) { out.destroy(error as Error); },
            onError(error) { out.destroy(error as Error); },
        });
        try {
            await vi.waitFor(() => expect(html).toContain('Loading lead records'));
            records.resolve(table);
            await vi.waitFor(() => expect(html).toContain('Authorized CRM table'));
            expect(html).toContain('CRM controls');
            expect(html).not.toContain('Pipeline funnel');
            summary.resolve(null);
            breakdown.resolve({ sources: null, counsellors: null });
            await done;
            expect(html).toContain('Lead summary temporarily unavailable');
            expect(html).toContain('Source data temporarily unavailable');
            expect(html).not.toContain('No leads in the last 30 days');
        } finally {
            records.resolve(table); summary.resolve(null); breakdown.resolve({ sources: null, counsellors: null });
        }
    });

    it('never starts private CRM queries when the read permission is denied', async () => {
        mock.require.mockRejectedValue(new Error('DENIED'));
        await expect(AdminLeadsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow('DENIED');
        expect(mock.table).not.toHaveBeenCalled();
        expect(mock.board).not.toHaveBeenCalled();
        expect(mock.summary).not.toHaveBeenCalled();
        expect(mock.breakdown).not.toHaveBeenCalled();
    });
});
