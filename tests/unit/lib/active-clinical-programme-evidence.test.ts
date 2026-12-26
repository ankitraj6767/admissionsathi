import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/active-clinical-programme-evidence-2026-27.json';
import parents from '../../../data/verified/programmes-2.json';
import {validateActiveClinicalEvidence,matchActiveClinicalEvidence,matchActiveClinicalRelationEvidence} from '@/lib/active-clinical-programme-evidence';
describe('reviewed dental and pharmacy programme evidence',()=>{
    it('pins 21 issuer references, 13 reviewed programme mappings, 15 schedules and 50 facts',()=>{
        const data=validateActiveClinicalEvidence(raw);
        expect(data.institutions.flatMap(g=>g.programmes)).toHaveLength(21);
        expect(data.institutions.reduce((n,g)=>n+new Set(g.programmes.map(p=>p.catalogueProgrammeName)).size,0)).toBe(13);
        expect(data.institutions.flatMap(g=>g.schedules)).toHaveLength(15);
        expect(data.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(50);
    });
    it('keeps specialty-level dental fees and INR/USD categories separate, not new degree identities',()=>{
        const g=raw.institutions.find(x=>x.identity.sourceId==='IR-N-I-1110')!;
        expect(g.programmes.filter(p=>p.catalogueProgrammeName==='Master of Dental Surgery (MDS)')).toHaveLength(9);
        expect(g.schedules[0].fees.find(f=>f.currency==='USD')?.amount).toBe(17500);
        expect(g.schedules.find(s=>s.name.includes('Public Health Dentistry'))?.fees.every(f=>f.currency==='INR')).toBe(true);
        expect(raw.institutions[0].schedules[0].scope).toContain('Float candidates');
    });
    it('does not repeat BITS first-degree or stale PU fee schedules',()=>{
        const bits=raw.institutions.find(x=>x.identity.sourceId==='IR-P-U-0391')!;
        expect(bits.schedules[0].catalogueProgrammeNames.every(n=>n.startsWith('M.Pharm.'))).toBe(true);
        expect(bits.schedules[0].fees.find(f=>f.label==='Tuition semester 1')?.amount).toBe(291500);
        const pu=raw.institutions.find(x=>x.identity.sourceId==='IR-P-U-0078')!;
        expect(pu.schedules).toEqual([]);
        expect(pu.programmes.slice(1).every(p=>p.admissionCycle==='Official course listing (not cycle-specific)')).toBe(true);
    });
    it('matches only exact profile and exact active relation fingerprints',()=>{
        for(const g of raw.institutions){
            const i=g.identity;
            const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
            expect(matchActiveClinicalEvidence(c)?.identity.sourceId).toBe(i.sourceId);
            for(const patch of [{ownership:'Other'},{status:'draft'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchActiveClinicalEvidence({...c,...patch})).toBeNull();
            for(const p of parents.institutions.find(x=>x.sourceId===i.sourceId)!.programmes){
                const relation={_id:'relation',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
                expect(matchActiveClinicalRelationEvidence(c,relation)?.programmes.every(r=>r.catalogueProgrammeName===p.programmeName)).toBe(true);
                expect(matchActiveClinicalRelationEvidence(c,{...relation,status:'inactive'})).toBeNull();
                expect(matchActiveClinicalRelationEvidence(c,{...relation,college:'other'})).toBeNull();
                expect(matchActiveClinicalRelationEvidence(c,{...relation,provenance:{...relation.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
            }
        }
    });
    it('rejects modified digest or unsupported fee source',()=>{
        const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
        expect(()=>validateActiveClinicalEvidence(changed)).toThrow('snapshot differs');
    });
});
