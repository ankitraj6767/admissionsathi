import {describe,it,expect} from 'vitest';
import {ipuLawEvidence,queryIpuLawRanks} from '@/lib/ipu-law-round3-historical-ranks';

describe('GGSIPU Code 121 historical source',()=>{
    it('preserves complete source table and exact row identity',()=>{
        expect(ipuLawEvidence.rows).toHaveLength(24);
        expect(ipuLawEvidence.codes).toHaveLength(15);
        const pairs=ipuLawEvidence.rows.flatMap(r=>r.pairs);
        expect(pairs.filter(Boolean)).toHaveLength(128);
        expect(pairs.filter(p=>p===null)).toHaveLength(232);
        expect(ipuLawEvidence.rows.map(r=>r.serial)).toEqual(Array.from({length:24},(_,i)=>i+1));
    });
    it('preserves numeric and roman priority suffixes and exact blanks',()=>{
        expect(queryIpuLawRanks({category:'OPDFOS'})?.rows[0].pair).toEqual(['27722(vi)','27722(vi)']);
        expect(queryIpuLawRanks({category:'OPDFHS'})?.rows[20].pair).toEqual(['38286(04)','56403(04)']);
        expect(queryIpuLawRanks({category:'NOKMAI'})?.rows[0].pair).toBeNull();
        expect(queryIpuLawRanks({})?.rows[0].pair).toEqual(['18924','69977']);
    });
    it('abstains on aliases and unknown/repeated scope',()=>{
        for(const params of [{category:'general'},{category:['OPNOHS','OPNOOS']},{category:'opnohs'},{category:'OPNOHS',rank:'1'}]) expect(queryIpuLawRanks(params)).toBeNull();
    });
});
