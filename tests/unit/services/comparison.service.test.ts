import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CollegeDoc } from '@/db/models/college.model';

vi.mock('@/db/repositories/college.repository', () => ({
    countComparisonProgrammes: vi.fn(),
    listComparisonRankEvidence: vi.fn(),
    getCollegesBySlugs: vi.fn(),
    incrementCollegeCompareCounts: vi.fn(),
}));
vi.mock('@/db/repositories/system.repository', () => ({
    readPublicComparisonShare: vi.fn(),
    revokePublicComparisonShare: vi.fn(),
    createComparisonShare: vi.fn(),
}));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: (value: unknown) => value }));

vi.mock('@/db/repositories/content.repository',()=>({aggregateComparisonReviewRatings:vi.fn()}));
import { aggregateComparisonReviewRatings } from '@/db/repositories/content.repository';
import { markReadFailure } from '@/lib/db-read-context';
import { getCollegesBySlugs, countComparisonProgrammes, listComparisonRankEvidence } from '@/db/repositories/college.repository';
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
    vi.mocked(countComparisonProgrammes).mockResolvedValue([{_id:real._id,count:2}]);
    vi.mocked(aggregateComparisonReviewRatings).mockResolvedValue([]);
    vi.mocked(listComparisonRankEvidence).mockResolvedValue([]);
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
        expect(row('Source note')).toBeUndefined();
        expect(JSON.stringify(comparison)).not.toContain('Institutional report, 2025');
        expect(comparison.colleges[0].id).toBe('real-college');
        expect(comparison.rows.find(r=>r.label==='NIRF category rank')?.comparisonKeys).toEqual([null,null]);
    });

    it('uses actual grouped review counts and exact rank-specific edition/category source, not general profile notes',async()=>{
        vi.mocked(getCollegesBySlugs).mockResolvedValue([{...real,rating:{...real.rating,count:999,overall:5}}]);
        vi.mocked(aggregateComparisonReviewRatings).mockResolvedValue([{_id:real._id,count:3,average:4.333333}]);
        vi.mocked(listComparisonRankEvidence).mockResolvedValue([{
            college:real._id,collegeName:real.name,publisher:'NIRF',status:'active',year:2025,categoryName:'Engineering',rank:4,
            sourceUrl:'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html',
        } as unknown as Awaited<ReturnType<typeof listComparisonRankEvidence>>[number]]);
        const comparison=await buildComparison([real.slug]);
        const row=(label:string)=>comparison.rows.find(item=>item.label===label)!;
        expect(row('Reviews recorded').values).toEqual([3]);
        expect(row('Student rating').values).toEqual([4.33]);
        expect(row('NIRF overall rank').comparisonKeys).toEqual([null]);
        expect(row('NIRF category rank').comparisonKeys).toEqual(['2025:engineering']);
        expect(row('NIRF category rank').sourceUrls).toEqual(['https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html']);
        expect(aggregateComparisonReviewRatings).toHaveBeenCalledWith(['real']);
    });
    it('withholds currency-unknown or foreign amounts and distinguishes failed counts from healthy zero',async()=>{
        vi.mocked(getCollegesBySlugs).mockResolvedValue([{...real,feeRange:{min:2000,currency:'USD'}},{...demo,isVerified:false,dataSourceNote:undefined,feeRange:{min:5000} as CollegeDoc['feeRange']}]);
        vi.mocked(countComparisonProgrammes).mockImplementation(async()=>{markReadFailure();return [];});
        vi.mocked(aggregateComparisonReviewRatings).mockImplementation(async()=>{markReadFailure();return [];});
        const comparison=await buildComparison([real.slug,demo.slug]);
        const row=(label:string)=>comparison.rows.find(item=>item.label===label)!;
        expect(row('Listed annual fee (from)').values).toEqual([null,null]);
        expect(row('Recorded fee currency').values).toEqual(['USD',null]);
        expect(row('Programmes listed').values).toEqual([null,null]);
        expect(row('Reviews recorded').values).toEqual([null,null]);
        expect(comparison.availability).toBe('partial');
        expect(comparison.catalogueAvailable).toBe(true);
        vi.mocked(getCollegesBySlugs).mockImplementation(async()=>{markReadFailure();return [];});
        expect(await buildComparison([real.slug])).toMatchObject({colleges:[],availability:'unavailable',catalogueAvailable:false});
    });

    it('rejects shares that contain unpublished, missing, or duplicate-only colleges', async () => {
        vi.mocked(getCollegesBySlugs).mockResolvedValue([real]);
        await expect(saveComparison({ slugs: ['real-college', 'unavailable'] })).rejects.toThrow('published colleges');
        await expect(saveComparison({ slugs: ['real-college', 'real-college'] })).rejects.toThrow('published colleges');
        expect(createComparisonShare).not.toHaveBeenCalled();
    });
});
