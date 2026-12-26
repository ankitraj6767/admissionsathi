import {describe,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import raw from '../../../data/verified/engineering-fee-schedules-2026-27-cohort2.json';
import first from '../../../data/verified/engineering-fee-schedules-2026-27.json';
import { getVerifiedBTechMembershipCandidates } from '@/lib/josaa-btech-programme-membership';
import { matchEngineeringFeeCohort2,validateEngineeringFeeCohort2 } from '@/lib/engineering-fee-schedules-cohort2';
function college(sourceId:string){
    const i=getVerifiedBTechMembershipCandidates().find(c=>c.sourceId===sourceId)!;
    return {_id:'x',name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,ownership:i.ownership,contact:{website:i.officialWebsite},dataSourceNote:i.exactSourceMarker};
}
describe('engineering cohort 2',()=>{
    it('retains 20 distinct new institution schedules, 148 fee facts and 156 scoped programme links',()=>{
        const d=validateEngineeringFeeCohort2(raw);
        expect(d.institutions).toHaveLength(20);
        expect(d.institutions.flatMap(g=>g.fees)).toHaveLength(148);
        expect(d.institutions.flatMap(g=>g.programmeCodes)).toHaveLength(156);
        expect(d.institutions.some(g=>first.institutions.some(f=>f.sourceId===g.sourceId))).toBe(false);
        expect(d.institutions.flatMap(g=>[g.source,...g.additionalSources]).filter(s=>s.sha256===null)).toHaveLength(4);
    });
    it('distinguishes historic 2026 IIT and NIT+ qualification criteria',()=>{
        const i=matchEngineeringFeeCohort2(college('IR-E-U-0560'))!;
        expect(i.eligibility).toContain('JEE Advanced 2026');
        expect(i.eligibility).toContain('Compulsory'.toLowerCase());
        const n=matchEngineeringFeeCohort2(college('IR-E-U-0374'))!;
        expect(n.eligibility).toContain('JEE Main 2026 Paper 1');
        expect(n.eligibility).toContain('Technical Vocation');
    });
    it('does not apply branch-specific amounts to unrelated programmes and omits earlier Avionics evidence',()=>{
        const g=matchEngineeringFeeCohort2(college('IR-O-U-0050'))!;
        expect(g.programmes).toHaveLength(1);
        expect(g.programmes[0].reportedTitle).toContain('Agricultural Engineering');
        expect(g.schedule.feeScope).toBe('specific_admission');
        const av=matchEngineeringFeeCohort2(college('issuer-central-university-jammu'))!;
        expect(av.programmes.every(p=>!p.reportedTitle.includes('Avionics'))).toBe(true);
        const hostel=matchEngineeringFeeCohort2(college('issuer-dr-harisingh-gour-vishwavidyalaya'))!;
        expect(hostel.schedule.feeScope).toBe('hostel_only');
        expect(hostel.schedule.fees.every(f=>f.kind==='hostel')).toBe(true);
    });
    it('fails closed for modified records and exact identity mismatch',()=>{
        const edited=structuredClone(raw);edited.institutions[0].fees[0].amountINR++;
        expect(()=>validateEngineeringFeeCohort2(edited)).toThrow('snapshot differs');
        const c=college('IR-E-U-0560');expect(matchEngineeringFeeCohort2({...c,dataSourceNote:''})).toBeNull();
        expect(matchEngineeringFeeCohort2({...c,status:'draft'})).toBeNull();
        expect(matchEngineeringFeeCohort2({...c,cityName:'Other campus'})).toBeNull();
    });
});
