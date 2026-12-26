import { describe,expect,it,vi } from 'vitest';
vi.mock('server-only',()=>({}));
import raw from '../../../data/verified/engineering-fee-schedules-2026-27.json';
import { matchEngineeringFeeSchedule,validateEngineeringFeeSchedules } from '@/lib/engineering-fee-schedules';
import { getVerifiedBTechMembershipCandidates } from '@/lib/josaa-btech-programme-membership';
describe('engineering source fee schedules',()=>{
    it('validates 20 distinct institutions, 152 facts and 23 sources, one explicit indexed-PDF exception',()=>{
        const d=validateEngineeringFeeSchedules(raw);
        expect(d.institutions).toHaveLength(20);
        expect(d.institutions.flatMap(g=>g.fees)).toHaveLength(152);
        const sources=d.institutions.flatMap(g=>[g.source,...g.additionalSources]);
        expect(sources).toHaveLength(23);
        expect(sources.filter(s=>s.sha256===null)).toHaveLength(1);
        expect(sources.find(s=>s.sha256===null)?.method).toBe('indexed_pdf');
    });
    it('preserves exact tuition remissions, academic net amounts and non-additive combined item distinction',()=>{
        const d=validateEngineeringFeeSchedules(raw);
        const zero=d.institutions.flatMap(g=>g.fees).filter(f=>f.amountINR===0);
        expect(zero.length).toBeGreaterThan(5);
        expect(zero.every(f=>f.kind==='tuition'&&f.category.length>0)).toBe(true);
        expect(d.institutions.find(g=>g.josaaInstituteCode==='105')?.fees[0].label).toContain('after seat acceptance deduction');
        expect(d.institutions.find(g=>g.josaaInstituteCode==='108')?.fees.find(f=>f.label==='Semester fee'&&f.category==='Hosteller')?.amountINR).toBe(32250);
    });
    it('fails closed on pinned value tampering',()=>{
        const d=structuredClone(raw);d.institutions[0].fees[0].amountINR++;
        expect(()=>validateEngineeringFeeSchedules(d)).toThrow('snapshot differs');
    });
    it('matches exact published campus and source identity, excludes a prior-fee provider',()=>{
        const candidates=getVerifiedBTechMembershipCandidates();
        const i=candidates.find(c=>c.sourceId===raw.institutions[0].sourceId)!;
        const c={_id:'x',name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,ownership:i.ownership,contact:{website:i.officialWebsite},dataSourceNote:i.exactSourceMarker};
        expect(matchEngineeringFeeSchedule(c)?.sourceId).toBe(i.sourceId);
        expect(matchEngineeringFeeSchedule({...c,cityName:'Other campus'})).toBeNull();
        expect(matchEngineeringFeeSchedule({...c,status:'draft'})).toBeNull();
        expect(matchEngineeringFeeSchedule({...c,dataSourceNote:''})).toBeNull();
        const prior=candidates.find(r=>r.sourceId==='IR-E-U-0306')!;
        expect(matchEngineeringFeeSchedule({...c,name:prior.name,cityName:prior.city,stateName:prior.state,contact:{website:prior.officialWebsite},dataSourceNote:prior.exactSourceMarker})).toBeNull();
    });
});
