import {describe,it,expect} from 'vitest';
import {getUgcRegistrySourceRows, getUgcRegistrySourceRecord, ugcRegistryDetailHref, ugcRegistryPage} from '@/lib/ugc-registry-data';
describe('exact source detail lookup',()=>{
    it('round-trips all 2807 exact records without canonical profile inference',()=>{
        const rows=getUgcRegistrySourceRows();
        expect(rows).toHaveLength(2807);
        for(const row of rows){
            expect(getUgcRegistrySourceRecord(row.kind,row.sourceId)).toBe(row);
            expect(ugcRegistryDetailHref(row)).toBe('/official-institution-catalogue/'+row.kind+'/'+row.sourceId);
            expect(getUgcRegistrySourceRecord(row.kind==='college'?'university':'college',row.sourceId)).toBeNull();
            expect(Object.isFrozen(row)).toBe(true);
        }
    });
    it('rejects unknown, malformed, stale and nonexact identifiers',()=>{
        const row=ugcRegistryPage().rows[0];
        for(const id of [null,undefined,{},[],1,'ugc-college-2026-12-26-1','ugc-college-2026-12-27-00001','ugc-university-0','ugc-university-99999','ugc-university-1/../../admin',row.sourceId+'\n',row.sourceId.toUpperCase(),'a'.repeat(10000),row.name]){
            expect(getUgcRegistrySourceRecord(row.kind,id)).toBeNull();
        }
        expect(getUgcRegistrySourceRecord('all',row.sourceId)).toBeNull();
        expect(getUgcRegistrySourceRecord(['college'],row.sourceId)).toBeNull();
        expect(ugcRegistryDetailHref({kind:'college',sourceId:'unknown'})).toBeNull();
    });
});
