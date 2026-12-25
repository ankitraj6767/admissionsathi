import {describe,expect,it} from 'vitest';
import p1 from '../../../data/verified/programmes-1.json';
import p2 from '../../../data/verified/programmes-2.json';
import p3 from '../../../data/verified/programmes-3.json';
import manifest from '../../../data/verified/hostel-cost-evidence-1.json';
import {validateProgrammeReferences} from '@/lib/programme-reference-fallback';
import {getHostelCostEvidence,validateHostelCostEvidence} from '@/lib/hostel-cost-evidence';
const institutions=validateProgrammeReferences([p1,p2,p3]);
const data=validateHostelCostEvidence(manifest);
function profile(id:string) {
    const i=institutions.find(r=>r.sourceId===id)!;
    return {_id:'id',name:i.institutionName,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,
        contact:{website:i.officialWebsite},dataSourceNote:'Source ('+id+'): '+i.rankingSource+'. Verified.',hostelFeeRange:{min:1,max:2}};
}
describe('verified hostel costs',()=>{
    it('matches 8 exact identities, 15 schedules, 34 scoped fee facts, keeps admin scalars unchanged',()=>{
        const ids=new Set(data.rows.map(r=>r.sourceId));
        expect(ids.size).toBe(8);
        expect(data.rows.flatMap(r=>r.facts)).toHaveLength(34);
        for(const id of ids){
            const p=profile(id);
            expect(getHostelCostEvidence(p)).toEqual(data.rows.filter(r=>r.sourceId===id));
            expect(p.hostelFeeRange).toEqual({min:1,max:2});
        }
        expect(getHostelCostEvidence(profile('IR-M-S-8890'))).toEqual([]);
    });
    it('does not match deleted, nonpublished, spoof identity, wrong provenance/location/domain',()=>{
        const p=profile('IR-E-U-0456');
        for(const changed of [{...p,status:'draft'},{...p,isDeleted:true},{...p,name:'other'},{...p,cityName:'other'},
            {...p,stateName:'other'},{...p,dataSourceNote:'not matched'},{...p,contact:{website:'https://iitm.ac.in.evil.org/'}}])
            expect(getHostelCostEvidence(changed)).toEqual([]);
    });
    it('rejects changed amounts, invented inclusion/refund, dates, category, spoof source or duplicates',()=>{
        for(const mutate of [
            (x:typeof manifest)=>{x.rows[0]!.facts[0]!.amount=1;},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!.facts[0]!,{refundable:true});},
            (x:typeof manifest)=>{x.rows[0]!.academicYear='2027-28';},
            (x:typeof manifest)=>{x.rows[0]!.category='All students';},
            (x:typeof manifest)=>{x.rows[0]!.sourceUrl='https://iitm.ac.in.evil.org/';},
            (x:typeof manifest)=>{x.rows[1]=structuredClone(x.rows[0]!);},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!,{available:true,totalCost:123});},
        ]){const x=structuredClone(manifest);mutate(x);expect(()=>validateHostelCostEvidence(x)).toThrow();}
    });
});
