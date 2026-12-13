import { expect, it, vi } from 'vitest';
import { getCollegeCutoffGroups } from '@/services/college-cutoffs.service';

const { list } = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('@/db/repositories/predictor.repository', () => ({ listCutoffsForCollege: list }));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load }));

it('bounds displayed cutoff data and counts later rows for visible groups', async () => {
    const rows = Array.from({ length: 300 }, (_, index) => ({
        _id: index, branchName: String(index % 13), year: 2026, closingRank: index,
        collegeName: 'omitted', dataset: 'omitted',
    }));
    list.mockResolvedValueOnce(rows);
    const groups = await getCollegeCutoffGroups('fixture');
    expect(list).toHaveBeenCalledWith('fixture', 300);
    expect(groups).toHaveLength(12);
    expect(groups[0]?.label).toBe('Exam • 0');
    expect(groups[0]?.count).toBe(24);
    expect(groups[11]?.count).toBe(23);
    expect(groups[0]?.rows).toHaveLength(12);
    expect(groups[0]?.rows[11]).toMatchObject({ id: '143', closingRank: 143 });
    expect(groups[0]?.rows[0]).not.toHaveProperty('dataset');
});
