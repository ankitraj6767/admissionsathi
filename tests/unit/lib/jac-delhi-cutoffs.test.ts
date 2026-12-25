import {describe,it,expect} from 'vitest';
import {jacDelhiData,packJacDelhiRows,unpackJacDelhiRows,publicJacDelhiInstitutions,parseJacDelhiCutoffs,filterJacDelhiRows,DEFAULT_JAC_DELHI_FILTERS} from '@/lib/jac-delhi-cutoffs';
describe('JAC Delhi official source ranks',()=>{
    it('round-trips all validated rows with a compact public payload',()=>{
        const packed=packJacDelhiRows(jacDelhiData.records);
        expect(unpackJacDelhiRows(packed)).toEqual(jacDelhiData.records);
        expect(JSON.stringify(packed).length).toBeLessThan(JSON.stringify(jacDelhiData.records).length*0.8);
        expect(publicJacDelhiInstitutions(jacDelhiData.institutions).every(i=>!('sourceSha256' in i)&&!('tableSha256' in i))).toBe(true);
    });
    it('preserves 659 cutoff cells, raw suffix and campus labels',()=>{
        expect(jacDelhiData.records).toHaveLength(659);expect(jacDelhiData.records.filter(r=>r.rankRaw.includes('('))).toHaveLength(96);
        const f={...DEFAULT_JAC_DELHI_FILTERS,college:'NSUT' as const,branch:'CSAI'};
        expect(filterJacDelhiRows(jacDelhiData.records,f)[0]?.rankRaw).toBe('10316');
        expect(filterJacDelhiRows(jacDelhiData.records,{...f,categoryCode:'GNCWD'})[0]?.rankRaw).toBe('235458 (IV)');
        expect(filterJacDelhiRows(jacDelhiData.records,{...f,branch:'CSDA*'})[0]?.campus).toBe('East Campus');
    });
    it('rejects mutated ranks, source metric, identity, duplicate and region',()=>{
        for(const change of [
            (d:typeof jacDelhiData)=>{d.records[0].rankRaw='9999';},
            (d:typeof jacDelhiData)=>{d.records[0].region='Outside Delhi Region';},
            (d:typeof jacDelhiData)=>{d.institutions[0].rankKind='Category rank';},
            (d:typeof jacDelhiData)=>{d.records[0]=d.records[1];},
        ]){const d=structuredClone(jacDelhiData);change(d);expect(()=>parseJacDelhiCutoffs(d)).toThrow();}
    });
    it('does not conflate regional pools or fill a missing code',()=>{
        const f={...DEFAULT_JAC_DELHI_FILTERS,college:'NSUT' as const,branch:'CSAI',region:'Outside Delhi Region' as const,categoryCode:'GNGNO'};
        expect(filterJacDelhiRows(jacDelhiData.records,f)[0]?.rankRaw).toBe('6206');
        expect(filterJacDelhiRows(jacDelhiData.records,{...f,categoryCode:'GNGND'})).toEqual([]);
    });
});
