import { describe,expect,it } from 'vitest';
import raw from '../../../data/verified/management-programme-evidence-2026-29.json';
import { validateManagementProgrammeEvidence,matchManagementProgrammeEvidence } from '@/lib/management-programme-evidence';
describe('official management programme evidence',()=>{
    it('pins ten exact institutions, 19 named degrees and 95 scoped fee facts, without including earlier historical cohorts as new fees',()=>{
        const m=validateManagementProgrammeEvidence(raw),programmes=m.institutions.flatMap(g=>g.programmes);
        expect(m.institutions).toHaveLength(10);expect(programmes).toHaveLength(19);
        expect(programmes.reduce((s,p)=>s+p.fees.length,0)).toBe(95);
        expect(programmes.filter(p=>p.feeCycle!==null).every(p=>p.feeCycle==='2026–28')).toBe(true);
        expect(programmes.find(p=>p.admissionCycle==='2027–29'&&p.title==='Two-Year MBA')).toMatchObject({feeCycle:'2026–28'});
        expect(m.institutions.find(g=>g.identity.sourceId==='IR-M-S-8972')?.programmes[0]).toMatchObject({admissionCycle:'2027–29',fees:[],feeCycle:null});
    });
    it('separates fee totals, refunds, advances and programme-specific source eligibility',()=>{
        const m=validateManagementProgrammeEvidence(raw);
        const mumbai=m.institutions.find(g=>g.identity.sourceId==='IR-M-S-8931')!;
        expect(mumbai.programmes.every(p=>p.fees.some(f=>f.amountINR===2500000)&&p.fees.some(f=>f.amountINR===50000))).toBe(true);
        expect(mumbai.programmes[1].eligibilityNote).toContain('engineering/technology');
        expect(mumbai.programmes[0].eligibilityNote).not.toContain('engineering/technology');
        const ranchi=m.institutions.find(g=>g.identity.sourceId==='IR-M-S-8904')!;
        expect(ranchi.programmes[2].eligibilityNote).toContain('60%');
        expect(ranchi.programmes[0].eligibilityNote).not.toContain('60%');
        expect(ranchi.programmes[0].feeNote).toContain('already included');
    });
    it('matches published exact source identities and rejects aliases, wrong websites, deleted rows and missing ownership',()=>{
        for(const {identity:i,programmes} of raw.institutions){
            const c={_id:'id',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:'('+i.sourceId+'): '+i.rankingSource+'.'};
            expect(matchManagementProgrammeEvidence(c)?.programmes).toHaveLength(programmes.length);
            for(const change of [{cityName:'x'},{name:'x'},{ownership:null},{dataSourceNote:'unknown'},{contact:{website:'https://example.invalid/'}},{status:'draft'},{isDeleted:true}])expect(matchManagementProgrammeEvidence({...c,...change})).toBeNull();
        }
    });
    it('refuses fabricated fees, programme names, cycle changes, and issuer URL changes',()=>{
        const m=structuredClone(raw);m.institutions[0].programmes[0].fees[0].amountINR=1;expect(()=>validateManagementProgrammeEvidence(m)).toThrow(/snapshot differs/);
        const changed=structuredClone(raw);changed.institutions[0].programmes[0].admissionCycle='2027–29';expect(()=>validateManagementProgrammeEvidence(changed)).toThrow(/snapshot differs/);
        const source=structuredClone(raw);source.institutions[0].programmes[0].admissionSources[0].url='https://example.invalid/';expect(()=>validateManagementProgrammeEvidence(source)).toThrow(/snapshot differs/);
    });
});
