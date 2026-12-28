import {describe,it,expect} from 'vitest';
import {ipuLawR2Evidence,queryIpuLawR2Ranks} from '@/lib/ipu-law-round2-historical-ranks';

describe('GGSIPU Code 121 historical source',()=>{
    it('preserves complete source table and exact row identity',()=>{
        expect(ipuLawR2Evidence.rows).toHaveLength(24);
        expect(ipuLawR2Evidence.codes).toHaveLength(15);
        const pairs=ipuLawR2Evidence.rows.flatMap(r=>r.pairs);
        expect(pairs.filter(Boolean)).toHaveLength(138);
        expect(pairs.filter(p=>p===null)).toHaveLength(222);
        expect(ipuLawR2Evidence.rows.map(r=>r.serial)).toEqual(Array.from({length:24},(_,i)=>i+1));
    });
    it('preserves numeric and roman priority suffixes and exact blanks',()=>{
        expect(queryIpuLawR2Ranks({category:'OPDFOS'})?.rows[0].pair).toEqual(['20507(VI)','20507(VI)']);
        expect(queryIpuLawR2Ranks({category:'OPDFHS'})?.rows[20].pair).toEqual(['38286(IV)','56403(IV)']);
        expect(queryIpuLawR2Ranks({category:'NOKMAI'})?.rows[0].pair).toBeNull();
        expect(queryIpuLawR2Ranks({category:'OPPHHS'})?.rows[13].pair).toBeNull();
        expect(queryIpuLawR2Ranks({category:'SCNOHS'})?.rows[13].pair).toBeNull();
        expect(queryIpuLawR2Ranks({})?.rows[0].pair).toEqual(['31414','69850']);
    });
    it('abstains on aliases and unknown/repeated scope',()=>{
        for(const params of [{category:'general'},{category:['OPNOHS','OPNOOS']},{category:'opnohs'},{category:'OPNOHS',rank:'1'}]) expect(queryIpuLawR2Ranks(params)).toBeNull();
    });
});
