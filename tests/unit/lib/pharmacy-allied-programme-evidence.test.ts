import { describe,expect,it } from 'vitest';
import raw from '../../../data/verified/pharmacy-allied-programme-evidence-2026-27.json';
import { validatePharmacyAlliedEvidence,matchPharmacyAlliedEvidence } from '@/lib/pharmacy-allied-programme-evidence';
describe('official pharmacy, nursing and allied health evidence',()=>{
    it('pins 5 exact profiles, 69 scoped programmes, 16 fee schedules and 82 scoped amounts',()=>{
        const m=validatePharmacyAlliedEvidence(raw);
        expect(m.institutions).toHaveLength(5);
        expect(m.institutions.flatMap(g=>g.programmes)).toHaveLength(69);
        expect(m.institutions.flatMap(g=>g.schedules)).toHaveLength(16);
        expect(m.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(82);
    });
    it('preserves distinct school-level titles, source year, and uncertain fee cells without implying equivalence',()=>{
        const m=validatePharmacyAlliedEvidence(raw);
        const dps=m.institutions.find(g=>g.identity.sourceId==='IR-P-U-0853')!;
        expect(dps.programmes.filter(p=>p.title==='B.Pharm.').map(p=>p.unit)).toEqual(['DIPSAR','SPS']);
        const pg=dps.schedules.find(s=>s.name==='Shared listed postgraduate fee column')!;
        expect(pg.note).toContain('arithmetically inconsistent');
        expect(pg.fees.some(f=>f.label==='Published even-semester total')).toBe(false);
        expect(dps.schedules.find(s=>s.name==='Shared listed undergraduate fee column')?.note).toContain('BMLT');
        expect(dps.programmes.find(p=>p.title==='Bachelor of Physiotherapy (BPT)')?.duration).toContain('1-year internship');
        const cmc=m.institutions.find(g=>g.identity.sourceId==='IR-D-C-45654')!;
        expect(cmc.programmes.find(p=>p.title==='Bachelor of Audiology & Speech Language Pathology')?.note).toContain('subject to RCI approval');
        expect(cmc.programmes.some(p=>p.title==='Bachelor of Physiotherapy (BPT)')).toBe(false);
    });
    it('does not infer missing durations, current intakes, or generic NIPER degree equivalence and fees',()=>{
        const m=validatePharmacyAlliedEvidence(raw);
        const sg=m.institutions.find(g=>g.identity.sourceId==='IR-D-N-33')!;
        expect(sg.programmes.slice(0,6).every(p=>p.duration===null&&p.curriculum===null)).toBe(true);
        expect(sg.programmes[6].duration).toBe('3 years: 2 years coursework + 1 year mandatory residency');
        const niper=m.institutions.find(g=>g.identity.sourceId==='IR-P-I-1077')!;
        expect(niper.schedules).toHaveLength(0);
        expect(niper.programmes.every(p=>p.reportedIntake===null&&p.admissionCycle.includes('not batch-specific'))).toBe(true);
        expect(niper.programmes.some(p=>p.title.includes('Medical Devices'))).toBe(false);
    });
    it('requires exact canonical published source fingerprint and rejects any changed fee or programme detail',()=>{
        for(const {identity:i,programmes} of raw.institutions){
            const c={_id:'id',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:'('+i.sourceId+'): '+i.rankingSource+'.'};
            expect(matchPharmacyAlliedEvidence(c)?.programmes).toHaveLength(programmes.length);
            for(const change of [{name:'Other'},{cityName:'Other'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{contact:{website:'https://example.invalid/'}},{dataSourceNote:'none'}])expect(matchPharmacyAlliedEvidence({...c,...change})).toBeNull();
        }
        const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amountINR=1;
        expect(()=>validatePharmacyAlliedEvidence(changed)).toThrow(/snapshot differs/);
    });
});
