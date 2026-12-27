import { describe,expect,it } from 'vitest';
import raw6 from '../../../data/verified/ugc-institution-programme-candidates-cohort6.json';
import raw5 from '../../../data/verified/ugc-institution-programme-candidates-cohort5.json';
import raw4 from '../../../data/verified/ugc-institution-programme-candidates-cohort4.json';
import raw3 from '../../../data/verified/ugc-institution-programme-candidates-cohort3.json';
import raw2 from '../../../data/verified/ugc-institution-programme-candidates-cohort2.json';
import first from '../../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { matchUgcRegistryProgrammeCandidate,ugcRegistryProgrammeCandidateLink,validateUgcProgrammeCandidateManifest6 } from '@/lib/ugc-institution-programme-candidates';

describe('sixth independent UGC programme evidence cohort',()=>{
    it('ten new exact source IDs and 16 programme references, disjoint all five earlier cohorts',()=>{
        const ids=raw6.institutions.map(r=>r.candidateId);
        expect(new Set(ids).size).toBe(10);
        expect(raw6.institutions.reduce((n,r)=>n+r.programmes.length,0)).toBe(16);
        const prior=[...first.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions,...raw5.institutions];
        const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
        const names=new Set(prior.flatMap(r=>[r.name,...r.aliases].map(key)));
        const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
        const hosts=new Set(prior.map(r=>host(r.officialWebsite)));
        for(const c of raw6.institutions){
            expect(prior.some(r=>r.candidateId===c.candidateId)).toBe(false);
            expect([c.name,...c.aliases].some(n=>names.has(key(n)))).toBe(false);
            expect(hosts.has(host(c.officialWebsite))).toBe(false);
            const row=getUgcRegistrySourceRecord('university',c.candidateId)!;
            expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)).toEqual(c);
            expect(ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn)?.count).toBe(c.programmes.length);
        }
    });
    it('keeps admission routes separate, pins issuer location distinctions and exact cycle',()=>{
        const get=(id:string)=>raw6.institutions.find(r=>r.registryRowId===id)!;
        expect(get('1260').programmes.every(p=>p.admissionRouteNote?.includes('Non-domicile: CLAT 2026 and university-managed counselling; Meghalaya domicile: MEG UAT'))).toBe(true);
        expect(get('1322').locationNote).toContain('current temporary address');
        expect(get('1322').programmes.every(p=>p.academicCycle==='2026-27')).toBe(true);
        expect(get('1415').programmes[0].academicCycle).toBe('2027-28');
        expect(get('1203').locationNote).toContain('799015 differs from UGC snapshot 799009');
        const row=getUgcRegistrySourceRecord('university','ugc-university-1203')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,pincode:'799015'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        expect(get('440').locationNote).toContain('other independently named institutions');
    });
    it('rejects altered literal query/URL, scope and source identity',()=>{
        expect(validateUgcProgrammeCandidateManifest6(raw6)).toEqual(raw6);
        const changed=structuredClone(raw6);changed.institutions[3].programmes[0].sourceUrl+='&extra=1';
        expect(()=>validateUgcProgrammeCandidateManifest6(changed)).toThrow('cohort 6');
        const row=getUgcRegistrySourceRecord('university','ugc-university-1260')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,sourceId:'ugc-university-4'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
});
