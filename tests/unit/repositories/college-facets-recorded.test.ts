import { describe, expect, it, vi } from 'vitest';
import { loadCollegeFacets, buildCollegeFilter, listColleges } from '@/db/repositories/college.repository';
const mocks=vi.hoisted(()=>({aggregate:vi.fn(),paginate:vi.fn()}));
vi.mock('@/db/repositories/base.repository',async(original)=>({...await original<typeof import('@/db/repositories/base.repository')>(),aggregateLean:mocks.aggregate,paginate:mocks.paginate}));

describe('recorded facets and filters', () => {
    it('uses one public college aggregate, joins actual reference ids and returns only positive recorded options', async () => {
        mocks.aggregate.mockResolvedValue([{ ownership:[{label:'Government',value:'Government',count:2},{label:'Private',value:'Private',count:0}],
            states:[],cities:[],categories:[],exams:[],approvals:[],accreditation:[],modes:[],
            ranking:[],fees:[{options:[{label:'Up to ₹50,000',value:'50000',count:1},{label:'Up to ₹1,00,000',value:'100000',count:0}]}],rating:[],placement:[],hostel:[] }]);
        const result=await loadCollegeFacets();
        expect(mocks.aggregate).toHaveBeenCalledTimes(1);
        const pipeline=mocks.aggregate.mock.calls[0][1];
        expect(pipeline[0].$match).toMatchObject({status:'published',isDeleted:{$ne:true},$nor:expect.any(Array)});
        expect(pipeline[2].$facet.categories.find((stage:Record<string,unknown>)=>stage.$lookup)).toMatchObject({$lookup:{localField:'_id',foreignField:'_id'}});
        expect(JSON.stringify(pipeline)).not.toContain('$collegeCount');
        expect(JSON.stringify(pipeline[2].$facet.fees)).toContain('feeRange.currency');
        expect(result.ownership).toEqual([{label:'Government',value:'Government',count:2}]);
        expect(result.fees).toEqual([{label:'Up to ₹50,000',value:'50000',count:1}]);
    });
    it('fails closed on unresolved selections and excludes unrecorded metrics from thresholds', async () => {
        expect(buildCollegeFilter({unresolvedFilters:['city']})._id).toEqual({$in:[]});
        expect(await listColleges({unresolvedFilters:['city'],page:3})).toMatchObject({items:[],total:0,page:3});
        expect(mocks.paginate).not.toHaveBeenCalled();
        expect(buildCollegeFilter({feeMax:0,ratingMin:4,placementMin:0})).toMatchObject({
            'feeRange.currency':'INR',
            'feeRange.min':{$gte:0,$lte:0},
            'rating.count':{$gt:0},
            'placement.placementPercentage':{$gte:0,$lte:100},
        });
    });
});
