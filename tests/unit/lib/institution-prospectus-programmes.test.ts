import { describe, expect, it } from 'vitest';
import raw from '../../../data/verified/institution-prospectus-programmes-2026-27.json';
import { institutionProspectusGroups, matchInstitutionProspectus, programmeProspectusKey,
    validateInstitutionProspectus } from '@/lib/institution-prospectus-programmes';
function exactProfile(group=raw.institutions[0]){
    const i=group.identity;
    return {_id:'fixture',name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,ownership:'Government',
        contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
}
describe('exact institution prospectus programme evidence',()=>{
    it('pins 66 actual reviewed issuer programme references across four institutions',()=>{
        const parsed=validateInstitutionProspectus(raw);
        expect(parsed.institutions.map(g=>g.programmes.length)).toEqual([29,22,6,9]);
        expect(parsed.institutions.flatMap(g=>g.programmes)).toHaveLength(66);
        expect(institutionProspectusGroups.every(g=>g.programmes.every(p=>!Object.hasOwn(p,'admissionOpen')&&!Object.hasOwn(p,'examsAccepted')))).toBe(true);
    });
    it('matches only exact published canonical profile identity and source marker, including separate verified IGNOU ID',()=>{
        for(const g of raw.institutions){
            const profile=exactProfile(g);
            expect(matchInstitutionProspectus(profile)?.identity.sourceId).toBe(g.identity.sourceId);
            expect(matchInstitutionProspectus({...profile,cityName:'Different campus'})).toBeNull();
            expect(matchInstitutionProspectus({...profile,contact:{website:'https://wrong.example/'}})).toBeNull();
            expect(matchInstitutionProspectus({...profile,status:'draft'})).toBeNull();
            expect(matchInstitutionProspectus({...profile,isDeleted:true})).toBeNull();
            expect(matchInstitutionProspectus({...profile,dataSourceNote:'No reviewed evidence'})).toBeNull();
            expect(matchInstitutionProspectus({...profile,name:'Indira Gandhi National Tribal University'})).toBeNull();
        }
    });
    it('keeps JMI MBA ODL entrance and online selection/fee rows distinct without inventing code or admission status',()=>{
        const jmi=institutionProspectusGroups.find(g=>g.identity.sourceId==='IR-O-U-0108')!;
        const mba=jmi.programmes.filter(p=>p.code==='MBA');
        expect(mba).toHaveLength(2);
        expect(new Set(mba.map(programmeProspectusKey)).size).toBe(2);
        expect(mba[0]).toMatchObject({modes:['ODL'],fees:[{amountINR:30000,basis:'Annually'},{amountINR:1500,basis:'One time'}]});
        expect(mba[0].admissionMethod).toContain('entrance test');
        expect(mba[1].modes).toEqual(['Online']);
        expect(mba[1].fees[0].amountINR).toBe(35000);
        expect(mba[1].admissionMethod).toContain('online interview');
        expect(mba[1].fees[1].note).toContain('Confirm');
    });
    it('preserves the exact IGNOU MCA conditional bridge fee and nonuniform MBA installments',()=>{
        const ignou=institutionProspectusGroups[0];
        const mca=ignou.programmes.find(r=>r.code==='MCA_NEW')!;
        expect(mca.fees.map(f=>f.amountINR)).toEqual([13000,52000,1000,2000]);
        expect(mca.fees[2].basis).toContain('when Category 2');
        expect(mca.fees[3].note).toContain('Overlaps');
        const mba=ignou.programmes.find(r=>r.code==='MBA')!;
        expect(mba.fees.map(f=>[f.amountINR,f.basis])).toEqual([[16000,'Each of semesters 1, 2 and 4'],[18000,'Semester 3']]);
        expect(ignou.admissionNotice.milestones[1].date).toBe('2027-02-15');
        expect(ignou.admissionNotice.note).toContain('in general');
    });
    it('retains Tezpur stated installment totals and DU category/year-specific overlapping components',()=>{
        const tezu=institutionProspectusGroups[2],du=institutionProspectusGroups[3];
        for(const p of tezu.programmes){
            expect(p.fees.filter(f=>f.kind==='installment').reduce((sum,f)=>sum+f.amountINR,0)).toBe(p.fees.find(f=>f.kind==='stated_total')?.amountINR);
            expect(p.modeEvidenceUrl).toContain('Spring');
        }
        const bcom=du.programmes.find(r=>r.title==='B.Com. (Programme)')!;
        expect(bcom.fees.map(f=>f.amountINR)).toEqual([12070,500,1820]);
        expect(bcom.fees[0].basis).toContain('year 1 only');
        expect(bcom.fees[1].basis).toContain('included');
        expect(du.admissionNotice.note).toContain('CLOSED');
    });
    it('fails closed if a fee, website, programme duration or inferred field is changed',()=>{
        const fee=structuredClone(raw);fee.institutions[0].programmes[0].fees[0].amountINR=1;
        expect(()=>validateInstitutionProspectus(fee)).toThrow(/snapshot differs/);
        const duration=structuredClone(raw);duration.institutions[0].programmes[0].durationLabel='Guaranteed 1 year';
        expect(()=>validateInstitutionProspectus(duration)).toThrow(/snapshot differs/);
        expect(()=>validateInstitutionProspectus({...raw,unknown:true})).toThrow();
    });
});
