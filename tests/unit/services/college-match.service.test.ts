import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import { loadMatchCatalogueReferences, listMatchedColleges } from '@/db/repositories/college-match.repository';
import { getCollegeMatchPageData } from '@/services/college-match.service';

vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load }));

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
    vi.clearAllMocks();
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
    it('keeps raw repository exceptions separate from healthy no matches, and preserves reference options if results fail', async () => {
        vi.mocked(loadMatchCatalogueReferences).mockRejectedValueOnce(new Error('private reference failure'));
        expect(await getCollegeMatchPageData({ run: '1' })).toMatchObject({ unavailable: true, result: null, options: { disciplines: [] } });
        vi.mocked(listMatchedColleges).mockRejectedValueOnce(new Error('private result failure'));
        expect(await getCollegeMatchPageData({ run: '1' })).toMatchObject({ unavailable: true, result: null, options: { disciplines: [{ value: 'engineering' }] } });
    });

    it('does not classify an otherwise verified scalar with a legacy or malformed fee source as tuition', async () => {
        const base = { slug: 'college-a', name: 'Example Institution', cityName: 'New Delhi', stateName: 'Delhi', ownership: 'Government', isVerified: true, feeRange: { min: 0, max: 0, currency: 'INR' } };
        vi.mocked(listMatchedColleges).mockResolvedValueOnce({ total: 2, items: [
            { ...base, dataSourceNote: 'Annual fee source verified: https://official.edu.in/fees' },
            { ...base, slug: 'college-b', dataSourceNote: 'Annual tuition fee source verified: https://official.edu.in:8443/fees' },
        ] });
        const data = await getCollegeMatchPageData({ run: '1', budget: '0' });
        expect(data.result?.total).toBe(2);
        expect(data.result?.colleges.map(college => [college.annualFee, college.budgetStatus])).toEqual([[null, 'unknown'], [null, 'unknown']]);
    });

});
