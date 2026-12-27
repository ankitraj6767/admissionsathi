import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SessionActor } from '@/lib/auth/rbac';

const mock = vi.hoisted(() => ({ guard: vi.fn(), screenData: vi.fn(), inventory: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: mock.guard }));
vi.mock('@/services/predictor.service', () => ({ getCutoffDatasetScreenData: mock.screenData }));
vi.mock('@/components/admin/cutoff-import', () => ({ CutoffImport: () => <p>Existing cutoff management</p> }));
vi.mock('@/components/admin/historical-rank-inventory-panel', () => ({
    HistoricalRankInventorySection: () => { mock.inventory(); return <p>Authorized historical source inventory</p>; },
}));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
import AdminCutoffDatasetsPage from '@/app/admin/cutoff-datasets/page';

const actor = { roles: ['admin'], permissions: ['cutoff.import'] } as SessionActor;
beforeEach(() => {
    vi.clearAllMocks();
    mock.guard.mockResolvedValue(actor);
    mock.screenData.mockResolvedValue({ predictors: [], datasets: [] });
});

describe('cutoff-management inventory access', () => {
    it('preserves cutoff import access but withholds inventory from actors missing predictor.read', async () => {
        const html = renderToStaticMarkup(await AdminCutoffDatasetsPage());
        expect(mock.guard).toHaveBeenCalledExactlyOnceWith('cutoff.import');
        expect(html).toContain('Existing cutoff management');
        expect(html).not.toContain('Authorized historical source inventory');
        expect(html).not.toContain('id="historical-evidence-inventory"');
        expect(mock.inventory).not.toHaveBeenCalled();
    });
    it('renders separate inventory only with both existing permissions, without replacing the cutoff workflow', async () => {
        mock.guard.mockResolvedValue({ ...actor, permissions: ['cutoff.import', 'predictor.read'] });
        const html = renderToStaticMarkup(await AdminCutoffDatasetsPage());
        expect(html).toContain('Authorized historical source inventory');
        expect(html).toContain('id="historical-evidence-inventory"');
        expect(html).toContain('Existing cutoff management');
        expect(mock.inventory).toHaveBeenCalledOnce();
    });
    it('does not load data when route guard rejects', async () => {
        mock.guard.mockRejectedValueOnce(new Error('FORBIDDEN'));
        await expect(AdminCutoffDatasetsPage()).rejects.toThrow('FORBIDDEN');
        expect(mock.screenData).not.toHaveBeenCalled();
        expect(mock.inventory).not.toHaveBeenCalled();
    });
});
