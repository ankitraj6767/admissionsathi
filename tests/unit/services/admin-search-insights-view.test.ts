import { describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({recent:vi.fn(),synonyms:vi.fn(),top:vi.fn(),zero:vi.fn(),summary:vi.fn()}));
vi.mock('@/db/repositories/system.repository',()=>({
    createSearchQuery:vi.fn(),findSynonymsForTerm:vi.fn(),listSearchSynonymCandidates:vi.fn(),
    listAllSynonyms:mock.synonyms,listRecentSearchQueries:mock.recent,
}));
vi.mock('@/services/analytics.service',()=>({
    getTopSearchTerms:mock.top,getZeroResultTerms:mock.zero,getSearchTermSummary:mock.summary,
}));
import { getSearchInsights } from '@/services/search.service';
describe('admin search insight display boundary',()=>{
    it('retains exact safe topic labels, counts and displayed synonym fields without leaking unused identifiers',async()=>{
        const top=[{_id:'mba',count:2,zero:1}],zero=[{_id:'mba',count:1}];
        mock.top.mockResolvedValue(top);mock.zero.mockResolvedValue(zero);mock.summary.mockResolvedValue({topTerms:top,zeroTerms:zero});
        const createdAt=new Date('2026-12-27T00:00:00Z');
        mock.recent.mockResolvedValue([{_id:'1',term:'  MBA  ',resultCount:2,zeroResults:false,createdAt,user:'private-user',anonymousId:'private-anon'},
            {_id:'2',term:'private@example.invalid',resultCount:0,zeroResults:true,createdAt,clickedUrl:'/private'}]);
        mock.synonyms.mockResolvedValue([{_id:'a',term:'mba',synonyms:['master of business administration'],promotedLabel:'MBA',promotedUrl:'/courses/mba',promotedEntityId:'private-id',createdBy:'private-actor',status:'archived'}]);
        const result=await getSearchInsights();
        expect(result.topTerms).toEqual(top);
        expect(result.zeroTerms).toEqual(zero);
        expect(result.recent.map(row=>row.term)).toEqual(['MBA','Other search']);
        expect(result.synonyms).toEqual([{_id:'a',term:'mba',synonyms:['master of business administration'],promotedLabel:'MBA',promotedUrl:'/courses/mba'}]);
        expect(JSON.stringify(result)).not.toMatch(/private-user|private-anon|private@example|private-id|private-actor|\/private/);
    });
});
