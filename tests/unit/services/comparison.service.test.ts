import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CollegeDoc } from '@/db/models/college.model';

vi.mock('@/db/repositories/college.repository', () => ({
    countActiveCollegeCourses: vi.fn(),
    getCollegesBySlugs: vi.fn(),
    incrementCollegeCompareCounts: vi.fn(),
}));
vi.mock('@/db/repositories/system.repository', () => ({
    readPublicComparisonShare: vi.fn(),
    revokePublicComparisonShare: vi.fn(),
    createComparisonShare: vi.fn(),
}));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: (value: unknown) => value }));

import { getCollegesBySlugs, countActiveCollegeCourses } from '@/db/repositories/college.repository';
import { createComparisonShare } from '@/db/repositories/system.repository';
import { buildComparison, saveComparison } from '@/services/comparison.service';

const real = {
    _id: 'real', name: 'Real College', slug: 'real-college', cityName: 'Delhi', stateName: 'Delhi',
    isVerified: true, dataSourceNote: 'Institutional report, 2025', ownership: 'Public',
    rating: { count: 0, overall: 0 },
    feeRange: { min: 0, currency: 'INR' },
    ranking: { nirfOverall: 10, nirfCategory: 4, nirfCategoryName: 'Engineering', year: 2025 },
    placement: { medianPackage: 500000, year: 2024 },
    hostelAvailable: false,
} as unknown as CollegeDoc;

const demo = {
    _id: 'demo', name: 'Demo College', slug: 'demo-college', cityName: 'Mumbai', stateName: 'Maharashtra',
    isVerified: true, dataSourceNote: 'Demonstration data — illustrative samples', ownership: 'Private',
    rating: { count: 300, overall: 4.8 }, hostelAvailable: true,
    ranking: { nirfOverall: 1, year: 2025 }, placement: { medianPackage: 999999 },
    feeRange: { min: 5000, currency: 'INR' },
} as unknown as CollegeDoc;

beforeEach(() => {
    vi.mocked(getCollegesBySlugs).mockResolvedValue([demo, real]);
    vi.mocked(countActiveCollegeCourses).mockResolvedValue(2);
});

describe('comparison service', () => {
    it('preserves ordered unique public colleges and hides demonstration metrics', async () => {
        const comparison = await buildComparison(['real-college', 'unavailable', 'demo-college', 'real-college']);
        expect(comparison.colleges.map((college) => college.slug)).toEqual(['real-college', 'demo-college']);
        expect(comparison.colleges.map((college) => college.sourceStatus)).toEqual(['source-recorded', 'demonstration']);
        const row = (label: string) => comparison.rows.find((item) => item.label === label)?.values;
        expect(row('Student rating')).toEqual([null, null]);
        expect(row('Listed annual fee (from)')).toEqual([0, null]);
        expect(row('Hostel')).toEqual([null, null]);
        expect(row('Ranking year')).toEqual([2025, null]);
        expect(row('Placement reporting year')).toEqual([2024, null]);
        expect(row('Median package')).toEqual([500000, null]);
        expect(row('Programmes listed')).toEqual([2, null]);
        expect(row('Source note')).toEqual(['Institutional report, 2025', 'Demonstration data — illustrative samples']);
    });

    it('rejects shares that contain unpublished, missing, or duplicate-only colleges', async () => {
        vi.mocked(getCollegesBySlugs).mockResolvedValue([real]);
        await expect(saveComparison({ slugs: ['real-college', 'unavailable'] })).rejects.toThrow('published colleges');
        await expect(saveComparison({ slugs: ['real-college', 'real-college'] })).rejects.toThrow('published colleges');
        expect(createComparisonShare).not.toHaveBeenCalled();
    });
});
