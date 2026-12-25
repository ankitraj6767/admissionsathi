import { describe,expect,it,vi } from 'vitest';
import data from '../../../data/verified/rank-neutral-programme-fee-references-1.json';
import first from '../../../data/verified/official-institution-identities-1.json';
import second from '../../../data/verified/official-institution-identities-2.json';
import { resolveRankNeutralFeeReferences, validateRankNeutralFeeReferences } from '@/lib/rank-neutral-programme-fee-references';
const ids=[...first.institutions,...second.institutions];
function profile(row=data.rows[0]!){
    const id=ids.find(i=>i.sourceId===row.sourceId)!;
    return {_id:'profile',name:id.name,cityName:id.city,stateName:id.state,status:'published',isDeleted:false,contact:{website:id.website},
        dataSourceNote:'Official institution identity ('+id.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('rank-neutral official source-only fee reference',()=>{
    it('validates 12 reviewed programme/cycle tuples and 58 exact source facts',async()=>{
        const checked=validateRankNeutralFeeReferences(data).rows;
        expect(checked).toHaveLength(12);
        expect(checked.flatMap(r=>r.facts)).toHaveLength(58);
        for(const row of checked){
            const refs=await resolveRankNeutralFeeReferences(profile(row),[],async()=>false);
            expect(refs).toContainEqual(row);
        }
    });
    it('does not read for nonmatching identity, populated relation or admin fee',async()=>{
        const p=profile(),exists=vi.fn(async()=>false);
        for(const invalid of [{...p,cityName:'Wrong'},{...p,dataSourceNote:p.dataSourceNote+' changed'}, {...p,status:'draft'},
            {...p,isDeleted:true},{...p,contact:{website:'https://cuap.ac.in.evil.example/'}},{...p,feeRange:{min:0}},{...p,feeRange:{max:1}},{...p,courses:['admin']}])
            expect(await resolveRankNeutralFeeReferences(invalid,[],exists)).toEqual([]);
        expect(await resolveRankNeutralFeeReferences(p,[{courseName:'Editor programme'}],exists)).toEqual([]);
        expect(exists).not.toHaveBeenCalled();
    });
    it('requires an authoritative zero from the any-status relation check',async()=>{
        const p=profile();
        expect(await resolveRankNeutralFeeReferences(p,[],async()=>true)).toEqual([]);
        expect(await resolveRankNeutralFeeReferences(p,[],async()=>null)).toEqual([]);
        expect(await resolveRankNeutralFeeReferences(p,[],async()=>{throw new Error('read failed');})).toEqual([]);
        expect(await resolveRankNeutralFeeReferences(p,[],async()=>false)).toHaveLength(1);
    });
    it('preserves provisional, refundable and historical conditions',()=>{
        const rows=validateRankNeutralFeeReferences(data).rows;
        expect(rows.filter(r=>r.sourceId==='issuer-central-university-jharkhand').every(r=>r.facts.every(f=>f.provisional))).toBe(true);
        expect(rows.filter(r=>r.sourceId==='issuer-central-university-odisha').every(r=>r.historical)).toBe(true);
        const rural=rows.find(r=>r.programmeName.includes('Rural Studies'))!;
        expect(rural.facts.find(f=>f.label==='Laboratory fee')?.period).toContain('seventh semester');
        expect(rows.find(r=>r.sourceId==='issuer-nerist')!.facts.find(f=>f.label==='Institute caution money')?.refundable).toBeUndefined();
    });
    it('rejects edited fees or source identity',()=>{
        const changed=structuredClone(data);
        changed.rows[0]!.facts[0]!.amount=1;
        expect(()=>validateRankNeutralFeeReferences(changed)).toThrow();
        expect(()=>validateRankNeutralFeeReferences({...data,rows:[{...data.rows[0],sourceUrl:'https://fake.example/'},...data.rows.slice(1)]})).toThrow();
    });
});
