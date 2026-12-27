import { describe,expect,it } from 'vitest';
import raw9 from '../../../data/verified/ugc-institution-programme-candidates-cohort9.json';
import raw8 from '../../../data/verified/ugc-institution-programme-candidates-cohort8.json';
import raw7 from '../../../data/verified/ugc-institution-programme-candidates-cohort7.json';
import raw6 from '../../../data/verified/ugc-institution-programme-candidates-cohort6.json';
import raw5 from '../../../data/verified/ugc-institution-programme-candidates-cohort5.json';
import raw4 from '../../../data/verified/ugc-institution-programme-candidates-cohort4.json';
import raw3 from '../../../data/verified/ugc-institution-programme-candidates-cohort3.json';
import raw2 from '../../../data/verified/ugc-institution-programme-candidates-cohort2.json';
import first from '../../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { matchUgcRegistryProgrammeCandidate,ugcRegistryProgrammeCandidateLink,validateUgcProgrammeCandidateManifest9 } from '@/lib/ugc-institution-programme-candidates';

describe('ninth independent UGC programme evidence cohort',()=>{
    it('eleven new exact source IDs and 20 programme references, disjoint all eight earlier cohorts',()=>{
        const ids=raw9.institutions.map(r=>r.candidateId);
        expect(new Set(ids).size).toBe(11);
        expect(raw9.institutions.reduce((n,r)=>n+r.programmes.length,0)).toBe(20);
        const prior=[...first.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions,...raw5.institutions,...raw6.institutions,...raw7.institutions,...raw8.institutions];
        const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
        const names=new Set(prior.flatMap(r=>[r.name,...r.aliases].map(key)));
        const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
        const hosts=new Set(prior.map(r=>host(r.officialWebsite)));
        for(const c of raw9.institutions){
            expect(prior.some(r=>r.candidateId===c.candidateId)).toBe(false);
            expect([c.name,...c.aliases].some(n=>names.has(key(n)))).toBe(false);
            expect(hosts.has(host(c.officialWebsite))).toBe(false);
            const row=getUgcRegistrySourceRecord('university',c.candidateId)!;
            expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)).toEqual(c);
            expect(ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn)?.count).toBe(c.programmes.length);
        }
    });
    it('separates same-brand institutions and preserves actual source cycles',()=>{
        const get=(id:string)=>raw9.institutions.find(r=>r.registryRowId===id)!;
        expect(get('542').locationNote).toContain('distinct from Chitkara Himachal Pradesh');
        expect(get('703').programmes[0].academicCycle).toBe('2026-27');
        expect(get('703').programmes[0].scope).toContain('general 2027 banner does not establish');
        expect(get('1315').locationNote).toContain('separate university from Sharda Greater Noida');
        expect(get('942').locationNote).toContain('Not CUTM Odisha');
        expect(get('815').programmes[0].academicCycle).toBe('2027-28');
        const row=getUgcRegistrySourceRecord('university','ugc-university-1315')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,sourceId:'ugc-university-474'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        expect(matchUgcRegistryProgrammeCandidate(getUgcRegistrySourceRecord('university','ugc-university-431')!,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
    it('rejects changed literal source and exact identity fields',()=>{
        expect(validateUgcProgrammeCandidateManifest9(raw9)).toEqual(raw9);
        const changed=structuredClone(raw9);changed.institutions[0].programmes[0].sourceUrl+='?unreviewed=true';
        expect(()=>validateUgcProgrammeCandidateManifest9(changed)).toThrow('cohort 9');
        const row=getUgcRegistrySourceRecord('university','ugc-university-930')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,pincode:'247667'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
});
