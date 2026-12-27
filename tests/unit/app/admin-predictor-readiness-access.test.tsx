import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SessionActor } from '@/lib/auth/rbac';

const mock = vi.hoisted(() => ({ guard: vi.fn(), detail: vi.fn(), readiness: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: mock.guard }));
vi.mock('@/services/admin/crud.service', () => ({
    getResourceDoc: mock.detail,
    countByStatus: vi.fn(async () => ({})),
    listResourceDocs: vi.fn(async () => ({ items: [], page: 1, pageSize: 20, totalPages: 1, total: 0 })),
}));
vi.mock('@/components/admin/predictor-readiness-panel', () => ({
    PredictorReadinessSection: () => { mock.readiness(); return <p>Authorized readiness panel</p>; },
}));
vi.mock('@/components/admin/resource-form-loader', () => ({ ResourceFormLoader: () => null }));
vi.mock('@/components/admin/admin-resource-readonly', () => ({ AdminResourceReadonly: () => null }));
vi.mock('@/components/admin/data-table', () => ({ DataTable: () => null }));
vi.mock('@/services/admin/publication-preflight.service', () => ({ publicationPublicRoute: vi.fn(), reviewPublication: vi.fn() }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));

import AdminResourceListPage from '@/app/admin/[resource]/page';
import AdminResourceEditPage from '@/app/admin/[resource]/[id]/page';

const actor = { id: 'test', name: 'Analyst', roles: ['analyst'], permissions: ['predictor.read'] } as SessionActor;
const params = Promise.resolve({ resource: 'predictors', id: '507f1f77bcf86cd799439011' });
const listArgs = { params: Promise.resolve({ resource: 'predictors' }), searchParams: Promise.resolve({}) };

beforeEach(() => {
    vi.clearAllMocks();
    mock.guard.mockResolvedValue(actor);
    mock.detail.mockResolvedValue({ name: 'Example predictor', slug: 'example', metric: 'rank', status: 'published', updatedAt: '2026-12-27' });
});

describe('admin predictor readiness entry points', () => {
    it('preserves predictor read permission, withholding readiness and dataset links from a reader without cutoff.import', async () => {
        const html = renderToStaticMarkup(await AdminResourceEditPage({ params }));
        const listHtml = renderToStaticMarkup(await AdminResourceListPage(listArgs));
        expect(mock.guard).toHaveBeenCalledWith('predictor.read');
        expect(html).not.toContain('Authorized readiness panel');
        expect(listHtml).not.toContain('Manage cutoff datasets');
        expect(mock.readiness).not.toHaveBeenCalled();
    });

    it('renders read-only readiness and import-management links only with both existing permissions', async () => {
        mock.guard.mockResolvedValue({ ...actor, permissions: ['predictor.read', 'cutoff.import'] });
        const html = renderToStaticMarkup(await AdminResourceEditPage({ params }));
        const listHtml = renderToStaticMarkup(await AdminResourceListPage(listArgs));
        expect(html).toContain('Authorized readiness panel');
        expect(mock.readiness).toHaveBeenCalledOnce();
        expect(listHtml).toContain('/admin/cutoff-datasets');
        expect(listHtml).toContain('Manage cutoff datasets');
    });
});
