import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markReadFailure, withHealthyReads, UncacheableRead } from '@/lib/db-read-context';
import { searchColleges } from '@/services/college.service';
const mocks = vi.hoisted(() => ({ list:vi.fn(), review:vi.fn() }));
vi.mock('@/db/repositories/college.repository',()=>({ listColleges:mocks.list, loadCollegeFacets:vi.fn() }));
vi.mock('@/db/repositories/content.repository',()=>({ aggregateDirectoryReviewRatings:mocks.review }));
vi.mock('@/lib/cache',async original=>({...await original<typeof import('@/lib/cache')>(),cachePublicFirstPage:(load:unknown)=>load,cached:(load:unknown)=>load}));
const rowA={_id:'0123456789abcdef01234567',name:'College A',rating:{overall:4.9,count:999}};
const rowB={_id:'0123456789abcdef01234568',name:'College B',rating:{overall:4.7,count:888}};
const filters={page:1,pageSize:12};
beforeEach(()=>{mocks.list.mockReset().mockResolvedValue({items:[rowA,rowB],total:2,page:1,pageSize:12,totalPages:1});mocks.review.mockReset().mockResolvedValue([]);});
describe('college directory approved review summaries',()=>{
    it('reads one bounded batch for actual displayed colleges and distinguishes approved zero from stale cached count',async()=>{
        mocks.review.mockResolvedValue([{_id:rowA._id,count:2,average:4.25}]);
        const result=await searchColleges(filters);
        expect(mocks.review).toHaveBeenCalledExactlyOnceWith([rowA._id,rowB._id]);
        expect(result.items.map(item=>item.directoryReview)).toEqual([{count:2,average:4.25},{count:0,average:null}]);
        expect(mocks.list.mock.calls[0][1]).not.toHaveProperty('rating.overall');
    });
    it('keeps malformed or unavailable approved review summary unknown, retaining catalogue items and cache health',async()=>{
        mocks.review.mockResolvedValue([{_id:rowA._id,count:0,average:7}]);
        expect((await searchColleges(filters)).items[0]?.directoryReview).toBeNull();
        mocks.review.mockImplementation(async()=>{markReadFailure();return [];});
        await expect(withHealthyReads(()=>searchColleges(filters))).rejects.toBeInstanceOf(UncacheableRead);
        expect((await searchColleges(filters)).items.map(item=>item.directoryReview)).toEqual([null,null]);
    });
    it('does not query reviews for empty or malformed identities and caps at 24 public cards',async()=>{
        mocks.list.mockResolvedValue({items:[],total:0});
        await searchColleges(filters);
        expect(mocks.review).not.toHaveBeenCalled();
        const items=Array.from({length:26},(_,i)=>({_id:i.toString(16).padStart(24,'0'),name:'College'}));
        mocks.list.mockResolvedValue({items,total:26});
        const result=await searchColleges(filters);
        expect(mocks.review).toHaveBeenCalledExactlyOnceWith(items.slice(0,24).map(item=>item._id));
        expect(result.items.slice(24).map(item=>item.directoryReview)).toEqual([null,null]);
    });
});
