import { PassThrough } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ require: vi.fn(), list: vi.fn(), count: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: mock.require }));
vi.mock('@/services/admin/crud.service', () => ({ listResourceDocs: mock.list, countByStatus: mock.count }));
vi.mock('@/components/admin/data-table', () => ({ DataTable: () => <p>Authorized records loaded</p> }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ children, href }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href}>{children}</a> }));

import AdminResourceListPage from '@/app/admin/[resource]/page';

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => { resolve = done; });
    return { promise, resolve };
}

const result = { items: [], page: 1, pageSize: 20, totalPages: 1, total: 0, hasNext: false, hasPrev: false };
const args = { params: Promise.resolve({ resource: 'colleges' }), searchParams: Promise.resolve({}) };

beforeEach(() => {
    mock.require.mockReset();
    mock.list.mockReset();
    mock.count.mockReset();
    mock.require.mockResolvedValue({ id: 'staff', permissions: ['college.read'] });
});

describe('admin list streaming', () => {
    it('renders the authorized route heading and loading states before either query resolves', async () => {
        const list = deferred<typeof result>();
        const counts = deferred<Record<string, number>>();
        mock.list.mockReturnValue(list.promise);
        mock.count.mockReturnValue(counts.promise);
        const tree = await AdminResourceListPage(args);
        let html = '';
        const out = new PassThrough();
        out.on('data', (chunk) => { html += chunk.toString(); });
        const finished = new Promise<void>((resolve, reject) => {
            out.on('end', resolve);
            out.on('error', reject);
        });
        const started = performance.now();
        const stream = renderToPipeableStream(<html><body>{tree}</body></html>, {
            bootstrapScripts: ['/test-bootstrap.js'],
            onShellReady() { stream.pipe(out); },
            onShellError(error) { out.destroy(error as Error); },
            onError(error) { out.destroy(error as Error); },
        });
        try {
            await vi.waitFor(() => expect(html).toContain('Loading records'), { timeout: 2500, interval: 5 });
            const firstMs = performance.now() - started;
            expect(html).toContain('Colleges');
            expect(html).not.toContain('Authorized records loaded');
            expect(mock.require).toHaveBeenCalledExactlyOnceWith('college.read');

            // Model a slower optional count query. The row table must be visible
            // without waiting for the unrelated status aggregate.
            await new Promise((resolve) => setTimeout(resolve, 40));
            list.resolve(result);
            await vi.waitFor(() => expect(html).toContain('Authorized records loaded'), { timeout: 2500, interval: 5 });
            const rowsMs = performance.now() - started;
            expect(html).not.toContain('All records');

            await new Promise((resolve) => setTimeout(resolve, 200));
            counts.resolve({ published: 2 });
            await finished;
            const allMs = performance.now() - started;
            expect(html).toContain('All records');
            console.info('Admin streaming fixture (40ms list + independent 240ms counts):', {
                firstShellMs: Math.round(firstMs), rowsMs: Math.round(rowsMs), completeMs: Math.round(allMs),
            });
        } finally {
            list.resolve(result);
            counts.resolve({});
        }
    }, 5000);

    it('does not start a data query before the live permission check is allowed', async () => {
        const guard = deferred<{ id: string; permissions: string[] }>();
        mock.require.mockReturnValue(guard.promise);
        const view = AdminResourceListPage(args);
        await Promise.resolve();
        await Promise.resolve();
        expect(mock.list).not.toHaveBeenCalled();
        expect(mock.count).not.toHaveBeenCalled();
        guard.resolve({ id: 'staff', permissions: ['college.read'] });
        await view;
        // The data components are still unrendered; the authorized tree can be
        // handed to the RSC renderer immediately.
        expect(mock.list).not.toHaveBeenCalled();
        expect(mock.count).not.toHaveBeenCalled();
    });
});
