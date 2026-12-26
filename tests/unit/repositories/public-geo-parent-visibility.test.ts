import { describe,expect,it,vi } from 'vitest';
const reads=vi.hoisted(()=>({aggregate:vi.fn(async()=>[] as unknown[])}));
vi.mock('@/db/repositories/base.repository',()=>({aggregateLean:reads.aggregate,findLean:vi.fn(),findOneLean:vi.fn(),countDocs:vi.fn(),paginate:vi.fn(),distinctLean:vi.fn(),listSlugRows:vi.fn()}));
import { City,State } from '@/db/models/geo.model';
import { listCities,getCityBySlug,cityAutocomplete,listCitySitemapSlugs,publicCitySlugsStrict } from '@/db/repositories/geo.repository';
import { loadCollegeFacets } from '@/db/repositories/college.repository';
import { loadMatchCatalogueReferences } from '@/db/repositories/college-match.repository';
type Stage=Record<string,unknown>;
const id='000000000000000000000001';
function pipeline(index:number){return (reads.aggregate.mock.calls as unknown as Array<[unknown,Stage[]]>)[index][1];}
function assertParentBeforeLimit(stages:Stage[]){
    const lookup=stages.findIndex(stage=>stage.$lookup);
    const unwind=stages.findIndex(stage=>stage.$unwind==='$publicState');
    const limit=stages.findIndex(stage=>stage.$limit);
    expect(lookup).toBeGreaterThanOrEqual(0);expect(unwind).toBeGreaterThan(lookup);
    if(limit>=0)expect(limit).toBeGreaterThan(unwind);
    expect(stages[lookup].$lookup).toMatchObject({from:State.collection.name,localField:'state',foreignField:'_id',pipeline:[{$match:{status:'active',isDeleted:{$ne:true}}},{$project:{_id:1,name:1,slug:1}}]});
}
describe('active public geography relationship',()=>{
    it('checks the active linked state in every public city read before result limit',async()=>{
        reads.aggregate.mockClear();
        await listCities({stateId:id,featuredOnly:true,limit:4});await getCityBySlug('current');await cityAutocomplete('Cur',3);await listCitySitemapSlugs(1000);
        for(let i=0;i<4;i++){
            const p=pipeline(i);expect(p[0].$match).toMatchObject({status:'active',isDeleted:{$ne:true}});
            assertParentBeforeLimit(p);
        }
        expect(pipeline(0).at(-1)?.$project).toMatchObject({stateName:'$publicState.name',stateSlug:'$publicState.slug'});
        expect(pipeline(1).at(-1)?.$project).toMatchObject({state:1,seo:1,stateSlug:'$publicState.slug'});
        expect(pipeline(3).at(-1)?.$project).toEqual({slug:1,updatedAt:1,_id:0});
        expect(await listCities({stateId:'invalid'})).toEqual([]);
        expect(reads.aggregate).toHaveBeenCalledTimes(4);
    });
    it('keeps strict build/diagnostic city reads distinct from safe outage fallback',async()=>{
        const spy=vi.spyOn(City.collection,'aggregate').mockReturnValue({toArray:async()=>[{slug:'public-city'}]} as never);
        try{
            expect(await publicCitySlugsStrict()).toEqual([{slug:'public-city'}]);
            expect(await publicCitySlugsStrict(10)).toEqual([{slug:'public-city'}]);
            assertParentBeforeLimit(spy.mock.calls[0][0] as Stage[]);
            assertParentBeforeLimit(spy.mock.calls[1][0] as Stage[]);
            expect((spy.mock.calls[0][0] as Stage[]).some(stage=>stage.$limit)).toBe(false);
            spy.mockImplementationOnce(()=>{throw new Error('synthetic read failure');});
            await expect(publicCitySlugsStrict()).rejects.toThrow('synthetic read failure');
        }finally{spy.mockRestore();}
    });
    it('filters inactive parent and deleted target options in both directory and matcher facets',async()=>{
        reads.aggregate.mockClear();await loadCollegeFacets();await loadMatchCatalogueReferences();
        for(const p of [pipeline(0),pipeline(1)]){
            const branches=p.find(stage=>stage.$facet)?.$facet as Record<string,Stage[]>;
            const cityJoin=branches.cities.find(stage=>stage.$lookup)?.$lookup as {pipeline:Stage[]};
            expect(cityJoin.pipeline[0].$match).toMatchObject({status:'active',isDeleted:{$ne:true}});
            assertParentBeforeLimit(cityJoin.pipeline);
            for(const key of ['states',Object.hasOwn(branches,'categories')?'categories':'disciplines']){
                const target=branches[key].find(stage=>stage.$lookup)?.$lookup as {pipeline:Stage[]};
                expect(target.pipeline[0].$match).toMatchObject({status:'active',isDeleted:{$ne:true}});
            }
        }
    });
});
