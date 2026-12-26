import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/teacher-social-programme-evidence-2026-27.json';
import {matchTeacherSocialEvidence,validateTeacherSocialEvidence} from '@/lib/teacher-social-programme-evidence';
describe('official teacher education and social science programme sources',()=>{
    it('pins 34 programme references across five institutions, 19 source schedules and 72 fee facts',()=>{
        const a=validateTeacherSocialEvidence(raw);
        expect(a.institutions.flatMap(g=>g.programmes)).toHaveLength(34);
        expect(a.institutions.flatMap(g=>g.schedules)).toHaveLength(19);
        expect(a.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(72);
    });
    it('keeps distinct JNU one-year and two-year qualifying degree patterns and fractional source fee',()=>{
        const jnu=raw.institutions.find(g=>g.identity.sourceId==='IR-O-U-0109')!;
        expect(jnu.programmes.find(p=>p.title==='M.A. in Education (one year)')?.eligibility).toContain('10+2+4');
        expect(jnu.programmes.find(p=>p.title==='M.A. in Education (two year)')?.eligibility).toContain('10+2+3');
        expect(jnu.schedules[0].fees.find(f=>f.label==='Sports fee')?.amountINR).toBe(16.5);
    });
    it('preserves exact JMI programme fee scope and ITEP additional annual fees separately',()=>{
        const jmi=raw.institutions.find(g=>g.identity.sourceId==='IR-O-U-0108')!;
        expect(jmi.programmes.find(p=>p.title==='ITEP B.A. B.Ed. (Secondary)')?.route).toContain('NCET 2026');
        expect(jmi.schedules.find(s=>s.name==='ITEP B.Sc. B.Ed. (Secondary)')?.fees.map(f=>f.amountINR)).toEqual([40300,2000,3000]);
        expect(jmi.schedules.find(s=>s.name==='M.A. (Education)')?.note).toContain('separate one-year programme fee not established');
    });
    it('preserves CUP regular M.Ed intake footnote/M.P.Ed supplementary charge and distinct ITEP semester fee',()=>{
        const cup=raw.institutions.find(g=>g.identity.sourceId==='IR-P-U-0372')!;
        expect(cup.programmes.find(p=>p.title==='M.Ed.')?.note).toContain('may fill up to 60');
        expect(cup.schedules.find(s=>s.name==='M.P.Ed. additional first-semester admission fee')?.fees.map(f=>f.amountINR)).toEqual([5500,29975]);
        const cuj=raw.institutions.find(g=>g.identity.sourceId==='issuer-central-university-jammu')!;
        expect(cuj.schedules.find(s=>s.name.startsWith('B.A.–B.Ed.'))?.fees.map(f=>f.amountINR)).toEqual([13378,9052,9215,9215,9215,9215,9215,9215]);
        expect(cuj.schedules.find(s=>s.name.startsWith('B.Sc.–B.Ed.'))?.fees.map(f=>f.amountINR)).toEqual([14215,10215,10215,10215,10215,10215,10215,10215]);
    });
    it('matches exact ranked or issuer+campus markers only, rejecting spoof, demo, wrong ownership and modified amount',()=>{
        for(const g of raw.institutions){
            const i=g.identity;
            const c={_id:'id',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
            expect(matchTeacherSocialEvidence(c)?.identity.sourceId).toBe(i.sourceId);
            const comma={...c,dataSourceNote:c.dataSourceNote.replace('): ', '), ')};
            if(i.sourceId.startsWith('IR-'))expect(matchTeacherSocialEvidence(comma)?.identity.sourceId).toBe(i.sourceId);
            else expect(matchTeacherSocialEvidence(comma)).toBeNull();
            for(const patch of [{name:i.name+' other'},{cityName:'Other'},{ownership:'Other'},{status:'draft'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchTeacherSocialEvidence({...c,...patch})).toBeNull();
        }
        const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amountINR++;
        expect(()=>validateTeacherSocialEvidence(changed)).toThrow('snapshot differs');
    });
});
