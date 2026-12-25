import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import { loadMatchCatalogueReferences, listMatchedColleges } from '@/db/repositories/college-match.repository';
import { getCollegeMatchPageData } from '@/services/college-match.service';

vi.mock('@/db/repositories/college-match.repository', () => ({
    loadMatchCatalogueReferences: vi.fn(),
    listMatchedColleges: vi.fn(),
}));

const references = {
    disciplines: [{ id: 'category-id', value: 'engineering', label: 'Engineering' }],
    states: [{ id: 'state-id', value: 'delhi', label: 'Delhi' }, { id: 'other-state', value: 'bihar', label: 'Bihar' }],
    cities: [{ id: 'city-id', value: 'new-delhi', label: 'New Delhi', stateId: 'state-id' }],
    ownership: ['Government'],
};

beforeEach(() => {
    vi.mocked(loadMatchCatalogueReferences).mockResolvedValue(references);
    vi.mocked(listMatchedColleges).mockResolvedValue({
        total: 1,
        items: [{
            slug: 'college-a', name: 'Example Institution', cityName: 'New Delhi', stateName: 'Delhi', ownership: 'Government',
            isVerified: true, dataSourceNote: 'NIRF ranking reviewed, other profile metrics not verified.',
            feeRange: { min: 1000, max: 2000, currency: 'INR' },
        }],
    });
});

describe('college matcher page data', () => {
    it('returns public labels only on the untouched wizard', async () => {
        const data = await getCollegeMatchPageData({});
        expect(data.options.disciplines).toEqual([{ value: 'engineering', label: 'Engineering' }]);
        expect(data.options.cities).toEqual([{ value: 'new-delhi', label: 'New Delhi', state: 'delhi', stateLabel: 'Delhi' }]);
        expect(data.result).toBeNull();
        expect(listMatchedColleges).not.toHaveBeenCalled();
    });

    it('resolves catalogue preferences to exact reference IDs and reports unverified budget as unknown', async () => {
        const data = await getCollegeMatchPageData({ run: '1', discipline: 'engineering', state: 'delhi', city: 'new-delhi', ownership: 'Government', budget: '100000' });
        expect(listMatchedColleges).toHaveBeenCalledWith({
            disciplineId: 'category-id', stateId: 'state-id', cityId: 'city-id', ownership: 'Government', annualBudget: 100000,
        }, 1);
        expect(data.result?.colleges[0]).toMatchObject({ name: 'Example Institution', annualFee: null, budgetStatus: 'unknown' });
    });

    it('never silently broadens a search when city and state conflict or discipline is unavailable', async () => {
        const data = await getCollegeMatchPageData({ run: '1', discipline: 'unknown', state: 'bihar', city: 'new-delhi' });
        expect(data.issues).toHaveLength(2);
        expect(data.result).toBeNull();
        expect(listMatchedColleges).not.toHaveBeenCalled();
    });

    it('distinguishes catalogue read failure from zero matches', async () => {
        vi.mocked(listMatchedColleges).mockImplementationOnce(async () => {
            markReadFailure();
            return { items: [], total: 0 };
        });
        const data = await getCollegeMatchPageData({ run: '1' });
        expect(data.unavailable).toBe(true);
        expect(data.result).toBeNull();
    });
});
