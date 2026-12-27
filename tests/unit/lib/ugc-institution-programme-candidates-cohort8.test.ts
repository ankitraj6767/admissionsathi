import { describe,expect,it } from 'vitest';
import raw8 from '../../../data/verified/ugc-institution-programme-candidates-cohort8.json';
import raw7 from '../../../data/verified/ugc-institution-programme-candidates-cohort7.json';
import raw6 from '../../../data/verified/ugc-institution-programme-candidates-cohort6.json';
import raw5 from '../../../data/verified/ugc-institution-programme-candidates-cohort5.json';
import raw4 from '../../../data/verified/ugc-institution-programme-candidates-cohort4.json';
import raw3 from '../../../data/verified/ugc-institution-programme-candidates-cohort3.json';
import raw2 from '../../../data/verified/ugc-institution-programme-candidates-cohort2.json';
import first from '../../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { matchUgcRegistryProgrammeCandidate,ugcRegistryProgrammeCandidateLink,validateUgcProgrammeCandidateManifest8 } from '@/lib/ugc-institution-programme-candidates';

describe('eighth independent UGC programme evidence cohort',()=>{
    it('ten new exact source IDs and 14 programme references, disjoint all seven earlier cohorts',()=>{
        const ids=raw8.institutions.map(r=>r.candidateId);
        expect(new Set(ids).size).toBe(10);
        expect(raw8.institutions.reduce((n,r)=>n+r.programmes.length,0)).toBe(14);
        const prior=[...first.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions,...raw5.institutions,...raw6.institutions,...raw7.institutions];
        const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
        const names=new Set(prior.flatMap(r=>[r.name,...r.aliases].map(key)));
        const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
        const hosts=new Set(prior.map(r=>host(r.officialWebsite)));
        for(const c of raw8.institutions){
            expect(prior.some(r=>r.candidateId===c.candidateId)).toBe(false);
            expect([c.name,...c.aliases].some(n=>names.has(key(n)))).toBe(false);
            expect(hosts.has(host(c.officialWebsite))).toBe(false);
            const row=getUgcRegistrySourceRecord('university',c.candidateId)!;
            expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)).toEqual(c);
            expect(ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn)?.count).toBe(c.programmes.length);
        }
    });
    it('keeps in-house, campus and proposed intake distinctions; literal redirect not accepted as raw row',()=>{
        const get=(id:string)=>raw8.institutions.find(r=>r.registryRowId===id)!;
        expect(get('488').locationNote).toContain('University in-house programmes only, not affiliated institutes');
        expect(get('488').programmes[0]).not.toHaveProperty('admissionRouteNote');
        expect(get('1148').legacyWebsiteRedirectObservedFrom).toBe('https://www.cet.edu.in/');
        expect(get('1148').programmes.every(p=>p.scope.includes('proposed')||p.scope.includes('proposal'))).toBe(true);
        const row=getUgcRegistrySourceRecord('university','ugc-university-1148')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,websiteListed:'https://www.outr.ac.in/'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        expect(get('178').programmes[1].scope).toContain('sole M.Des. admission specialization');
        expect(get('788').programmes[0].scope).toContain('inconsistent registration dates');
    });
    it('rejects modified evidence and wrong source identity',()=>{
        expect(validateUgcProgrammeCandidateManifest8(raw8)).toEqual(raw8);
        const changed=structuredClone(raw8);changed.institutions[0].programmes[0].scope='All routes guaranteed';
        expect(()=>validateUgcProgrammeCandidateManifest8(changed)).toThrow('cohort 8');
        const row=getUgcRegistrySourceRecord('university','ugc-university-772')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,sourceId:'ugc-university-645'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
});
