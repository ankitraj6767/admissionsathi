import {describe,it,expect} from 'vitest';
import {ipuLawR1Evidence,queryIpuLawR1Ranks} from '@/lib/ipu-law-round1-historical-ranks';

describe('GGSIPU Code 121 historical source',()=>{
    it('preserves complete source table and exact row identity',()=>{
        expect(ipuLawR1Evidence.rows).toHaveLength(23);
        expect(ipuLawR1Evidence.codes).toHaveLength(16);
        const pairs=ipuLawR1Evidence.rows.flatMap(r=>r.pairs);
        expect(pairs.filter(Boolean)).toHaveLength(144);
        expect(pairs.filter(p=>p===null)).toHaveLength(224);
        expect(ipuLawR1Evidence.rows.map(r=>r.serial)).toEqual(Array.from({length:23},(_,i)=>i+1));
    });
    it('preserves numeric and roman priority suffixes and exact blanks',()=>{
        expect(queryIpuLawR1Ranks({category:'OPDFOS'})?.rows[0].pair).toEqual(['14330(VI)','14330(VI)']);
        expect(queryIpuLawR1Ranks({category:'OPDFHS'})?.rows[19].pair).toEqual(['38286(IV)','56403(IV)']);
        expect(queryIpuLawR1Ranks({category:'NOKMAI'})?.rows[0].pair).toBeNull();
        expect(queryIpuLawR1Ranks({category:'BCDFHS'})?.rows[19].pair).toEqual(['68199(VI)','68199(VI)']);
        expect(queryIpuLawR1Ranks({category:'BCDFHS'})?.rows[0].pair).toBeNull();
        expect(queryIpuLawR1Ranks({})?.rows[0].pair).toEqual(['21902','69850']);
    });
    it('abstains on aliases and unknown/repeated scope',()=>{
        for(const params of [{category:'general'},{category:['OPNOHS','OPNOOS']},{category:'opnohs'},{category:'OPNOHS',rank:'1'}]) expect(queryIpuLawR1Ranks(params)).toBeNull();
    });
});
