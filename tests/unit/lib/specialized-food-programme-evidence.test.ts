import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/specialized-food-programme-evidence-2026-27.json';
import parents2 from '../../../data/verified/programmes-2.json';
import parents3 from '../../../data/verified/programmes-3.json';
import {validateSpecializedFoodEvidence,matchSpecializedFoodEvidence,matchSpecializedFoodRelationEvidence} from '@/lib/specialized-food-programme-evidence';
describe('specialized food and dairy degree evidence',()=>{
    it('pins 9 distinct reviewed titles, 6 fee schedules and 70 fee facts across 3 profiles',()=>{
        const m=validateSpecializedFoodEvidence(raw);
        expect(m.institutions.flatMap(g=>g.programmes)).toHaveLength(9);
        expect(m.institutions.flatMap(g=>g.schedules)).toHaveLength(6);
        expect(m.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(70);
    });
    it('separates distinct Kundli entry routes and programme first-semester fees',()=>{
        const g=raw.institutions.find(x=>x.identity.sourceId==='IR-G-S-8898')!;
        expect(g.programmes[0].route).toContain('NEET/CUET');
        expect(g.programmes[3].duration).toContain('10 semesters');
        expect(g.schedules[1].fees[0].amount).toBe(25850);
        expect(g.schedules[2].note).toContain('total deliberately not reproduced');
        expect(g.schedules[3].note).toContain('25% concession');
    });
    it('retains Thanjavur hostel/mess separate, undated M.Tech rules and Karnal-only dated intake',()=>{
        const t=raw.institutions[0];
        expect(t.programmes[1].admissionCycle).toBe('Official course listing (not cycle-specific)');
        expect(t.programmes[1].reportedIntake).toBeNull();
        expect(t.schedules[1].fees.find(f=>f.label==='Mess advance')?.amount).toBe(25000);
        const n=raw.institutions[2];
        expect(n.programmes.map(p=>p.reportedIntake)).toEqual([40,25,25]);
        expect(n.schedules).toEqual([]);
        expect(n.programmes.every(p=>p.note?.includes('Bangalore'))).toBe(true);
    });
    it('requires exact reviewed published college and uniquely matching active relation',()=>{
        for(const g of raw.institutions){
            const i=g.identity;
            const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
            expect(matchSpecializedFoodEvidence(c)?.identity.sourceId).toBe(i.sourceId);
            for(const patch of [{name:i.name+' Other'},{ownership:'Other'},{status:'draft'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchSpecializedFoodEvidence({...c,...patch})).toBeNull();
            for(const p of [...parents2.institutions,...parents3.institutions].find(x=>x.sourceId===i.sourceId)!.programmes){
                const r={_id:'relation',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
                expect(matchSpecializedFoodRelationEvidence(c,r)?.programmes.map(p=>p.catalogueProgrammeName)).toEqual([p.programmeName]);
                expect(matchSpecializedFoodRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
                expect(matchSpecializedFoodRelationEvidence(c,{...r,provenance:{...r.provenance,retrievedOn:'2020-01-01'}})).toBeNull();
            }
        }
    });
    it('rejects modified evidence',()=>{
        const altered=structuredClone(raw);altered.institutions[0].schedules[0].fees[0].amount++;
        expect(()=>validateSpecializedFoodEvidence(altered)).toThrow('snapshot differs');
    });
});
