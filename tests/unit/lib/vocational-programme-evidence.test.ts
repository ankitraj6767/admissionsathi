import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/vocational-programme-evidence-2026-27.json';
import {matchVocationalEvidence,validateVocationalEvidence} from '@/lib/vocational-programme-evidence';
describe('official vocational and diploma admission evidence',()=>{
    it('pins 48 programme/entry-route references, 13 schedules, 24 scoped fee facts across five exact institutions',()=>{
        const a=validateVocationalEvidence(raw);
        expect(a.institutions.flatMap(g=>g.programmes)).toHaveLength(48);
        expect(a.institutions.flatMap(g=>g.schedules)).toHaveLength(13);
        expect(a.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(24);
    });
    it('keeps direct and lateral diploma routes distinct without treating them as different degree awards',()=>{
        const g=raw.institutions.find(x=>x.identity.sourceId==='issuer-cit-kokrajhar')!;
        const cs=g.programmes.filter(p=>p.title.endsWith('Computer Science and Engineering'));
        expect(cs.map(p=>p.reportedIntake)).toEqual([30,3]);
        expect(cs.every(p=>p.award==='Diploma')).toBe(true);
        expect(cs[1].duration).toContain('semester 3');
        expect(g.schedules[0].fees.map(f=>f.amountINR)).toEqual([19000,13000,8000,12690]);
    });
    it('retains source mode, awards, campus-specific DME, annual and semester fee bases and certificate full-course amounts',()=>{
        const g=raw.institutions.find(x=>x.identity.sourceId==='IR-O-U-0500')!;
        const dme=g.programmes.filter(p=>p.title.includes('Microfinance'));
        expect(new Set(dme.map(p=>p.unit)).size).toBe(2);
        expect(g.programmes.find(p=>p.title.includes('Remote Sensing'))?.reportedMode).toBe('Full time');
        const cert=g.schedules.find(s=>s.name.includes('Bhojpuri'))!;
        expect(cert.fees.every(f=>f.basis==='Full course')).toBe(true);
        expect(g.schedules.find(s=>s.name.includes('Korean'))?.fees).toEqual([{label:'Regular fee',amountINR:1500,basis:'Per semester'}]);
    });
    it('keeps Kashmir historical distance and regular routes and application vs tuition separate; IGNTU footer caveat explicit',()=>{
        const g=raw.institutions.find(x=>x.identity.sourceId==='IR-O-U-0196')!;
        expect(g.programmes.find(p=>p.title.includes('Web Designing'))?.admissionCycle).toContain('academic year 2025');
        expect(g.programmes.find(p=>p.title==='PG Diploma in Bioinformatics')?.reportedMode).toBe('Regular');
        expect(g.schedules.find(s=>s.name.includes('January'))?.fees[0].basis).toContain('not tuition');
        const i=raw.institutions.find(x=>x.identity.sourceId==='issuer-indira-gandhi-national-tribal-university')!;
        expect(i.programmes.filter(p=>p.award==='B.Voc').every(p=>p.duration===null&&p.title.includes('Honours'))).toBe(true);
        expect(i.programmes.filter(p=>p.award==='M.Voc').every(p=>p.note?.includes('2025–26'))).toBe(true);
        expect(i.schedules).toEqual([]);
    });
    it('fails closed on wrong profile identity, spoof marker, demo or altered source amount',()=>{
        for(const g of raw.institutions){
            const i=g.identity;
            const c={_id:'id',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
            expect(matchVocationalEvidence(c)?.identity.sourceId).toBe(i.sourceId);
            for(const patch of [{name:i.name+' other'},{cityName:'Other'},{ownership:'Other'},{status:'draft'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchVocationalEvidence({...c,...patch})).toBeNull();
        }
        const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amountINR++;
        expect(()=>validateVocationalEvidence(changed)).toThrow('snapshot differs');
    });
});
