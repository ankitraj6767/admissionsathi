import { describe,expect,it,vi } from 'vitest';
vi.mock('server-only',()=>({}));
import raw from '../../../data/verified/josaa-2026-btech-programme-membership.json';
import { getVerifiedBTechMembershipCandidates,matchJoSaaBTechProgrammes,validateJoSaaBTechMembership } from '@/lib/josaa-btech-programme-membership';
describe('JoSAA exact B.Tech directory source candidates',()=>{
    it('has 64 distinct provider identities and 554 exact four-year Bachelor of Technology programmes',()=>{
        const candidates=getVerifiedBTechMembershipCandidates();
        expect(candidates).toHaveLength(64);
        expect(new Set(candidates.map(c=>c.sourceId)).size).toBe(64);
        expect(candidates.reduce((sum,c)=>sum+c.programmeCount,0)).toBe(554);
        for(const group of raw.institutions)for(const p of group.programmes){
            expect(p.reportedTitle.endsWith(' (4 Years, Bachelor of Technology)')).toBe(true);
            expect(p.durationMonths).toBe(48);
            expect(p.degree).toBe('Bachelor of Technology');
        }
    });
    it('freezes membership projections and excludes off-campus/code and obsolete 2021 URLs',()=>{
        const cs=getVerifiedBTechMembershipCandidates();
        expect(Object.isFrozen(cs)).toBe(true);
        expect(cs.every(Object.isFrozen)).toBe(true);
        expect(cs.find(c=>c.sourceUrl.includes('instcd=440'))).toBeUndefined();
        expect(cs.find(c=>c.sourceUrl.includes('instcd=441'))).toBeUndefined();
        expect(cs.every(c=>c.sourceUrl.startsWith('https://josaa.admissions.nic.in/applicant/seatmatrix/InstProfile.aspx?instcd='))).toBe(true);
    });
    it('requires exact campus, ownership, publication, domain and marker',()=>{
        const cs=getVerifiedBTechMembershipCandidates();
        for(const i of [cs[0],cs.find(c=>c.sourceId==='issuer-nit-agartala')!]){
            const c={_id:'1',name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,ownership:i.ownership,contact:{website:i.officialWebsite},dataSourceNote:'before '+i.exactSourceMarker+' after'};
            expect(matchJoSaaBTechProgrammes(c)?.programmes).toHaveLength(i.programmeCount);
            expect(matchJoSaaBTechProgrammes({...c,cityName:'Other campus'})).toBeNull();
            expect(matchJoSaaBTechProgrammes({...c,status:'draft'})).toBeNull();
            expect(matchJoSaaBTechProgrammes({...c,isDeleted:true})).toBeNull();
            expect(matchJoSaaBTechProgrammes({...c,ownership:'Private'})).toBeNull();
            expect(matchJoSaaBTechProgrammes({...c,contact:{website:'https://other.example/'}})).toBeNull();
            expect(matchJoSaaBTechProgrammes({...c,dataSourceNote:''})).toBeNull();
        }
    });
    it('never matches a modified pinned manifest or other award title',()=>{
        const edited=structuredClone(raw);
        edited.institutions[0].programmes[0].reportedTitle='Example (4 Years, Bachelor of Technology)';
        expect(()=>validateJoSaaBTechMembership(edited)).toThrow('snapshot differs');
        edited.institutions[0].programmes[0].reportedTitle='Example (4 Years, Bachelor of Engineering)';
        expect(()=>validateJoSaaBTechMembership(edited)).toThrow();
    });
});
