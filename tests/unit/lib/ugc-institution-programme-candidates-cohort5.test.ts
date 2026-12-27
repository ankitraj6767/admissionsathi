import { describe,expect,it } from 'vitest';
import raw5 from '../../../data/verified/ugc-institution-programme-candidates-cohort5.json';
import raw4 from '../../../data/verified/ugc-institution-programme-candidates-cohort4.json';
import raw3 from '../../../data/verified/ugc-institution-programme-candidates-cohort3.json';
import raw2 from '../../../data/verified/ugc-institution-programme-candidates-cohort2.json';
import first from '../../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { matchUgcRegistryProgrammeCandidate,ugcRegistryProgrammeCandidateLink,validateUgcProgrammeCandidateManifest5 } from '@/lib/ugc-institution-programme-candidates';

describe('fifth independent UGC programme evidence cohort',()=>{
    it('eleven new exact source identities and 23 programme references, disjoint previous cohorts',()=>{
        const ids=raw5.institutions.map(r=>r.candidateId);
        expect(new Set(ids).size).toBe(11);
        expect(raw5.institutions.reduce((n,r)=>n+r.programmes.length,0)).toBe(23);
        const prior=[...first.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions];
        const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
        const names=new Set(prior.flatMap(r=>[r.name,...r.aliases].map(key)));
        for(const candidate of raw5.institutions){
            expect(prior.some(r=>r.candidateId===candidate.candidateId)).toBe(false);
            expect([candidate.name,...candidate.aliases].some(n=>names.has(key(n)))).toBe(false);
            const row=getUgcRegistrySourceRecord('university',candidate.candidateId)!;
            expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)).toEqual(candidate);
            expect(ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn)?.count).toBe(candidate.programmes.length);
        }
    });
    it('does not broaden teaching location, current admission or admission route scope',()=>{
        const get=(id:string)=>raw5.institutions.find(r=>r.registryRowId===id)!;
        expect(get('1093').locationNote).toContain('only SSPU programmes');
        expect(get('993').locationNote).toContain('not Kishanganj or dairy campuses');
        expect(get('262').locationNote).toContain('not Vadali or affiliated colleges');
        expect(get('1346').programmes[0].scope).toContain('not a current admission notice');
        expect(get('452').programmes.every(p=>p.academicCycle==='2027-28')).toBe(true);
        const row=getUgcRegistrySourceRecord('university','ugc-university-786')!;
        expect(get('786').locationNote).toContain('411081 differs from snapshot 412105');
        expect(matchUgcRegistryProgrammeCandidate({...row,pincode:'411081'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
    it('rejects altered evidence and scope',()=>{
        expect(validateUgcProgrammeCandidateManifest5(raw5)).toEqual(raw5);
        const changed=structuredClone(raw5);changed.institutions[0].programmes[0].sourceUrl+='?unreviewed=true';
        expect(()=>validateUgcProgrammeCandidateManifest5(changed)).toThrow('cohort 5');
        const row=getUgcRegistrySourceRecord('university','ugc-university-452')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,sourceId:'ugc-university-4'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
});
