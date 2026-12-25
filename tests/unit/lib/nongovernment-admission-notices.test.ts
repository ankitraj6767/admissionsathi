import {describe,expect,it} from 'vitest';
import manifest from '../../../data/verified/nongovernment-admission-notices-1.json';
import {nongovernmentAdmissionNotices,validateNongovernmentAdmissionNotices} from '@/lib/nongovernment-admission-notices';
import {filterRankNeutralAdmissionNotices,formatRankNeutralAdmissionTiming,rankNeutralTimingLabel} from '@/lib/rank-neutral-admission-notices';
describe('private and deemed admission source notices',()=>{
    it('validates ten exact programme scopes and 29 issuer dates, with two undated source-only rows',()=>{
        const data=validateNongovernmentAdmissionNotices(manifest);expect(data.rows).toHaveLength(10);
        expect(nongovernmentAdmissionNotices.slice(0,10)).toEqual(data.rows);
        expect(data.rows.flatMap(r=>r.milestones)).toHaveLength(29);
        expect(data.rows.filter(r=>r.milestones.length===0)).toHaveLength(2);
        expect(data.rows.find(r=>r.ownership==='Deemed')?.sourceId).toContain('vignan');
    });
    it('uses programme-specific source precision and distinguishes historical/uncertain dates',()=>{
        const ashoka=nongovernmentAdmissionNotices.find(r=>r.id==='ashoka-2027-ug')!;
        expect(ashoka.milestones[1]!.timing).toEqual({precision:'day',date:'2027-01-20'});
        expect(rankNeutralTimingLabel(ashoka.milestones[0]!)).toContain('Historical');
        expect(rankNeutralTimingLabel(ashoka.milestones.at(-1)!)).toContain('Tentative');
        const ahmedabad=nongovernmentAdmissionNotices.find(r=>r.id==='ahmedabad-2027-early-ug')!;
        expect(ahmedabad.programme).toContain('except BTech');
        expect(formatRankNeutralAdmissionTiming(ahmedabad.milestones[0]!.timing)).toContain('31 Dec 2026');
        const sju=nongovernmentAdmissionNotices.find(r=>r.id==='sju-2027-phd')!;
        expect(sju.noticeDate).toBe('2026-12-18');
        expect(sju.milestones[2]!.timing).toEqual({precision:'day',date:'2027-02-05'});
        expect(nongovernmentAdmissionNotices.find(r=>r.id==='ustm-2027-phd')?.milestones.every(m=>m.certainty==='tentative')).toBe(true);
    });
    it('searches exact state and programme without creating a database status',()=>{
        expect(filterRankNeutralAdmissionNotices(nongovernmentAdmissionNotices,'climate','Karnataka')).toHaveLength(1);
        expect(filterRankNeutralAdmissionNotices(nongovernmentAdmissionNotices,'climate','Haryana')).toHaveLength(0);
        for(const r of nongovernmentAdmissionNotices)for(const key of ['applicationOpen','status','collegeId','courseId','seats','fees','eligibility'])expect(r).not.toHaveProperty(key);
    });
    it('rejects invalid dates, altered ownership, extra live status, unsafe issuer and duplicate IDs',()=>{
        for(const mutate of [(m:typeof manifest)=>{m.rows[0]!.ownership='Government';},(m:typeof manifest)=>{m.rows[0]!.sourceUrl='https://ashoka.edu.in.evil.example/';},
            (m:typeof manifest)=>{Object.assign(m.rows[0]!,{applicationOpen:true});},(m:typeof manifest)=>{m.rows[0]!.milestones[0]!.timing.date='2027-02-30';},
            (m:typeof manifest)=>{m.rows[1]=structuredClone(m.rows[0]!);}]){
            const d=structuredClone(manifest);mutate(d);expect(()=>validateNongovernmentAdmissionNotices(d)).toThrow();
        }
    });
});
