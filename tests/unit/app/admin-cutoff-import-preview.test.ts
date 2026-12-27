import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ guard: vi.fn(), unmatched: vi.fn(), commit: vi.fn(), audit: vi.fn(), path: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermission: mocks.guard }));
vi.mock('@/services/predictor.service', () => ({ findUnmatchedCollegeNames: mocks.unmatched, importCutoffDataset: mocks.commit, applyDatasetState: vi.fn(), removeDataset: vi.fn() }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('@/lib/revalidate', () => ({ invalidateTags: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.path }));
import { validateCutoffImportAction } from '@/actions/admin/cutoff.actions';
const request = {
    predictorId: 'fixture', year: 2025, name: 'Fixture import',
    columnMapping: { collegeName: 'College', branchName: 'Branch', category: 'Category', closingRank: 'Rank', annualFee: 'Fee' },
    rows: [
        { College: 'Good', Branch: 'B.Tech', Category: 'General', Rank: '100', Fee: '1,00,000' },
        { College: 'Invalid', Branch: 'B.Tech', Category: 'General', Rank: '100', Fee: '-1' },
        { College: 'Absent metric', Branch: 'B.Tech', Category: 'General', Rank: ' ', Fee: '' },
    ],
};
beforeEach(() => { vi.resetAllMocks(); mocks.guard.mockResolvedValue({ id: 'staff' }); mocks.unmatched.mockResolvedValue([]); });
describe('cutoff preview shared validated rows', () => {
    it('counts only valid rows and checks college links only for those; never writes', async () => {
        const result = await validateCutoffImportAction(request);
        expect(result).toMatchObject({ ok: true, data: { totalRows: 3, validRows: 1, invalidRows: 2,
            sample: [{ collegeName: 'Good', closingRank: 100, quota: 'All India', round: 1 }],
            issues: [{ row: 3, message: 'Annual fee must be at least 0' }, { row: 4, message: 'No closing metric' }] } });
        expect(mocks.guard).toHaveBeenCalledExactlyOnceWith('cutoff.import');
        expect(mocks.unmatched).toHaveBeenCalledExactlyOnceWith(['Good']);
        expect(mocks.commit).not.toHaveBeenCalled(); expect(mocks.audit).not.toHaveBeenCalled();
    });
    it('rejects missing mapping before lookup', async () => {
        expect(await validateCutoffImportAction({ ...request, columnMapping: { collegeName: 'College' } })).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mocks.unmatched).not.toHaveBeenCalled();
    });
});
