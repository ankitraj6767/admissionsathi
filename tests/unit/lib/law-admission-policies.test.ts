import {describe,it,expect} from 'vitest';
import {lawPolicyData,parseLawPolicies,filterLawPolicies,DEFAULT_LAW_FILTERS} from '@/lib/law-admission-policies';
describe('official law admission route evidence',()=>{
    it('marks 10 institutions and distinct source types',()=>{
        expect(lawPolicyData.entries).toHaveLength(10);
        expect(lawPolicyData.entries.filter(e=>e.sourceType==='Current programme brochure').map(e=>e.id)).toEqual(['gnlu','nluo']);
        expect(lawPolicyData.entries.filter(e=>e.exam==='AILET').map(e=>e.id)).toEqual(['nlu-delhi']);
    });
    it('filters level, route, evidence and geography together',()=>{
        expect(filterLawPolicies(lawPolicyData.entries,{...DEFAULT_LAW_FILTERS,query:'Patna'}).map(e=>e.id)).toEqual(['cnlu']);
        expect(filterLawPolicies(lawPolicyData.entries,{...DEFAULT_LAW_FILTERS,exam:'AILET',level:'PG'}).map(e=>e.id)).toEqual(['nlu-delhi']);
        expect(filterLawPolicies(lawPolicyData.entries,{...DEFAULT_LAW_FILTERS,level:'PG',query:'Patna'})).toEqual([]);
        expect(filterLawPolicies(lawPolicyData.entries,{...DEFAULT_LAW_FILTERS,sourceType:'Current counselling notice',exam:'CLAT'})).toEqual([]);
    });
    it('rejects stale cycle, swapped programme evidence and mislabelled route',()=>{
        for(const patch of [{exam:'AILET'},{cycle:'2026–27'},{sourceType:'Current programme brochure'},{routeSource:'https://example.com/'}]){
            const clone=structuredClone(lawPolicyData);Object.assign(clone.entries[0],patch);expect(()=>parseLawPolicies(clone)).toThrow();
        }
        const clone=structuredClone(lawPolicyData);clone.entries[0].programmes[0].source='https://example.com';expect(()=>parseLawPolicies(clone)).toThrow();
    });
});
