import { describe,expect,it } from 'vitest';
import raw7 from '../../../data/verified/ugc-institution-programme-candidates-cohort7.json';
import raw6 from '../../../data/verified/ugc-institution-programme-candidates-cohort6.json';
import raw5 from '../../../data/verified/ugc-institution-programme-candidates-cohort5.json';
import raw4 from '../../../data/verified/ugc-institution-programme-candidates-cohort4.json';
import raw3 from '../../../data/verified/ugc-institution-programme-candidates-cohort3.json';
import raw2 from '../../../data/verified/ugc-institution-programme-candidates-cohort2.json';
import first from '../../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { matchUgcRegistryProgrammeCandidate,ugcRegistryProgrammeCandidateLink,validateUgcProgrammeCandidateManifest7 } from '@/lib/ugc-institution-programme-candidates';

describe('seventh independent UGC programme evidence cohort',()=>{
    it('ten new exact source IDs and 20 programme references, disjoint all six earlier cohorts',()=>{
        const ids=raw7.institutions.map(r=>r.candidateId);
        expect(new Set(ids).size).toBe(10);
        expect(raw7.institutions.reduce((n,r)=>n+r.programmes.length,0)).toBe(20);
        const prior=[...first.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions,...raw5.institutions,...raw6.institutions];
        const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
        const names=new Set(prior.flatMap(r=>[r.name,...r.aliases].map(key)));
        const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
        const hosts=new Set(prior.map(r=>host(r.officialWebsite)));
        for(const c of raw7.institutions){
            expect(prior.some(r=>r.candidateId===c.candidateId)).toBe(false);
            expect([c.name,...c.aliases].some(n=>names.has(key(n)))).toBe(false);
            expect(hosts.has(host(c.officialWebsite))).toBe(false);
            const row=getUgcRegistrySourceRecord('university',c.candidateId)!;
            expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)).toEqual(c);
            expect(ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn)?.count).toBe(c.programmes.length);
        }
    });
    it('does not resolve conflicting source years, closed admission status or branch campus by guess',()=>{
        const get=(id:string)=>raw7.institutions.find(r=>r.registryRowId===id)!;
        expect(get('973').programmes[0].scope).toContain('exact year-specific route withheld');
        expect(get('973').programmes[0]).not.toHaveProperty('admissionRouteNote');
        expect(get('824').programmes[0].scope).toContain('admissions closed September 30, 2026');
        expect(get('719').programmes[0].scope).toContain('not the registry Gnanagangothri campus');
        expect(get('43').locationNote).toContain('Visakhapatnam');
        expect(get('166').locationNote).toContain('distinct from Shobhit University Gangoh');
        const row=getUgcRegistrySourceRecord('university','ugc-university-719')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,address:'Electronic City'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
    it('rejects altered source evidence, literal URL and wrong row ID',()=>{
        expect(validateUgcProgrammeCandidateManifest7(raw7)).toEqual(raw7);
        const changed=structuredClone(raw7);changed.institutions[0].programmes[0].sourceUrl+='?unreviewed=true';
        expect(()=>validateUgcProgrammeCandidateManifest7(changed)).toThrow('cohort 7');
        const row=getUgcRegistrySourceRecord('university','ugc-university-139')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,sourceId:'ugc-university-4'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
});
