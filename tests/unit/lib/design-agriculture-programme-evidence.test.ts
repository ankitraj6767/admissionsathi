import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/design-agriculture-programme-evidence-2026-27.json';
import {matchDesignAgricultureEvidence,validateDesignAgricultureEvidence} from '@/lib/design-agriculture-programme-evidence';
describe('official design and agriculture source scope',()=>{
    it('pins five exact providers, campus-specific 34 programme refs, 8 schedules and 33 fee components',()=>{
        const a=validateDesignAgricultureEvidence(raw);
        expect(a.institutions.flatMap(g=>g.programmes)).toHaveLength(34);
        expect(a.institutions.flatMap(g=>g.schedules)).toHaveLength(8);
        expect(a.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(33);
        expect(a.institutions.every(g=>g.programmes.every(p=>!Object.hasOwn(p,'admissionOpen')&&!Object.hasOwn(p,'studyMode')))).toBe(true);
    });
    it('retains distinct constituent campuses and source-stated OUAT admission-only, GBPUAT supplement-only fee basis',()=>{
        const ouat=raw.institutions.find(g=>g.identity.sourceId==='IR-G-U-0360')!;
        const agriculture=ouat.programmes.filter(p=>p.title==='B.Sc. (Hons.) Agriculture');
        expect(agriculture.map(p=>p.reportedIntake)).toEqual([211,60,100]);
        expect(new Set(agriculture.map(p=>p.unit)).size).toBe(3);
        expect(ouat.schedules[0].fees[0]).toEqual({label:'General seat',amountINR:88000,basis:'Approximate amount at admission'});
        const gb=raw.institutions.find(g=>g.identity.sourceId==='IR-G-U-0554')!;
        expect(gb.schedules[0].fees.every(f=>f.basis.includes('plus university routine fees'))).toBe(true);
    });
    it('does not double count combined SPA conservation or landscape allocations; CEPT fees expressly 2026–27',()=>{
        const spa=raw.institutions.find(g=>g.identity.sourceId==='IR-A-U-0626')!;
        expect(spa.programmes.find(p=>p.title.includes('Master of Conservation'))?.reportedIntake).toBe(25);
        expect(spa.programmes.reduce((sum,p)=>sum+(p.reportedIntake??0),0)).toBe(213);
        expect(spa.schedules).toEqual([]);
        const cept=raw.institutions.find(g=>g.identity.sourceId==='IR-A-U-0127')!;
        expect(cept.programmes.every(p=>p.admissionCycle==='Official course catalogue (not batch-specific)'&&p.reportedIntake===null)).toBe(true);
        expect(cept.schedules.every(s=>s.cycle==='2026–27'&&s.fees[0].amountINR===602000)).toBe(true);
    });
    it('requires exact reviewed identity, source marker and publication; rejects source alteration',()=>{
        for(const g of raw.institutions){
            const i=g.identity;
            const c={_id:'id',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:'NIRF ('+i.sourceId+'), '+i.rankingSource+'.'};
            expect(matchDesignAgricultureEvidence(c)?.identity.sourceId).toBe(i.sourceId);
            for(const patch of [{name:i.name+' other'},{cityName:'Other'},{ownership:'Other'},{status:'draft'},{dataSourceNote:c.dataSourceNote+' Demo'},{contact:{website:'https://example.com/'}}])expect(matchDesignAgricultureEvidence({...c,...patch})).toBeNull();
        }
        const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amountINR++;
        expect(()=>validateDesignAgricultureEvidence(changed)).toThrow('snapshot differs');
    });
});
