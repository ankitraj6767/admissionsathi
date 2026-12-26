import { describe,expect,it } from 'vitest';
import raw from '../../../data/verified/law-programme-evidence-cohort2-2025-28.json';
import { validateLawProgrammeCohort2,matchLawProgrammeCohort2 } from '@/lib/law-programme-evidence-cohort2';
describe('second official law programme cohort',()=>{
    it('pins six exact profiles, 19 programme refs and 84 fee facts with separate historical cycles',()=>{
        const m=validateLawProgrammeCohort2(raw),programmes=m.institutions.flatMap(g=>g.programmes);
        expect(m.institutions).toHaveLength(6);expect(programmes).toHaveLength(19);
        expect(programmes.reduce((s,p)=>s+p.fees.length,0)).toBe(84);
        expect(m.institutions.find(g=>g.identity.sourceId==='IR-L-U-0238')?.programmes.every(p=>p.fees.length===0)).toBe(true);
        const nalsar=m.institutions.find(g=>g.identity.sourceId==='IR-L-N-18')!;
        expect(nalsar.programmes[0].fees[0].amountINR).toBe(170000);
        expect(nalsar.programmes[2]).toMatchObject({admissionCycle:'2026–27',duration:'2 years'});
        expect(nalsar.programmes[2].route).toContain('not standard CLAT PG');
    });
    it('preserves distinct adjudication criteria, refuses inconsistent WBNUJS cells and separates SLS registration charges from tuition',()=>{
        const groups=validateLawProgrammeCohort2(raw).institutions;
        const nagpur=groups.find(g=>g.identity.sourceId==='IR-L-U-0880')!;
        expect(nagpur.programmes[1].route).toContain('Separate application');
        expect(nagpur.programmes[1].eligibilityNote).toContain('age 20');
        expect(nagpur.programmes[0].eligibilityNote).not.toContain('age 20');
        const bsc=groups.find(g=>g.identity.sourceId==='IR-L-U-0585')!.programmes[1];
        expect(bsc.feeCycle).toBe('2026–27');expect(bsc.feeNote).toContain('inconsistent');
        expect(bsc.fees.some(f=>/deposit|total/i.test(f.label))).toBe(false);
        const sls=groups.find(g=>g.identity.sourceId==='IR-L-C-19328')!;
        expect(sls.programmes.slice(0,3).every(p=>p.feeCycle==='2027–28 application fees only'&&p.fees.every(f=>f.label.includes('registration')))).toBe(true);
        expect(sls.programmes[3].feeCycle).toBe('2026–27');
    });
    it('exact source identity only, no fuzzy aliases or archived rows',()=>{
        for(const {identity:i,programmes} of raw.institutions){
            const c={_id:'test',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,
                contact:{website:i.website},dataSourceNote:'('+i.sourceId+'): '+i.rankingSource+'.'};
            expect(matchLawProgrammeCohort2(c)?.programmes).toHaveLength(programmes.length);
            for(const patch of [{name:'Alias'},{cityName:'Different city'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{dataSourceNote:'no marker'},{contact:{website:'https://example.invalid/'}}]){
                expect(matchLawProgrammeCohort2({...c,...patch})).toBeNull();
            }
        }
    });
    it('rejects changes to published facts, historical cycle and exact official issuer identity',()=>{
        const changed=structuredClone(raw);changed.institutions[1].programmes[0].fees[0].amountINR=99;expect(()=>validateLawProgrammeCohort2(changed)).toThrow(/cohort 2 differs/);
        const wrong=structuredClone(raw);wrong.institutions[2].programmes[0].feeCycle='2027–28';expect(()=>validateLawProgrammeCohort2(wrong)).toThrow(/cohort 2 differs/);
        const bad=structuredClone(raw);bad.institutions[0].identity.website='https://example.invalid/';expect(()=>validateLawProgrammeCohort2(bad)).toThrow(/cohort 2 differs/);
    });
});
