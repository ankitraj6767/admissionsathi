import {describe,it,expect} from 'vitest';
import {mbaPolicyData,parseMbaPolicies,filterMbaPolicies,DEFAULT_MBA_FILTERS} from '@/lib/mba-admission-policies';
describe('MBA policy source directory',()=>{
    it('distinguishes verified policies from route-only evidence and cycles',()=>{
        expect(mbaPolicyData.entries).toHaveLength(9);
        expect(mbaPolicyData.entries.filter(e=>e.sourceType==='Selection policy')).toHaveLength(7);
        expect(mbaPolicyData.entries.find(e=>e.id==='xlri')).toMatchObject({cycle:'2027 intake',exam:'XAT',examYear:2027,sourceType:'Admission route'});
    });
    it('supports combined filters and aliases without assuming missing evidence',()=>{
        expect(filterMbaPolicies(mbaPolicyData.entries,{...DEFAULT_MBA_FILTERS,query:'IIM Lucknow'}).map(e=>e.id)).toEqual(['iim-lucknow']);
        expect(filterMbaPolicies(mbaPolicyData.entries,{...DEFAULT_MBA_FILTERS,sourceType:'Admission route',exam:'CAT'}).map(e=>e.id)).toEqual(['iift']);
        expect(filterMbaPolicies(mbaPolicyData.entries,{...DEFAULT_MBA_FILTERS,sourceType:'Selection policy',exam:'XAT'})).toEqual([]);
    });
    it('rejects a changed source, stale exam year or categorization as a full policy',()=>{
        for(const update of [{source:'https://example.com/'},{examYear:2027},{sourceType:'Admission route'}]){
            const copy=structuredClone(mbaPolicyData);Object.assign(copy.entries[0],update);expect(()=>parseMbaPolicies(copy)).toThrow();
        }
    });
});
