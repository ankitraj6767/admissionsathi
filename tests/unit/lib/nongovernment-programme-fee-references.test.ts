import {describe,it,expect,vi} from 'vitest';
import manifest from '../../../data/verified/nongovernment-programme-fee-references-1.json';
import catalogue from '../../../data/verified/official-nongovernment-institution-identities-1.json';
import {resolveNongovernmentFeeReferences,validateNongovernmentFeeReferences} from '@/lib/nongovernment-programme-fee-references';
function profile(row=manifest.rows[0]!){
    const i=catalogue.institutions.find(i=>i.sourceId===row.sourceId)!;
    return {_id:'real-college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},
        courses:[] as unknown[],dataSourceNote:'Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('ownership-aware issuer programme fee evidence',()=>{
    it('validates eight named programme cycles with 42 components from six source identities',async()=>{
        const data=validateNongovernmentFeeReferences(manifest);
        expect(data.rows).toHaveLength(8);expect(data.rows.flatMap(r=>r.facts)).toHaveLength(42);
        expect(new Set(data.rows.map(r=>r.sourceId)).size).toBe(6);
        for(const row of data.rows){
            const found=await resolveNongovernmentFeeReferences(profile(row),[],async()=>false);
            expect(found).toContainEqual(row);
            expect(row).not.toHaveProperty('annualFee');expect(row).not.toHaveProperty('totalFee');
            for(const f of row.facts)expect(f.currency).toBe('INR');
        }
    });
    it('preserves exact programme fee years, provisional and category/refundable boundaries',()=>{
        const {rows}=validateNongovernmentFeeReferences(manifest);
        const a=rows.find(r=>r.sourceId.includes('azim-premji'))!;
        expect(a.facts.every(f=>f.provisional===true)).toBe(true);
        expect(a.facts.find(f=>f.amount===289800)?.period).toContain('two-year');
        const v=rows.find(r=>r.sourceId.includes('vignan'))!;
        expect(v.facts.filter(f=>f.refundable===false).length).toBe(2);
        expect(v.facts.find(f=>f.amount===300000)?.category).toContain('Category B');
        const bsw=rows.find(r=>r.programmeName.includes('BSW'))!,music=rows.find(r=>r.programmeName.includes('BA Music'))!;
        expect(bsw.facts[3]!.amount).toBe(175410);expect(music.facts[3]!.amount).toBe(126690);
        expect(music.facts.find(f=>f.refundable===true)?.notes).toContain('completion');
        const bpt=rows.find(r=>r.programmeName.includes('BPT'))!;
        expect(bpt.facts[0]!.period).toContain('internship excluded');expect(bpt.facts.find(f=>f.label==='Caution money')?.refundable).toBeUndefined();
    });
    it('blocks wrong exact ownership/marker/campus/domain/status before database reader',async()=>{
        const p=profile(),reader=vi.fn(async()=>false);
        for(const invalid of [{...p,ownership:'Government'},{...p,ownership:undefined},{...p,name:p.name+' Other'},
            {...p,cityName:'Patna'},{...p,contact:{website:'https://gnsu.ac.in.bad.example/'}},{...p,status:'draft'},{...p,isDeleted:true},
            {...p,dataSourceNote:p.dataSourceNote+' extra'}])expect(await resolveNongovernmentFeeReferences(invalid,[],reader)).toEqual([]);
        expect(reader).not.toHaveBeenCalled();
    });
    it('protects any editor fee including zero, denormalized or active programme, and uncertain relation reads',async()=>{
        const p=profile(),reader=vi.fn(async()=>false);
        expect(await resolveNongovernmentFeeReferences({...p,feeRange:{min:0}},[],reader)).toEqual([]);
        expect(await resolveNongovernmentFeeReferences({...p,feeRange:{max:500}},[],reader)).toEqual([]);
        expect(await resolveNongovernmentFeeReferences({...p,courses:['editor-course']},[],reader)).toEqual([]);
        expect(await resolveNongovernmentFeeReferences(p,[{}],reader)).toEqual([]);
        expect(reader).not.toHaveBeenCalled();
        expect(await resolveNongovernmentFeeReferences(p,[],async()=>true)).toEqual([]);
        expect(await resolveNongovernmentFeeReferences(p,[],async()=>null)).toEqual([]);
        expect(await resolveNongovernmentFeeReferences(p,[],async()=>{throw new Error('read failed');})).toEqual([]);
    });
    it('rejects fee tampering, new total, wrong programme or issuer and duplicate rows',()=>{
        for(const mutate of [(d:typeof manifest)=>{d.rows[0]!.facts[0]!.amount=999999;},
            (d:typeof manifest)=>{Object.assign(d.rows[0]!,{totalFee:1000000});},
            (d:typeof manifest)=>{d.rows[0]!.sourceUrl='https://wrong.example/';},
            (d:typeof manifest)=>{d.rows[0]!.programmeName='Different course';},
            (d:typeof manifest)=>{d.rows[1]=structuredClone(d.rows[0]!);}]) {
            const d=structuredClone(manifest);mutate(d);expect(()=>validateNongovernmentFeeReferences(d)).toThrow();
        }
    });
});
