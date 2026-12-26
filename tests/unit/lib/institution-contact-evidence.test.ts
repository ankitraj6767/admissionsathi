import { describe, expect, it } from 'vitest';
import p1 from '../../../data/verified/programmes-1.json';
import p2 from '../../../data/verified/programmes-2.json';
import p3 from '../../../data/verified/programmes-3.json';
import manifest from '../../../data/verified/institution-contact-evidence-1.json';
import { validateProgrammeReferences } from '@/lib/programme-reference-fallback';
import { getInstitutionContactEvidence, validateInstitutionContactEvidence } from '@/lib/institution-contact-evidence';
const institutions=validateProgrammeReferences([p1,p2,p3]);
const data=validateInstitutionContactEvidence(manifest);
function profile(id:string) {
    const i=institutions.find(i=>i.sourceId===id)!;
    return {_id:'college-id',name:i.institutionName,cityName:i.city,stateName:i.state,ownership:i.sourceId==='IR-D-C-45654'?'Private':undefined,status:'published',isDeleted:false,
        contact:{website:i.officialWebsite,email:'editor@example.net'},dataSourceNote:'Source ('+i.sourceId+'): '+i.rankingSource+'. Verified.'};
}
describe('official admission office references',()=>{
    it('matches all 15 institutions and 16 offices without changing editor contact fields',()=>{
        expect(data.rows).toHaveLength(15);
        expect(data.rows.flatMap(r=>r.offices)).toHaveLength(16);
        for(const row of data.rows) {
            const p=profile(row.sourceId);
            expect(getInstitutionContactEvidence(p)).toEqual([row]);
            expect(p.contact.email).toBe('editor@example.net');
        }
        expect(getInstitutionContactEvidence(profile('IR-E-U-0467'))).toEqual([]);
    });
    it('requires exact provenance and location, matching official domain, published and not deleted',()=>{
        const p=profile(data.rows[0]!.sourceId);
        for(const bad of [{...p,name:'Other college'},{...p,cityName:'wrong'},{...p,stateName:'wrong'},
            {...p,contact:{website:'https://iitm.ac.in.example.org/'}},{...p,dataSourceNote:'not verified'},
            {...p,isDeleted:true},{...p,status:'draft'}]) expect(getInstitutionContactEvidence(bad)).toEqual([]);
        const jamia=profile('IR-P-U-0107');
        expect(getInstitutionContactEvidence({...jamia,contact:{website:'https://www.jamiahamdard.ac.in/'}})).toHaveLength(1);
    });
    it('rejects unreviewed mailbox, personal contact, phone, addresses, cycle claims, spoof URLs and duplicate identity',()=>{
        for(const mutate of [
            (x:typeof manifest)=>{Object.assign(x.rows[0]!.offices[0]!,{email:'attacker@example.org'});},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!.offices[0]!,{email:'person@iitm.ac.in'});},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!.offices[0]!,{phone:'+911234567890'});},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!.offices[0]!,{address:'wrong office'});},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!.offices[0]!,{cycleLabel:'Guaranteed admission'});},
            (x:typeof manifest)=>{x.rows[0]!.offices[0]!.sourceUrl='https://iitm.ac.in.example.org/';},
            (x:typeof manifest)=>{x.rows[1]=structuredClone(x.rows[0]!);},
        ]) {const x=structuredClone(manifest);mutate(x);expect(()=>validateInstitutionContactEvidence(x)).toThrow();}
    });
});
